import assert from 'node:assert/strict';
import { test } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { createPool } from '../src/db/pool.js';
import { setup } from '../test-support/g8.js';

test('S4 G11 runs the independent contract 09 examples from a fresh seed', async (t) => {
  const { app, auth, config } = await setup(t);
  const api = (method, path, body, role = 'superadmin', target = app) => {
    const req = auth(request(target)[method]('/api' + path), role);
    return body === undefined ? req : req.send(body);
  };
  const list = (await api('get', '/admin/accounts').expect(200)).body.accounts;
  assert.deepEqual(list, [
    {
      id: 'usr_thao',
      fullName: 'Thảo',
      email: 'thao@gradstudio.test',
      role: 'Admin',
      active: true,
      createdAt: '2026-09-01T00:00:00Z',
    },
  ]);

  const credentials = {
    email: 'quan@gradstudio.test',
    password: 'password123',
  };
  const profile = {
    id: 'usr_admin_02',
    fullName: 'Lê Minh Quân',
    email: credentials.email,
    role: 'Admin',
  };
  const { account } = (
    await api('post', '/admin/accounts', {
      ...credentials,
      fullName: profile.fullName,
      role: 'Superadmin',
    }).expect(201)
  ).body;
  assert.deepEqual(account, {
    ...profile,
    active: true,
    createdAt: account.createdAt,
  });
  assert.ok(Number.isFinite(Date.parse(account.createdAt)));
  const { token, user } = (
    await api('post', '/auth/login', credentials, null).expect(200)
  ).body;
  assert.deepEqual(user, { ...profile, homeRoute: '/studio' });
  const path = '/admin/accounts/usr_admin_02/status';
  const { account: locked } = (
    await api('patch', path, { active: false }).expect(200)
  ).body;
  assert.deepEqual(locked, {
    ...profile,
    active: false,
    updatedAt: locked.updatedAt,
  });
  assert.equal(
    (await api('get', '/auth/me', undefined, token).expect(401)).body.error
      .code,
    'UNAUTHORIZED',
  );
  assert.equal(
    (await api('post', '/auth/login', credentials, null).expect(401)).body.error
      .code,
    'INVALID_CREDENTIALS',
  );

  const hours = { openTime: '08:00', closeTime: '20:00' };
  const defaults = {
    weekdayHours: hours,
    weekendHours: hours,
    reminderHoursBefore: 24,
  };
  assert.deepEqual(
    (await api('get', '/admin/settings').expect(200)).body.settings,
    { ...defaults, updatedAt: '2026-10-01T00:00:00Z' },
  );
  const result = (await api('put', '/admin/settings', defaults).expect(200))
    .body;
  assert.deepEqual(result.settings, {
    ...defaults,
    updatedAt: '2026-10-23T07:00:00Z',
  });
  await api(
    'post',
    '/admin/accounts',
    { ...credentials, fullName: 'Other Admin' },
    'thao',
  ).expect(403);
  await api(
    'put',
    '/admin/settings',
    { ...defaults, reminderHoursBefore: 48 },
    'thao',
  ).expect(403);
  await api('patch', path, { active: true }).expect(200);
  await api('get', '/auth/me', undefined, token).expect(200);

  const pool = createPool(config);
  t.after(() => pool.end());
  const restarted = createApp({ pool, config });
  assert.deepEqual(
    (
      await api('get', '/admin/settings', undefined, 'thao', restarted).expect(
        200,
      )
    ).body,
    result,
  );
  const persisted = (
    await api(
      'get',
      '/admin/accounts',
      undefined,
      'superadmin',
      restarted,
    ).expect(200)
  ).body.accounts;
  assert.deepEqual(persisted, [...list, account]);
});
