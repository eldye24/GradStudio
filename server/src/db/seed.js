import {
  readFile,
  writeFile,
  mkdir,
  mkdtemp,
  lstat,
  realpath,
  rename,
  rm,
} from 'node:fs/promises';
import { resolve, join, relative, isAbsolute, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { migrate } from './migrate.js';
import { insertFixtures, managedTables } from './fixtures.js';
import { loadSeedConfig } from '../config/env.js';

const serverRoot = fileURLToPath(new URL('../..', import.meta.url));
const defaultAssets = fileURLToPath(
  new URL('../../db/fixtures', import.meta.url),
);
const repositoryRoot = resolve(serverRoot, '..');
const marker = '.gradstudio-owner';
const markerText = 'GradStudio managed private previews v1\n';
const storageName = 'gradstudio-managed';
const lockKey = 174230024;

async function exists(path) {
  try {
    return await lstat(path);
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

async function stageStorage(uploadDir, bytes) {
  const root = resolve(serverRoot, uploadDir);
  const src = join(serverRoot, 'src');
  const insideSrc = (path) => {
    const rel = relative(src, path);
    return (
      rel === '' ||
      (!rel.startsWith('..' + sep) && rel !== '..' && !isAbsolute(rel))
    );
  };
  if (insideSrc(root)) throw new Error('UPLOAD_DIR must be outside server/src');
  await mkdir(root, { recursive: true });
  const canonical = await realpath(root);
  if (insideSrc(canonical))
    throw new Error('UPLOAD_DIR must be outside server/src');
  const managed = join(canonical, storageName);
  const info = await exists(managed);
  if (info) {
    if (!info.isDirectory() || info.isSymbolicLink())
      throw new Error('Managed storage must be an owned directory, not a link');
    const markerInfo = await exists(join(managed, marker));
    if (
      !markerInfo?.isFile() ||
      markerInfo.isSymbolicLink() ||
      (await readFile(join(managed, marker), 'utf8')) !== markerText
    )
      throw new Error('Managed storage ownership marker is missing or invalid');
  }
  const scratch = await mkdtemp(join(canonical, '.gradstudio-seed-'));
  const staged = join(scratch, 'new');
  const backup = join(scratch, 'previous');
  try {
    await mkdir(staged);
    await writeFile(join(staged, marker), markerText);
    for (const id of ['prv_01', 'prv_02', 'prv_1025_01'])
      await writeFile(join(staged, id + '.png'), bytes);
  } catch (error) {
    await rm(scratch, { recursive: true, force: true });
    throw error;
  }
  return {
    managed,
    scratch,
    staged,
    backup,
    hadOriginal: Boolean(info),
    promoted: false,
    backedUp: false,
  };
}

export async function seedDatabase({
  databaseUrl,
  uploadDir,
  assetRoot = defaultAssets,
  onTarget = () => {},
}) {
  const url = new URL(databaseUrl);
  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !url.hostname ||
    !url.pathname.slice(1)
  )
    throw new Error('Invalid DATABASE_URL');
  const client = new pg.Client({
    connectionString: databaseUrl,
    connectionTimeoutMillis: 3000,
    statement_timeout: 15000,
  });
  let locked = false,
    transaction = false,
    storage,
    committed = false,
    preserveScratch = false;
  await client.connect();
  try {
    const target = (
      await client.query(
        "SELECT current_database() AS database,current_setting('server_version_num')::integer AS version_number,current_setting('server_version') AS version",
      )
    ).rows[0];
    if (target.database !== decodeURIComponent(url.pathname.slice(1)))
      throw new Error('Connected database does not match DATABASE_URL');
    if (target.version_number < 170000 || target.version_number >= 180000)
      throw new Error('Seed requires PostgreSQL 17');
    await onTarget({
      database: target.database,
      host: url.hostname,
      port: url.port || '5432',
      version: target.version,
    });
    locked = (
      await client.query('SELECT pg_try_advisory_lock($1) AS locked', [lockKey])
    ).rows[0].locked;
    if (!locked) throw new Error('Another GradStudio seed is running');
    // Validate all source bytes before the first schema/data mutation.
    const [catalogText, bytes] = await Promise.all([
      readFile(join(assetRoot, 'catalog.json'), 'utf8'),
      readFile(join(assetRoot, 'preview-sample.png')),
    ]);
    const catalog = JSON.parse(catalogText);
    if (
      bytes.length < 8 ||
      bytes.length > 5242880 ||
      !bytes
        .subarray(0, 8)
        .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
    )
      throw new Error('Invalid PNG seed asset');
    for (const item of catalog.gallery) {
      if (
        !/^\/assets\/gallery\/[a-z0-9-]+\.(jpg|png|webp)$/.test(item.imageUrl)
      )
        throw new Error('Invalid gallery asset path');
      await readFile(join(repositoryRoot, 'client', 'public', item.imageUrl));
    }
    storage = await stageStorage(uploadDir, bytes);
    await client.query('BEGIN ISOLATION LEVEL READ COMMITTED');
    transaction = true;
    await migrate(client);
    // No CASCADE, no public-schema reset, no inferred table names. External FKs block reset safely.
    await client.query(
      `TRUNCATE TABLE ${managedTables.map((name) => 'gradstudio.' + name).join(', ')} RESTRICT`,
    );
    await insertFixtures(client, catalog, bytes.length);
    const check = (
      await client.query(`SELECT
      (SELECT count(*) FROM gradstudio.users)=8
      AND (SELECT count(*) FROM gradstudio.bookings)=3
      AND NOT EXISTS (SELECT 1 FROM gradstudio.bookings WHERE id='GS-1024')
      AND (SELECT count(*) FROM gradstudio.staff_tasks)=9
      AND (SELECT count(*) FROM gradstudio.preview_photos)=3
      AND (SELECT count(*) FROM gradstudio.payment_evidence)=4
      AND (SELECT count(*) FROM gradstudio.photo_selections)=1 AS valid`)
    ).rows[0].valid;
    if (!check) throw new Error('Seed invariant failed');
    for (const photo of (
      await client.query('SELECT id,byte_size FROM gradstudio.preview_photos')
    ).rows) {
      if (
        (await readFile(join(storage.staged, photo.id + '.png'))).length !==
        photo.byte_size
      )
        throw new Error('Seed image metadata mismatch');
    }
    if (storage.hadOriginal) {
      await rename(storage.managed, storage.backup);
      storage.backedUp = true;
    }
    await rename(storage.staged, storage.managed);
    storage.promoted = true;
    await client.query('COMMIT');
    transaction = false;
    committed = true;
    return {
      database: target.database,
      tables: managedTables.length,
      accounts: 8,
      bookings: 3,
      previews: 3,
    };
  } catch (error) {
    if (transaction) await client.query('ROLLBACK').catch(() => {});
    if (storage && !committed) {
      try {
        if (storage.promoted)
          await rm(storage.managed, { recursive: true, force: true });
        if (storage.backedUp) await rename(storage.backup, storage.managed);
      } catch {
        preserveScratch = true;
        throw new Error(
          'Storage recovery failed; seed scratch retained for manual recovery',
        );
      }
    }
    throw error;
  } finally {
    // A leftover scratch directory after a process crash is retained for manual recovery; never scan/delete unrelated paths.
    try {
      if (storage && !preserveScratch)
        await rm(storage.scratch, { recursive: true, force: true });
    } finally {
      try {
        if (locked)
          await client.query('SELECT pg_advisory_unlock($1)', [lockKey]);
      } finally {
        await client.end();
      }
    }
  }
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  try {
    const config = loadSeedConfig();
    const result = await seedDatabase({
      ...config,
      onTarget: (target) =>
        console.log(
          'Seed target verified (no credentials): ' + JSON.stringify(target),
        ),
    });
    console.log('GradStudio seed restored: ' + JSON.stringify(result));
  } catch (error) {
    // PG/network/filesystem messages can contain connection values or paths. Do not print the raw error.
    const reason =
      error.name === 'Error' && !error.code
        ? error.message
        : 'Check database access, migration version, seed assets and owned upload storage';
    console.error(
      'GradStudio seed failed; no success claimed. ' +
        reason +
        '. Error code: ' +
        (error.code || 'SEED_ERROR'),
    );
    process.exitCode = 1;
  }
}
