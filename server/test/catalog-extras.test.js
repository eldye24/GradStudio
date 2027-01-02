import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { resolveTestDatabaseUrl } from '../test-support/database-url.js';
import { createPool } from '../src/db/pool.js';
import { migrate } from '../src/db/migrate.js';
import { seedDatabase } from '../src/db/seed.js';
import { managedTables } from '../src/db/fixtures.js';
import { createApp } from '../src/app.js';

const extras = [
  {
    code: 'makeup',
    label: 'Trang điểm chuyên nghiệp',
    requiresStaffRole: 'makeup',
  },
  {
    code: 'costume',
    label: 'Thuê lễ phục tốt nghiệp',
    requiresStaffRole: null,
  },
];
const initialSQL = await readFile(
  new URL('../db/migrations/001_initial.sql', import.meta.url),
  'utf8',
);
const checksum = (sql) =>
  createHash('sha256').update(sql.replaceAll('\r\n', '\n')).digest('hex');

test(
  'catalog extras PostgreSQL migration, persistence and deterministic seed',
  { timeout: 60000 },
  async (t) => {
    const url = resolveTestDatabaseUrl();
    const pool = createPool({ databaseUrl: url.href });
    pool.options.max = 1;
    const folder = await mkdtemp(join(tmpdir(), 'gradstudio-extras-'));
    const resetSchema = async (client) => {
      // Test database only, inside a rollback-only transaction; never CASCADE.
      await client.query(
        `DROP TABLE IF EXISTS ${[...managedTables, 'schema_migrations'].map((name) => `gradstudio.${name}`).join(', ')} RESTRICT`,
      );
      await client.query(
        'DROP DOMAIN IF EXISTS gradstudio.minute_time RESTRICT',
      );
      await client.query('DROP SCHEMA IF EXISTS gradstudio RESTRICT');
    };
    const insertPackage = async (client) => {
      await client.query(
        "INSERT INTO gradstudio.services VALUES ('srv_upgrade','Upgrade','Existing data',101,'per_booking',0)",
      );
      await client.query(`INSERT INTO gradstudio.packages
      (id,service_id,name,duration_minutes,edited_photo_limit,price)
      VALUES ('pkg_upgrade','srv_upgrade','Existing package',60,10,101)`);
    };
    const versions = async (client) =>
      (
        await client.query(
          'SELECT version,checksum FROM gradstudio.schema_migrations ORDER BY version',
        )
      ).rows;
    const packageExtras = async (client) =>
      (
        await client.query(
          'SELECT available_extras FROM gradstudio.packages WHERE id=$1',
          ['pkg_upgrade'],
        )
      ).rows[0].available_extras;
    try {
      const target = (await pool.query('SELECT current_database() AS name'))
        .rows[0].name;
      assert.equal(target, decodeURIComponent(url.pathname.slice(1)));
      t.diagnostic(
        `Dedicated extras test target: ${url.hostname}:${url.port || '5432'}/${target}`,
      );

      await t.test(
        'new migration creates persistent per-package extras on an empty application schema',
        async () => {
          const client = await pool.connect();
          await client.query('BEGIN');
          try {
            await resetSchema(client);
            await migrate(client);
            await insertPackage(client);
            assert.deepEqual(await packageExtras(client), extras);
            const applied = await versions(client);
            assert.deepEqual(
              applied.map((row) => row.version),
              ['001_initial', '002_package_extras', '003_final_archive'],
            );
            assert.equal(applied[0].checksum, checksum(initialSQL));
            assert.equal(
              applied[1].checksum,
              checksum(
                await readFile(
                  new URL(
                    '../db/migrations/002_package_extras.sql',
                    import.meta.url,
                  ),
                  'utf8',
                ),
              ),
            );
            await migrate(client);
            assert.deepEqual(await versions(client), applied);
            for (const [value, code] of [
              [{}, '23514'],
              [null, '23502'],
            ]) {
              await client.query('SAVEPOINT invalid_extras');
              await assert.rejects(
                client.query(
                  'UPDATE gradstudio.packages SET available_extras=$1 WHERE id=$2',
                  [
                    value === null ? null : JSON.stringify(value),
                    'pkg_upgrade',
                  ],
                ),
                (error) => error.code === code,
              );
              await client.query('ROLLBACK TO SAVEPOINT invalid_extras');
            }
          } finally {
            try {
              await client.query('ROLLBACK');
            } finally {
              client.release();
            }
          }
        },
      );

      await t.test(
        'upgrades tracked 001 schema without resetting packages or changing historical checksum',
        async () => {
          const client = await pool.connect();
          await client.query('BEGIN');
          try {
            await resetSchema(client);
            await client.query('CREATE SCHEMA gradstudio');
            await client.query(
              'CREATE TABLE gradstudio.schema_migrations (version text PRIMARY KEY, checksum text NOT NULL)',
            );
            await client.query(initialSQL);
            await client.query(
              'INSERT INTO gradstudio.schema_migrations VALUES ($1,$2)',
              ['001_initial', checksum(initialSQL)],
            );
            await insertPackage(client);
            const before = (
              await client.query(
                'SELECT to_jsonb(p) AS row FROM gradstudio.packages p',
              )
            ).rows[0].row;
            await migrate(client);
            assert.deepEqual(await packageExtras(client), extras);
            assert.deepEqual(
              (
                await client.query(
                  "SELECT to_jsonb(p)-'available_extras' AS row FROM gradstudio.packages p",
                )
              ).rows[0].row,
              before,
            );
            const applied = await versions(client);
            assert.deepEqual(
              applied.map((row) => row.version),
              ['001_initial', '002_package_extras', '003_final_archive'],
            );
            assert.equal(applied[0].checksum, checksum(initialSQL));
            await migrate(client);
            assert.deepEqual(await versions(client), applied);
            await client.query(
              "UPDATE gradstudio.schema_migrations SET checksum='tampered' WHERE version='002_package_extras'",
            );
            await assert.rejects(migrate(client), /checksum differs/);
          } finally {
            try {
              await client.query('ROLLBACK');
            } finally {
              client.release();
            }
          }
        },
      );

      await t.test(
        'seed persists fixture extras, HTTP reads database changes and two reseeds restore identical state',
        async () => {
          const options = {
            databaseUrl: url.href,
            uploadDir: join(folder, 'uploads'),
          };
          await seedDatabase(options);
          const rows = (
            await pool.query(
              'SELECT id,available_extras FROM gradstudio.packages ORDER BY id',
            )
          ).rows;
          assert.equal(rows.length, 3);
          for (const row of rows)
            assert.deepEqual(row.available_extras, extras);
          const snapshot = async () => {
            const data = {};
            for (const name of [...managedTables, 'schema_migrations'])
              data[name] = (
                await pool.query(
                  `SELECT to_jsonb(t) AS row FROM gradstudio.${name} t ORDER BY to_jsonb(t)::text`,
                )
              ).rows;
            return data;
          };
          const before = await snapshot();
          const changed = [
            {
              ...extras[1],
              label: 'Database costume label',
              internalCost: 123,
            },
            extras[0],
          ];
          await pool.query(
            'UPDATE gradstudio.packages SET available_extras=$1 WHERE id=$2',
            [JSON.stringify(changed), rows[0].id],
          );
          const app = createApp({ pool });
          const response = await request(app)
            .get(`/api/catalog/packages/${encodeURIComponent(rows[0].id)}`)
            .expect(200);
          assert.deepEqual(response.body.package.availableExtras, [
            {
              code: 'costume',
              label: 'Database costume label',
              requiresStaffRole: null,
            },
            extras[0],
          ]);
          for (let run = 0; run < 2; run++) {
            await seedDatabase(options);
            assert.deepEqual(await snapshot(), before);
          }
          // A different fixture value must be persisted, rather than silently relying on a DDL default.
          const assets = join(folder, 'assets');
          await mkdir(assets);
          const catalog = JSON.parse(
            await readFile(
              new URL('../db/fixtures/catalog.json', import.meta.url),
              'utf8',
            ),
          );
          const fixturePackage = catalog.services[0].packages[0];
          fixturePackage.availableExtras[0].label = 'Fixture makeup label';
          await writeFile(
            join(assets, 'catalog.json'),
            JSON.stringify(catalog),
          );
          await writeFile(
            join(assets, 'preview-sample.png'),
            await readFile(
              new URL('../db/fixtures/preview-sample.png', import.meta.url),
            ),
          );
          try {
            await seedDatabase({ ...options, assetRoot: assets });
            const stored = (
              await pool.query(
                'SELECT available_extras FROM gradstudio.packages WHERE id=$1',
                [fixturePackage.id],
              )
            ).rows[0].available_extras;
            assert.deepEqual(stored, fixturePackage.availableExtras);
          } finally {
            await seedDatabase(options);
          }
        },
      );
    } finally {
      await pool.end();
      await rm(folder, { recursive: true, force: true });
    }
  },
);
