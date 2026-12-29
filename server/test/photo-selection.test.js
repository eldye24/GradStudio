import assert from 'node:assert/strict';
import { createHmac, randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config/env.js';
import { transaction } from '../src/db/chat.js';
import { insertFixtures, managedTables } from '../src/db/fixtures.js';
import { migrate } from '../src/db/migrate.js';
import { createPool } from '../src/db/pool.js';
import { resolveTestDatabaseUrl } from '../test-support/database-url.js';

const bookingId = 'GS-1023';
const signingKey = 'R5 local callback test key';
const timestamp = '2026-10-25T07:00:00Z';
const existing = ['prv_02', 'prv_01'];

function signedReturn(session) {
  const checkout = new URL(session.checkoutUrl).searchParams;
  const fields = {
    vnp_Amount: String(session.amount * 100),
    vnp_BankCode: 'NCB',
    vnp_OrderInfo: checkout.get('vnp_OrderInfo'),
    vnp_ResponseCode: '00',
    vnp_TmnCode: 'TEST1234',
    vnp_TransactionNo: '123450001',
    vnp_TransactionStatus: '00',
    vnp_TxnRef: session.providerTxnRef,
  };
  const query = new URLSearchParams(Object.entries(fields).sort()).toString();
  return (
    query +
    '&vnp_SecureHash=' +
    createHmac('sha512', signingKey).update(query).digest('hex')
  );
}

test(
  'R5 photo selection through HTTP on isolated PostgreSQL',
  { timeout: 90000 },
  async (t) => {
    const databaseUrl = resolveTestDatabaseUrl().href;
    const config = loadConfig({
      envFile: false,
      source: {
        DATABASE_URL: databaseUrl,
        JWT_SECRET: randomBytes(32).toString('hex'),
        APP_NOW: timestamp,
        VNP_TMN_CODE: 'TEST1234',
        VNP_HASH_SECRET: signingKey,
        VNP_URL: 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html',
        VNP_RETURN_URL: 'http://localhost:4173/payment/vnpay-return',
      },
    });
    const pool = createPool({ databaseUrl });
    t.after(() => pool.end());
    const app = createApp({ pool, config });
    const tokens = new Map();

    function api(method, path, token = tokens.get('linh')) {
      const req = request(app)[method]('/api' + path);
      return token ? req.auth(token, { type: 'bearer' }) : req;
    }
    function put(body, { id = bookingId, token = tokens.get('linh') } = {}) {
      return api('put', '/bookings/' + id + '/selected-photos', token).send(
        body,
      );
    }
    const save = (ids) => put({ selectedPhotoIds: ids });
    const get = async (id = bookingId) =>
      (await api('get', '/bookings/' + id).expect(200)).body.booking;
    const checkout = () =>
      api('post', '/payments/checkout').send({ bookingId, phase: 'final' });
    // A signed test return verifies local callback behavior without contacting VNPay.
    const settle = (session) =>
      api('post', '/payments/callback').send({
        vnpayReturnQuery: signedReturn(session),
      });
    async function refuse(req, status, code, field) {
      const { body } = await req.expect(status);
      assert.deepEqual(Object.keys(body), ['error']);
      assert.equal(body.error.code, code);
      assert.ok(body.error.message);
      assert.ok(Array.isArray(body.error.details));
      if (field)
        assert.deepEqual(
          body.error.details.map((detail) => detail.field),
          [field],
        );
    }
    async function effects() {
      const { rows } = await pool.query(
        "SELECT 'payment' AS kind,to_jsonb(e) AS value FROM gradstudio.payment_evidence e WHERE booking_id=$1 " +
          "UNION ALL SELECT 'task',to_jsonb(t) FROM gradstudio.staff_tasks t WHERE booking_id=$1 ORDER BY kind,value",
        [bookingId],
      );
      return rows;
    }

    const catalog = JSON.parse(
      await readFile(new URL('../db/fixtures/catalog.json', import.meta.url)),
    );
    async function reset() {
      await transaction(pool, async (client) => {
        await migrate(client);
        await client.query(
          'TRUNCATE ' +
            managedTables.map((table) => 'gradstudio.' + table).join(','),
        );
        await insertFixtures(client, catalog, 100);
      });
    }

    await reset();
    for (const name of ['linh', 'customer2', 'thao']) {
      const { body } = await api('post', '/auth/login', null)
        .send({ email: name + '@gradstudio.test', password: 'password123' })
        .expect(200);
      tokens.set(name, body.token);
    }
    t.beforeEach(reset);

    await t.test(
      'R5 booking detail reports photography completion independently of selection and payment',
      async () => {
        const ready = await get();
        assert.equal(ready.photographyCompleted, true);
        assert.deepEqual(ready.selectedPhotoIds, []);
        assert.equal(ready.paymentSummary.remainingPaymentLocked, true);
        assert.equal(ready.paymentSummary.remainingPaid, false);
        assert.equal((await get('GS-1025')).photographyCompleted, true);

        await pool.query(
          "UPDATE gradstudio.staff_tasks SET status='Đang làm' WHERE id='task_1023_shoot'",
        );
        assert.equal((await get()).photographyCompleted, false);

        await pool.query(
          "DELETE FROM gradstudio.staff_tasks WHERE id='task_1023_shoot'",
        );
        assert.equal((await get()).photographyCompleted, false);
      },
    );

    await t.test(
      'R5 saves and replaces in request order, updates GET and enables checkout from persisted selection',
      async () => {
        const initial = await get();
        const before = await effects();
        assert.equal(initial.paymentSummary.remainingPaymentLocked, true);
        await refuse(checkout(), 409, 'INVALID_STATE_TRANSITION');

        const { body } = await save(existing).expect(200);
        assert.deepEqual(body, {
          bookingId,
          selectedCount: 2,
          editedPhotoLimit: 30,
          selectedPhotoIds: existing,
          remainingPaymentLocked: false,
          remainingPaymentLockReason: null,
          updatedAt: timestamp,
        });
        const saved = await get();
        assert.deepEqual(saved.selectedPhotoIds, existing);
        assert.equal(saved.updatedAt, body.updatedAt);
        assert.equal(
          saved.paymentSummary.remainingPaymentLocked,
          body.remainingPaymentLocked,
        );
        assert.equal(
          saved.paymentSummary.remainingPaymentLockReason,
          body.remainingPaymentLockReason,
        );
        assert.equal(saved.paymentSummary.remainingPaid, false);
        assert.equal(saved.status, initial.status);
        assert.deepEqual(await effects(), before);

        const {
          body: { session },
        } = await checkout().expect(201);
        assert.equal(session.amount, saved.paymentSummary.remainingAmount);
        await save(['prv_01']).expect(200);
        assert.deepEqual((await get()).selectedPhotoIds, ['prv_01']);
        await settle(session).expect(200);
        const settled = await get();
        assert.equal(settled.paymentSummary.remainingPaid, true);
        assert.equal(settled.status, 'Đã đặt lịch');
        assert.deepEqual(settled.selectedPhotoIds, ['prv_01']);
      },
    );

    await t.test(
      'R5 uses the booking limit and rejects invalid, duplicate and foreign photo IDs without changes',
      async () => {
        await pool.query(
          'UPDATE gradstudio.bookings SET edited_photo_limit=1 WHERE id=$1',
          [bookingId],
        );
        const { body } = await save(['prv_02']).expect(200);
        assert.equal(body.editedPhotoLimit, 1);
        const before = await get();
        const field = 'selectedPhotoIds';
        await refuse(
          put({ selectedPhotoIds: existing, editedPhotoLimit: 50 }),
          400,
          'PHOTO_LIMIT_EXCEEDED',
          field,
        );
        await refuse(save([]), 400, 'PHOTO_SELECTION_EMPTY', field);
        for (const value of [
          'prv_01',
          [7],
          [' '],
          ['prv_\0bad'],
          ['prv_01', 'prv_01'],
          ['prv_missing'],
          ['prv_1025_01'],
        ]) {
          await refuse(save(value), 400, 'VALIDATION_ERROR', field);
        }
        await refuse(put({}), 400, 'VALIDATION_ERROR', field);
        await refuse(
          put({ selectedPhotoIds: ['prv_01'] }, { id: '%00' }),
          400,
          'VALIDATION_ERROR',
          'bookingId',
        );
        await refuse(
          put({ selectedPhotoIds: ['prv_01'] }, { id: '%ZZ' }),
          400,
          'VALIDATION_ERROR',
          'bookingId',
        );
        await refuse(
          put({ selectedPhotoIds: ['prv_01'] }, { id: 'GS-99999' }),
          404,
          'NOT_FOUND',
        );
        assert.deepEqual(await get(), before);
      },
    );

    await t.test(
      'R5 requires an authenticated active customer who owns the booking',
      async () => {
        await save(existing).expect(200);
        const before = await get();
        const attempt = (token) =>
          put({ selectedPhotoIds: ['prv_01'] }, { token });
        await refuse(attempt(null), 401, 'UNAUTHORIZED');
        await refuse(attempt('invalid-token'), 401, 'UNAUTHORIZED');
        await refuse(attempt(tokens.get('customer2')), 403, 'FORBIDDEN');
        await refuse(attempt(tokens.get('thao')), 403, 'FORBIDDEN');
        await pool.query(
          "UPDATE gradstudio.users SET active=false WHERE id='usr_linh'",
        );
        try {
          await refuse(attempt(tokens.get('linh')), 401, 'UNAUTHORIZED');
        } finally {
          await pool.query(
            "UPDATE gradstudio.users SET active=true WHERE id='usr_linh'",
          );
        }
        assert.deepEqual(await get(), before);
      },
    );

    await t.test(
      'R5 rejects wrong booking and photography states, and preserves the fully paid GS-1025 selection',
      async () => {
        const paid = await get('GS-1025');
        assert.equal(paid.paymentSummary.remainingPaid, true);
        await refuse(
          put({ selectedPhotoIds: paid.selectedPhotoIds }, { id: paid.id }),
          409,
          'PHOTO_SELECTION_LOCKED',
          'selectedPhotoIds',
        );
        assert.deepEqual(await get(paid.id), paid);
        for (const status of ['Chờ cọc 30%', 'Đã hủy']) {
          await pool.query(
            "UPDATE gradstudio.bookings SET status=$2,cancel_reason=CASE WHEN $2='Đã hủy' THEN 'fixture' ELSE NULL END WHERE id=$1",
            [bookingId, status],
          );
          const before = await get();
          await refuse(save(existing), 409, 'INVALID_STATE_TRANSITION');
          assert.deepEqual(await get(), before);
        }
        await pool.query(
          "UPDATE gradstudio.bookings SET status='Đã đặt lịch',cancel_reason=NULL WHERE id=$1",
          [bookingId],
        );
        await pool.query(
          "UPDATE gradstudio.staff_tasks SET status='Đang làm' WHERE booking_id=$1 AND task_type='photography'",
          [bookingId],
        );
        const before = await get();
        await refuse(save(existing), 409, 'INVALID_STATE_TRANSITION');
        assert.deepEqual(await get(), before);
      },
    );

    await t.test(
      'R5 ignores a late locally verified capture that settlement did not apply',
      async () => {
        await save(existing).expect(200);
        const {
          body: { session },
        } = await checkout().expect(201);
        await pool.query(
          "UPDATE gradstudio.payment_sessions SET created_at=now()-interval '16 minutes',expires_at=now()-interval '1 minute' WHERE id=$1",
          [session.sessionId],
        );
        const { body } = await settle(session).expect(200);
        assert.equal(
          body.session.reconciliationReason,
          'captured-after-expiry',
        );
        await save(['prv_02']).expect(200);
        const booking = await get();
        assert.equal(booking.paymentSummary.remainingPaid, false);
        assert.deepEqual(booking.selectedPhotoIds, ['prv_02']);
        await refuse(checkout(), 409, 'PAYMENT_RECONCILIATION_REQUIRED');
      },
    );

    await t.test(
      'R5 rolls back the deletion and partial insert when writing the second row fails',
      async () => {
        await save(['prv_02']).expect(200);
        const before = await get();
        await pool.query(
          'ALTER TABLE gradstudio.photo_selections ADD CONSTRAINT r5_test_second_row CHECK (position <> 2)',
        );
        try {
          await save(existing).expect(500);
          assert.deepEqual(await get(), before);
        } finally {
          await pool.query(
            'ALTER TABLE gradstudio.photo_selections DROP CONSTRAINT r5_test_second_row',
          );
        }
      },
    );

    async function waitForBlockedBy(pid) {
      for (let tries = 0; tries < 250; tries++) {
        const {
          rows: [row],
        } = await pool.query(
          'SELECT pid FROM pg_stat_activity WHERE datname=current_database() AND $1=ANY(pg_blocking_pids(pid))',
          [pid],
        );
        if (row) return row.pid;
        await delay(20);
      }
      assert.fail('Expected a PostgreSQL lock wait');
    }

    for (const saveFirst of [true, false]) {
      await t.test(
        'R5 serializes concurrent selection and settlement with ' +
          (saveFirst ? 'selection' : 'settlement') +
          ' first',
        async () => {
          await save(['prv_01']).expect(200);
          const {
            body: { session },
          } = await checkout().expect(201);
          const gate = await pool.connect();
          const requests = [];
          try {
            await gate.query('BEGIN');
            // Queue both transactions behind the shared owner lock, checking the
            // wait graph before admitting each one so HTTP scheduling cannot pick the winner.
            await gate.query(
              "SELECT id FROM gradstudio.users WHERE id='usr_linh' FOR UPDATE",
            );
            const pendingSave = () =>
              save(existing).then((response) => response);
            const pendingSettlement = () =>
              settle(session).then((response) => response);
            requests.push((saveFirst ? pendingSave : pendingSettlement)());
            const firstWaiter = await waitForBlockedBy(gate.processID);
            requests.push((saveFirst ? pendingSettlement : pendingSave)());
            await waitForBlockedBy(firstWaiter);
            await gate.query('COMMIT');
            const [first, second] = await Promise.all(requests);
            assert.equal(first.status, 200);
            assert.equal(second.status, saveFirst ? 200 : 409);
            if (!saveFirst)
              assert.equal(second.body.error.code, 'PHOTO_SELECTION_LOCKED');
            const booking = await get();
            assert.equal(booking.paymentSummary.remainingPaid, true);
            assert.deepEqual(
              booking.selectedPhotoIds,
              saveFirst ? existing : ['prv_01'],
            );
          } finally {
            await gate.query('ROLLBACK');
            gate.release();
            await Promise.allSettled(requests);
          }
        },
      );
    }
  },
);
