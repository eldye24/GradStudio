import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  mkdtemp,
  readFile,
  readdir,
  rm,
  writeFile,
  mkdir,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import pg from 'pg';
import bcrypt from 'bcryptjs';
import { readEnvironment } from '../src/config/env.js';

const tables = [
  'users',
  'services',
  'packages',
  'gallery_items',
  'reviews',
  'resources',
  'studio_settings',
  'conversations',
  'messages',
  'schedule_proposals',
  'bookings',
  'resource_intervals',
  'staff_tasks',
  'preview_photos',
  'photo_selections',
  'payment_sessions',
  'payment_evidence',
  'reminders',
  'reminder_attempts',
  'id_counters',
];
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');

test(
  'database schema and deterministic seed integration',
  { timeout: 60000 },
  async (t) => {
    const external = readEnvironment({ envFile: false });
    const url = new URL(readEnvironment().DATABASE_URL);
    if (!external.DATABASE_URL) url.pathname += '_test';
    const client = new pg.Client({
      connectionString: url.href,
      connectionTimeoutMillis: 3000,
    });
    const folder = await mkdtemp(join(tmpdir(), 'gradstudio-seed-'));
    await client.connect();
    try {
      const target = (
        await client.query(
          "SELECT current_database() AS name, current_setting('server_version_num')::integer AS version",
        )
      ).rows[0];
      assert.equal(target.name, decodeURIComponent(url.pathname.slice(1)));
      assert.ok(target.version >= 170000 && target.version < 180000);
      t.diagnostic(
        `Dedicated test target: ${url.hostname}:${url.port || '5432'}/${target.name}`,
      );
      // Remove only the enumerated application tables, without CASCADE. External dependencies must block reset.
      await client.query(
        `DROP TABLE IF EXISTS ${[...tables, 'schema_migrations'].map((name) => `gradstudio.${name}`).join(', ')} RESTRICT`,
      );
      await client.query(
        'DROP DOMAIN IF EXISTS gradstudio.minute_time RESTRICT',
      );
      await client.query('DROP SCHEMA IF EXISTS gradstudio RESTRICT');
      const { seedDatabase } = await import('../src/db/seed.js');
      const options = { databaseUrl: url.href, uploadDir: folder };
      await writeFile(join(folder, 'unrelated.txt'), 'keep me');

      await t.test(
        'creates all application tables from an empty application schema',
        async () => {
          const targets = [];
          await seedDatabase({
            ...options,
            onTarget: (value) => targets.push(value),
          });
          assert.equal(targets.length, 1);
          assert.equal(targets[0].database, target.name);
          assert.equal(targets[0].username, undefined);
          const actual = (
            await client.query(
              "SELECT tablename FROM pg_tables WHERE schemaname='gradstudio'",
            )
          ).rows
            .map((r) => r.tablename)
            .sort();
          assert.deepEqual(actual, [...tables, 'schema_migrations'].sort());
        },
      );

      await t.test(
        'fixtures match independent contract examples and passwords are bcrypt hashes',
        async () => {
          const users = (
            await client.query('SELECT * FROM gradstudio.users ORDER BY id')
          ).rows;
          assert.equal(users.length, 8);
          for (const user of users) {
            assert.match(user.password_hash, /^\$2[aby]\$10\$/);
            assert.equal(
              await bcrypt.compare('password123', user.password_hash),
              true,
            );
            assert.equal(
              await bcrypt.compare('incorrect123', user.password_hash),
              false,
            );
          }
          assert.equal(users.find((u) => u.id === 'usr_thao').role, 'Admin');
          assert.equal(
            users.find((u) => u.id === 'usr_superadmin').role,
            'Superadmin',
          );
          assert.equal(
            (
              await client.query(
                "SELECT count(*)::integer AS n FROM gradstudio.conversations WHERE customer_id='usr_customer2'",
              )
            ).rows[0].n,
            1,
          );
          for (const [table, id] of [
            ['conversations', 'conv_1024'],
            ['schedule_proposals', 'prop_1024_1'],
            ['bookings', 'GS-1024'],
            ['users', 'usr_admin_02'],
          ]) {
            assert.equal(
              (
                await client.query(
                  `SELECT count(*)::integer AS n FROM gradstudio.${table} WHERE id=$1`,
                  [id],
                )
              ).rows[0].n,
              0,
            );
          }
          const booking = (
            await client.query(
              "SELECT * FROM gradstudio.bookings WHERE id='GS-1027'",
            )
          ).rows[0];
          assert.equal(booking.status, 'Đã đặt lịch');
          assert.deepEqual(
            [
              booking.total_amount,
              booking.deposit_amount,
              booking.remaining_amount,
            ],
            ['1800000', '540000', '1260000'],
          );
          assert.equal(booking.photographer_id, 'usr_tuan');
          assert.equal(booking.retoucher_id, 'usr_tuan');
          assert.equal(
            (
              await client.query(
                "SELECT count(*)::integer AS n FROM gradstudio.staff_tasks WHERE booking_id='GS-1027'",
              )
            ).rows[0].n,
            3,
          );
          const editing = (
            await client.query(
              "SELECT task_date::text, start_time,end_time,location,status FROM gradstudio.staff_tasks WHERE id='task_1027_edit'",
            )
          ).rows[0];
          assert.deepEqual(editing, {
            task_date: '2026-10-25',
            start_time: null,
            end_time: null,
            location: null,
            status: 'Chưa bắt đầu',
          });
          const reminder = (
            await client.query(
              "SELECT * FROM gradstudio.reminders WHERE id='rem_1027_1'",
            )
          ).rows[0];
          assert.equal(
            reminder.scheduled_send_at.toISOString(),
            '2026-10-24T02:00:00.000Z',
          );
          assert.equal(reminder.is_current, true);
          assert.equal(reminder.email_status, 'Chưa gửi');
          assert.equal(reminder.sent_at, null);
          assert.equal(
            (
              await client.query(
                "SELECT count(*)::integer AS n FROM gradstudio.reminders WHERE is_current AND email_status IN ('Chưa gửi','Gửi lỗi')",
              )
            ).rows[0].n,
            1,
          );
          assert.equal(
            (
              await client.query(
                'SELECT count(*)::integer AS n FROM gradstudio.payment_sessions',
              )
            ).rows[0].n,
            0,
          );
          const paid = (
            await client.query(
              'SELECT booking_id,phase,source,session_id,provider_transaction_no,applied_amount FROM gradstudio.payment_evidence ORDER BY booking_id,phase',
            )
          ).rows;
          assert.equal(paid.length, 4);
          assert.ok(
            paid.every(
              (e) =>
                e.source === 'historical_seed' &&
                e.session_id === null &&
                e.provider_transaction_no === null,
            ),
          );
          assert.equal(
            paid.filter((e) => e.booking_id === 'GS-1025').length,
            2,
          );
          const review = (
            await client.query(
              'SELECT count(*)::integer AS n, round(avg(rating),1)::text AS average FROM gradstudio.reviews',
            )
          ).rows[0];
          assert.deepEqual(review, { n: 48, average: '4.9' });
          const afternoon = await client.query(
            "SELECT id FROM gradstudio.resource_intervals WHERE busy_date='2026-10-24' AND ((resource_id='usr_mai' AND start_time < '14:00' AND end_time > '13:00') OR (resource_id IN ('usr_tuan','room_b') AND start_time < '16:00' AND end_time > '14:00'))",
          );
          assert.equal(afternoon.rowCount, 0);
          const busy = (
            await client.query(
              "SELECT start_time::text,end_time::text FROM gradstudio.resource_intervals WHERE resource_id='usr_mai' AND busy_date='2026-10-24'",
            )
          ).rows;
          assert.deepEqual(busy, [
            { start_time: '08:00:00', end_time: '12:00:00' },
          ]);
          const photos = (
            await client.query(
              'SELECT storage_key FROM gradstudio.preview_photos',
            )
          ).rows;
          assert.equal(photos.length, 3);
          const fixtureBytes = await readFile(
            new URL('../db/fixtures/preview-sample.png', import.meta.url),
          );
          for (const photo of photos)
            assert.deepEqual(
              await readFile(join(folder, photo.storage_key)),
              fixtureBytes,
            );
          assert.equal(
            (await client.query('SELECT * FROM gradstudio.photo_selections'))
              .rowCount,
            1,
          );
          assert.equal(
            (
              await client.query(
                "SELECT next_value FROM gradstudio.id_counters WHERE namespace='booking'",
              )
            ).rows[0].next_value,
            '1024',
          );
        },
      );

      await t.test(
        'rejects broken relationships, nullable CHECK bypasses, duplicate payments and invalid metadata',
        async () => {
          const reject = async (sql, code) => {
            await client.query('BEGIN');
            try {
              await assert.rejects(
                client.query(sql),
                (error) => error.code === code,
              );
            } finally {
              await client.query('ROLLBACK');
            }
          };
          await reject(
            "UPDATE gradstudio.users SET email='LINH@GRADSTUDIO.TEST' WHERE id='usr_customer2'",
            '23505',
          );
          await reject(
            "UPDATE gradstudio.bookings SET proposal_id='prop_1022_1' WHERE id='GS-1027'",
            '23503',
          );
          await reject(
            "UPDATE gradstudio.messages SET proposal_id='prop_1022_1', message_type='schedule_proposal', inquiry_snapshot=NULL WHERE id='msg_1027_proposal'",
            '23503',
          );
          await reject(
            "UPDATE gradstudio.bookings SET makeup_start=NULL WHERE id='GS-1027'",
            '23514',
          );
          await reject(
            "UPDATE gradstudio.bookings SET total_amount=1 WHERE id='GS-1027'",
            '23514',
          );
          await reject(
            "UPDATE gradstudio.staff_tasks SET start_time='10:00' WHERE id='task_1027_edit'",
            '23514',
          );
          await reject(
            "INSERT INTO gradstudio.photo_selections VALUES ('GS-1023','prv_1025_01',1)",
            '23503',
          );
          await reject(
            "UPDATE gradstudio.preview_photos SET byte_size=5242881 WHERE id='prv_01'",
            '23514',
          );
          await reject(
            "UPDATE gradstudio.studio_settings SET weekday_open='08:00:01'",
            '23514',
          );
          await reject(
            "UPDATE gradstudio.studio_settings SET weekend_close='24:00'",
            '23514',
          );
          await reject(
            "UPDATE gradstudio.payment_evidence SET applied_amount=NULL WHERE id='hist_1027_deposit'",
            '23514',
          );
          await reject(
            "INSERT INTO gradstudio.payment_evidence(id,booking_id,phase,source,evidence_kind,applied_to_booking,applied_amount,recorded_at) VALUES ('duplicate','GS-1027','deposit','historical_seed','capture',true,540000,'2026-10-20T00:00:00Z')",
            '23505',
          );
          await reject(
            "DELETE FROM gradstudio.users WHERE id='usr_linh'",
            '23503',
          );
        },
      );

      await t.test(
        'repeated seed removes application mutations and restores identical rows and bytes without deleting unrelated data',
        async () => {
          const snapshot = async () => {
            const result = {};
            for (const name of [...tables, 'schema_migrations'])
              result[name] = (
                await client.query(
                  `SELECT to_jsonb(t) AS row FROM gradstudio.${name} t ORDER BY to_jsonb(t)::text`,
                )
              ).rows;
            const photos = (
              await client.query(
                'SELECT storage_key FROM gradstudio.preview_photos ORDER BY id',
              )
            ).rows;
            result.bytes = await Promise.all(
              photos.map(async (p) =>
                hash(await readFile(join(folder, p.storage_key))),
              ),
            );
            return result;
          };
          const first = await snapshot();
          await client.query(
            "CREATE TABLE public.gradstudio_seed_test_sentinel (value text); INSERT INTO public.gradstudio_seed_test_sentinel VALUES ('unrelated')",
          );
          try {
            await client.query(
              "UPDATE gradstudio.users SET active=false WHERE id='usr_thao'; UPDATE gradstudio.id_counters SET next_value=9000; UPDATE gradstudio.reminders SET email_status='Gửi lỗi' WHERE id='rem_1027_1'",
            );
            await writeFile(
              join(folder, 'gradstudio-managed', 'extra-upload.png'),
              'runtime bytes',
            );
            await seedDatabase(options);
            assert.deepEqual(await snapshot(), first);
            assert.equal(
              await readFile(join(folder, 'unrelated.txt'), 'utf8'),
              'keep me',
            );
            assert.equal(
              (
                await client.query(
                  'SELECT value FROM public.gradstudio_seed_test_sentinel',
                )
              ).rows[0].value,
              'unrelated',
            );
            assert.equal(
              (await readdir(join(folder, 'gradstudio-managed'))).includes(
                'extra-upload.png',
              ),
              false,
            );
            await seedDatabase(options);
            assert.deepEqual(await snapshot(), first);
          } finally {
            await client.query(
              'DROP TABLE public.gradstudio_seed_test_sentinel',
            );
          }
        },
      );

      await t.test(
        'unsafe existing storage and missing assets fail before replacing database state',
        async () => {
          const unsafe = join(folder, 'unsafe');
          await mkdir(join(unsafe, 'gradstudio-managed'), { recursive: true });
          await writeFile(
            join(unsafe, 'gradstudio-managed', 'mine.txt'),
            'do not delete',
          );
          await client.query(
            "UPDATE gradstudio.users SET active=false WHERE id='usr_thao'",
          );
          await assert.rejects(
            seedDatabase({ ...options, uploadDir: unsafe }),
            /owned|marker/i,
          );
          assert.equal(
            await readFile(
              join(unsafe, 'gradstudio-managed', 'mine.txt'),
              'utf8',
            ),
            'do not delete',
          );
          await assert.rejects(
            seedDatabase({
              ...options,
              assetRoot: join(folder, 'missing-assets'),
            }),
            /asset|ENOENT/i,
          );
          assert.equal(
            (
              await client.query(
                "SELECT active FROM gradstudio.users WHERE id='usr_thao'",
              )
            ).rows[0].active,
            false,
          );
          await seedDatabase(options);
        },
      );

      await t.test(
        'external foreign keys stop reset atomically instead of cascading into unrelated tables',
        async () => {
          await client.query(
            "CREATE TABLE public.gradstudio_seed_fk_sentinel (user_id text REFERENCES gradstudio.users(id)); INSERT INTO public.gradstudio_seed_fk_sentinel VALUES ('usr_linh')",
          );
          await client.query(
            "UPDATE gradstudio.users SET active=false WHERE id='usr_thao'",
          );
          const before = await readFile(
            join(folder, 'gradstudio-managed', 'prv_01.png'),
          );
          try {
            await assert.rejects(
              seedDatabase(options),
              (error) => error.code === '0A000',
            );
            assert.equal(
              (
                await client.query(
                  'SELECT count(*)::integer AS n FROM public.gradstudio_seed_fk_sentinel',
                )
              ).rows[0].n,
              1,
            );
            assert.equal(
              (
                await client.query(
                  "SELECT active FROM gradstudio.users WHERE id='usr_thao'",
                )
              ).rows[0].active,
              false,
            );
            assert.deepEqual(
              await readFile(join(folder, 'gradstudio-managed', 'prv_01.png')),
              before,
            );
          } finally {
            await client.query('DROP TABLE public.gradstudio_seed_fk_sentinel');
          }
          await seedDatabase(options);
        },
      );

      await t.test(
        'payment session binding and database uniqueness preserve nonterminal evidence without double application',
        async () => {
          await client.query('BEGIN');
          try {
            const session = (id, booking, phase) =>
              client.query(
                `INSERT INTO gradstudio.payment_sessions
          (id,booking_id,phase,provider_txn_ref,merchant_code,expected_amount,order_info,return_url,checkout_url,request_ip,created_at,expires_at)
          VALUES ($1::text,$2,$3,$1::text,'TEST0001',540000,'GradStudio deposit','/booking/result','https://sandbox.vnpayment.vn/paymentv2/vpcpay.html','127.0.0.1','2026-12-13T01:00:00Z','2026-12-13T01:15:00Z')`,
                [id, booking, phase],
              );
            await session('testsession1', 'GS-1027', 'deposit');
            await session('testsession2', 'GS-1023', 'final');
            const evidence = (id, sessionId, booking, phase, kind) =>
              client.query(
                `INSERT INTO gradstudio.payment_evidence
          (id,session_id,booking_id,phase,source,evidence_kind,canonical_result_hash,verified_fields,actual_wire_amount,merchant_code,provider_transaction_no,response_code,transaction_status,recorded_at)
          VALUES ($1,$2,$3,$4,'verified_return',$5,$1,'{}',54000000,'TEST0001','123456','00','01','2026-12-13T01:01:00Z')`,
                [id, sessionId, booking, phase, kind],
              );
            const rejectsSavepoint = async (fn, code) => {
              await client.query('SAVEPOINT refusal');
              await assert.rejects(fn(), (error) => error.code === code);
              await client.query('ROLLBACK TO SAVEPOINT refusal');
            };
            await rejectsSavepoint(
              () => session('testsession3', 'GS-1027', 'final'),
              '23505',
            );
            await rejectsSavepoint(
              () =>
                evidence(
                  'wrongbinding',
                  'testsession1',
                  'GS-1023',
                  'final',
                  'incomplete',
                ),
              '23503',
            );
            await evidence(
              'incomplete1',
              'testsession1',
              'GS-1027',
              'deposit',
              'incomplete',
            );
            await evidence(
              'capture1',
              'testsession1',
              'GS-1027',
              'deposit',
              'capture',
            );
            await rejectsSavepoint(
              () =>
                evidence(
                  'capture2',
                  'testsession2',
                  'GS-1023',
                  'final',
                  'capture',
                ),
              '23505',
            );
            assert.equal(
              (
                await client.query(
                  "SELECT count(*)::integer AS n FROM gradstudio.payment_evidence WHERE session_id='testsession1'",
                )
              ).rows[0].n,
              2,
            );
          } finally {
            await client.query('ROLLBACK');
          }
        },
      );
    } finally {
      await client.end();
      await rm(folder, { recursive: true, force: true });
    }
  },
);
