import assert from 'node:assert/strict';
import test from 'node:test';
import { apiFetch } from '../src/api/apiFetch.js';

const path = '/api/bookings/GS-1027/previews/photo-1';
const preview = { responseType: 'preview', token: 'old-jwt' };

test('private preview uses the relative route, bearer and decoded image bytes', async (t) => {
  const bytes = Uint8Array.of(137, 80, 78, 71);
  const controller = new AbortController();
  const fetch = t.mock.method(globalThis, 'fetch', async (url, init) => {
    assert.equal(url, path);
    assert.equal(init.headers.get('authorization'), 'Bearer old-jwt');
    assert.equal(init.redirect, 'error');
    assert.equal(init.signal, controller.signal);
    return new Response(bytes, { headers: { 'Content-Type': 'image/png' } });
  });

  const blob = await apiFetch(path, { ...preview, signal: controller.signal });
  assert.equal(blob.type, 'image/png');
  assert.deepEqual(new Uint8Array(await blob.arrayBuffer()), bytes);
  assert.equal(fetch.mock.callCount(), 1);
});

test('private preview rejects unsafe paths before fetch', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => new Response());
  for (const unsafe of [
    'https://outside.test' + path,
    '//outside.test' + path,
    path + '?token=other',
    path + '#fragment',
    '/api/gallery',
    '/api/bookings/../previews/photo-1',
    '/api/bookings/GS-1027/previews/%2e%2e',
    '/api/bookings/GS-1027/previews/a\\b',
  ]) {
    await assert.rejects(apiFetch(unsafe, preview), TypeError);
  }
  assert.equal(fetch.mock.callCount(), 0);
});

test('private preview rejects a successful response with a non-image content type', async (t) => {
  const response = new Response('<html></html>', {
    headers: { 'Content-Type': 'text/html' },
  });
  t.mock.method(globalThis, 'fetch', async () => response);
  await assert.rejects(apiFetch(path, preview), TypeError);
  assert.equal(response.bodyUsed, false);
});

test('private preview keeps JSON errors and forwards the original token on a late 401', async (t) => {
  const envelope = {
    error: { code: 'DENIED', message: 'Cannot open photo', details: [] },
  };
  let status = 403;
  const pending = Promise.withResolvers();
  t.mock.method(globalThis, 'fetch', async (_url, { headers }) => {
    if (headers.get('authorization') === 'Bearer new-jwt')
      return Response.json({ booking: {} });
    return status === 401
      ? pending.promise
      : Response.json(envelope, { status });
  });
  const unauthorized = t.mock.fn();
  apiFetch.onUnauthorized = unauthorized;
  t.after(() => {
    delete apiFetch.onUnauthorized;
  });

  for (status of [403, 404]) {
    await assert.rejects(apiFetch(path, preview), {
      status,
      code: 'DENIED',
      body: envelope,
    });
  }
  assert.equal(unauthorized.mock.callCount(), 0);
  status = 401;
  const late = apiFetch(path, preview);
  assert.deepEqual(
    await apiFetch('/api/bookings/GS-1027', { token: 'new-jwt' }),
    { booking: {} },
  );
  pending.resolve(Response.json(envelope, { status }));
  await assert.rejects(late, { status: 401, body: envelope });
  assert.deepEqual(
    unauthorized.mock.calls.map(({ arguments: [, token] }) => token),
    ['old-jwt'],
  );
});
