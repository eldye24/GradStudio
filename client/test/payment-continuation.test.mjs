import test from 'node:test';
import assert from 'node:assert/strict';
import * as payments from '../src/payments/vnpay.js';

const url =
  'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html?vnp_TxnRef=original';
const active = {
  session: {
    sessionId: 'original',
    checkoutUrl: url,
    expiresAt: '2099-01-01T00:00:00Z',
  },
  canCheckout: false,
};
const ready = { session: null, canCheckout: true };
const make = (request, navigate = () => {}) =>
  payments.createPaymentCheckout({
    bookingId: 'GS-1024',
    phase: 'deposit',
    token: 'jwt',
    request,
    navigate,
  });

test('R8 reload discovers original checkout, start rechecks and duplicate clicks never POST', async () => {
  const calls = [],
    destinations = [];
  const request = async (path, options) => {
    calls.push([path, options]);
    return active;
  };
  const c = make(request, (url) => destinations.push(url));
  await c.load();
  assert.equal(c.state.data.session.sessionId, 'original');
  await Promise.all([c.start(), c.start()]);
  assert.deepEqual(destinations, [url]);
  assert.equal(calls.length, 2);
  assert.ok(
    calls.every(
      ([path, opts]) =>
        path === '/api/payments/pending/GS-1024/deposit' &&
        !opts.method &&
        opts.token === 'jwt',
    ),
  );
  const reload = make(request);
  await reload.load();
  assert.equal(reload.state.data.session.checkoutUrl, url);
});

test('R8 multi-tab checkout 409 reloads existing attempt once without automatic POST retry', async () => {
  let posts = 0,
    reads = 0;
  const c = make(async (_path, opts) => {
    if (opts.method === 'POST') {
      posts++;
      throw Object.assign(new Error('pending'), {
        code: 'PENDING_PAYMENT_BLOCK',
      });
    }
    return ++reads < 3 ? ready : active;
  });
  await c.load();
  await c.start();
  assert.equal(posts, 1);
  assert.equal(reads, 3);
  assert.equal(c.state.data.session.checkoutUrl, url);
  assert.equal(c.state.error, '');
});

test('R8 network failures offer explicit read retry, no checkout loop and processed state cannot navigate', async () => {
  let fail = true,
    posts = 0,
    navigations = 0;
  const c = make(
    async (_path, opts) => {
      if (opts.method === 'POST') posts++;
      if (fail) throw new TypeError('network offline');
      return {
        session: { checkoutUrl: null, resumeUnavailableReason: 'processed' },
        canCheckout: false,
      };
    },
    () => navigations++,
  );
  await c.load();
  assert.ok(c.state.error);
  assert.equal(c.state.busy, false);
  fail = false;
  await c.load();
  assert.equal(c.state.error, '');
  await c.start();
  assert.equal(posts, 0);
  assert.equal(navigations, 0);
});

test('R8 expiry or held deposit discovered before click suppresses stale URL; final uses scoped endpoint', async () => {
  let data = active,
    navigations = 0;
  const paths = [];
  const c = payments.createPaymentCheckout({
    bookingId: 'GS-1023',
    phase: 'final',
    token: 'jwt',
    request: async (path) => {
      paths.push(path);
      return data;
    },
    navigate: () => navigations++,
  });
  await c.load();
  data = {
    session: { checkoutUrl: null, resumeUnavailableReason: 'expired' },
    canCheckout: false,
    depositHeldReason: 'schedule-taken-by-other-booking',
  };
  await c.start();
  assert.equal(navigations, 0);
  assert.equal(c.state.data.depositHeldReason, data.depositHeldReason);
  assert.ok(
    paths.every((path) => path === '/api/payments/pending/GS-1023/final'),
  );
});
