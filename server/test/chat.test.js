import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { createPool } from '../src/db/pool.js';
import { migrate } from '../src/db/migrate.js';
import { insertFixtures, managedTables } from '../src/db/fixtures.js';
import { resolveTestDatabaseUrl } from '../test-support/database-url.js';
import { loadConfig } from '../src/config/env.js';

const inquiry = {
  packageId: 'pkg_grad_premium',
  serviceType: 'Tốt nghiệp cá nhân',
  preferredDate: '2026-10-24',
  preferredStartTime: '09:00',
  extras: ['makeup'],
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
  note: 'Lịch chiều',
  changeReason: 'Mai bận 08:00–12:00',
};

test('chat business clock configuration accepts explicit offsets and refuses ambiguous/invalid instants', () => {
  const source = {
    DATABASE_URL: 'postgresql://localhost/test',
    JWT_SECRET: randomBytes(32).toString('hex'),
  };
  assert.equal(
    loadConfig({
      source: { ...source, APP_NOW: '2026-10-23T14:00:00+07:00' },
      envFile: false,
    }).appNow,
    '2026-10-23T14:00:00+07:00',
  );
  for (const APP_NOW of [
    '2026-10-23T14:00:00',
    'invalid',
    '2026-02-30T14:00:00+07:00',
    '2026-10-23T24:00:00Z',
  ]) {
    assert.throws(
      () => loadConfig({ source: { ...source, APP_NOW }, envFile: false }),
      /APP_NOW/,
    );
  }
  assert.equal(loadConfig({ source, envFile: false }).appNow, null);
});

