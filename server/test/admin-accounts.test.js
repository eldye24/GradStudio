import assert from 'node:assert/strict';
import { test } from 'node:test';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { setup } from '../test-support/g8.js';
test('S1 S4 G11 accounts HTTP lifecycle', async (t) => {
  const { app, auth, config } = await setup(t);
  const api = (m, p, b, r = 'superadmin') => {
    const q = auth(request(app)[m]('/api' + p), r);
    return b === undefined ? q : q.send(b);
  };
  await api('get', '/admin/accounts').expect(200);
  for (const r of ['thao', 'linh', 'tuan', null, 'invalid'])
    await api('get', '/admin/accounts', undefined, r).expect(
      r === null || r === 'invalid' ? 401 : 403,
    );
  const payload = {
    fullName: 'New Admin',
    email: 'new@gradstudio.test',
    password: 'password123',
    role: 'Superadmin',
  };
  for (const role of ['thao', 'linh', 'tuan']) {
    await api('post', '/admin/accounts', payload, role).expect(403);
    await api(
      'patch',
      '/admin/accounts/usr_thao/status',
      { active: false },
      role,
    ).expect(403);
  }
  const expired = jwt.sign({ role: 'Superadmin' }, config.jwtSecret, {
    subject: 'usr_superadmin',
    expiresIn: -1,
    algorithm: 'HS256',
  });
  await api('get', '/admin/accounts', undefined, expired).expect(401);
  const account = (await api('post', '/admin/accounts', payload).expect(201))
    .body.account;
  assert.equal(account.id, 'usr_admin_02');
  assert.equal(account.role, 'Admin');
  assert.equal(account.active, true);
  assert.doesNotMatch(JSON.stringify(account), /password|hash/);
  const token = (
    await request(app).post('/api/auth/login').send(payload).expect(200)
  ).body.token;
  const duplicate = await api('post', '/admin/accounts', {
    ...payload,
    email: payload.email.toUpperCase(),
  }).expect(409);
  assert.equal(duplicate.body.error.code, 'EMAIL_ALREADY_EXISTS');
  const race = await Promise.all(
    [1, 2].map(() =>
      api('post', '/admin/accounts', {
        ...payload,
        email: 'race@gradstudio.test',
      }),
    ),
  );
  assert.deepEqual(race.map((r) => r.status).sort(), [201, 409]);
  const invalid = await api('post', '/admin/accounts', {
    fullName: 'x',
    email: 'bad',
    password: 'x',
  }).expect(400);
  assert.equal(invalid.body.error.details.length, 3);
  for (const active of ['false', 0, null])
    await api('patch', `/admin/accounts/${account.id}/status`, {
      active,
    }).expect(400);
  for (const id of ['usr_linh', 'missing'])
    await api('patch', '/admin/accounts/' + id + '/status', {
      active: false,
    }).expect(404);
  for (const id of ['%FF', '%20', '%00']) {
    const invalidId = await api('patch', '/admin/accounts/' + id + '/status', {
      active: false,
    }).expect(400);
    assert.equal(invalidId.body.error.details[0].field, 'accountId');
  }
  const narrow = await api(
    'patch',
    '/admin/accounts/' + encodeURIComponent("usr_thao' OR '1'='1") + '/status',
    { active: false },
  ).expect(404);
  assert.equal(narrow.body.error.code, 'NOT_FOUND');
  const locked = await api(
    'patch',
    '/admin/accounts/' + account.id + '/status',
    { active: false, email: 'changed', role: 'Superadmin' },
  ).expect(200);
  assert.equal(locked.body.account.email, payload.email);
  assert.equal(locked.body.account.role, 'Admin');
  await request(app).post('/api/auth/login').send(payload).expect(401);
  await api('get', '/auth/me', undefined, token).expect(401);
  await api('patch', `/admin/accounts/${account.id}/status`, {
    active: true,
  }).expect(200);
  await api('get', '/auth/me', undefined, token).expect(200);
  await request(app).post('/api/auth/login').send(payload).expect(200);
  const list = (await api('get', '/admin/accounts').expect(200)).body.accounts;
  assert.ok(list.every((a) => a.role === 'Admin'));
  assert.doesNotMatch(JSON.stringify(list), /password|hash/);
});

test('S1 G11 Admin create rejects bcrypt truncation and accepts exactly 72 UTF-8 bytes', async (t) => {
  const { app, auth } = await setup(t);
  const account = {
    fullName: 'Unicode Admin',
    email: 'unicode@gradstudio.test',
  };
  const create = (password) =>
    auth(request(app).post('/api/admin/accounts'), 'superadmin').send({
      ...account,
      password,
    });
  const boundary = 'é'.repeat(36);

  for (const password of [boundary + 'x', 'é'.repeat(48)]) {
    const response = await create(password).expect(400);
    assert.equal(response.body.error.code, 'VALIDATION_ERROR');
    assert.deepEqual(response.body.error.details, [
      {
        field: 'password',
        message:
          'Password must be at least 6 characters and at most 72 UTF-8 bytes.',
      },
    ]);
  }

  await create(boundary).expect(201);
  const result = await request(app)
    .post('/api/auth/login')
    .send({ email: account.email, password: boundary })
    .expect(200);
  assert.equal(result.body.user.role, 'Admin');
  await request(app)
    .post('/api/auth/login')
    .send({ email: account.email, password: boundary.slice(0, -1) + 'ê' })
    .expect(401);
});
