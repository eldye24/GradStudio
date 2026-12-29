import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { createHmac } from 'node:crypto';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { setup } from '../test-support/g8.js';
import { createApp } from '../src/app.js';
import { createPool } from '../src/db/pool.js';

test(
  'R6 S1 S4 S5 protected preview reads and G8 integration',
  { timeout: 120000 },
  async (t) => {
    const c = await setup(t);
    t.beforeEach(c.reset);
    const get = (id, name = 'linh', booking = 'GS-1027', target = c.app) =>
      c.auth(
        request(target).get(`/api/bookings/${booking}/previews/${id}`),
        name,
      );
    const patch = (id, status, name = 'tuan') =>
      c
        .auth(request(c.app).patch('/api/staff/tasks/' + id), name)
        .send({ status });
    const checkout = () =>
      c
        .auth(request(c.app).post('/api/payments/checkout'), 'linh')
        .send({ bookingId: 'GS-1023', phase: 'final' });
    const prepareFinal = async () =>
      c.pool.query(
        "INSERT INTO gradstudio.photo_selections VALUES('GS-1023','prv_01',1)",
      );
    await t.test(
      'S4 S5 each allowed reader receives exact uploaded and seeded bytes, private headers and no public bypass',
      async () => {
        const r = await c
          .upload([
            { bytes: c.png },
            { bytes: c.jpeg, mime: 'image/jpeg', filename: 'x.jpg' },
            { bytes: c.webp, mime: 'image/webp', filename: 'x.webp' },
          ])
          .expect(201);
        for (const [i, p] of r.body.previewPhotos.entries())
          for (const name of ['linh', 'thao', 'tuan', 'mai']) {
            const read = await get(p.id, name).expect(200);
            assert.deepEqual(read.body, [c.png, c.jpeg, c.webp][i]);
            assert.equal(
              read.headers['content-type'],
              ['image/png', 'image/jpeg', 'image/webp'][i],
            );
            assert.equal(read.headers['cache-control'], 'private, no-store');
          }
        assert.deepEqual(
          (await get('prv_01', 'linh', 'GS-1023').expect(200)).body,
          c.png,
        );
        const detail = await c
          .auth(request(c.app).get('/api/bookings/GS-1027'), 'linh')
          .expect(200);
        assert.equal(detail.body.booking.previewPhotos.length, 3);
        for (const p of detail.body.booking.previewPhotos)
          assert.ok(!p.url.includes('token'));
        for (const path of [
          '/assets/previews/prv_01.png',
          '/uploads/gradstudio-managed/prv_01.png',
          '/api/../assets/previews/prv_01.png',
        ])
          await request(c.app).get(path).expect(404);
      },
    );
    await t.test(
      'S1 S4 wrong role/ownership, tokens, cross-booking IDs and malformed paths are denied',
      async () => {
        const p = (await c.upload([{ bytes: c.png }]).expect(201)).body
          .previewPhotos[0];
        await get(p.id).expect(200);
        for (const name of ['customer2', 'staff3', 'superadmin'])
          await get(p.id, name).expect(403);
        for (const name of [
          null,
          'invalid',
          jwt.sign({ sub: 'usr_linh', role: 'Customer' }, c.config.jwtSecret, {
            expiresIn: -1,
          }),
        ])
          await get(p.id, name).expect(401);
        await c.pool.query(
          "UPDATE gradstudio.users SET active=false WHERE id='usr_linh'",
        );
        await get(p.id).expect(401);
        await c.pool.query(
          "UPDATE gradstudio.users SET active=true WHERE id='usr_linh'",
        );
        await get('prv_01').expect(404);
        await get('missing').expect(404);
        await get(p.id, 'linh', 'missing').expect(404);
        for (const id of ['%00', '%20', '%E0%A4']) await get(id).expect(400);
        await get(encodeURIComponent("' OR 1=1--")).expect(404);
        await get(p.id, 'linh', '%E0%A4').expect(400);
        const row = (
          await c.pool.query(
            'SELECT * FROM gradstudio.preview_photos WHERE id=$1',
            [p.id],
          )
        ).rows[0];
        await rm(join(c.folder, row.storage_key));
        const missing = await get(p.id).expect(404);
        assert.equal(missing.body.error.code, 'NOT_FOUND');
        assert.ok(!JSON.stringify(missing.body).includes(c.folder));
      },
    );
    await t.test(
      'S4 S5 storage and metadata survive app/pool recreation without reseeding',
      async () => {
        const p = (await c.upload([{ bytes: c.png }]).expect(201)).body
          .previewPhotos[0];
        const pool = createPool({ databaseUrl: c.config.databaseUrl });
        try {
          const next = createApp({ pool, config: c.config });
          assert.deepEqual(
            (await get(p.id, 'linh', 'GS-1027', next).expect(200)).body,
            c.png,
          );
          const detail = await c
            .auth(request(next).get('/api/bookings/GS-1027'), 'linh')
            .expect(200);
          assert.equal(detail.body.booking.previewPhotos[0].id, p.id);
        } finally {
          await pool.end();
        }
      },
    );
    await t.test(
      'R6 concurrent checkout and task regression cannot both succeed',
      async () => {
        await prepareFinal();
        const [a, b] = await Promise.all([
          checkout(),
          patch('task_1023_shoot', 'Đang làm'),
        ]);
        assert.ok(
          (a.status === 201 && b.status === 409) ||
            (a.status === 409 && b.status === 200),
          JSON.stringify([a.body, b.body]),
        );
        const row = (
          await c.pool.query(
            "SELECT status FROM gradstudio.staff_tasks WHERE id='task_1023_shoot'",
          )
        ).rows[0];
        if (a.status === 201) assert.equal(row.status, 'Hoàn thành');
      },
    );
    await t.test(
      'R6 signed final settlement and completed task regression serialize with preserved eligibility',
      async () => {
        await prepareFinal();
        const s = (await checkout().expect(201)).body.session;
        const fields = {
          vnp_Amount: '126000000',
          vnp_BankCode: 'NCB',
          vnp_OrderInfo: 'GradStudio GS1023 final',
          vnp_PayDate: '20261216220000',
          vnp_ResponseCode: '00',
          vnp_TmnCode: 'TEST1234',
          vnp_TransactionNo: '982341',
          vnp_TransactionStatus: '00',
          vnp_TxnRef: s.providerTxnRef,
        };
        const encode = (value) =>
          encodeURIComponent(value).replace(/%20/g, '+');
        const raw = Object.keys(fields)
          .sort()
          .map((k) => encode(k) + '=' + encode(fields[k]))
          .join('&');
        const query =
          raw +
          '&vnp_SecureHash=' +
          createHmac('sha512', c.config.vnpay.hashSecret)
            .update(raw)
            .digest('hex');
        const [settled, task] = await Promise.all([
          c
            .auth(request(c.app).post('/api/payments/callback'), 'linh')
            .send({ vnpayReturnQuery: query }),
          patch('task_1023_shoot', 'Đang làm'),
        ]);
        assert.equal(settled.status, 200, JSON.stringify(settled.body));
        assert.equal(task.status, 409);
        assert.equal(
          (
            await c.pool.query(
              "SELECT status FROM gradstudio.staff_tasks WHERE id='task_1023_shoot'",
            )
          ).rows[0].status,
          'Hoàn thành',
        );
        assert.equal(
          (
            await c.pool.query(
              "SELECT count(*)::integer AS n FROM gradstudio.payment_evidence WHERE booking_id='GS-1023' AND phase='final' AND applied_to_booking",
            )
          ).rows[0].n,
          1,
        );
      },
    );
    await t.test(
      'S5 ten accepted files and concurrent batches retain full gallery',
      async () => {
        const [a, b] = await Promise.all([
          c.upload(Array.from({ length: 10 }, () => ({ bytes: c.png }))),
          c.upload([{ bytes: c.jpeg }]),
        ]);
        assert.equal(a.status, 201, JSON.stringify(a.body));
        assert.equal(b.status, 201, JSON.stringify(b.body));
        const detail = await c
          .auth(request(c.app).get('/api/bookings/GS-1027'), 'linh')
          .expect(200);
        assert.equal(detail.body.booking.previewPhotos.length, 11);
      },
    );
  },
);