test(
  'R1 S1 S4 chat contract with real HTTP and concurrent PostgreSQL transactions',
  { timeout: 60000 },
  async (t) => {
    const url = resolveTestDatabaseUrl();
    const pool = createPool({ databaseUrl: url.href });
    const config = {
      jwtSecret: randomBytes(32).toString('hex'),
      appNow: '2026-10-23T14:00:00+07:00',
    };
    const now = '2026-10-23T07:00:00Z';
    const app = createApp({ pool, config });
    const tokens = {};
    const call = (method, path = '', body, name = 'linh') => {
      const req = request(app)[method](`/api/conversations${path}`);
      if (name !== null)
        req.set('Authorization', `Bearer ${tokens[name] ?? name}`);
      return body === undefined ? req : req.send(body);
    };
    const create = async () =>
      (await call('post', '', inquiry).expect(201)).body.conversation.id;
    const propose = async (id) =>
      (await call('post', `/${id}/proposals`, afternoon, 'thao').expect(201))
        .body.proposal.id;
    const detail = async (id) => (await call('get', `/${id}`).expect(200)).body;
    const snapshot = async (tables = managedTables) => {
      const result = {};
      for (const table of tables)
        result[table] = (
          await pool.query(
            `SELECT to_jsonb(t) AS row FROM gradstudio.${table} t ORDER BY to_jsonb(t)::text`,
          )
        ).rows;
      return result;
    };
    const reset = async () => {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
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
    const invalid = async (method, path, body, field, name = 'linh') => {
      const { body: response } = await call(method, path, body, name).expect(
        400,
      );
      assert.equal(response.error.code, 'VALIDATION_ERROR');
      assert.ok(
        response.error.details.some((d) => d.field === field),
        JSON.stringify(response),
      );
      assert.equal(
        new Set(response.error.details.map((d) => d.field)).size,
        response.error.details.length,
      );
    };
    try {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await migrate(client);
        await client.query('COMMIT');
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
      await reset();
      for (const name of [
        'linh',
        'customer2',
        'han',
        'thao',
        'mai',
        'superadmin',
      ])
        tokens[name] = (
          await request(app)
            .post('/api/auth/login')
            .send({ email: `${name}@gradstudio.test`, password: 'password123' })
            .expect(200)
        ).body.token;
      t.diagnostic(
        `Dedicated chat target: ${url.hostname}:${url.port || '5432'}${url.pathname}; independent committed fixtures for multi-connection races`,
      );
      t.beforeEach(reset);

      await t.test(
        'routing prioritizes open unbooked threads, preserves inquiry snapshots and uses latest noncompleted message',
        async () => {
          const text = (
            await call('post', '', {
              initialMessage: 'Theo dõi lịch cũ',
            }).expect(200)
          ).body;
          assert.equal(text.conversation.id, 'conv_1023');
          assert.equal(text.routedToExisting, true);
          assert.equal(text.conversation.bookingId, 'GS-1023');
          assert.equal(text.message.type, 'text');
          assert.equal(text.conversation.inquiry, null);
          assert.equal('inquiry' in text.message, false);
          const created = (await call('post', '', inquiry).expect(201)).body;
          assert.equal(created.conversation.id, 'conv_1024');
          assert.equal(created.routedToExisting, false);
          assert.equal(created.conversation.status, 'Chưa trả lời');
          assert.equal(created.message.id, 'msg_02');
          assert.equal(created.conversation.createdAt, now);
          assert.equal(created.message.createdAt, now);
          assert.equal(created.message.senderRole, 'Customer');
          assert.equal(created.message.inquiry.soLuongNguoi, null);
          assert.equal(
            created.message.inquiry.packageName,
            'Gói Tốt nghiệp Premium',
          );
          const routed = (
            await call('post', '', {
              ...inquiry,
              preferredStartTime: '13:00',
            }).expect(200)
          ).body;
          assert.equal(routed.conversation.id, 'conv_1024');
          assert.equal(routed.routedToExisting, true);
          const plain = (
            await call('post', '', { initialMessage: 'Cảm ơn' }).expect(200)
          ).body;
          assert.equal(plain.conversation.id, 'conv_1024');
          assert.equal(plain.conversation.inquiry.preferredStartTime, '13:00');
          const d = await detail('conv_1024');
          assert.deepEqual(
            d.messages.map((m) => m.type),
            ['booking_inquiry', 'booking_inquiry', 'text'],
          );
          assert.equal(d.messages[0].inquiry.preferredStartTime, '09:00');
          assert.equal(d.messages[1].inquiry.preferredStartTime, '13:00');
          await pool.query(
            "UPDATE gradstudio.conversations SET status='Hoàn thành' WHERE customer_id='usr_linh'",
          );
          const fresh = (
            await call('post', '', { initialMessage: 'Tư vấn mới' }).expect(201)
          ).body;
          assert.equal(fresh.conversation.inquiry, null);
          assert.equal(fresh.message.type, 'text');
        },
      );

      await t.test(
        'list/filter/detail shapes, chronological order and Admin reply state with trusted identity',
        async () => {
          const id = await create();
          const m = (
            await call(
              'post',
              `/${id}/messages`,
              {
                content: '  Xin chào  ',
                senderId: 'usr_linh',
                senderRole: 'Superadmin',
                status: 'Hoàn thành',
              },
              'thao',
            ).expect(201)
          ).body;
          assert.equal(m.message.content, 'Xin chào');
          assert.equal(m.message.senderId, 'usr_thao');
          assert.equal(m.message.senderName, 'Thảo');
          assert.equal(m.message.senderRole, 'Admin');
          assert.equal(m.conversationStatus, 'Đang tư vấn');
          await call('post', `/${id}/messages`, { content: 'Vâng' }).expect(
            201,
          );
          const d = await detail(id);
          assert.deepEqual(
            d.messages.map((m) => m.content),
            ['Xin tư vấn', 'Xin chào', 'Vâng'],
          );
          assert.equal(d.canCreateBooking, false);
          assert.equal(
            d.bookingCreationBlockReason,
            'Khách chưa đồng ý với lịch được đề xuất.',
          );
          const list = (
            await call(
              'get',
              '?status=' + encodeURIComponent('Đang tư vấn'),
              undefined,
              'thao',
            ).expect(200)
          ).body.conversations;
          assert.ok(
            list.some((c) => c.id === id && c.lastMessagePreview === 'Vâng'),
          );
          assert.ok(list.every((c) => c.status === 'Đang tư vấn'));
          assert.equal('createdAt' in list[0], false);
          const own = (await call('get').expect(200)).body.conversations;
          assert.ok(own.every((c) => c.customerId === 'usr_linh'));
          assert.equal(
            (await detail('conv_1023')).bookingCreationBlockReason,
            'Hội thoại đã có booking.',
          );
          await call(
            'post',
            '/conv_1023/messages',
            { content: 'Câu hỏi về booking' },
            'thao',
          ).expect(201);
          assert.equal(
            (await detail('conv_1023')).conversation.status,
            'Đã chốt lịch',
          );
        },
      );

      await t.test(
        'R1 conflict refusal is atomic, valid afternoon card persists and accepts without booking side effects',
        async () => {
          const id = await create();
          const before = await snapshot();
          const busy = {
            ...afternoon,
            makeupSlot: {
              ...afternoon.makeupSlot,
              startTime: '09:00',
              endTime: '10:00',
            },
            shootSlot: {
              ...afternoon.shootSlot,
              startTime: '10:00',
              endTime: '12:00',
            },
          };
          const conflict = (
            await call('post', `/${id}/proposals`, busy, 'thao').expect(409)
          ).body;
          assert.equal(conflict.error.code, 'SCHEDULE_CONFLICT');
          assert.equal(conflict.error.message, 'Mai bận 08:00–12:00');
          assert.deepEqual(conflict.error.details, [
            { field: 'makeupSlot', message: 'Mai bận 08:00–12:00' },
          ]);
          assert.deepEqual(await snapshot(), before);
          const p = (
            await call('post', `/${id}/proposals`, afternoon, 'thao').expect(
              201,
            )
          ).body;
          assert.equal(p.proposal.id, 'prop_1024_1');
          assert.equal(p.proposal.shootSlot.staffName, 'Tuấn');
          assert.equal(p.proposal.makeupSlot.staffName, 'Mai');
          assert.equal(p.proposal.shootSlot.roomName, 'Phòng B');
          assert.equal(p.proposal.proposedBy, 'Thảo');
          assert.equal(p.proposal.createdAt, now);
          assert.equal(p.proposal.changeReason, afternoon.changeReason);
          assert.deepEqual(p.supersededProposalIds, []);
          assert.equal(p.conversationStatus, 'Đang tư vấn');
          assert.equal(p.message.proposalId, p.proposal.id);
          assert.match(p.message.content, /24\/10\/2026/);
          assert.match(p.message.content, /13:00–14:00/);
          const sideTables = [
            'bookings',
            'resource_intervals',
            'staff_tasks',
            'reminders',
            'reminder_attempts',
            'payment_sessions',
            'payment_evidence',
          ];
          const side = await snapshot(sideTables);
          const accepted = (
            await call('post', `/${id}/proposals/${p.proposal.id}/respond`, {
              decision: 'accepted',
              comment: 'Đồng ý',
              status: 'expired',
            }).expect(200)
          ).body;
          assert.deepEqual(accepted, {
            proposal: {
              id: p.proposal.id,
              conversationId: id,
              status: 'accepted',
              respondedAt: now,
            },
            conversationStatus: 'Đã chốt lịch',
            canCreateBooking: true,
          });
          const d = await detail(id);
          assert.equal(d.canCreateBooking, true);
          assert.equal(d.bookingCreationBlockReason, null);
          assert.equal(d.proposals[0].comment, 'Đồng ý');
          assert.deepEqual(await snapshot(sideTables), side);
          assert.equal(
            (
              await request(createApp({ pool, config }))
                .get(`/api/conversations/${id}`)
                .set('Authorization', `Bearer ${tokens.linh}`)
                .expect(200)
            ).body.proposals[0].status,
            'accepted',
          );
          assert.ok(
            jwt.verify(tokens.linh, config.jwtSecret).iat >
              Date.parse(config.appNow) / 1000,
          );
        },
      );

      await t.test(
        'superseding accepted/pending proposals, rejection comments and repeated/stale response guards',
        async () => {
          const id = await create();
          const first = await propose(id);
          await call('post', `/${id}/proposals/${first}/respond`, {
            decision: 'accepted',
          }).expect(200);
          const second = (
            await call(
              'post',
              `/${id}/proposals`,
              { ...afternoon, note: undefined, changeReason: undefined },
              'thao',
            ).expect(201)
          ).body;
          assert.deepEqual(second.supersededProposalIds, [first]);
          assert.equal(second.conversationStatus, 'Đang tư vấn');
          assert.equal(second.proposal.note, null);
          assert.equal(second.proposal.changeReason, null);
          assert.equal((await detail(id)).canCreateBooking, false);
          assert.equal(
            (
              await call('post', `/${id}/proposals/${first}/respond`, {
                decision: 'rejected',
              }).expect(409)
            ).body.error.code,
            'PROPOSAL_EXPIRED',
          );
          const secondId = second.proposal.id;
          await call('post', `/${id}/proposals/${secondId}/respond`, {
            decision: 'rejected',
            comment: 'Đổi giờ nhé',
          }).expect(200);
          assert.equal(
            (await detail(id)).proposals.find((p) => p.id === secondId).comment,
            'Đổi giờ nhé',
          );
          assert.equal((await detail(id)).conversation.status, 'Đang tư vấn');
          assert.equal(
            (
              await call('post', `/${id}/proposals/${secondId}/respond`, {
                decision: 'accepted',
              }).expect(409)
            ).body.error.code,
            'INVALID_STATE_TRANSITION',
          );
          const third = await propose(id);
          const fourth = await propose(id);
          assert.equal(
            (await detail(id)).proposals.find((p) => p.id === third).status,
            'expired',
          );
          assert.equal(
            (await detail(id)).proposals.find((p) => p.id === fourth).status,
            'pending',
          );
          const before = await snapshot();
          assert.equal(
            (
              await call(
                'post',
                '/conv_1023/proposals',
                afternoon,
                'thao',
              ).expect(409)
            ).body.error.code,
            'BOOKING_ALREADY_EXISTS',
          );
          await call('post', '/conv_1023/proposals/prop_1023_1/respond', {
            decision: 'accepted',
          }).expect(409);
          assert.deepEqual(await snapshot(), before);
        },
      );

      await t.test(
        'S4 every route protects ownership, role and active verified JWT with successful controls',
        async () => {
          const id = await create();
          const pid = await propose(id);
          const routes = [
            ['get', '', undefined],
            ['post', '', inquiry],
            ['get', `/${id}`, undefined],
            ['post', `/${id}/messages`, { content: 'test' }],
            ['post', `/${id}/proposals`, afternoon],
            [
              'post',
              `/${id}/proposals/${pid}/respond`,
              { decision: 'accepted' },
            ],
          ];
          const before = await snapshot();
          for (const [method, path, body] of routes) {
            await call(method, path, body, null).expect(401);
            await call(method, path, body, 'invalid').expect(401);
            await call(
              method,
              path,
              body,
              tokens.linh.slice(0, -5) + 'xxxxx',
            ).expect(401);
            for (const name of ['mai', 'superadmin'])
              await call(method, path, body, name).expect(403);
            const name = path.endsWith('/proposals') ? 'thao' : 'linh';
            await pool.query(
              'UPDATE gradstudio.users SET active=false WHERE id=$1',
              ['usr_' + name],
            );
            await call(method, path, body, name).expect(401);
            await pool.query(
              'UPDATE gradstudio.users SET active=true WHERE id=$1',
              ['usr_' + name],
            );
          }
          for (const [method, path, body] of routes.slice(2))
            await call(method, path, body, 'customer2').expect(403);
          await call('post', '', inquiry, 'thao').expect(403);
          await call(
            'post',
            `/${id}/proposals/${pid}/respond`,
            { decision: 'accepted' },
            'thao',
          ).expect(403);
          const own = (
            await call('get', '', undefined, 'customer2').expect(200)
          ).body.conversations;
          assert.ok(
            own.length > 0 &&
              own.every((c) => c.customerId === 'usr_customer2'),
          );
          assert.deepEqual(await snapshot(), before);
          await call('get', `/${id}`, undefined, 'thao').expect(200);
          await call('post', `/${id}/messages`, { content: 'ok' }).expect(201);
          await call(
            'post',
            `/${id}/messages`,
            { content: 'ok' },
            'thao',
          ).expect(201);
          await call('post', `/${id}/proposals/${pid}/respond`, {
            decision: 'accepted',
          }).expect(200);
        },
      );

      await t.test(
        'S1 parameterized IDs, text and filters never broaden ownership or cause 500',
        async () => {
          const id = await create();
          const pid = await propose(id);
          for (const payload of [
            "' OR '1'='1",
            "'; DROP TABLE gradstudio.users; --",
            '{"$ne":null}',
          ]) {
            const path = encodeURIComponent(payload);
            await call('get', `/${path}`).expect(404);
            await call('post', `/${path}/messages`, { content: 'x' }).expect(
              404,
            );
            await call('post', `/${id}/proposals/${path}/respond`, {
              decision: 'accepted',
            }).expect(404);
            await call('post', '', { ...inquiry, packageId: payload }).expect(
              404,
            );
            await call('get', `?status=${path}`).expect(400);
            await call(
              'post',
              `/${id}/proposals`,
              {
                ...afternoon,
                shootSlot: { ...afternoon.shootSlot, staffId: payload },
              },
              'thao',
            ).expect(404);
            await call(
              'post',
              `/${id}/messages`,
              { content: payload },
              'customer2',
            ).expect(403);
            assert.equal(
              (
                await call('post', `/${id}/messages`, {
                  content: payload,
                }).expect(201)
              ).body.message.content,
              payload,
            );
          }
          assert.ok(
            (
              await call('get', '', undefined, 'customer2').expect(200)
            ).body.conversations.every((c) => c.customerId === 'usr_customer2'),
          );
          await call('post', `/${id}/proposals/${pid}/respond`, {
            decision: 'accepted',
          }).expect(200);
        },
      );

      await t.test(
        'body/path/query validation, unknown fields and missing resources leave state unchanged',
        async () => {
          const id = await create();
          const pid = await propose(id);
          const before = await snapshot();
          for (const body of [
            {},
            null,
            [],
            { initialMessage: '' },
            { initialMessage: ' ' },
            { initialMessage: 'a'.repeat(1001) },
            { initialMessage: 123 },
          ]) {
            assert.equal(
              (await call('post', '', body).expect(400)).body.error.code,
              'VALIDATION_ERROR',
            );
          }
          for (const [field, value] of [
            ['preferredDate', '2026-02-30'],
            ['preferredDate', []],
            ['preferredStartTime', '24:00'],
            ['serviceType', 'wrong'],
            ['extras', ['makeup', 'makeup']],
            ['extras', ['invalid']],
            ['extras', {}],
            ['soLuongNguoi', 1],
            ['packageId', {}],
          ])
            await invalid('post', '', { ...inquiry, [field]: value }, field);
          for (const field of [
            'packageId',
            'serviceType',
            'preferredDate',
            'preferredStartTime',
          ]) {
            const body = { ...inquiry };
            delete body[field];
            await invalid('post', '', body, field);
          }
          await invalid(
            'post',
            '',
            { initialMessage: 'x', extras: [] },
            'packageId',
          );
          for (const content of ['', ' ', 'x'.repeat(1001), null, {}, []])
            await invalid('post', `/${id}/messages`, { content }, 'content');
          for (const query of [
            'status=bad',
            'status=a&status=b',
            'status[]=a',
            'status[x]=a',
          ])
            await invalid('get', '?' + query, undefined, 'status');
          await invalid('get', '/%00', undefined, 'conversationId');
          for (const [field, value] of [
            ['shootDate', '2026-02-30'],
            ['shootSlot', null],
            ['makeupSlot', []],
            ['note', 'x'.repeat(301)],
            ['note', null],
            ['changeReason', {}],
          ])
            await invalid(
              'post',
              `/${id}/proposals`,
              { ...afternoon, [field]: value },
              field,
              'thao',
            );
          await invalid(
            'post',
            `/${id}/proposals`,
            {
              ...afternoon,
              shootSlot: { ...afternoon.shootSlot, endTime: '13:00' },
            },
            'shootSlot.endTime',
            'thao',
          );
          await call(
            'post',
            `/${id}/proposals`,
            {
              ...afternoon,
              shootSlot: {
                ...afternoon.shootSlot,
                startTime: '19:00',
                endTime: '21:00',
              },
            },
            'thao',
          ).expect(400);
          for (const decision of [undefined, null, [], {}, 'yes'])
            await invalid(
              'post',
              `/${id}/proposals/${pid}/respond`,
              { decision },
              'decision',
            );
          for (const comment of [null, [], 'a'.repeat(301)])
            await invalid(
              'post',
              `/${id}/proposals/${pid}/respond`,
              { decision: 'accepted', comment },
              'comment',
            );
          for (const [method, path, body, name] of [
            ['get', '/missing', undefined, 'linh'],
            ['post', '/missing/messages', { content: 'x' }, 'linh'],
            ['post', '/missing/proposals', afternoon, 'thao'],
            [
              'post',
              `/${id}/proposals/prop_1022_1/respond`,
              { decision: 'accepted' },
              'linh',
            ],
          ])
            await call(method, path, body, name).expect(404);
          await request(app)
            .post(`/api/conversations/${id}/messages`)
            .set('Authorization', `Bearer ${tokens.linh}`)
            .set('Content-Type', 'application/json')
            .send('{')
            .expect(400);
          assert.deepEqual(await snapshot(), before);
          const safe = (
            await call('post', '', {
              initialMessage: 'x',
              customerId: 'usr_customer2',
              senderId: 'usr_thao',
              role: 'Admin',
              status: 'Hoàn thành',
              bookingId: 'GS-1023',
            }).expect(200)
          ).body;
          assert.equal(safe.conversation.customerId, 'usr_linh');
          assert.equal(safe.conversation.bookingId, null);
          assert.equal(safe.message.senderId, 'usr_linh');
          assert.equal(safe.conversation.status, 'Đang tư vấn');
        },
      );

      await t.test(
        'structured class inquiry bounds, fixed-package defaults and optional makeup proposals',
        async () => {
          const catalog = (
            await request(app).get('/api/catalog/services').expect(200)
          ).body;
          const service = catalog.services.find(
            (s) => s.serviceType === 'Kỷ yếu lớp',
          );
          const packageId = service.packages[0].id;
          for (const soLuongNguoi of [undefined, null, 0, 1001, 1.5, '10'])
            await invalid(
              'post',
              '',
              {
                ...inquiry,
                packageId,
                serviceType: 'Kỷ yếu lớp',
                soLuongNguoi,
              },
              'soLuongNguoi',
            );
          for (const soLuongNguoi of [1, 1000]) {
            const response = await call(
              'post',
              '',
              {
                ...inquiry,
                packageId,
                serviceType: 'Kỷ yếu lớp',
                soLuongNguoi,
              },
              'customer2',
            ).expect(200);
            assert.equal(
              response.body.conversation.inquiry.soLuongNguoi,
              soLuongNguoi,
            );
          }
          const id = await create();
          const response = (
            await call(
              'post',
              `/${id}/proposals`,
              {
                shootDate: afternoon.shootDate,
                shootSlot: { ...afternoon.shootSlot, price: 0 },
                status: 'accepted',
              },
              'thao',
            ).expect(201)
          ).body;
          assert.equal(response.proposal.makeupSlot, null);
          assert.equal(response.proposal.status, 'pending');
          assert.equal('price' in response.proposal.shootSlot, false);
        },
      );

      await t.test(
        'concurrent starts/messages/proposals/responses serialize with one active proposal and atomic history',
        async () => {
          const starts = await Promise.all(
            Array.from({ length: 6 }, () => call('post', '', inquiry)),
          );
          assert.equal(starts.filter((r) => r.status === 201).length, 1);
          assert.equal(starts.filter((r) => r.status === 200).length, 5);
          const ids = new Set(starts.map((r) => r.body.conversation.id));
          assert.equal(ids.size, 1);
          const id = [...ids][0];
          const messages = await Promise.all(
            Array.from({ length: 6 }, (_, i) =>
              call('post', `/${id}/messages`, { content: 'race ' + i }, 'thao'),
            ),
          );
          assert.ok(messages.every((r) => r.status === 201));
          const proposals = await Promise.all(
            Array.from({ length: 5 }, () =>
              call('post', `/${id}/proposals`, afternoon, 'thao'),
            ),
          );
          assert.ok(proposals.every((r) => r.status === 201));
          const d = await detail(id);
          assert.equal(
            d.proposals.filter((p) => p.status === 'pending').length,
            1,
          );
          assert.equal(d.messages.length, 17);
          assert.equal(new Set(d.messages.map((m) => m.id)).size, 17);
          const pid = d.proposals.find((p) => p.status === 'pending').id;
          const responses = await Promise.all(
            ['accepted', 'rejected'].map((decision) =>
              call('post', `/${id}/proposals/${pid}/respond`, { decision }),
            ),
          );
          assert.deepEqual(responses.map((r) => r.status).sort(), [200, 409]);
          const final = await detail(id);
          assert.equal(
            final.canCreateBooking,
            final.proposals.find((p) => p.id === pid).status === 'accepted',
          );
          const race = await Promise.all([
            call('post', `/${id}/proposals`, afternoon, 'thao'),
            call('post', `/${id}/proposals/${pid}/respond`, {
              decision: 'accepted',
            }),
          ]);
          assert.equal(race[0].status, 201);
          assert.equal(race[1].status, 409);
          assert.equal((await detail(id)).canCreateBooking, false);
        },
      );

      await t.test(
        'database failure during message insert rolls back routing/proposal supersession and counter changes',
        async () => {
          const id = await create();
          const pid = await propose(id);
          await call('post', `/${id}/proposals/${pid}/respond`, {
            decision: 'accepted',
          }).expect(200);
          await pool.query(
            `CREATE FUNCTION gradstudio.chat_test_fail() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'controlled test insert failure'; END $$`,
          );
          await pool.query(
            'CREATE TRIGGER chat_test_fail BEFORE INSERT ON gradstudio.messages FOR EACH ROW EXECUTE FUNCTION gradstudio.chat_test_fail()',
          );
          try {
            const before = await snapshot();
            await call('post', '', inquiry).expect(500);
            await call('post', `/${id}/proposals`, afternoon, 'thao').expect(
              500,
            );
            await call('post', `/${id}/messages`, { content: 'x' }).expect(500);
            assert.deepEqual(await snapshot(), before);
          } finally {
            await pool.query(
              'DROP TRIGGER chat_test_fail ON gradstudio.messages',
            );
            await pool.query('DROP FUNCTION gradstudio.chat_test_fail()');
          }
        },
      );
    } finally {
      await pool.end();
    }
  },
);
