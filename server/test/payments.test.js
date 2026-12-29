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

// Controlled local key only; these tests never contact VNPay or read gateway .env credentials.
const gateway = {
  VNP_TMN_CODE: 'TEST1234',
  VNP_HASH_SECRET: 'local payment test key + % tiếng Việt',
  VNP_URL: 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html',
  VNP_RETURN_URL: 'http://localhost:4173/payment/vnpay-return',
};
const iso = (date) => new Date(date).toISOString().replace('.000Z', 'Z');
const providerTime = (date) =>
  new Date(Date.parse(date) + 7 * 3600000)
    .toISOString()
    .slice(0, 19)
    .replace(/[-:T]/g, '');

test(
  'R3 R8 S1 S4 checkout and lookup on isolated PostgreSQL (local signatures, no sandbox capture)',
  { timeout: 120000 },
  async (t) => {
    const databaseUrl = resolveTestDatabaseUrl().href;
    const pool = createPool({ databaseUrl });
    const source = {
      DATABASE_URL: databaseUrl,
      JWT_SECRET: randomBytes(32).toString('hex'),
      APP_NOW: '2026-10-23T14:00:00+07:00',
      ...gateway,
    };
    const config = loadConfig({ source, envFile: false });
    const app = createApp({ pool, config });
    const tokens = {};
    const call = (method, path, body, name = 'linh', target = app) => {
      const req = request(target)[method]('/api/payments' + path);
      if (name !== null)
        req.set('Authorization', 'Bearer ' + (tokens[name] ?? name));
      return body === undefined ? req : req.send(body);
    };
    const checkout = (
      body = { bookingId: 'GS-1023', phase: 'deposit' },
      name = 'linh',
      target = app,
    ) => call('post', '/checkout', body, name, target);
    const get = (id, name = 'linh', target = app) =>
      call('get', '/' + encodeURIComponent(id), undefined, name, target);
    const session = async (body, name, target) =>
      (await checkout(body, name, target).expect(201)).body.session;
    const snapshot = async () => {
      const out = {};
      for (const table of managedTables)
        out[table] = (
          await pool.query(
            `SELECT to_jsonb(t) AS row FROM gradstudio.${table} t ORDER BY to_jsonb(t)::text`,
          )
        ).rows;
      return out;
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
        // Turn only this test's declared historical fixture into an unpaid deposit booking.
        await c.query(
          "DELETE FROM gradstudio.payment_evidence WHERE booking_id='GS-1023'",
        );
        await c.query(
          "UPDATE gradstudio.bookings SET status='Chờ cọc 30%' WHERE id='GS-1023'",
        );
        await c.query('COMMIT');
      } catch (e) {
        await c.query('ROLLBACK');
        throw e;
      } finally {
        c.release();
      }
    };
    const finalReady = async () => {
      await pool.query(
        "UPDATE gradstudio.bookings SET status='Đã đặt lịch' WHERE id='GS-1023'",
      );
      await pool.query(
        "INSERT INTO gradstudio.payment_evidence(id,booking_id,phase,source,evidence_kind,applied_to_booking,applied_amount,recorded_at) VALUES('paid','GS-1023','deposit','historical_seed','capture',true,540000,now())",
      );
      await pool.query(
        "INSERT INTO gradstudio.photo_selections VALUES('GS-1023','prv_01',1) ON CONFLICT (booking_id,photo_id) DO NOTHING",
      );
    };
    const refuse = async (body, status, code, field, target = app) => {
      const before = await snapshot();
      const r = await checkout(body, 'linh', target).expect(status);
      assert.equal(r.body.error.code, code);
      assert.ok(Array.isArray(r.body.error.details));
      if (field)
        assert.ok(
          r.body.error.details.some((d) => d.field === field),
          JSON.stringify(r.body),
        );
      assert.deepEqual(await snapshot(), before);
      return r;
    };
    const age = async (id) =>
      pool.query(
        "UPDATE gradstudio.payment_sessions SET created_at=date_trunc('second',clock_timestamp())-interval '16 minutes',expires_at=date_trunc('second',clock_timestamp())-interval '1 minute' WHERE id=$1",
        [id],
      );
    const fixtureResult = async (
      id,
      {
        status = 'Đã thanh toán',
        reconciliation = false,
        processed = true,
      } = {},
    ) => {
      await pool.query(
        `UPDATE gradstudio.payment_sessions SET status=$2,processed_at=CASE WHEN $3 THEN clock_timestamp() ELSE NULL END,
      reconciliation_required=$4,reconciliation_reason=CASE WHEN $4 THEN 'captured-after-expiry' ELSE NULL END,
      provider_transaction_no='12345',provider_response_code='00',provider_transaction_status='00' WHERE id=$1`,
        [id, status, processed, reconciliation],
      );
    };
    try {
      await reset();
      for (const name of ['linh', 'customer2', 'thao', 'staff3', 'superadmin'])
        tokens[name] = (
          await request(app)
            .post('/api/auth/login')
            .send({ email: name + '@gradstudio.test', password: 'password123' })
            .expect(200)
        ).body.token;
      t.beforeEach(reset);

      await t.test(
        'R3 R8 deposit snapshots, complete URL/checksum, true IP and exact response allowlists without business effects',
        async () => {
          await pool.query(
            "UPDATE gradstudio.packages SET price=1 WHERE id='pkg_grad_premium'",
          );
          const before = await snapshot();
          const start = Date.now();
          const r = await checkout({
            bookingId: 'GS-1023',
            phase: 'deposit',
            amount: 1,
            owner: 'usr_customer2',
            status: 'Đã thanh toán',
            merchant: 'FORGED',
            expiresAt: '2100-01-01',
            vnp_ReturnUrl: 'https://attacker.example',
          })
            .set('X-Forwarded-For', '203.0.113.66')
            .expect(201);
          assert.deepEqual(Object.keys(r.body), ['session']);
          const s = r.body.session;
          assert.deepEqual(
            Object.keys(s).sort(),
            [
              'sessionId',
              'bookingId',
              'phase',
              'amount',
              'currency',
              'status',
              'timeoutMinutes',
              'checkoutUrl',
              'returnUrl',
              'createdAt',
              'expiresAt',
              'provider',
              'providerTxnRef',
              'providerTransactionNo',
              'providerResponseCode',
              'providerTransactionStatus',
              'reconciliationRequired',
              'reconciliationReason',
            ].sort(),
          );
          assert.equal(s.amount, 540000);
          assert.equal(s.phase, 'deposit');
          assert.equal(s.bookingId, 'GS-1023');
          assert.equal(s.currency, 'VND');
          assert.equal(s.status, 'Chờ thanh toán');
          assert.equal(s.timeoutMinutes, 15);
          assert.equal(s.returnUrl, '/booking/GS-1023/payment-result');
          assert.equal(s.provider, 'vnpay');
          assert.match(s.providerTxnRef, /^[a-zA-Z0-9]{1,100}$/);
          assert.ok(s.sessionId);
          assert.notEqual(s.sessionId, s.providerTxnRef);
          for (const key of [
            'providerTransactionNo',
            'providerResponseCode',
            'providerTransactionStatus',
            'reconciliationReason',
          ])
            assert.equal(s[key], null);
          assert.equal(s.reconciliationRequired, false);
          assert.equal(
            Date.parse(s.expiresAt) - Date.parse(s.createdAt),
            900000,
          );
          assert.ok(
            Date.parse(s.createdAt) >= start - 1000 &&
              Date.parse(s.createdAt) <= Date.now(),
          );
          const row = (
            await pool.query(
              'SELECT * FROM gradstudio.payment_sessions WHERE id=$1',
              [s.sessionId],
            )
          ).rows[0];
          assert.equal(row.expected_amount, '540000');
          assert.equal(row.provider_txn_ref, s.providerTxnRef);
          assert.equal(row.merchant_code, gateway.VNP_TMN_CODE);
          assert.equal(iso(row.created_at), s.createdAt);
          assert.equal(iso(row.expires_at), s.expiresAt);
          assert.equal(row.checkout_url, s.checkoutUrl);
          assert.equal(row.return_url, s.returnUrl);
          const url = new URL(s.checkoutUrl),
            q = url.searchParams;
          assert.equal(url.origin + url.pathname, gateway.VNP_URL);
          assert.equal(q.get('vnp_Amount'), '54000000');
          assert.equal(q.get('vnp_Version'), '2.1.0');
          assert.equal(q.get('vnp_Command'), 'pay');
          assert.equal(q.get('vnp_CurrCode'), 'VND');
          assert.equal(q.get('vnp_TmnCode'), gateway.VNP_TMN_CODE);
          assert.equal(q.get('vnp_TxnRef'), s.providerTxnRef);
          assert.equal(q.get('vnp_ReturnUrl'), gateway.VNP_RETURN_URL);
          assert.equal(q.get('vnp_OrderInfo'), row.order_info);
          assert.match(row.order_info, /^[A-Za-z0-9 ]{1,255}$/);
          assert.equal(q.get('vnp_OrderType'), 'other');
          assert.equal(q.get('vnp_Locale'), 'vn');
          assert.equal(q.get('vnp_IpAddr'), row.request_ip);
          assert.notEqual(q.get('vnp_IpAddr'), '203.0.113.66');
          assert.equal(q.get('vnp_CreateDate'), providerTime(s.createdAt));
          assert.equal(q.get('vnp_ExpireDate'), providerTime(s.expiresAt));
          assert.deepEqual(
            [...q.keys()].sort(),
            [
              'vnp_Amount',
              'vnp_Command',
              'vnp_CreateDate',
              'vnp_CurrCode',
              'vnp_ExpireDate',
              'vnp_IpAddr',
              'vnp_Locale',
              'vnp_OrderInfo',
              'vnp_OrderType',
              'vnp_ReturnUrl',
              'vnp_TmnCode',
              'vnp_TxnRef',
              'vnp_Version',
              'vnp_SecureHash',
            ].sort(),
          );
          // Independent canonical vector: literal order/encoding, no production helper in expected signature.
          const canonical = `vnp_Amount=54000000&vnp_Command=pay&vnp_CreateDate=${providerTime(s.createdAt)}&vnp_CurrCode=VND&vnp_ExpireDate=${providerTime(s.expiresAt)}&vnp_IpAddr=${encodeURIComponent(row.request_ip)}&vnp_Locale=vn&vnp_OrderInfo=${row.order_info.replaceAll(' ', '+')}&vnp_OrderType=other&vnp_ReturnUrl=http%3A%2F%2Flocalhost%3A4173%2Fpayment%2Fvnpay-return&vnp_TmnCode=TEST1234&vnp_TxnRef=${s.providerTxnRef}&vnp_Version=2.1.0`;
          assert.equal(
            url.search.slice(1),
            canonical +
              '&vnp_SecureHash=' +
              createHmac('sha512', gateway.VNP_HASH_SECRET)
                .update(canonical)
                .digest('hex'),
          );
          assert.ok(!JSON.stringify(r.body).includes(gateway.VNP_HASH_SECRET));
          const after = await snapshot();
          for (const table of managedTables.filter(
            (n) => n !== 'payment_sessions',
          ))
            assert.deepEqual(after[table], before[table], table);
          const read = (await get(s.sessionId).expect(200)).body;
          assert.deepEqual(read, {
            session: {
              sessionId: s.sessionId,
              bookingId: s.bookingId,
              phase: s.phase,
              amount: s.amount,
              currency: 'VND',
              status: 'Chờ thanh toán',
              expiresAt: s.expiresAt,
              provider: 'vnpay',
              providerTxnRef: s.providerTxnRef,
              providerTransactionNo: null,
              providerResponseCode: null,
              providerTransactionStatus: null,
              reconciliationRequired: false,
              reconciliationReason: null,
              failureReason: null,
              processedAt: null,
            },
            bookingStatus: 'Chờ cọc 30%',
            depositHeldReason: null,
          });
          assert.deepEqual(await snapshot(), after);
        },
      );
      await t.test(
        'R8 canonical encoding vector preserves Vietnamese, space, plus, percent and encodeURIComponent punctuation',
        async () => {
          const { canonicalize } = await import('../src/services/vnpay.js');
          // encodeURIComponent leaves ! * ' ( ) unchanged; URLSearchParams differs here.
          const expected =
            "vnp_A=%C4%90%E1%BA%B7t+%E1%BA%A3nh+%2B+100%25&vnp_B=!*'()";
          assert.equal(
            canonicalize({ vnp_B: "!*'()", vnp_A: 'Đặt ảnh + 100%' }),
            expected,
          );
          await session();
        },
      );
      await t.test(
        'R3 R8 final requires applied deposit, photography complete, valid saved selection; success charges snapshot balance',
        async () => {
          await refuse(
            { bookingId: 'GS-1023', phase: 'final' },
            409,
            'INVALID_STATE_TRANSITION',
          );
          await finalReady();
          await pool.query(
            "UPDATE gradstudio.staff_tasks SET status='Đang làm' WHERE id='task_1023_shoot'",
          );
          await refuse(
            { bookingId: 'GS-1023', phase: 'final' },
            409,
            'INVALID_STATE_TRANSITION',
          );
          await pool.query(
            "UPDATE gradstudio.staff_tasks SET status='Hoàn thành' WHERE id='task_1023_shoot'",
          );
          await pool.query(
            "DELETE FROM gradstudio.photo_selections WHERE booking_id='GS-1023'",
          );
          const r = await refuse(
            { bookingId: 'GS-1023', phase: 'final' },
            409,
            'INVALID_STATE_TRANSITION',
          );
          assert.equal(
            r.body.error.message,
            'Choose photos before paying the remaining 70%.',
          );
          await pool.query(
            "INSERT INTO gradstudio.photo_selections VALUES('GS-1023','prv_01',1),('GS-1023','prv_02',2)",
          );
          await pool.query(
            "UPDATE gradstudio.bookings SET edited_photo_limit=1 WHERE id='GS-1023'",
          );
          await refuse(
            { bookingId: 'GS-1023', phase: 'final' },
            409,
            'INVALID_STATE_TRANSITION',
          );
          await pool.query(
            "UPDATE gradstudio.bookings SET edited_photo_limit=30 WHERE id='GS-1023'",
          );
          const before = await snapshot();
          const s = await session({
            bookingId: 'GS-1023',
            phase: 'final',
            amount: 1,
          });
          assert.equal(s.amount, 1260000);
          assert.equal(
            new URL(s.checkoutUrl).searchParams.get('vnp_Amount'),
            '126000000',
          );
          const after = await snapshot();
          for (const table of managedTables.filter(
            (n) => n !== 'payment_sessions',
          ))
            assert.deepEqual(after[table], before[table]);
        },
      );
      await t.test(
        'S4 checkout and GET enforce active owner Customer and Admin read only with successful controls',
        async () => {
          for (const name of ['customer2', 'thao', 'staff3', 'superadmin'])
            await checkout(undefined, name).expect(403);
          for (const name of [null, 'invalid.jwt'])
            await checkout(undefined, name).expect(401);
          await pool.query(
            "UPDATE gradstudio.users SET active=false WHERE id='usr_linh'",
          );
          await checkout().expect(401);
          await pool.query(
            "UPDATE gradstudio.users SET active=true WHERE id='usr_linh'",
          );
          const s = await session();
          const before = await snapshot();
          assert.deepEqual(
            (await get(s.sessionId, 'thao').expect(200)).body,
            (await get(s.sessionId).expect(200)).body,
          );
          for (const name of ['customer2', 'staff3', 'superadmin'])
            await get(s.sessionId, name).expect(403);
          for (const name of [null, 'invalid.jwt'])
            await get(s.sessionId, name).expect(401);
          await get('missing').expect(404);
          await checkout({ bookingId: 'missing', phase: 'deposit' }).expect(
            404,
          );
          assert.deepEqual(await snapshot(), before);
          for (const name of ['linh', 'thao']) {
            await pool.query(
              'UPDATE gradstudio.users SET active=false WHERE id=$1',
              ['usr_' + name],
            );
            await get(s.sessionId, name).expect(401);
            await pool.query(
              'UPDATE gradstudio.users SET active=true WHERE id=$1',
              ['usr_' + name],
            );
            await get(s.sessionId, name).expect(200);
          }
        },
      );
      await t.test(
        'S1 body/path validation, malformed encoding, query forgery and injection remain bounded with positive controls',
        async () => {
          for (const body of [null, [], {}, 'text'])
            await refuse(body, 400, 'VALIDATION_ERROR');
          for (const value of [undefined, null, 1, [], {}, '', 'x\0'])
            await refuse(
              { bookingId: value, phase: 'deposit' },
              400,
              'VALIDATION_ERROR',
              'bookingId',
            );
          for (const value of [
            undefined,
            null,
            1,
            [],
            {},
            '',
            'DEPOSIT',
            "deposit' OR 1=1--",
          ])
            await refuse(
              { bookingId: 'GS-1023', phase: value },
              400,
              'VALIDATION_ERROR',
              'phase',
            );
          for (const returnUrl of [
            null,
            1,
            [],
            {},
            'https://attacker.example',
            '/booking/GS-1025/payment-result',
          ])
            await refuse(
              { bookingId: 'GS-1023', phase: 'deposit', returnUrl },
              400,
              'VALIDATION_ERROR',
              'returnUrl',
            );
          await refuse(
            { bookingId: "GS-1023' OR 1=1--", phase: 'deposit' },
            404,
            'NOT_FOUND',
          );
          const malformed = await call('get', '/%E0%A4%A').expect(400);
          assert.equal(malformed.body.error.code, 'VALIDATION_ERROR');
          for (const path of ['/%20', '/x%00']) {
            const r = await call('get', path).expect(400);
            assert.equal(r.body.error.code, 'VALIDATION_ERROR');
          }
          await get("x' OR 1=1--").expect(404);
          const s = await session({
            bookingId: 'GS-1023',
            phase: 'deposit',
            returnUrl: '/booking/GS-1023/payment-result',
          });
          // No query parameters are permitted: browser status cannot mutate persisted state.
          const q = await call(
            'get',
            '/' + s.sessionId + '?status=success',
          ).expect(400);
          assert.equal(q.body.error.code, 'VALIDATION_ERROR');
          await call('post', '/checkout?phase=final', {
            bookingId: 'GS-1023',
            phase: 'deposit',
          }).expect(400);
          assert.equal(
            (await get(s.sessionId).expect(200)).body.session.status,
            'Chờ thanh toán',
          );
        },
      );
      await t.test(
        'R8 absent or invalid gateway config fails safely without disrupting catalog or creating sessions',
        async () => {
          for (const overrides of [
            { VNP_TMN_CODE: '' },
            { VNP_TMN_CODE: 'short' },
            { VNP_HASH_SECRET: '' },
            { VNP_HASH_SECRET: '  ' },
            { VNP_URL: '' },
            { VNP_URL: 'https://attacker.example/pay' },
            { VNP_RETURN_URL: 'https://attacker.example/return' },
          ]) {
            const target = createApp({
              pool,
              config: loadConfig({
                source: { ...source, ...overrides },
                envFile: false,
              }),
            });
            const r = await refuse(
              { bookingId: 'GS-1023', phase: 'deposit' },
              500,
              'INTERNAL_ERROR',
              undefined,
              target,
            );
            assert.ok(
              !JSON.stringify(r.body).includes(gateway.VNP_HASH_SECRET),
            );
            await request(target).get('/api/catalog/services').expect(200);
          }
          await session();
        },
      );
      await t.test(
        'R8 wire overflow is refused before insert; largest supported amount stays exact',
        async () => {
          await pool.query(
            "UPDATE gradstudio.bookings SET unit_price=40000000000,total_amount=40000000000,deposit_amount=12000000000,remaining_amount=28000000000 WHERE id='GS-1023'",
          );
          await refuse(
            { bookingId: 'GS-1023', phase: 'deposit' },
            500,
            'INTERNAL_ERROR',
          );
          await pool.query(
            "UPDATE gradstudio.bookings SET unit_price=33333333330,total_amount=33333333330,deposit_amount=9999999999,remaining_amount=23333333331 WHERE id='GS-1023'",
          );
          const s = await session();
          assert.equal(s.amount, 9999999999);
          assert.equal(
            new URL(s.checkoutUrl).searchParams.get('vnp_Amount'),
            '999999999900',
          );
        },
      );
      await t.test(
        'R8 APP_NOW past/future and app recreation cannot extend real payment deadlines',
        async () => {
          for (const APP_NOW of [
            '1900-01-01T00:00:00Z',
            '2100-01-01T00:00:00Z',
          ]) {
            const target = createApp({
              pool,
              config: loadConfig({
                source: { ...source, APP_NOW },
                envFile: false,
              }),
            });
            const start = Date.now(),
              s = await session(undefined, undefined, target);
            assert.ok(Math.abs(Date.parse(s.createdAt) - start) < 3000);
            assert.equal(
              Date.parse(s.expiresAt) - Date.parse(s.createdAt),
              900000,
            );
            await age(s.sessionId);
            const read = (await get(s.sessionId, 'linh', target).expect(200))
              .body.session;
            assert.equal(read.status, 'Thất bại');
            assert.equal(read.failureReason, 'timeout');
            assert.equal(read.processedAt, null);
          }
        },
      );
      await t.test(
        'R8 unexpired pending blocks another attempt across phases without new row; timeout retains history and new reference',
        async () => {
          const s = await session();
          const r = await refuse(
            { bookingId: 'GS-1023', phase: 'deposit' },
            409,
            'PENDING_PAYMENT_BLOCK',
          );
          assert.ok(r.body.error.message.includes(s.expiresAt));
          await finalReady();
          await refuse(
            { bookingId: 'GS-1023', phase: 'final' },
            409,
            'PENDING_PAYMENT_BLOCK',
          );
          await age(s.sessionId);
          const before = await snapshot();
          const read = (await get(s.sessionId).expect(200)).body.session;
          assert.equal(read.status, 'Thất bại');
          assert.equal(read.failureReason, 'timeout');
          assert.equal(read.processedAt, null);
          assert.equal(read.providerResponseCode, null);
          const next = await session({ bookingId: 'GS-1023', phase: 'final' });
          assert.notEqual(next.sessionId, s.sessionId);
          assert.notEqual(next.providerTxnRef, s.providerTxnRef);
          const old = (
            await pool.query(
              'SELECT * FROM gradstudio.payment_sessions WHERE id=$1',
              [s.sessionId],
            )
          ).rows[0];
          assert.equal(old.status, 'Thất bại');
          assert.equal(old.failure_reason, 'timeout');
          assert.equal(old.processed_at, null);
          const after = await snapshot();
          for (const table of managedTables.filter(
            (n) => n !== 'payment_sessions',
          ))
            assert.deepEqual(after[table], before[table]);
        },
      );
      await t.test(
        'R8 concurrent checkouts serialize into exactly one 201 and one pending 409, never 500',
        async () => {
          const replies = await Promise.all([checkout(), checkout()]);
          assert.deepEqual(replies.map((r) => r.status).sort(), [201, 409]);
          const s = replies.find((r) => r.status === 201).body.session,
            error = replies.find((r) => r.status === 409).body.error;
          assert.equal(error.code, 'PENDING_PAYMENT_BLOCK');
          assert.ok(error.message.includes(s.expiresAt));
          assert.equal(
            (
              await pool.query(
                "SELECT count(*)::int AS n FROM gradstudio.payment_sessions WHERE status='Chờ thanh toán'",
              )
            ).rows[0].n,
            1,
          );
          await get(s.sessionId).expect(200);
        },
      );
      await t.test(
        'R3 R8 applied paid phases, held deposits, session/evidence review risks block recharge; status alone is not paid',
        async () => {
          await checkout({ bookingId: 'GS-1025', phase: 'final' })
            .expect(409)
            .then((r) => assert.equal(r.body.error.code, 'DUPLICATE_PAYMENT'));
          await checkout({ bookingId: 'GS-1027', phase: 'deposit' })
            .expect(409)
            .then((r) => assert.equal(r.body.error.code, 'DUPLICATE_PAYMENT'));
          await finalReady();
          await pool.query(
            "UPDATE gradstudio.bookings SET status='Chờ cọc 30%' WHERE id='GS-1023'",
          );
          await refuse(
            { bookingId: 'GS-1023', phase: 'deposit' },
            409,
            'DUPLICATE_PAYMENT',
          );
          await pool.query(
            "DELETE FROM gradstudio.payment_evidence WHERE booking_id='GS-1023'",
          );
          const s = await session();
          await fixtureResult(s.sessionId, { reconciliation: true });
          const held = (await get(s.sessionId).expect(200)).body;
          assert.equal(held.depositHeldReason, null);
          assert.equal(held.session.reconciliationRequired, true);
          await refuse(
            { bookingId: 'GS-1023', phase: 'deposit' },
            409,
            'PAYMENT_RECONCILIATION_REQUIRED',
          );
          await pool.query(
            'UPDATE gradstudio.payment_sessions SET reconciliation_required=false,reconciliation_reason=NULL WHERE id=$1',
            [s.sessionId],
          );
          await pool.query(
            `INSERT INTO gradstudio.payment_evidence(id,session_id,booking_id,phase,source,evidence_kind,canonical_result_hash,verified_fields,actual_wire_amount,merchant_code,provider_transaction_no,response_code,transaction_status,reconciliation_reason,recorded_at)
        VALUES('review',$1,'GS-1023','deposit','verified_return','provider review','local-fixture','{}',54000000,'TEST1234','98765','07','07','provider-review-required',now())`,
            [s.sessionId],
          );
          await refuse(
            { bookingId: 'GS-1023', phase: 'deposit' },
            409,
            'PAYMENT_RECONCILIATION_REQUIRED',
          );
          await pool.query(
            "DELETE FROM gradstudio.payment_evidence WHERE id='review'",
          );
          // Completed session without applied/capture evidence is not a paid flag.
          const next = await session();
          assert.notEqual(next.sessionId, s.sessionId);
          await pool.query(
            "UPDATE gradstudio.payment_sessions SET status='Thất bại' WHERE id=$1",
            [next.sessionId],
          );
          await finalReady();
          await pool.query(
            "UPDATE gradstudio.bookings SET status='Chờ cọc 30%' WHERE id='GS-1023'",
          );
          assert.equal(
            (await get(s.sessionId).expect(200)).body.depositHeldReason,
            'schedule-taken-by-other-booking',
          );
        },
      );
      await t.test(
        'R8 processed/reconciliation sessions survive expiry and pool/app recreation without money or gateway-result changes',
        async () => {
          const s = await session();
          await fixtureResult(s.sessionId, { reconciliation: true });
          await age(s.sessionId);
          const before = await snapshot(),
            expected = (await get(s.sessionId).expect(200)).body;
          assert.equal(expected.session.status, 'Đã thanh toán');
          assert.equal(
            expected.session.reconciliationReason,
            'captured-after-expiry',
          );
          assert.equal(expected.session.providerTransactionNo, '12345');
          const newPool = createPool({ databaseUrl });
          try {
            assert.deepEqual(
              (
                await get(
                  s.sessionId,
                  'linh',
                  createApp({ pool: newPool, config }),
                ).expect(200)
              ).body,
              expected,
            );
          } finally {
            await newPool.end();
          }
          assert.deepEqual(await snapshot(), before);
          await pool.query(
            "UPDATE gradstudio.payment_sessions SET status='Thất bại',failure_reason='provider review',reconciliation_reason='provider-review-required' WHERE id=$1",
            [s.sessionId],
          );
          const r = (await get(s.sessionId).expect(200)).body.session;
          assert.equal(r.failureReason, 'provider review');
          assert.equal(r.reconciliationReason, 'provider-review-required');
        },
      );
      const resume = (phase = 'deposit', name = 'linh', target = app) =>
        call('get', '/pending/GS-1023/' + phase, undefined, name, target);
      await t.test(
        'R8 discovery prioritizes active attempt over processed attempt with tied timestamps',
        async () => {
          const old = await session();
          await fixtureResult(old.sessionId, { status: 'Thất bại' });
          const current = await session();
          await pool.query(
            "UPDATE gradstudio.payment_sessions SET id='pay_zzzz',created_at=$2,expires_at=$3 WHERE id=$1",
            [old.sessionId, current.createdAt, current.expiresAt],
          );
          const before = await snapshot(),
            r = await resume().expect(200);
          assert.equal(r.body.session.sessionId, current.sessionId);
          assert.equal(r.body.session.checkoutUrl, current.checkoutUrl);
          assert.deepEqual(await snapshot(), before);
        },
      );
      await t.test(
        'R8 S4 resume deposit/final persists exact URL and timestamps across repeated reads and new pool',
        async () => {
          for (const phase of ['deposit', 'final']) {
            await reset();
            if (phase === 'final') await finalReady();
            const s = await session({ bookingId: 'GS-1023', phase }),
              before = await snapshot();
            const verify = (r) => {
              assert.equal(r.headers['cache-control'], 'private, no-store');
              assert.equal(r.body.canCheckout, false);
              assert.equal(r.body.session.resumeUnavailableReason, null);
              for (const key of [
                'sessionId',
                'providerTxnRef',
                'amount',
                'createdAt',
                'expiresAt',
                'checkoutUrl',
              ])
                assert.equal(r.body.session[key], s[key], key);
            };
            verify(await resume(phase).expect(200));
            verify(await resume(phase).expect(200));
            const newPool = createPool({ databaseUrl });
            try {
              verify(
                await resume(
                  phase,
                  'linh',
                  createApp({ pool: newPool, config }),
                ).expect(200),
              );
            } finally {
              await newPool.end();
            }
            for (const name of ['customer2', 'thao', 'staff3', 'superadmin'])
              await resume(phase, name).expect(403);
            await resume(phase, null).expect(401);
            await resume('other').expect(400);
            await call('get', '/pending/missing/' + phase).expect(404);
            await call('get', '/pending/GS-1023/' + phase + '?amount=1').expect(
              400,
            );
            const duplicate = await checkout({
              bookingId: 'GS-1023',
              phase,
              provider: 'other',
            }).expect(409);
            assert.equal(duplicate.body.error.code, 'PENDING_PAYMENT_BLOCK');
            assert.ok(duplicate.body.error.message.includes(s.expiresAt));
            assert.deepEqual(await snapshot(), before);
          }
        },
      );
      await t.test(
        'R8 resume handles empty, expired, processed, legacy and held deposit without replacing attempts',
        async () => {
          let r = await resume().expect(200);
          assert.equal(r.body.session, null);
          assert.equal(r.body.canCheckout, true);
          const s = await session();
          for (const url of [
            '',
            'https://evil.test/',
            s.checkoutUrl.replace('vnp_Amount=54000000', 'vnp_Amount=1'),
            s.checkoutUrl.replace('vnp_TxnRef=', 'vnp_TxnRef=changed'),
          ]) {
            await pool.query(
              'UPDATE gradstudio.payment_sessions SET checkout_url=$2 WHERE id=$1',
              [s.sessionId, url],
            );
            const before = await snapshot();
            r = await resume().expect(200);
            assert.equal(r.body.session.checkoutUrl, null);
            assert.equal(
              r.body.session.resumeUnavailableReason,
              'checkout-unavailable',
            );
            assert.equal(r.body.canCheckout, false);
            assert.deepEqual(await snapshot(), before);
          }
          await pool.query(
            'UPDATE gradstudio.payment_sessions SET checkout_url=$2 WHERE id=$1',
            [s.sessionId, s.checkoutUrl],
          );
          await age(s.sessionId);
          let before = await snapshot();
          r = await resume().expect(200);
          assert.equal(r.body.session.checkoutUrl, null);
          assert.equal(r.body.session.resumeUnavailableReason, 'expired');
          assert.equal(r.body.canCheckout, true);
          assert.deepEqual(await snapshot(), before);
          const next = await session();
          assert.notEqual(next.sessionId, s.sessionId);
          for (const status of ['Đã thanh toán', 'Thất bại']) {
            await fixtureResult(next.sessionId, { status });
            before = await snapshot();
            r = await resume().expect(200);
            assert.equal(r.body.session.checkoutUrl, null);
            assert.equal(r.body.session.resumeUnavailableReason, 'processed');
            assert.deepEqual(await snapshot(), before);
          }
          await finalReady();
          await pool.query(
            "UPDATE gradstudio.bookings SET status='Chờ cọc 30%' WHERE id='GS-1023'",
          );
          r = await resume().expect(200);
          assert.equal(r.body.canCheckout, false);
          assert.equal(
            r.body.depositHeldReason,
            'schedule-taken-by-other-booking',
          );
          await checkout()
            .expect(409)
            .then((r) => assert.equal(r.body.error.code, 'DUPLICATE_PAYMENT'));
        },
      );
      await t.test(
        'R8 pending reconciliation and changed booking eligibility suppress continuation',
        async () => {
          const s = await session();
          await pool.query(
            "UPDATE gradstudio.bookings SET status='Đã hủy',cancel_reason='isolated test cancellation' WHERE id='GS-1023'",
          );
          let r = await resume().expect(200);
          assert.equal(r.body.session.checkoutUrl, null);
          assert.equal(r.body.session.resumeUnavailableReason, 'ineligible');
          await pool.query(
            "UPDATE gradstudio.bookings SET status='Chờ cọc 30%' WHERE id='GS-1023'",
          );
          await pool.query(
            "UPDATE gradstudio.payment_sessions SET reconciliation_required=true,reconciliation_reason='provider-review-required' WHERE id=$1",
            [s.sessionId],
          );
          r = await resume().expect(200);
          assert.equal(r.body.session.checkoutUrl, null);
          assert.equal(r.body.canCheckout, false);
          assert.equal(
            r.body.session.resumeUnavailableReason,
            'reconciliation-required',
          );
        },
      );
      await t.test(
        'R8 insert/update forced failures roll back expiry retirement and insert together, then recover',
        async () => {
          const s = await session();
          await age(s.sessionId);
          for (const operation of ['INSERT', 'UPDATE']) {
            await pool.query(
              "CREATE FUNCTION gradstudio.reject_payment_test() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'forced payment write failure'; END $$",
            );
            try {
              // Operation is one of the source-literal SQL identifiers above.
              await pool.query(
                `CREATE TRIGGER reject_payment_test AFTER ${operation} ON gradstudio.payment_sessions FOR EACH ROW EXECUTE FUNCTION gradstudio.reject_payment_test()`,
              );
              await refuse(
                { bookingId: 'GS-1023', phase: 'deposit' },
                500,
                'INTERNAL_ERROR',
              );
            } finally {
              await pool.query(
                'DROP TRIGGER IF EXISTS reject_payment_test ON gradstudio.payment_sessions',
              );
              await pool.query(
                'DROP FUNCTION gradstudio.reject_payment_test()',
              );
            }
          }
          const next = await session();
          assert.notEqual(next.sessionId, s.sessionId);
        },
      );
      await t.test(
        'R8 eligibility is reread after waiting for booking lock; a new paid phase cannot be charged',
        async () => {
          const lock = await pool.connect();
          let pending;
          try {
            await lock.query('BEGIN');
            await lock.query(
              "SELECT id FROM gradstudio.bookings WHERE id='GS-1023' FOR UPDATE",
            );
            pending = checkout().then((r) => r);
            // Poll actual PostgreSQL lock wait; no arbitrary delay establishes ordering.
            let waiting = false;
            for (let n = 0; n < 100; n++) {
              const r = await pool.query(
                "SELECT EXISTS(SELECT 1 FROM pg_stat_activity WHERE datname=current_database() AND pid<>pg_backend_pid() AND wait_event_type='Lock' AND query LIKE '%gradstudio.bookings%') AS waiting",
              );
              if (r.rows[0].waiting) {
                waiting = true;
                break;
              }
              await new Promise((resolve) => setTimeout(resolve, 10));
            }
            assert.equal(waiting, true);
            await lock.query(
              "INSERT INTO gradstudio.payment_evidence(id,booking_id,phase,source,evidence_kind,applied_to_booking,applied_amount,recorded_at) VALUES('new_paid','GS-1023','deposit','historical_seed','capture',true,540000,now())",
            );
            await lock.query('COMMIT');
            const r = await pending;
            assert.equal(r.status, 409);
            assert.equal(r.body.error.code, 'DUPLICATE_PAYMENT');
            assert.equal(
              (
                await pool.query(
                  'SELECT count(*)::int AS n FROM gradstudio.payment_sessions',
                )
              ).rows[0].n,
              0,
            );
          } finally {
            await lock.query('ROLLBACK');
            lock.release();
            if (pending) await pending;
          }
          await pool.query(
            "DELETE FROM gradstudio.payment_evidence WHERE id='new_paid'",
          );
          await session();
        },
      );
    } finally {
      await pool.end();
    }
  },
);
