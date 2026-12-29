import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { createPool } from '../src/db/pool.js';
import { migrate } from '../src/db/migrate.js';
import { insertFixtures, managedTables } from '../src/db/fixtures.js';
import { resolveTestDatabaseUrl } from '../test-support/database-url.js';

const inquiry = {
  packageId: 'pkg_grad_premium',
  serviceType: 'Tốt nghiệp cá nhân',
  preferredDate: '2026-10-24',
  preferredStartTime: '09:00',
  initialMessage: 'Xin tư vấn',
};
const afternoon = {
  shootDate: '2026-10-24',
  makeupSlot: { startTime: '13:00', endTime: '14:00', staffId: 'usr_mai' },
  shootSlot: {
    startTime: '14:00',
    endTime: '16:00',
    staffId: 'usr_tuan',
    roomId: 'room_b',
  },
};

test(
  'S1 S4 chat fixed-clock routing and malformed URL identifier regressions',
  { timeout: 60000 },
  async (t) => {
    const url = resolveTestDatabaseUrl();
    const pool = createPool({ databaseUrl: url.href });
    const config = {
      jwtSecret: randomBytes(32).toString('hex'),
      appNow: '2026-10-23T14:00:00+07:00',
    };
    const app = createApp({ pool, config });
    const tokens = {};
    const call = (method, path, body, name = 'linh', target = app) => {
      const req = request(target)[method]('/api/conversations' + path);
      if (name !== null) req.set('Authorization', `Bearer ${tokens[name]}`);
      return body === undefined ? req : req.send(body);
    };
    const reset = async () => {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await migrate(client);
        await client.query(
          `TRUNCATE ${managedTables.map((n) => `gradstudio.${n}`).join(',')}`,
        );
        await insertFixtures(
          client,
          JSON.parse(
            await readFile(
              new URL('../db/fixtures/catalog.json', import.meta.url),
            ),
          ),
          100,
        );
        await client.query('COMMIT');
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    };
    const accepted = async () => {
      const id = (await call('post', '', inquiry).expect(201)).body.conversation
        .id;
      const pid = (
        await call('post', `/${id}/proposals`, afternoon, 'thao').expect(201)
      ).body.proposal.id;
      await call('post', `/${id}/proposals/${pid}/respond`, {
        decision: 'accepted',
      }).expect(200);
      return { id, pid };
    };
    const snapshot = async () => {
      const result = {};
      for (const table of managedTables)
        result[table] = (
          await pool.query(
            `SELECT to_jsonb(t) AS row FROM gradstudio.${table} t ORDER BY to_jsonb(t)::text`,
          )
        ).rows;
      return result;
    };
    const expectFieldErrors = (body, fields) =>
      assert.deepEqual(body, {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid path parameters.',
          details: fields.map((field) => ({
            field,
            message: `${field} must use valid URL encoding.`,
          })),
        },
      });
    try {
      await reset();
      for (const name of ['linh', 'customer2', 'thao'])
        tokens[name] = (
          await request(app)
            .post('/api/auth/login')
            .send({ email: `${name}@gradstudio.test`, password: 'password123' })
            .expect(200)
        ).body.token;
      t.diagnostic(
        `Chat routing/encoding regression target: ${url.hostname}:${url.port || '5432'}${url.pathname}; self-contained fixtures`,
      );
      t.beforeEach(reset);

      await t.test(
        'fixed APP_NOW routes to latest received message across accepted A/B, survives app recreation and ignores per-thread lengths',
        async () => {
          const a = await accepted();
          const b = await accepted();
          assert.equal(a.id, 'conv_1024');
          assert.equal(b.id, 'conv_1026');
          // Alternate the target enough times to catch per-conversation order counters.
          for (const [index, id] of [a.id, b.id, a.id, b.id].entries()) {
            const sent = await call(
              'post',
              `/${id}/messages`,
              { content: 'Newest ' + index },
              index % 2 ? 'thao' : 'linh',
            ).expect(201);
            assert.equal(sent.body.message.createdAt, '2026-10-23T07:00:00Z');
            const routed = (
              await call(
                'post',
                '',
                { initialMessage: 'Catalog ' + index },
                'linh',
                createApp({ pool, config }),
              ).expect(200)
            ).body;
            assert.equal(
              routed.conversation.id,
              id,
              'catalog text must follow actual latest append, not conversation ID',
            );
            assert.equal(routed.routedToExisting, true);
          }
          const detailA = (await call('get', '/' + a.id).expect(200)).body;
          assert.deepEqual(
            detailA.messages
              .map((m) => m.content)
              .filter((c) => c.startsWith('Newest') || c.startsWith('Catalog')),
            ['Newest 0', 'Catalog 0', 'Newest 2', 'Catalog 2'],
          );
          const times = (
            await pool.query(
              `SELECT DISTINCT created_at FROM gradstudio.messages WHERE conversation_id=ANY($1::text[])`,
              [[a.id, b.id]],
            )
          ).rows;
          assert.equal(times.length, 1, 'business timestamps stay frozen');
          await call(
            'post',
            '/conv_1021/messages',
            { content: 'Other customer latest' },
            'customer2',
          ).expect(201);
          assert.equal(
            (
              await call('post', '', {
                initialMessage: 'Owner boundary',
              }).expect(200)
            ).body.conversation.id,
            b.id,
          );
        },
      );

      await t.test(
        'positive controls retain seeded latest-timestamp fallback and open-thread routing priority',
        async () => {
          assert.equal(
            (
              await call('post', '', {
                initialMessage: 'Seeded latest',
              }).expect(200)
            ).body.conversation.id,
            'conv_1023',
          );
          const a = await accepted();
          const bid = (await call('post', '', inquiry).expect(201)).body
            .conversation.id;
          await call('post', `/${a.id}/messages`, {
            content: 'A is more recent but B is open',
          }).expect(201);
          assert.equal(
            (
              await call('post', '', { initialMessage: 'Open wins' }).expect(
                200,
              )
            ).body.conversation.id,
            bid,
          );
        },
      );

      await t.test(
        'S1 malformed conversationId encoding returns field-specific 400 on detail and every mutation without writes',
        async () => {
          const { id, pid } = await accepted();
          const before = await snapshot();
          for (const broken of ['%FF', '%E0%A4%A', '%', '%C0%AF', '%E0%A4']) {
            const routes = [
              ['get', `/${broken}`, undefined, 'linh'],
              ['post', `/${broken}/messages`, { content: 'x' }, 'linh'],
              ['post', `/${broken}/proposals`, afternoon, 'thao'],
              [
                'post',
                `/${broken}/proposals/${pid}/respond`,
                { decision: 'accepted' },
                'linh',
              ],
            ];
            for (const [method, path, body, name] of routes)
              expectFieldErrors(
                (await call(method, path, body, name).expect(400)).body,
                ['conversationId'],
              );
          }
          assert.deepEqual(await snapshot(), before);
          await call('get', '/' + id).expect(200);
        },
      );

      await t.test(
        'S1 malformed proposalId encoding returns proposalId 400 even before resource lookup and preserves state',
        async () => {
          const { id } = await accepted();
          const before = await snapshot();
          for (const broken of ['%FF', '%E0%A4%A', '%', '%C0%AF']) {
            for (const cid of [id, 'missing'])
              expectFieldErrors(
                (
                  await call('post', `/${cid}/proposals/${broken}/respond`, {
                    decision: 'accepted',
                  }).expect(400)
                ).body,
                ['proposalId'],
              );
          }
          assert.deepEqual(await snapshot(), before);
        },
      );

      await t.test(
        'both broken IDs report one error per field; authentication still precedes decoding failures',
        async () => {
          const before = await snapshot();
          expectFieldErrors(
            (
              await call('post', '/%FF/proposals/%E0%A4%A/respond', {
                decision: 'accepted',
              }).expect(400)
            ).body,
            ['conversationId', 'proposalId'],
          );
          for (const [method, path, body] of [
            ['get', '/%FF'],
            [
              'post',
              '/missing/proposals/%FF/respond',
              { decision: 'accepted' },
            ],
          ]) {
            await call(method, path, body, null).expect(401);
          }
          assert.deepEqual(await snapshot(), before);
        },
      );

      await t.test(
        'valid percent encoding still resolves IDs, nonexistent decoded IDs return 404 and genuine server faults remain safe 500',
        async () => {
          const { id } = await accepted();
          const encoded = id.replace('conv', '%63%6f%6e%76');
          assert.equal(
            (await call('get', '/' + encoded).expect(200)).body.conversation.id,
            id,
          );
          await call('get', '/' + encodeURIComponent("' OR '1'='1")).expect(
            404,
          );
          await call('post', `/${encoded}/messages`, {
            content: 'Valid encoded ID',
          }).expect(201);
          // Existing general HTTP tests cover unexpected errors; this failure is in chat's DB path.
          await pool.query(
            `CREATE FUNCTION gradstudio.chat_encoding_test_fail() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'controlled failure'; END $$`,
          );
          await pool.query(
            'CREATE TRIGGER chat_encoding_test_fail BEFORE INSERT ON gradstudio.messages FOR EACH ROW EXECUTE FUNCTION gradstudio.chat_encoding_test_fail()',
          );
          try {
            const before = await snapshot();
            const failed = (
              await call('post', `/${encoded}/messages`, {
                content: 'Must rollback',
              }).expect(500)
            ).body;
            assert.equal(failed.error.code, 'INTERNAL_ERROR');
            assert.deepEqual(failed.error.details, []);
            assert.deepEqual(await snapshot(), before);
          } finally {
            await pool.query(
              'DROP TRIGGER chat_encoding_test_fail ON gradstudio.messages',
            );
            await pool.query(
              'DROP FUNCTION gradstudio.chat_encoding_test_fail()',
            );
          }
        },
      );
    } finally {
      await pool.end();
    }
  },
);
