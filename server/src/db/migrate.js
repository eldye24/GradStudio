import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const migrationFile = new URL('../../db/migrations/001_initial.sql', import.meta.url);

export async function migrate(client) {
  const existing = (await client.query("SELECT to_regnamespace('gradstudio') IS NOT NULL AS present, to_regclass('gradstudio.schema_migrations') IS NOT NULL AS tracked")).rows[0];
  if (existing.present && !existing.tracked) {
    const objects = await client.query("SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='gradstudio' UNION ALL SELECT 1 FROM pg_type t JOIN pg_namespace n ON n.oid=t.typnamespace WHERE n.nspname='gradstudio'");
    if (objects.rowCount) throw new Error('Refusing to adopt an untracked nonempty gradstudio schema');
  }
  await client.query('CREATE SCHEMA IF NOT EXISTS gradstudio');
  await client.query('CREATE TABLE IF NOT EXISTS gradstudio.schema_migrations (version text PRIMARY KEY, checksum text NOT NULL)');
  const sql = await readFile(migrationFile, 'utf8');
  // Ignore checkout line-ending differences on Windows; all other migration edits are detected.
  const checksum = createHash('sha256').update(sql.replaceAll('\r\n','\n')).digest('hex');
  const versions = (await client.query('SELECT version,checksum FROM gradstudio.schema_migrations')).rows;
  if (versions.some(v => v.version!=='001_initial')) throw new Error('Unknown migration version; refusing seed');
  if (versions.length) {
    if (versions[0].checksum!==checksum) throw new Error('Applied migration checksum differs; add a new migration instead of editing history');
    return;
  }
  await client.query(sql);
  await client.query('INSERT INTO gradstudio.schema_migrations(version,checksum) VALUES ($1,$2)', ['001_initial',checksum]);
}
