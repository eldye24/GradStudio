import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { createPool } from '../src/db/pool.js';
import { seedDatabase } from '../src/db/seed.js';
import { resolveTestDatabaseUrl } from '../test-support/database-url.js';

test(
  'R6 S1 S4 staff tasks on isolated PostgreSQL',
  { timeout: 120000 },
  async (t) => {
    const folder = await mkdtemp(join(tmpdir(), 'g8-tasks-'));
    const databaseUrl = resolveTestDatabaseUrl().href;
    const pool = createPool({ databaseUrl });
    const config = {
      jwtSecret: randomBytes(32).toString('hex'),
      appNow: '2026-10-23T14:00:00+07:00',
      uploadDir: folder,
    };
    const app = createApp({ pool, config }),
      tokens = {};
    const call = (method, path, body, name = 'tuan') => {
      const r = request(app)[method]('/api/staff/tasks' + path);
      if (name !== null)
        r.set('Authorization', 'Bearer ' + (tokens[name] ?? name));
      return body === undefined ? r : r.send(body);
    };
    const patch = (id, status, name) =>
      call('patch', '/' + id, { status }, name);
    try {
      await seedDatabase({ databaseUrl, uploadDir: folder });
      for (const name of [
        'tuan',
        'mai',
        'staff3',
        'linh',
        'thao',
        'superadmin',
      ])
        tokens[name] = (
          await request(app)
            .post('/api/auth/login')
            .send({ email: name + '@gradstudio.test', password: 'password123' })
            .expect(200)
        ).body.token;
      t.beforeEach(() => seedDatabase({ databaseUrl, uploadDir: folder }));
      await t.test(
        'R6 S4 list includes locked editing with exact dates, nulls and assignee scope',
        async () => {
          const { tasks } = (await call('get', '?date=2026-10-25').expect(200))
            .body;
          assert.equal(tasks.length, 2);
          const edit = tasks.find((x) => x.taskType === 'editing');
          assert.equal(edit.date, '2026-10-25');
          assert.equal(edit.isLocked, true);
          for (const key of ['startTime', 'endTime', 'location', 'statusNote'])
            assert.equal(edit[key], null);
          assert.equal(edit.isBookingCancelled, false);
          assert.ok(edit.lockReason);
          assert.deepEqual(
            (await call('get', '', undefined, 'staff3').expect(200)).body.tasks,
            [],
          );
          for (const name of ['linh', 'thao', 'superadmin'])
            await call('get', '', undefined, name).expect(403);
        },
      );
      await t.test(
        'S1 S4 invalid filters, paths, bodies and authentication cannot mutate tasks',
        async () => {
          await patch('task_1027_shoot', 'Đang làm').expect(200);
          for (const q of [
            'date=2026-02-30',
            'date=0000-01-01',
            'date=2026-10-25&date=2026-10-25',
            'date[x]=x',
            'status=x',
            'status=Hoàn thành&status=Đang làm',
            "date=' OR 1=1--",
          ])
            await call('get', '?' + q).expect(400);
          for (const name of [
            null,
            'broken',
            jwt.sign({ sub: 'usr_tuan', role: 'Staff' }, config.jwtSecret, {
              expiresIn: -1,
            }),
          ])
            await call('get', '', undefined, name).expect(401);
          await pool.query(
            "UPDATE gradstudio.users SET active=false WHERE id='usr_tuan'",
          );
          await call('get', '').expect(401);
          await pool.query(
            "UPDATE gradstudio.users SET active=true WHERE id='usr_tuan'",
          );
          for (const body of [null, [], {}, { status: 'invalid' }])
            await call('patch', '/task_1027_shoot', body).expect(400);
          await patch('%00', 'Đang làm').expect(400);
          await patch('%E0%A4', 'Đang làm').expect(400);
          await patch('absent', 'Đang làm').expect(404);
          await patch('task_1027_shoot', 'Đang làm', 'staff3').expect(403);
          for (const name of ['linh', 'thao', 'superadmin'])
            await patch('task_1027_shoot', 'Đang làm', name).expect(403);
        },
      );
      await t.test(
        'R6 S4 forward/backward changes, protected identities and booking stays confirmed',
        async () => {
          for (const status of [
            'Hoàn thành',
            'Chưa bắt đầu',
            'Đang làm',
            'Hoàn thành',
          ]) {
            const r = await call('patch', '/task_1027_shoot', {
              status,
              bookingId: 'GS-1025',
              assignee: 'usr_staff3',
              owner: 'usr_staff3',
            }).expect(200);
            assert.equal(r.body.task.status, status);
            assert.equal(r.body.task.bookingId, 'GS-1027');
          }
          assert.equal(
            (
              await pool.query(
                "SELECT status FROM gradstudio.bookings WHERE id='GS-1027'",
              )
            ).rows[0].status,
            'Đã đặt lịch',
          );
        },
      );
      await t.test(
        'R6 each permanent task lock and editing prerequisites',
        async () => {
          await patch('task_1027_edit', 'Đang làm').expect(409);
          for (const [id, name] of [
            ['task_1025_shoot', 'tuan'],
            ['task_1025_makeup', 'mai'],
          ])
            assert.equal(
              (await patch(id, 'Đang làm', name).expect(409)).body.error.code,
              'TASK_LOCKED',
            );
          await patch('task_1025_edit', 'Đang làm').expect(200);
          await pool.query(
            "UPDATE gradstudio.bookings SET final_file_url='https://example.test/final' WHERE id='GS-1025'",
          );
          await patch('task_1025_edit', 'Đang làm').expect(409);
          await pool.query(
            "UPDATE gradstudio.bookings SET status='Đã hủy',cancel_reason='Test cancellation' WHERE id='GS-1027'",
          );
          await patch('task_1027_shoot', 'Đang làm').expect(409);
          const task = (await call('get', '?date=2026-10-25').expect(200)).body
            .tasks[0];
          assert.equal(task.isBookingCancelled, true);
          assert.equal(task.statusNote, 'Booking đã hủy');
        },
      );
      await t.test(
        'R6 pending final payment blocks both completed jobs only while unexpired',
        async () => {
          await pool.query(
            "UPDATE gradstudio.staff_tasks SET status='Hoàn thành' WHERE booking_id='GS-1023'",
          );
          await pool.query(`INSERT INTO gradstudio.payment_sessions(id,booking_id,phase,provider_txn_ref,merchant_code,expected_amount,order_info,return_url,checkout_url,request_ip,created_at,expires_at)
        VALUES('pending','GS-1023','final','testref','TEST1234',1260000,'test','/booking/GS-1023/payment-result','https://example.test','127.0.0.1',now(),now()+interval '15 minutes')`);
          for (const [id, name] of [
            ['task_1023_shoot', 'tuan'],
            ['task_1023_makeup', 'mai'],
          ]) {
            await patch(id, 'Hoàn thành', name).expect(200);
            const r = await patch(id, 'Đang làm', name).expect(409);
            assert.equal(r.body.error.code, 'PENDING_PAYMENT_BLOCK');
            assert.match(r.body.error.message, /\d{4}-.*Z/);
          }
          await pool.query(
            "UPDATE gradstudio.payment_sessions SET created_at=now()-interval '16 minutes',expires_at=now()-interval '1 minute' WHERE id='pending'",
          );
          await patch('task_1023_shoot', 'Đang làm').expect(200);
          await pool.query(
            "UPDATE gradstudio.payment_sessions SET status='Thất bại' WHERE id='pending'",
          );
          await patch('task_1023_makeup', 'Đang làm', 'mai').expect(200);
        },
      );
    } finally {
      await pool.end();
      await rm(folder, { recursive: true, force: true });
    }
  },
);
