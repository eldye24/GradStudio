import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const migrationVersions = [
  '001_initial',
  '002_package_extras',
  '003_final_archive',
];

export async function migrate(client) {
  const existing = (
    await client.query(
      "SELECT to_regnamespace('gradstudio') IS NOT NULL AS present, to_regclass('gradstudio.schema_migrations') IS NOT NULL AS tracked",
    )
  ).rows[0];
  if (existing.present && !existing.tracked) {
    const objects = await client.query(
      "SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='gradstudio' UNION ALL SELECT 1 FROM pg_type t JOIN pg_namespace n ON n.oid=t.typnamespace WHERE n.nspname='gradstudio'",
    );
    if (objects.rowCount)
      throw new Error(
        'Refusing to adopt an untracked nonempty gradstudio schema',
      );
  }
  await client.query('CREATE SCHEMA IF NOT EXISTS gradstudio');
  await client.query(
    'CREATE TABLE IF NOT EXISTS gradstudio.schema_migrations (version text PRIMARY KEY, checksum text NOT NULL)',
  );
  const migrations = await Promise.all(
    migrationVersions.map(async (version) => {
      const sql = await readFile(
        new URL(`../../db/migrations/${version}.sql`, import.meta.url),
        'utf8',
      );
      // Preserve the historical checksum algorithm, including normalized Windows line endings.
      return {
        version,
        sql,
        checksum: createHash('sha256')
          .update(sql.replaceAll('\r\n', '\n'))
          .digest('hex'),
      };
    }),
  );
  const versions = (
    await client.query(
      'SELECT version,checksum FROM gradstudio.schema_migrations',
    )
  ).rows;
  if (versions.some((v) => !migrationVersions.includes(v.version)))
    throw new Error('Unknown migration version; refusing seed');
  const applied = new Map(versions.map((row) => [row.version, row.checksum]));
  // Validate the entire applied history before executing any pending migration.
  for (const [index, migration] of migrations.entries()) {
    if (!applied.has(migration.version)) continue;
    if (applied.get(migration.version) !== migration.checksum)
      throw new Error(
        'Applied migration checksum differs; add a new migration instead of editing history',
      );
    if (
      migrations
        .slice(0, index)
        .some((previous) => !applied.has(previous.version))
    )
      throw new Error('Migration history has a gap; refusing seed');
  }
  for (const migration of migrations) {
    if (applied.has(migration.version)) continue;
    await client.query(migration.sql);
    await client.query(
      'INSERT INTO gradstudio.schema_migrations(version,checksum) VALUES ($1,$2)',
      [migration.version, migration.checksum],
    );
  }
}
