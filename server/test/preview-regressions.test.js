import assert from 'node:assert/strict';
import { test } from 'node:test';
import { request as httpRequest } from 'node:http';
import { once } from 'node:events';
import { createHmac } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import request from 'supertest';
import { setup } from '../test-support/g8.js';

async function startSlowUpload(c, bookingId) {
  const server = c.app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const req = httpRequest({
    host: '127.0.0.1',
    port: server.address().port,
    method: 'POST',
    path: `/api/bookings/${bookingId}/previews`,
    headers: {
      Authorization: 'Bearer ' + c.tokens.tuan,
      'Content-Type': 'multipart/form-data; boundary=g8slow',
    },
  });
  const response = new Promise((resolve, reject) => {
    req.on('error', reject);
    req.on('response', (res) => {
      const chunks = [];
      res.on('data', (b) => chunks.push(b));
      res.on('error', reject);
      res.on('end', () =>
        resolve({
          status: res.statusCode,
          body: JSON.parse(Buffer.concat(chunks).toString()),
        }),
      );
    });
  });
  // Do not finish the part until the competing callback/state mutation completes.
  req.write(
    '--g8slow\r\nContent-Disposition: form-data; name="photos"; filename="slow.png"\r\nContent-Type: image/png\r\n\r\n',
  );
  req.write(c.png.subarray(0, 16));
  try {
    const deadline = Date.now() + 3000;
    for (;;) {
      if (
        (await c.files()).some(
          ([key, bytes]) =>
            key.startsWith('batch-') &&
            Buffer.from(bytes, 'base64').length === 16,
        )
      )
        break;
      assert.ok(
        Date.now() < deadline,
        'Server must receive the first image bytes before concurrency is tested.',
      );
      await delay(10);
    }
  } catch (error) {
    req.end(
      Buffer.concat([c.png.subarray(16), Buffer.from('\r\n--g8slow--\r\n')]),
    );
    await response.catch(() => {});
    await new Promise((resolve) => server.close(resolve));
    throw error;
  }
  return {
    finish: async () => {
      req.end(
        Buffer.concat([c.png.subarray(16), Buffer.from('\r\n--g8slow--\r\n')]),
      );
      try {
        return await response;
      } finally {
        await new Promise((resolve) => server.close(resolve));
      }
    },
  };
}

async function beforeUploadEnds(promise) {
  let timer;
  try {
    return await Promise.race([
      promise.then((result) => ({ result })),
      new Promise((resolve) => {
        timer = setTimeout(() => resolve(null), 1500);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

test(
  'R6 S1 S4 S5 slow preview upload and encoded-path regressions',
  { timeout: 60000 },
  async (t) => {
    const c = await setup(t);
    t.beforeEach(c.reset);
    await t.test(
      'R6 S5 slow file reception does not block final payment callback or force reconciliation',
      async () => {
        await c.pool.query(
          "INSERT INTO gradstudio.photo_selections VALUES('GS-1023','prv_01',1)",
        );
        const s = (
          await c
            .auth(request(c.app).post('/api/payments/checkout'), 'linh')
            .send({ bookingId: 'GS-1023', phase: 'final' })
            .expect(201)
        ).body.session;
        const fields = {
          vnp_Amount: '126000000',
          vnp_BankCode: 'NCB',
          vnp_OrderInfo: new URL(s.checkoutUrl).searchParams.get(
            'vnp_OrderInfo',
          ),
          vnp_ResponseCode: '00',
          vnp_TmnCode: 'TEST1234',
          vnp_TransactionNo: '882341',
          vnp_TransactionStatus: '00',
          vnp_TxnRef: s.providerTxnRef,
        };
        const encode = (v) => encodeURIComponent(v).replace(/%20/g, '+');
        const raw = Object.keys(fields)
          .sort()
          .map((k) => encode(k) + '=' + encode(fields[k]))
          .join('&');
        const signed =
          raw +
          '&vnp_SecureHash=' +
          createHmac('sha512', c.config.vnpay.hashSecret)
            .update(raw)
            .digest('hex');
        const slow = await startSlowUpload(c, 'GS-1023');
        const callback = c
          .auth(request(c.app).post('/api/payments/callback'), 'linh')
          .send({ vnpayReturnQuery: signed })
          .then((r) => r);
        let early, uploaded;
        try {
          early = await beforeUploadEnds(callback);
        } finally {
          uploaded = await slow.finish();
          await callback;
        }
        assert.ok(
          early,
          'Callback must finish while the upload request is still receiving bytes.',
        );
        assert.equal(
          early.result.status,
          200,
          JSON.stringify(early.result.body),
        );
        assert.equal(early.result.body.session.reconciliationRequired, false);
        assert.equal(uploaded.status, 201, JSON.stringify(uploaded.body));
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
      'S4 S5 authorization/state changes during reception are rechecked and clean the batch',
      async () => {
        // API cancellation/reassignment is outside G8; controlled SQL changes only this test DB.
        for (const [change, status] of [
          ["status='Đã hủy',cancel_reason='cancel during upload'", 409],
          ["photographer_id='usr_staff3',retoucher_id='usr_staff3'", 403],
        ]) {
          await c.reset();
          const before = await c.snapshot();
          const slow = await startSlowUpload(c, 'GS-1027');
          const mutation = c.pool.query(
            'UPDATE gradstudio.bookings SET ' + change + " WHERE id='GS-1027'",
          );
          let early, uploaded;
          try {
            early = await beforeUploadEnds(mutation);
          } finally {
            uploaded = await slow.finish();
            await mutation;
          }
          assert.ok(
            early,
            'Booking mutations must not wait for unfinished multipart reception.',
          );
          assert.equal(uploaded.status, status, JSON.stringify(uploaded.body));
          assert.deepEqual(await c.snapshot(), before);
        }
      },
    );
    await t.test(
      'S1 malformed booking/photo URL segments report each actual field, with auth-first and success controls',
      async () => {
        const good = '/api/bookings/GS-1023/previews/prv_01';
        assert.deepEqual(
          (await c.auth(request(c.app).get(good), 'linh').expect(200)).body,
          c.png,
        );
        const cases = [
          ['get', '/api/bookings/%E0%A4/previews/prv_01', ['bookingId']],
          ['get', '/api/bookings/GS-1023/previews/%E0%A4', ['photoId']],
          [
            'get',
            '/api/bookings/%E0%A4/previews/%FF',
            ['bookingId', 'photoId'],
          ],
          ['post', '/api/bookings/%E0%A4/previews', ['bookingId']],
          ['get', '/api/bookings/%E0%A4', ['bookingId']],
        ];
        const before = await c.snapshot();
        for (const [method, path, fields] of cases) {
          const r = await c
            .auth(
              request(c.app)[method](path),
              method === 'post' ? 'tuan' : 'linh',
            )
            .expect(400);
          assert.equal(r.body.error.code, 'VALIDATION_ERROR');
          assert.deepEqual(
            r.body.error.details.map((d) => d.field),
            fields,
          );
          for (const detail of r.body.error.details) assert.ok(detail.message);
          await request(c.app)[method](path).expect(401);
        }
        assert.deepEqual(
          (
            await c
              .auth(
                request(c.app).get('/api/bookings/%47S-1023/previews/%70rv_01'),
                'linh',
              )
              .expect(200)
          ).body,
          c.png,
        );
        assert.deepEqual(await c.snapshot(), before);
      },
    );
  },
);
