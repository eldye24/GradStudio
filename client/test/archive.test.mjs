import assert from 'node:assert/strict';
import test from 'node:test';
import { apiFetch } from '../src/api/apiFetch.js';

const path = '/api/bookings/GS-1025/final-delivery/archive';
test('private archive fetch returns ZIP bytes with shared Bearer auth and no redirects', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, path);
    assert.equal(options.method, 'GET');
    assert.equal(options.redirect, 'error');
    assert.equal(options.headers.get('Authorization'), 'Bearer zip-token');
    return new Response(new Uint8Array([80, 75, 3, 4]), {
      headers: { 'Content-Type': 'application/zip' },
    });
  });
  const blob = await apiFetch(path, {
    token: 'zip-token',
    responseType: 'archive',
  });
  assert.ok(blob instanceof Blob);
  assert.equal(blob.type, 'application/zip');
});

test('private ZIP rejects external paths, wrong media types and keeps shared auth error handling', async (t) => {
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    calls++;
    return new Response('<html>login</html>', {
      headers: { 'Content-Type': 'text/html' },
    });
  });
  for (const url of [
    'https://example.test/album.zip',
    '//example.test/file.zip',
    path + '?url=evil',
    '/api/bookings/../final-delivery/archive',
  ])
    await assert.rejects(
      apiFetch(url, { token: 'zip-token', responseType: 'archive' }),
      TypeError,
    );
  assert.equal(calls, 0);
  await assert.rejects(
    apiFetch(path, { token: 'zip-token', responseType: 'archive' }),
    TypeError,
  );
  let unauthorized;
  const old = apiFetch.onUnauthorized;
  apiFetch.onUnauthorized = (error, token) => {
    unauthorized = [error.status, token];
  };
  t.after(() => {
    apiFetch.onUnauthorized = old;
  });
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json(
      { error: { code: 'UNAUTHORIZED', message: 'Expired', details: [] } },
      { status: 401 },
    ),
  );
  await assert.rejects(
    apiFetch(path, { token: 'zip-token', responseType: 'archive' }),
    (error) => error.status === 401,
  );
  assert.deepEqual(unauthorized, [401, 'zip-token']);
});
