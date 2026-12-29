import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomBytes } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import express from 'express';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { readEnvironment } from '../src/config/env.js';
import { createPool } from '../src/db/pool.js';
import { seedDatabase } from '../src/db/seed.js';
import { createApp } from '../src/app.js';

const envelope = (code, message, details = []) => ({
  error: { code, message, details },
});
const unauthorized = envelope(
  'UNAUTHORIZED',
  'Missing or invalid Bearer token.',
);
const inactive = envelope('UNAUTHORIZED', 'Account is missing or inactive.');
const credentials = envelope(
  'INVALID_CREDENTIALS',
  'Email or password is incorrect.',
);

test(
  'real PostgreSQL authentication HTTP contract',
  { timeout: 60000 },
  async (t) => {
    const url = new URL(readEnvironment().DATABASE_URL);
    if (!readEnvironment({ envFile: false }).DATABASE_URL)
      url.pathname += '_test';
    const folder = await mkdtemp(join(tmpdir(), 'gradstudio-auth-'));
    const config = {
      databaseUrl: url.href,
      jwtSecret: randomBytes(32).toString('hex'),
      appNow: '2000-01-01T00:00:00Z',
    };
    const pool = createPool(config);
    const app = createApp({ pool, config });
    const login = async (name = 'linh', extra = {}) =>
      (
        await request(app)
          .post('/api/auth/login')
          .send({
            email: `${name}@gradstudio.test`,
            password: 'password123',
            ...extra,
          })
          .expect(200)
      ).body;
    const auth = (token) => ({ Authorization: `Bearer ${token}` });
    const sign = (payload = {}, options = {}, secret = config.jwtSecret) =>
      jwt.sign({ sub: 'usr_linh', role: 'Customer', ...payload }, secret, {
        algorithm: 'HS256',
        expiresIn: '24h',
        ...options,
      });
    try {
      const target = (await pool.query('SELECT current_database() AS name'))
        .rows[0].name;
      assert.equal(target, decodeURIComponent(url.pathname.slice(1)));
      t.diagnostic(
        `Dedicated auth test target: ${url.hostname}:${url.port || '5432'}/${target}`,
      );
      await seedDatabase({ databaseUrl: url.href, uploadDir: folder });

      await t.test(
        'S1 login uses database bcrypt hashes, case-insensitive email and real-time signed JWTs for all roles',
        async () => {
          for (const [name, role, homeRoute] of [
            ['linh', 'Customer', '/booking'],
            ['thao', 'Admin', '/studio'],
            ['mai', 'Staff', '/staff'],
            ['superadmin', 'Superadmin', '/admin'],
          ]) {
            const before = Math.floor(Date.now() / 1000);
            const result = await login(name, {
              email: `${name.toUpperCase()}@GRADSTUDIO.TEST`,
              role: 'Superadmin',
              userId: 'usr_superadmin',
            });
            const claims = jwt.verify(result.token, config.jwtSecret, {
              algorithms: ['HS256'],
            });
            assert.equal(result.tokenType, 'Bearer');
            assert.equal(claims.sub, `usr_${name}`);
            assert.equal(claims.role, role);
            assert.ok(
              claims.iat >= before &&
                claims.iat <= Math.floor(Date.now() / 1000),
            );
            assert.ok(
              claims.exp > claims.iat && claims.exp - claims.iat <= 86400,
            );
            assert.deepEqual(Object.keys(result).sort(), [
              'token',
              'tokenType',
              'user',
            ]);
            const row = (
              await pool.query(
                'SELECT full_name,email FROM gradstudio.users WHERE id=$1',
                [`usr_${name}`],
              )
            ).rows[0];
            assert.deepEqual(result.user, {
              id: `usr_${name}`,
              fullName: row.full_name,
              email: row.email,
              role,
              homeRoute,
            });
            assert.deepEqual(
              (
                await request(app)
                  .get('/api/auth/me')
                  .set(auth(result.token))
                  .expect(200)
              ).body,
              { user: result.user },
            );
            assert.doesNotMatch(
              JSON.stringify(claims),
              /password|hash|secret/i,
            );
          }
          // A new hash in PostgreSQL must immediately govern login, not a demo password table.
          const old = (
            await pool.query(
              "SELECT password_hash FROM gradstudio.users WHERE id='usr_linh'",
            )
          ).rows[0].password_hash;
          try {
            await pool.query(
              'UPDATE gradstudio.users SET password_hash=$1 WHERE id=$2',
              [await bcrypt.hash('changed123', 10), 'usr_linh'],
            );
            assert.deepEqual(
              (
                await request(app)
                  .post('/api/auth/login')
                  .send({
                    email: 'linh@gradstudio.test',
                    password: 'password123',
                  })
                  .expect(401)
              ).body,
              credentials,
            );
            await login('linh', { password: 'changed123' });
          } finally {
            await pool.query(
              'UPDATE gradstudio.users SET password_hash=$1 WHERE id=$2',
              [old, 'usr_linh'],
            );
          }
          for (const email of [
            'unknown@gradstudio.test',
            "linh'or'1'='1@gradstudio.test",
          ]) {
            assert.deepEqual(
              (
                await request(app)
                  .post('/api/auth/login')
                  .send({ email, password: 'incorrect123' })
                  .expect(401)
              ).body,
              credentials,
            );
          }
        },
      );

      await t.test(
        'login validates missing, typed, bounded fields and malformed JSON without leaking internals',
        async () => {
          const cases = [
            [{}, ['email', 'password']],
            [{ email: 42, password: [] }, ['email', 'password']],
            [{ email: 'bad', password: '' }, ['email', 'password']],
            [
              { email: 'a'.repeat(121) + '@test.com', password: 'short' },
              ['email', 'password'],
            ],
            [
              { email: 'linh@gradstudio.test', password: 'x'.repeat(73) },
              ['password'],
            ],
            [[], ['email', 'password']],
          ];
          for (const [payload, fields] of cases) {
            const response = await request(app)
              .post('/api/auth/login')
              .send(payload)
              .expect(400);
            assert.equal(response.body.error.code, 'VALIDATION_ERROR');
            assert.equal(response.body.error.message, 'Invalid login payload.');
            assert.deepEqual(
              response.body.error.details.map((d) => d.field),
              fields,
            );
            assert.ok(
              response.body.error.details.every(
                (d) => typeof d.message === 'string' && d.message.length,
              ),
            );
            assert.doesNotMatch(
              response.text,
              /password_hash|stack|SELECT|JWT_SECRET/,
            );
          }
          const typed = await request(app)
            .post('/api/auth/login')
            .send({ email: 42, password: [] })
            .expect(400);
          assert.deepEqual(
            typed.body,
            envelope('VALIDATION_ERROR', 'Invalid login payload.', [
              {
                field: 'email',
                message: 'Email must be a valid email address.',
              },
              {
                field: 'password',
                message:
                  'Password must be a string between 6 and 72 characters.',
              },
            ]),
          );
          assert.deepEqual(
            (
              await request(app)
                .post('/api/auth/login')
                .set('Content-Type', 'application/json')
                .send('{"email":42,}')
                .expect(400)
            ).body,
            envelope('VALIDATION_ERROR', 'Malformed JSON body.', [
              { field: 'body', message: 'Request body must be valid JSON.' },
            ]),
          );
        },
      );

      await t.test(
        'S4 verified JWT required on me and logout; rejects tampering, expiry, wrong secret and algorithms',
        async () => {
          const { token } = await login();
          await request(app).get('/api/auth/me').set(auth(token)).expect(200);
          const parts = token.split('.');
          parts[1] = Buffer.from(
            JSON.stringify({
              ...jwt.decode(token),
              role: 'Superadmin',
              sub: 'usr_superadmin',
            }),
          ).toString('base64url');
          const invalid = [
            undefined,
            'Basic ' + token,
            'Bearer broken',
            'Bearer ' + parts.join('.'),
            'Bearer ' + sign({}, { expiresIn: -1 }),
            'Bearer ' + sign({}, {}, randomBytes(32).toString('hex')),
            'Bearer ' + sign({}, { algorithm: 'none' }, ''),
            'Bearer ' + sign({}, { algorithm: 'HS384' }),
            'Bearer ' +
              jwt.sign({ sub: 'usr_linh', role: 'Customer' }, config.jwtSecret),
            'Bearer ' + sign({ role: 'Root' }),
            'Bearer ' + sign({ sub: 123 }),
            'Bearer ' + sign({}, { notBefore: '1h' }),
          ];
          for (const header of invalid) {
            for (const [method, path] of [
              ['get', 'me'],
              ['post', 'logout'],
            ]) {
              let req = request(app)[method](`/api/auth/${path}`);
              if (header !== undefined) req = req.set('Authorization', header);
              assert.deepEqual((await req.expect(401)).body, unauthorized);
            }
          }
        },
      );

      await t.test(
        'S4 account lock applies to issued tokens immediately and unlock restores them; missing accounts denied',
        async () => {
          const { token } = await login('thao');
          await request(app).get('/api/auth/me').set(auth(token)).expect(200);
          try {
            await pool.query(
              'UPDATE gradstudio.users SET active=false WHERE id=$1',
              ['usr_thao'],
            );
            assert.deepEqual(
              (
                await request(app)
                  .post('/api/auth/login')
                  .send({
                    email: 'thao@gradstudio.test',
                    password: 'password123',
                  })
                  .expect(401)
              ).body,
              credentials,
            );
            for (const [method, path] of [
              ['get', 'me'],
              ['post', 'logout'],
            ]) {
              assert.deepEqual(
                (
                  await request(app)
                    [method](`/api/auth/${path}`)
                    .set(auth(token))
                    .expect(401)
                ).body,
                inactive,
              );
              assert.deepEqual(
                (
                  await request(app)
                    [method](`/api/auth/${path}`)
                    .set(auth(sign({ sub: 'deleted-account' })))
                    .expect(401)
                ).body,
                inactive,
              );
            }
          } finally {
            await pool.query(
              'UPDATE gradstudio.users SET active=true WHERE id=$1',
              ['usr_thao'],
            );
          }
          await request(app).get('/api/auth/me').set(auth(token)).expect(200);
        },
      );

      await t.test(
        'logout acknowledges client cleanup without revoking a copied valid JWT',
        async () => {
          const { token } = await login();
          assert.deepEqual(
            (
              await request(app)
                .post('/api/auth/logout')
                .set(auth(token))
                .expect(200)
            ).body,
            { loggedOut: true, redirectRoute: '/' },
          );
          await request(app).get('/api/auth/me').set(auth(token)).expect(200);
          await request(app)
            .post('/api/auth/logout')
            .set(auth(token))
            .expect(200);
        },
      );

      await t.test(
        'S4 role middleware permits Superadmin and denies body identity/role escalation over HTTP',
        async () => {
          const customer = await login();
          const admin = await login('superadmin');
          const { authenticate, requireRoles } = await import(
            '../src/middleware/auth.js'
          );
          const router = express.Router();
          router.post(
            '/role-probe',
            authenticate({ pool, config }),
            requireRoles(
              ['Superadmin'],
              'Only Superadmin can manage Admin accounts.',
            ),
            (req, res) =>
              res.json({ id: req.auth.user.id, role: req.auth.user.role }),
          );
          const probe = createApp({ pool, config, apiRouter: router });
          assert.deepEqual(
            (
              await request(probe)
                .post('/api/role-probe')
                .set(auth(admin.token))
                .expect(200)
            ).body,
            { id: 'usr_superadmin', role: 'Superadmin' },
          );
          assert.deepEqual(
            (
              await request(probe)
                .post('/api/role-probe')
                .set(auth(customer.token))
                .send({ role: 'Superadmin', userId: 'usr_superadmin' })
                .expect(403)
            ).body,
            envelope('FORBIDDEN', 'Only Superadmin can manage Admin accounts.'),
          );
          assert.deepEqual(
            (
              await request(probe)
                .post('/api/role-probe')
                .send({ role: 'Superadmin' })
                .expect(401)
            ).body,
            unauthorized,
          );
          await request(app)
            .post('/api/role-probe')
            .set(auth(admin.token))
            .expect(404);
        },
      );
    } finally {
      await pool.end();
      await rm(folder, { recursive: true, force: true });
    }
  },
);
