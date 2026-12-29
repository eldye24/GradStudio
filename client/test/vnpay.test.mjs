import test from 'node:test';
import assert from 'node:assert/strict';
import {
  checkoutUrl,
  verifyPaymentReturn,
  paymentView,
  paymentError,
  formatWireAmount,
} from '../src/payments/vnpay.js';

test('R8 Admin late receipts format exact wire amounts without precision loss', () => {
  assert.equal(formatWireAmount('54000000'), '540.000 ₫');
  assert.equal(formatWireAmount('126000000'), '1.260.000 ₫');
  assert.equal(
    formatWireAmount('9007199254740993123'),
    '90.071.992.547.409.931,23 ₫',
  );
  assert.equal(formatWireAmount('invalid'), 'Không xác định');
});

test('R8 checkout preserves signed sandbox URL and rejects unsafe destinations', () => {
  const url =
    'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html?vnp_OrderInfo=a%2Bb+%20&vnp_SecureHash=abc';
  assert.equal(checkoutUrl(url), url);
  for (const bad of [
    '/payment/test',
    'http://sandbox.vnpayment.vn/paymentv2/vpcpay.html',
    'https://sandbox.vnpayment.vn.evil.test/',
    'https://evil.test/',
    'https://user@sandbox.vnpayment.vn/paymentv2/vpcpay.html',
  ])
    assert.throws(() => checkoutUrl(bad));
});
test('R8 return preserves raw query, bearer token, body and coalesces concurrent verification', async () => {
  const calls = [];
  const request = async (...args) => {
    calls.push(args);
    return { session: { status: 'Đã thanh toán' } };
  };
  const raw = 'vnp_OrderInfo=a%2Bb+%20&vnp_X=&vnp_SecureHash=ABC';
  const [a, b] = await Promise.all([
    verifyPaymentReturn(raw, 'token', request),
    verifyPaymentReturn(raw, 'token', request),
  ]);
  assert.equal(a, b);
  assert.deepEqual(calls, [
    [
      '/api/payments/callback',
      { method: 'POST', token: 'token', body: { vnpayReturnQuery: raw } },
    ],
  ]);
  await assert.rejects(verifyPaymentReturn('', 'token', request));
});
test('R4/R8 held deposit, final, verified failure and reconciliation stay distinct', () => {
  assert.match(
    paymentView({
      session: { status: 'Đã thanh toán' },
      depositHeldReason: 'schedule-taken-by-other-booking',
    }),
    /đổi giờ/,
  );
  assert.match(
    paymentView({ session: { status: 'Đã thanh toán', phase: 'final' } }),
    /70%/,
  );
  assert.match(
    paymentView({
      session: { status: 'Đã thanh toán', reconciliationRequired: true },
    }),
    /đối soát/,
  );
  assert.match(
    paymentView({ session: { status: 'Thất bại', failureReason: 'Đã hủy' } }),
    /Đã hủy/,
  );
  for (const code of [
    'INVALID_STATE_TRANSITION',
    'PAYMENT_REFERENCE_MISMATCH',
    'PAYMENT_WINDOW_EXPIRED',
    'PAYMENT_AMOUNT_MISMATCH',
    'PAYMENT_SIGNATURE_INVALID',
  ])
    assert.match(paymentError({ code, message: code }), new RegExp(code));
  assert.match(paymentError(new TypeError('fetch failed')), /Chưa xác minh/);
});

// A controlled HTTP transport verifies the client contract; it is not a gateway or settlement proof.
import http from 'node:http';
import { startPayment } from '../src/payments/vnpay.js';
import { apiFetch } from '../src/api/apiFetch.js';
test('R8 HTTP checkout phases, raw callback, 401 and network retry', async () => {
  const received = [];
  let status = 200;
  const server = http.createServer(async (req, res) => {
    let raw = '';
    for await (const part of req) raw += part;
    received.push({
      path: req.url,
      token: req.headers.authorization,
      body: JSON.parse(raw),
    });
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify(
        status === 401
          ? { error: { code: 'UNAUTHORIZED', message: 'Expired' } }
          : {
              session: {
                checkoutUrl:
                  'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html?vnp_X=a%2Bb',
              },
            },
      ),
    );
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (path, init) =>
    originalFetch(`http://127.0.0.1:${server.address().port}${path}`, init);
  try {
    for (const phase of ['deposit', 'final'])
      await startPayment('GS-example', phase, 'jwt');
    assert.deepEqual(
      received.map((r) => r.body),
      [
        { bookingId: 'GS-example', phase: 'deposit' },
        { bookingId: 'GS-example', phase: 'final' },
      ],
    );
    const raw = 'vnp_X=%2b+%20&vnp_SecureHash=A';
    await verifyPaymentReturn(raw, 'jwt');
    assert.deepEqual(received[2], {
      path: '/api/payments/callback',
      token: 'Bearer jwt',
      body: { vnpayReturnQuery: raw },
    });
    status = 401;
    let unauthorized = false;
    apiFetch.onUnauthorized = (_error, token) => {
      unauthorized = token === 'jwt';
    };
    await assert.rejects(verifyPaymentReturn(raw, 'jwt'), { status: 401 });
    assert.equal(unauthorized, true);
    status = 200;
    await verifyPaymentReturn(raw, 'new-jwt');
    globalThis.fetch = async () => {
      throw new TypeError('network offline');
    };
    await assert.rejects(verifyPaymentReturn(raw, 'jwt'));
    globalThis.fetch = (path, init) =>
      originalFetch(`http://127.0.0.1:${server.address().port}${path}`, init);
    await verifyPaymentReturn(raw, 'jwt');
  } finally {
    globalThis.fetch = originalFetch;
    delete apiFetch.onUnauthorized;
    await new Promise((resolve) => server.close(resolve));
  }
});
