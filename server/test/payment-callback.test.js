import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { createHmac, randomBytes } from 'node:crypto';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { createPool } from '../src/db/pool.js';
import { migrate } from '../src/db/migrate.js';
import { insertFixtures, managedTables } from '../src/db/fixtures.js';
import { loadConfig } from '../src/config/env.js';
import { resolveTestDatabaseUrl } from '../test-support/database-url.js';

// Independent test oracle and local key: no production verifier/canonicalizer or sandbox claim.
const secret = 'callback local test key + % Việt';
const encode = (s) => encodeURIComponent(s).replaceAll('%20', '+');
function signed(fields) {
  const data = Object.keys(fields)
    .filter((k) => !['vnp_SecureHash', 'vnp_SecureHashType'].includes(k))
    .sort()
    .map((k) => encode(k) + '=' + encode(fields[k]))
    .join('&');
  return (
    data +
    '&vnp_SecureHash=' +
    createHmac('sha512', secret).update(data).digest('hex') +
    (fields.vnp_SecureHashType
      ? '&vnp_SecureHashType=' + fields.vnp_SecureHashType
      : '')
  );
}

test(
  'R4 R8 S1 S4 authenticated callback settlement on real PostgreSQL (local returns only)',
  { timeout: 120000 },
  async (t) => {
    const databaseUrl = resolveTestDatabaseUrl().href;
    const pool = createPool({ databaseUrl });
    const config = loadConfig({
      envFile: false,
      source: {
        DATABASE_URL: databaseUrl,
        JWT_SECRET: randomBytes(32).toString('hex'),
        APP_NOW: '2026-10-23T14:00:00+07:00',
        VNP_TMN_CODE: 'TEST1234',
        VNP_HASH_SECRET: secret,
        VNP_URL: 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html',
        VNP_RETURN_URL: 'http://localhost:4173/payment/vnpay-return',
      },
    });
    const app = createApp({ pool, config }),
      tokens = {};
    const api = (method, path, body, name = 'linh', target = app) => {
      const req = request(target)[method]('/api' + path);
      if (name !== null)
        req.set('Authorization', 'Bearer ' + (tokens[name] ?? name));
      return body === undefined ? req : req.send(body);
    };
    const callback = (raw, name = 'linh', target = app) =>
      api(
        'post',
        '/payments/callback',
        { vnpayReturnQuery: raw },
        name,
        target,
      );
    const checkout = async (id = 'GS-1024', phase = 'deposit') =>
      (
        await api('post', '/payments/checkout', {
          bookingId: id,
          phase,
        }).expect(201)
      ).body.session;
    const booking = async (id = 'GS-1024') =>
      (await api('get', '/bookings/' + id).expect(200)).body.booking;
    const fields = (s) => ({
      vnp_Amount: String(s.amount * 100),
      vnp_BankCode: 'NCB',
      vnp_OrderInfo: new URL(s.checkoutUrl).searchParams.get('vnp_OrderInfo'),
      vnp_ResponseCode: '00',
      vnp_TmnCode: 'TEST1234',
      vnp_TransactionNo: '123456789',
      vnp_TransactionStatus: '00',
      vnp_TxnRef: s.providerTxnRef,
    });
    const snapshot = async () => {
      const result = {};
      for (const table of managedTables)
        result[table] = (
          await pool.query(
            `SELECT to_jsonb(t) AS row FROM gradstudio.${table} t ORDER BY to_jsonb(t)::text`,
          )
        ).rows;
      return result;
    };
    const rows = async (table, id = 'GS-1024') =>
      (
        await pool.query(
          `SELECT * FROM gradstudio.${table} WHERE booking_id=$1 ORDER BY id`,
          [id],
        )
      ).rows;
    const effects = async (id = 'GS-1024') =>
      Promise.all(
        ['resource_intervals', 'staff_tasks', 'reminders'].map((n) =>
          rows(n, id),
        ),
      );
    const age = async (s) =>
      pool.query(
        "UPDATE gradstudio.payment_sessions SET created_at=date_trunc('second',clock_timestamp())-interval '16 minutes',expires_at=date_trunc('second',clock_timestamp())-interval '1 minute' WHERE id=$1",
        [s.sessionId],
      );
    const refuse = async (
      raw,
      status,
      code,
      { unchanged = true, name = 'linh' } = {},
    ) => {
      const before = await snapshot();
      const r = await callback(raw, name).expect(status);
      assert.equal(r.body.error.code, code);
      assert.deepEqual(Object.keys(r.body), ['error']);
      assert.deepEqual(Object.keys(r.body.error).sort(), [
        'code',
        'details',
        'message',
      ]);
      if (unchanged) assert.deepEqual(await snapshot(), before);
      return r;
    };
    const create = async (name = 'linh') => {
      // customer2 already owns an open unbooked seed thread; close it only in this
      // isolated fixture so the inquiry API creates a separate contention booking.
      if (name === 'customer2')
        await pool.query(
          "UPDATE gradstudio.conversations SET status='Hoàn thành' WHERE customer_id='usr_customer2'",
        );
      const c = (
        await api(
          'post',
          '/conversations',
          {
            packageId: 'pkg_grad_premium',
            serviceType: 'Tốt nghiệp cá nhân',
            preferredDate: '2026-10-24',
            preferredStartTime: '14:00',
            extras: ['makeup'],
            initialMessage: 'Đặt lịch chụp chiều.',
          },
          name,
        ).expect(201)
      ).body.conversation;
      const p = (
        await api(
          'post',
          `/conversations/${c.id}/proposals`,
          {
            shootDate: '2026-10-24',
            makeupSlot: {
              startTime: '13:00',
              endTime: '14:00',
              staffId: 'usr_mai',
            },
            shootSlot: {
              startTime: '14:00',
              endTime: '16:00',
              staffId: 'usr_tuan',
              roomId: 'room_b',
            },
          },
          'thao',
        ).expect(201)
      ).body.proposal;
      await api(
        'post',
        `/conversations/${c.id}/proposals/${p.id}/respond`,
        { decision: 'accepted' },
        name,
      ).expect(200);
      return (
        await api(
          'post',
          '/bookings',
          {
            conversationId: c.id,
            proposalId: p.id,
            packageId: 'pkg_grad_premium',
            staffAssignments: {
              makeupStaffId: 'usr_mai',
              photographerStaffId: 'usr_tuan',
              retoucherStaffId: 'usr_tuan',
            },
          },
          'thao',
        ).expect(201)
      ).body.booking;
    };
    const reset = async () => {
      const c = await pool.connect();
      try {
        await c.query('BEGIN');
        await migrate(c);
        await c.query(
          `TRUNCATE ${managedTables.map((n) => 'gradstudio.' + n).join(',')}`,
        );
        await insertFixtures(
          c,
          JSON.parse(
            await readFile(
              new URL('../db/fixtures/catalog.json', import.meta.url),
            ),
          ),
          100,
        );
        await c.query('COMMIT');
      } catch (e) {
        await c.query('ROLLBACK');
        throw e;
      } finally {
        c.release();
      }
    };
    try {
      await reset();
      for (const name of ['linh', 'customer2', 'thao', 'staff3', 'superadmin'])
        tokens[name] = (
          await api(
            'post',
            '/auth/login',
            { email: name + '@gradstudio.test', password: 'password123' },
            null,
          ).expect(200)
        ).body.token;
      t.beforeEach(async () => {
        await reset();
        await create();
      });
      await t.test(
        'R4 R8 valid deposit confirms exact segments, jobs and DB-configured earliest reminder; allowlisted response',
        async () => {
          await pool.query(
            'UPDATE gradstudio.studio_settings SET reminder_hours_before=48',
          );
          const s = await checkout(),
            start = Date.now(),
            r = (await callback(signed(fields(s))).expect(200)).body;
          assert.deepEqual(Object.keys(r).sort(), [
            'bookingStatus',
            'depositHeldReason',
            'redirectUrl',
            'session',
          ]);
          assert.deepEqual(
            Object.keys(r.session).sort(),
            [
              'sessionId',
              'bookingId',
              'phase',
              'amount',
              'status',
              'failureReason',
              'processedAt',
              'provider',
              'providerTxnRef',
              'providerTransactionNo',
              'providerResponseCode',
              'providerTransactionStatus',
              'reconciliationRequired',
              'reconciliationReason',
            ].sort(),
          );
          assert.equal(r.bookingStatus, 'Đã đặt lịch');
          assert.equal(r.session.status, 'Đã thanh toán');
          assert.equal(r.depositHeldReason, null);
          assert.equal(r.session.failureReason, null);
          assert.equal(r.session.reconciliationRequired, false);
          assert.equal(r.session.amount, 540000);
          assert.equal(
            r.redirectUrl,
            '/booking/GS-1024/payment-result?sessionId=' + s.sessionId,
          );
          assert.ok(Date.parse(r.session.processedAt) >= start);
          assert.ok(
            !(
              JSON.stringify(r).includes(secret) ||
              JSON.stringify(r).includes('vnp_SecureHash')
            ),
          );
          const b = await booking();
          assert.equal(b.paymentSummary.depositPaid, true);
          assert.equal(b.paymentSummary.lastPaymentError, null);
          const [slots, tasks, reminders] = await effects();
          assert.equal(slots.length, 3);
          assert.equal(tasks.length, 3);
          assert.equal(reminders.length, 1);
          assert.deepEqual(
            slots
              .map((x) => [x.resource_id, x.segment, x.start_time, x.end_time])
              .sort(),
            [
              ['usr_mai', 'makeup', '13:00:00', '14:00:00'],
              ['usr_tuan', 'shoot', '14:00:00', '16:00:00'],
              ['room_b', 'shoot', '14:00:00', '16:00:00'],
            ].sort(),
          );
          assert.deepEqual(
            tasks.map((x) => [x.task_type, x.assignee_id, x.status]).sort(),
            [
              ['makeup', 'usr_mai', 'Chưa bắt đầu'],
              ['photography', 'usr_tuan', 'Chưa bắt đầu'],
              ['editing', 'usr_tuan', 'Chưa bắt đầu'],
            ].sort(),
          );
          const edit = tasks.find((x) => x.task_type === 'editing');
          for (const k of ['start_time', 'end_time', 'location'])
            assert.equal(edit[k], null);
          assert.equal(
            edit.task_date.getTime(),
            tasks
              .find((x) => x.task_type === 'photography')
              .task_date.getTime(),
          );
          assert.equal(reminders[0].anchor_time, '13:00:00');
          assert.equal(
            reminders[0].scheduled_send_at.toISOString(),
            '2026-10-22T06:00:00.000Z',
          );
          assert.equal(
            reminders[0].created_at.toISOString(),
            '2026-10-23T07:00:00.000Z',
          );
          assert.equal(reminders[0].email_status, 'Chưa gửi');
          assert.equal(reminders[0].is_current, true);
          assert.match(reminders[0].content, /GS-1024/);
          assert.match(reminders[0].content, /Phòng B/);
          const e = await rows('payment_evidence');
          assert.equal(e.length, 1);
          assert.equal(e[0].applied_to_booking, true);
          assert.equal(e[0].applied_amount, '540000');
        },
      );
      await t.test(
        'R4 R8 replay after expiry, changed APP_NOW and app/pool recreation and concurrent identical requests applies once',
        async () => {
          const s = await checkout(),
            raw = signed(fields(s));
          const responses = await Promise.all([
            callback(raw).expect(200),
            callback(raw).expect(200),
          ]);
          assert.deepEqual(responses[0].body, responses[1].body);
          await age(s);
          const before = await snapshot();
          const other = createPool({ databaseUrl });
          try {
            assert.deepEqual(
              (
                await callback(
                  raw,
                  'linh',
                  createApp({
                    pool: other,
                    config: { ...config, appNow: '2100-01-01T00:00:00Z' },
                  }),
                ).expect(200)
              ).body,
              responses[0].body,
            );
          } finally {
            await other.end();
          }
          assert.deepEqual(await snapshot(), before);
          assert.equal((await rows('payment_evidence')).length, 1);
        },
      );
      await t.test(
        'R4 two owners contend concurrently; loser retains paid deposit without resources and cannot recharge',
        async () => {
          const b2 = await create('customer2'),
            a = await checkout(),
            b = (
              await api(
                'post',
                '/payments/checkout',
                { bookingId: b2.id, phase: 'deposit' },
                'customer2',
              ).expect(201)
            ).body.session;
          const rs = await Promise.all([
            callback(signed(fields(a))).expect(200),
            callback(
              signed({ ...fields(b), vnp_TransactionNo: '987654321' }),
              'customer2',
            ).expect(200),
          ]);
          assert.deepEqual(
            rs.map((r) => r.body.bookingStatus).sort(),
            ['Chờ cọc 30%', 'Đã đặt lịch'].sort(),
          );
          for (let i = 0; i < 2; i++) {
            const id = i ? b2.id : a.bookingId,
              name = i ? 'customer2' : 'linh',
              held = rs[i].body.bookingStatus === 'Chờ cọc 30%';
            assert.equal(
              rs[i].body.depositHeldReason,
              held ? 'schedule-taken-by-other-booking' : null,
            );
            assert.deepEqual(
              (await effects(id)).map((x) => x.length),
              held ? [0, 0, 0] : [3, 3, 1],
            );
            const detail = (
              await api('get', '/bookings/' + id, undefined, name).expect(200)
            ).body.booking;
            assert.equal(detail.paymentSummary.depositPaid, true);
            assert.equal(
              detail.paymentSummary.depositHeldReason,
              rs[i].body.depositHeldReason,
            );
            assert.equal(
              (
                await api(
                  'post',
                  '/payments/checkout',
                  { bookingId: id, phase: 'deposit' },
                  name,
                ).expect(409)
              ).body.error.code,
              'DUPLICATE_PAYMENT',
            );
          }
        },
      );
      await t.test(
        'R4 occupied after checkout retains applied deposit without assigning anything',
        async () => {
          const s = await checkout();
          await pool.query(
            "INSERT INTO gradstudio.resource_intervals(id,resource_id,interval_kind,busy_date,start_time,end_time,reason) VALUES('new_busy','usr_mai','preexisting','2026-10-24','13:00','14:00','taken')",
          );
          const r = await callback(signed(fields(s))).expect(200);
          assert.equal(
            r.body.depositHeldReason,
            'schedule-taken-by-other-booking',
          );
          assert.equal((await booking()).paymentSummary.depositPaid, true);
          assert.deepEqual(
            (await effects()).map((x) => x.length),
            [0, 0, 0],
          );
        },
      );
      await t.test(
        'R4 R8 settings changes do not retroactively invalidate the existing booking hours',
        async () => {
          const s = await checkout();
          // Controlled settings fixture: settings API is outside this task (contract 09).
          await pool.query(
            "UPDATE gradstudio.studio_settings SET weekend_open='17:00',weekend_close='20:00'",
          );
          const r = await callback(signed(fields(s))).expect(200);
          assert.equal(r.body.bookingStatus, 'Đã đặt lịch');
          assert.equal((await booking()).paymentSummary.depositPaid, true);
        },
      );
      await t.test(
        'R4 R8 resource check uses committed intervals after a demonstrated resource-lock wait',
        async () => {
          const s = await checkout(),
            blocker = await pool.connect();
          let pending;
          try {
            await blocker.query('BEGIN');
            await blocker.query(
              "SELECT id FROM gradstudio.resources WHERE id='room_b' FOR UPDATE",
            );
            pending = callback(signed(fields(s))).then((r) => r);
            const deadline = Date.now() + 4000;
            let waiting = false;
            while (Date.now() < deadline) {
              waiting = (
                await pool.query(
                  "SELECT EXISTS(SELECT 1 FROM pg_stat_activity WHERE datname=current_database() AND wait_event_type='Lock' AND query LIKE 'SELECT id FROM gradstudio.resources%') AS waiting",
                )
              ).rows[0].waiting;
              if (waiting) break;
              await new Promise((resolve) => setTimeout(resolve, 10));
            }
            assert.equal(
              waiting,
              true,
              'callback must be waiting for the held resource lock',
            );
            await blocker.query(
              "INSERT INTO gradstudio.resource_intervals(id,resource_id,interval_kind,busy_date,start_time,end_time) VALUES('committed_busy','room_b','preexisting','2026-10-24','14:00','16:00')",
            );
            await blocker.query('COMMIT');
            const r = await pending;
            assert.equal(r.status, 200);
            assert.equal(
              r.body.depositHeldReason,
              'schedule-taken-by-other-booking',
            );
            assert.deepEqual(
              (await effects()).map((x) => x.length),
              [0, 0, 0],
            );
          } finally {
            await blocker.query('ROLLBACK');
            blocker.release();
            if (pending) await pending;
          }
        },
      );
      await t.test(
        'R8 processed conflicting canonical result and transaction reuse are bounded 409 without writes',
        async () => {
          const s = await checkout();
          await callback(signed(fields(s))).expect(200);
          await refuse(
            signed({
              ...fields(s),
              vnp_ResponseCode: '24',
              vnp_TransactionStatus: '02',
            }),
            409,
            'PAYMENT_REFERENCE_MISMATCH',
          );
          // Controlled historical final setup uses existing previews/tasks, not a new API.
          await pool.query(
            "INSERT INTO gradstudio.photo_selections VALUES('GS-1023','prv_01',1)",
          );
          const f = await checkout('GS-1023', 'final');
          await refuse(signed(fields(f)), 409, 'PAYMENT_REFERENCE_MISMATCH');
        },
      );
      await t.test(
        'S4 callback requires active owner Customer and authentic JWT before parsing',
        async () => {
          const s = await checkout(),
            raw = signed(fields(s));
          for (const name of [null, 'invalid.jwt'])
            await refuse(raw, 401, 'UNAUTHORIZED', { name });
          for (const name of ['thao', 'staff3', 'superadmin', 'customer2'])
            await refuse(raw, 403, 'FORBIDDEN', { name });
          await pool.query(
            "UPDATE gradstudio.users SET active=false WHERE id='usr_linh'",
          );
          await refuse(raw, 401, 'UNAUTHORIZED');
          await pool.query(
            "UPDATE gradstudio.users SET active=true WHERE id='usr_linh'",
          );
          await callback(raw).expect(200);
        },
      );
      await t.test(
        'R8 raw parser rejects duplicate decoded keys, malformed percent/UTF8, route fields and oversized/invalid bodies',
        async () => {
          const s = await checkout(),
            raw = signed(fields(s));
          for (const value of [
            '?' + raw,
            raw + '#fragment',
            raw + '&vnp_%41mount=54000000',
            raw + '&vnp_X=%',
            raw + '&vnp_X=%C0%AF',
            raw + '&bookingId=GS-1024',
            raw + '&vnp_X=%00',
            'https://example.test/?' + raw,
            'a'.repeat(8193),
          ])
            await refuse(value, 400, 'VALIDATION_ERROR');
          for (const body of [
            {},
            { outcome: 'success', vnpayReturnQuery: '' },
            { vnpayReturnQuery: 1 },
            { vnpayReturnQuery: [] },
            [],
          ]) {
            const before = await snapshot();
            const r = await api('post', '/payments/callback', body).expect(400);
            assert.equal(r.body.error.code, 'VALIDATION_ERROR');
            assert.deepEqual(await snapshot(), before);
          }
          await api('post', '/payments/callback?x=1', {
            vnpayReturnQuery: raw,
          }).expect(400);
          await callback(raw).expect(200);
        },
      );
      await t.test(
        'R8 signature formats, weaker algorithm, required fields, optional formats and safe signature precedence',
        async () => {
          const s = await checkout(),
            f = fields(s),
            raw = signed(f);
          for (const k of Object.keys(f)) {
            const copy = { ...f };
            delete copy[k];
            await refuse(signed(copy), 400, 'VALIDATION_ERROR');
          }
          for (const value of [
            raw.replace(/&vnp_SecureHash=.*/, ''),
            raw.replace(/vnp_SecureHash=.*/, 'vnp_SecureHash=abc'),
            signed({ ...f, vnp_SecureHashType: 'MD5' }),
            signed({ ...f, vnp_PayDate: '20260230000000' }),
            signed({ ...f, vnp_CardType: '1' }),
            signed({ ...f, vnp_BankTranNo: '!bad' }),
          ])
            await refuse(value, 400, 'VALIDATION_ERROR');
          await refuse(
            raw.replace('vnp_Amount=54000000', 'vnp_Amount=54000100'),
            400,
            'PAYMENT_SIGNATURE_INVALID',
          );
          await refuse(
            raw.replace('vnp_TmnCode=TEST1234', 'vnp_TmnCode=WRONG123'),
            400,
            'PAYMENT_SIGNATURE_INVALID',
          );
          await refuse(
            raw.replace(/.$/, raw.endsWith('0') ? '1' : '0'),
            400,
            'PAYMENT_SIGNATURE_INVALID',
          );
          await callback(raw).expect(200);
        },
      );
      await t.test(
        'R8 preserve optional empties, extension Unicode +/%2B/%25 and canonical replay independent of wire order',
        async () => {
          const s = await checkout(),
            f = {
              ...fields(s),
              vnp_BankTranNo: '',
              vnp_CardType: '',
              vnp_PayDate: '',
              vnp_Extra: "Đặt ảnh + 100% !*'()",
              vnp_SecureHashType: 'hmacsha512',
            };
          const raw = signed(f),
            r = await callback(raw).expect(200),
            before = await snapshot();
          const alternate = raw
            .split('&')
            .reverse()
            .join('&')
            .replaceAll('+', '%20');
          assert.deepEqual(
            (await callback(alternate).expect(200)).body,
            r.body,
          );
          assert.deepEqual(await snapshot(), before);
          const e = (await rows('payment_evidence'))[0];
          assert.equal(e.verified_fields.vnp_Extra, f.vnp_Extra);
          assert.equal(e.verified_fields.vnp_CardType, '');
        },
      );
      await t.test(
        'R8 binding wrong merchant/reference/order refuses unchanged; verified amount mismatch audits once and blocks recharge',
        async () => {
          const s = await checkout(),
            f = fields(s);
          await refuse(
            signed({ ...f, vnp_TmnCode: 'WRONG123' }),
            400,
            'PAYMENT_MERCHANT_MISMATCH',
          );
          await refuse(
            signed({ ...f, vnp_TxnRef: 'UnknownRef' }),
            404,
            'NOT_FOUND',
          );
          await refuse(
            signed({ ...f, vnp_OrderInfo: 'Different order' }),
            409,
            'PAYMENT_REFERENCE_MISMATCH',
          );
          const raw = signed({ ...f, vnp_Amount: '54000100' });
          await refuse(raw, 400, 'PAYMENT_AMOUNT_MISMATCH', {
            unchanged: false,
          });
          await refuse(raw, 400, 'PAYMENT_AMOUNT_MISMATCH');
          const e = await rows('payment_evidence');
          assert.equal(e.length, 1);
          assert.equal(e[0].actual_wire_amount, '54000100');
          assert.equal(e[0].applied_to_booking, false);
          assert.equal((await booking()).paymentSummary.depositPaid, false);
          assert.deepEqual(
            (await effects()).map((x) => x.length),
            [0, 0, 0],
          );
          assert.equal(
            (await api('get', '/payments/' + s.sessionId).expect(200)).body
              .session.reconciliationReason,
            'verified-amount-mismatch',
          );
          assert.equal(
            (
              await api('post', '/payments/checkout', {
                bookingId: s.bookingId,
                phase: 'deposit',
              }).expect(409)
            ).body.error.code,
            'PAYMENT_RECONCILIATION_REQUIRED',
          );
        },
      );
      for (const [code, status, kind] of [
        ['51', '02', 'failure'],
        ['24', '02', 'cancel'],
        ['07', '00', 'review'],
        ['00', '07', 'review'],
        ['00', '04', 'review'],
        ['00', '01', 'incomplete'],
        ['00', '02', 'incomplete'],
        ['51', '00', 'incomplete'],
        ['00', '00', 'zero'],
      ]) {
        await t.test(
          `R8 codes ${code}/${status} ${kind} never settle booking`,
          async () => {
            const s = await checkout(),
              f = {
                ...fields(s),
                vnp_ResponseCode: code,
                vnp_TransactionStatus: status,
                ...(kind === 'zero' ? { vnp_TransactionNo: '0' } : {}),
              },
              raw = signed(f),
              before = await booking();
            if (['incomplete', 'zero'].includes(kind)) {
              await refuse(raw, 409, 'INVALID_STATE_TRANSITION', {
                unchanged: false,
              });
              await refuse(raw, 409, 'INVALID_STATE_TRANSITION');
              assert.equal((await rows('payment_evidence')).length, 1);
              assert.equal(
                (await api('get', '/payments/' + s.sessionId).expect(200)).body
                  .session.processedAt,
                null,
              );
            } else {
              const r = await callback(raw).expect(200);
              assert.equal(r.body.session.status, 'Thất bại');
              assert.equal(
                r.body.session.reconciliationRequired,
                kind === 'review',
              );
              if (kind === 'cancel')
                assert.equal(
                  r.body.session.failureReason,
                  'Khách hàng đã hủy thanh toán trên VNPay.',
                );
              if (kind === 'failure')
                assert.equal(
                  r.body.session.failureReason,
                  'VNPay: tài khoản không đủ số dư.',
                );
              const snap = await snapshot();
              await callback(raw).expect(200);
              assert.deepEqual(await snapshot(), snap);
            }
            const after = await booking();
            assert.equal(after.status, before.status);
            assert.equal(after.paymentSummary.depositPaid, false);
            assert.deepEqual(await effects(), [[], [], []]);
          },
        );
      }
      for (const reason of [
        'captured-after-expiry',
        'captured-for-cancelled-booking',
        'captured-for-ineligible-phase',
      ]) {
        await t.test(
          'R8 ' + reason + ' preserves unapplied funds and stable replay',
          async () => {
            const s = await checkout();
            if (reason === 'captured-after-expiry') await age(s);
            if (reason === 'captured-for-cancelled-booking')
              await pool.query(
                "UPDATE gradstudio.bookings SET status='Đã hủy',cancel_reason='Controlled cancelled fixture' WHERE id='GS-1024'",
              );
            if (reason === 'captured-for-ineligible-phase')
              await pool.query(
                "UPDATE gradstudio.bookings SET status='Đã đặt lịch' WHERE id='GS-1024'",
              );
            const expectedStatus =
              reason === 'captured-after-expiry' ? 'Thất bại' : 'Đã thanh toán';
            const raw = signed(fields(s)),
              r = await callback(raw).expect(200);
            assert.equal(r.body.session.status, expectedStatus);
            assert.equal(r.body.session.reconciliationReason, reason);
            assert.equal((await booking()).paymentSummary.depositPaid, false);
            const stored = (await rows('payment_sessions'))[0];
            assert.equal(stored.status, expectedStatus);
            const read = (
              await api('get', '/payments/' + s.sessionId).expect(200)
            ).body.session;
            assert.equal(read.status, expectedStatus);
            assert.equal(read.reconciliationRequired, true);
            if (reason === 'captured-after-expiry')
              assert.match(read.failureReason, /nhận sau hạn/i);
            assert.deepEqual(await effects(), [[], [], []]);
            const snap = await snapshot();
            assert.deepEqual((await callback(raw).expect(200)).body, r.body);
            assert.deepEqual(await snapshot(), snap);
            assert.equal(
              (await rows('payment_evidence'))[0].applied_to_booking,
              false,
            );
          },
        );
      }
      await t.test(
        'R8 PO final capture received after expiry stays failed with unapplied evidence across app recreation',
        async () => {
          await pool.query(
            "INSERT INTO gradstudio.photo_selections VALUES('GS-1023','prv_01',1)",
          );
          const s = await checkout('GS-1023', 'final');
          await age(s);
          const before = await booking('GS-1023'),
            sideEffects = await effects('GS-1023');
          const raw = signed(fields(s)),
            r = (await callback(raw).expect(200)).body;
          assert.equal(r.session.status, 'Thất bại');
          assert.equal(r.session.reconciliationReason, 'captured-after-expiry');
          assert.equal(r.session.reconciliationRequired, true);
          assert.match(r.session.failureReason, /nhận sau hạn/i);
          assert.deepEqual(await booking('GS-1023'), {
            ...before,
            paymentSummary: {
              ...before.paymentSummary,
              lastPaymentError: r.session.failureReason,
            },
          });
          assert.deepEqual(await effects('GS-1023'), sideEffects);
          const snap = await snapshot(),
            other = createPool({ databaseUrl });
          try {
            assert.deepEqual(
              (
                await callback(
                  raw,
                  'linh',
                  createApp({ pool: other, config }),
                ).expect(200)
              ).body,
              r,
            );
          } finally {
            await other.end();
          }
          assert.deepEqual(await snapshot(), snap);
          const evidence = (await rows('payment_evidence', 'GS-1023')).find(
            (e) => e.session_id === s.sessionId,
          );
          assert.equal(evidence.applied_to_booking, false);
          assert.equal(evidence.applied_amount, null);
          assert.equal(evidence.actual_wire_amount, '126000000');
        },
      );
      await t.test(
        'R8 expired definitive failure returns window refusal without changes or provider evidence',
        async () => {
          const s = await checkout();
          await age(s);
          await refuse(
            signed({
              ...fields(s),
              vnp_ResponseCode: '24',
              vnp_TransactionStatus: '02',
            }),
            409,
            'PAYMENT_WINDOW_EXPIRED',
          );
        },
      );
      await t.test(
        'R6 R8 final applies latest selection and leaves booking/tasks/resources/reminders intact',
        async () => {
          // Selection API is outside this task: controlled persisted selection fixture.
          await pool.query(
            "INSERT INTO gradstudio.photo_selections VALUES('GS-1023','prv_01',1)",
          );
          const s = await checkout('GS-1023', 'final');
          await pool.query(
            "UPDATE gradstudio.photo_selections SET photo_id='prv_02' WHERE booking_id='GS-1023'",
          );
          const before = await effects('GS-1023');
          const r = await callback(signed(fields(s))).expect(200);
          assert.equal(r.body.bookingStatus, 'Đã đặt lịch');
          const b = await booking('GS-1023');
          assert.equal(b.paymentSummary.remainingPaid, true);
          assert.deepEqual(b.selectedPhotoIds, ['prv_02']);
          assert.deepEqual(await effects('GS-1023'), before);
          assert.equal(
            (
              await api('post', '/payments/checkout', {
                bookingId: s.bookingId,
                phase: 'final',
              }).expect(409)
            ).body.error.code,
            'DUPLICATE_PAYMENT',
          );
        },
      );
      for (const change of ['selection', 'photography', 'deposit'])
        await t.test(
          'R6 R8 final ineligible latest ' + change + ' goes to reconciliation',
          async () => {
            await pool.query(
              "INSERT INTO gradstudio.photo_selections VALUES('GS-1023','prv_01',1)",
            );
            const s = await checkout('GS-1023', 'final');
            if (change === 'selection')
              await pool.query(
                "DELETE FROM gradstudio.photo_selections WHERE booking_id='GS-1023'",
              );
            if (change === 'photography')
              await pool.query(
                "UPDATE gradstudio.staff_tasks SET status='Đang làm' WHERE id='task_1023_shoot'",
              );
            if (change === 'deposit')
              await pool.query(
                "DELETE FROM gradstudio.payment_evidence WHERE booking_id='GS-1023'",
              );
            const r = await callback(signed(fields(s))).expect(200);
            assert.equal(
              r.body.session.reconciliationReason,
              'captured-for-ineligible-phase',
            );
            assert.equal(
              (await booking('GS-1023')).paymentSummary.remainingPaid,
              false,
            );
          },
        );
      for (const table of [
        'payment_evidence',
        'resource_intervals',
        'staff_tasks',
        'reminders',
      ])
        await t.test(
          'R4 R8 forced ' + table + ' failure rolls back entire settlement',
          async () => {
            const s = await checkout(),
              raw = signed(fields(s)),
              before = await snapshot();
            await pool.query(
              "CREATE FUNCTION gradstudio.callback_fail() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'controlled rollback'; END $$",
            );
            try {
              await pool.query(
                `CREATE TRIGGER callback_fail AFTER INSERT ON gradstudio.${table} FOR EACH ROW EXECUTE FUNCTION gradstudio.callback_fail()`,
              );
              const r = await callback(raw).expect(500);
              assert.equal(r.body.error.code, 'INTERNAL_ERROR');
              assert.deepEqual(await snapshot(), before);
            } finally {
              await pool.query(
                `DROP TRIGGER IF EXISTS callback_fail ON gradstudio.${table}`,
              );
              await pool.query('DROP FUNCTION gradstudio.callback_fail()');
            }
            await callback(raw).expect(200);
          },
        );
      for (const table of ['bookings', 'payment_sessions'])
        await t.test(
          'R4 R8 forced ' + table + ' update rolls back entire settlement',
          async () => {
            const s = await checkout(),
              raw = signed(fields(s)),
              before = await snapshot();
            await pool.query(
              "CREATE FUNCTION gradstudio.callback_update_fail() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'controlled update rollback'; END $$",
            );
            try {
              await pool.query(
                `CREATE TRIGGER callback_update_fail AFTER UPDATE ON gradstudio.${table} FOR EACH ROW EXECUTE FUNCTION gradstudio.callback_update_fail()`,
              );
              await callback(raw).expect(500);
              assert.deepEqual(await snapshot(), before);
            } finally {
              await pool.query(
                `DROP TRIGGER IF EXISTS callback_update_fail ON gradstudio.${table}`,
              );
              await pool.query(
                'DROP FUNCTION gradstudio.callback_update_fail()',
              );
            }
            await callback(raw).expect(200);
          },
        );
    } finally {
      await pool.end();
    }
  },
);
