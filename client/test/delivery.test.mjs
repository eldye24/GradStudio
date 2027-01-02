import assert from 'node:assert/strict';
import test from 'node:test';
import {
  canConfirmDelivery,
  resolveDelivery,
} from '../src/pages/customer/delivery.js';

const endpoint = '/api/bookings/GS-1025';
const confirmed = {
  id: 'GS-1025',
  status: 'Đã đặt lịch',
  finalFileUrl: endpoint + '/final-delivery/archive',
  finalArchive: {
    filename: 'album.zip',
    downloadUrl: endpoint + '/final-delivery/archive',
  },
  paymentSummary: { remainingPaid: true },
};
const completed = { ...confirmed, status: 'Hoàn thành' };

test('ZIP-only receipt requires an uploaded archive, not a delivery URL', () => {
  assert.equal(
    canConfirmDelivery({ ...confirmed, finalArchive: undefined }),
    false,
  );
  assert.equal(
    canConfirmDelivery({
      ...confirmed,
      finalArchive: { filename: 'album.zip' },
    }),
    true,
  );
});
const post = ['POST', endpoint + '/confirm-delivery'];
const read = ['GET', endpoint];
const apiError = (status, code) =>
  Response.json({ error: { code } }, { status });

function mockRequests(t, ...responses) {
  const requests = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(options.headers.get('Authorization'), 'Bearer test-token');
    const method = options.method ?? 'GET';
    requests.push([method, url]);
    if (method === 'GET') assert.equal(options.cache, 'no-store');
    assert.ok(responses.length, 'unexpected request');
    const response = responses.shift();
    if (response instanceof Error) throw response;
    return response;
  });
  return requests;
}

test('R6 delivery confirmation uses the POST result on success', async (t) => {
  const requests = mockRequests(t, Response.json({ booking: completed }));
  assert.deepEqual(await resolveDelivery(endpoint, 'test-token'), {
    booking: completed,
    refreshed: false,
  });
  assert.deepEqual(requests, [post]);
});

test('R6 delivery 409 reads the completed booking and final URL instead of repeating POST', async (t) => {
  const requests = mockRequests(
    t,
    apiError(409, 'INVALID_STATE_TRANSITION'),
    Response.json({ booking: completed }),
  );
  assert.deepEqual(await resolveDelivery(endpoint, 'test-token'), {
    booking: completed,
    refreshed: true,
  });
  assert.equal(canConfirmDelivery(completed), false);
  assert.deepEqual(requests, [post, read]);
});

test('R6 delivery retry after a lost POST response and failed GET only sends GET', async (t) => {
  const requests = mockRequests(
    t,
    new TypeError('Network error'),
    apiError(503, 'UNAVAILABLE'),
    Response.json({ booking: completed }),
  );
  const result = await resolveDelivery(endpoint, 'test-token');
  assert.equal(result.refreshError.status, 503);
  assert.deepEqual(requests, [post, read]);
  assert.deepEqual(
    await resolveDelivery(endpoint, 'test-token', { refreshOnly: true }),
    { booking: completed, refreshed: true },
  );
  assert.deepEqual(requests, [post, read, read]);
});

test('R6 delivery rereads state after an ambiguous server response and honors fresh eligibility', async (t) => {
  const unpaid = { ...confirmed, paymentSummary: { remainingPaid: false } };
  const requests = mockRequests(
    t,
    apiError(500, 'INTERNAL_ERROR'),
    Response.json({ booking: confirmed }),
    new Response(null, { status: 204 }),
    Response.json({ booking: unpaid }),
  );
  for (const booking of [confirmed, unpaid]) {
    assert.deepEqual(await resolveDelivery(endpoint, 'test-token'), {
      booking,
      refreshed: true,
    });
  }
  assert.equal(canConfirmDelivery(confirmed), true);
  assert.equal(canConfirmDelivery(unpaid), false);
  assert.deepEqual(requests, [post, read, post, read]);
});

test('R6 delivery surfaces a definitive denial without another request', async (t) => {
  const requests = mockRequests(t, apiError(403, 'FORBIDDEN'));
  await assert.rejects(resolveDelivery(endpoint, 'test-token'), {
    status: 403,
    code: 'FORBIDDEN',
  });
  assert.deepEqual(requests, [post]);
});
