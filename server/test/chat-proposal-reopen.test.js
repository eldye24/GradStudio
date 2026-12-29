import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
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
  extras: ['makeup'],
  initialMessage: 'Một yêu cầu chụp mới',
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
const refusal = {
  error: {
    code: 'INVALID_STATE_TRANSITION',
    message:
      'Khách đang có hội thoại khác đang mở nên chưa thể thay đề xuất trong hội thoại này.',
    details: [],
  },
};

test(
  'chat proposal reopening guard on real PostgreSQL including both transaction race orders',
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
    const post = (path, body, name = 'linh') =>
      request(app)
        .post('/api/conversations' + path)
        .set('Authorization', `Bearer ${tokens[name]}`)
        .send(body);
    const detail = async (id) =>
      (
        await request(app)
          .get('/api/conversations/' + id)
          .set('Authorization', `Bearer ${tokens.linh}`)
          .expect(200)
      ).body;
    const replace = (id) => post(`/${id}/proposals`, afternoon, 'thao');
    const accept = (id, pid) =>
      post(`/${id}/proposals/${pid}/respond`, { decision: 'accepted' });
    const setup = async () => {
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
    const acceptedA = async () => {
      const id = (await post('', inquiry).expect(201)).body.conversation.id;
      const pid = (await replace(id).expect(201)).body.proposal.id;
      await accept(id, pid).expect(200);
      return { id, pid };
    };
    const snapshot = async () => {
      const rows = {};
      for (const table of managedTables)
        rows[table] = (
          await pool.query(
            `SELECT to_jsonb(t) AS row FROM gradstudio.${table} t ORDER BY to_jsonb(t)::text`,
          )
        ).rows;
      return rows;
    };
    const openIds = async () =>
      (
        await pool.query(`SELECT id FROM gradstudio.conversations c
    WHERE customer_id='usr_linh' AND status IN ('Chưa trả lời','Đang tư vấn')
      AND NOT EXISTS (SELECT 1 FROM gradstudio.bookings b WHERE b.conversation_id=c.id)
    ORDER BY id`)
      ).rows.map((r) => r.id);
    const waitForWaiters = async (count) => {
      const deadline = Date.now() + 3000;
      do {
        const {
          rows: [row],
        } =
          await pool.query(`SELECT count(*)::integer AS count FROM pg_stat_activity
        WHERE datname=current_database() AND wait_event_type='Lock'
          AND query LIKE 'SELECT id FROM gradstudio.users WHERE id=%FOR UPDATE'`);
        if (row.count >= count) return;
        await delay(15);
      } while (Date.now() < deadline);
      assert.fail(
        `Expected ${count} real requests queued on the customer lock`,
      );
    };
    const raceInOrder = async (first, second) => {
      const blocker = await pool.connect();
      const pending = [];
      let failure;
      try {
        await blocker.query('BEGIN');
        await blocker.query(
          "SELECT id FROM gradstudio.users WHERE id='usr_linh' FOR UPDATE",
        );
        pending.push(first().then((r) => r));
        await waitForWaiters(1);
        pending.push(second().then((r) => r));
        await waitForWaiters(2);
      } catch (error) {
        failure = error;
      } finally {
        await blocker.query('ROLLBACK');
        blocker.release();
      }
      const results = await Promise.all(pending);
      if (failure) throw failure;
      return results;
    };
    try {
      await setup();
      for (const name of ['linh', 'thao'])
        tokens[name] = (
          await request(app)
            .post('/api/auth/login')
            .send({ email: `${name}@gradstudio.test`, password: 'password123' })
            .expect(200)
        ).body.token;
      t.diagnostic(
        `Reopening regression target: ${url.hostname}:${url.port || '5432'}${url.pathname}; no manual seed`,
      );
      t.beforeEach(setup);

      await t.test(
        '409 preserves every table, active acceptance and counters for either open B status',
        async () => {
          const { id, pid } = await acceptedA();
          const b = (
            await post('', {
              ...inquiry,
              initialMessage: 'Hội thoại B',
            }).expect(201)
          ).body;
          assert.notEqual(b.conversation.id, id);
          for (const consulting of [false, true]) {
            if (consulting)
              await post(
                `/${b.conversation.id}/messages`,
                { content: 'Studio trả lời B' },
                'thao',
              ).expect(201);
            assert.equal(
              (await detail(b.conversation.id)).conversation.status,
              consulting ? 'Đang tư vấn' : 'Chưa trả lời',
            );
            const before = await snapshot();
            assert.deepEqual((await replace(id).expect(409)).body, refusal);
            assert.deepEqual(await snapshot(), before);
            const a = await detail(id);
            assert.equal(a.conversation.status, 'Đã chốt lịch');
            assert.equal(a.canCreateBooking, true);
            assert.equal(
              a.proposals.find((p) => p.id === pid).status,
              'accepted',
            );
            assert.deepEqual(await openIds(), [b.conversation.id]);
          }
        },
      );

      await t.test(
        'positive control without B reopens A, expires only its prior active proposal and routes new inquiry to A',
        async () => {
          const { id, pid } = await acceptedA();
          // Other customers already have open threads in the independent fixture.
          const response = (await replace(id).expect(201)).body;
          assert.deepEqual(response.supersededProposalIds, [pid]);
          assert.equal(response.conversationStatus, 'Đang tư vấn');
          assert.equal(response.proposal.status, 'pending');
          const a = await detail(id);
          assert.equal(a.canCreateBooking, false);
          assert.equal(a.proposals.find((p) => p.id === pid).status, 'expired');
          const routed = (await post('', inquiry).expect(200)).body;
          assert.equal(routed.routedToExisting, true);
          assert.equal(routed.conversation.id, id);
          assert.deepEqual(await openIds(), [id]);
        },
      );

      await t.test(
        'accepted unbooked B no longer blocks reopening A',
        async () => {
          const { id, pid } = await acceptedA();
          const bid = (await post('', inquiry).expect(201)).body.conversation
            .id;
          const bpid = (await replace(bid).expect(201)).body.proposal.id;
          await accept(bid, bpid).expect(200);
          const beforeB = await detail(bid);
          const response = (await replace(id).expect(201)).body;
          assert.deepEqual(response.supersededProposalIds, [pid]);
          assert.deepEqual(await detail(bid), beforeB);
          assert.deepEqual(await openIds(), [id]);
        },
      );

      await t.test(
        'concurrent inquiry wins lock first: creates B and replacement refuses without partial writes',
        async () => {
          const { id, pid } = await acceptedA();
          const beforeA = await detail(id);
          const [inquiryResponse, replacement] = await raceInOrder(
            () => post('', inquiry),
            () => replace(id),
          );
          assert.equal(inquiryResponse.status, 201);
          assert.equal(replacement.status, 409);
          assert.deepEqual(replacement.body, refusal);
          const bid = inquiryResponse.body.conversation.id;
          assert.notEqual(bid, id);
          assert.deepEqual(await detail(id), beforeA);
          assert.deepEqual(await openIds(), [bid]);
          const b = await detail(bid);
          assert.equal(b.messages.length, 1);
          assert.equal(b.proposals.length, 0);
          assert.equal(
            (await detail(id)).proposals.find((p) => p.id === pid).status,
            'accepted',
          );
          assert.equal(
            (
              await pool.query(
                "SELECT next_value::integer AS value FROM gradstudio.id_counters WHERE namespace='message'",
              )
            ).rows[0].value,
            4,
          );
          assert.equal(
            (
              await pool.query(
                "SELECT next_value::integer AS value FROM gradstudio.id_counters WHERE namespace='conversation'",
              )
            ).rows[0].value,
            1027,
          );
        },
      );

      await t.test(
        'concurrent replacement wins lock first: reopens A and inquiry reuses A with no second thread',
        async () => {
          const { id, pid } = await acceptedA();
          const [replacement, inquiryResponse] = await raceInOrder(
            () => replace(id),
            () => post('', inquiry),
          );
          assert.equal(replacement.status, 201);
          assert.equal(inquiryResponse.status, 200);
          assert.equal(inquiryResponse.body.routedToExisting, true);
          assert.equal(inquiryResponse.body.conversation.id, id);
          assert.deepEqual(replacement.body.supersededProposalIds, [pid]);
          assert.deepEqual(await openIds(), [id]);
          const a = await detail(id);
          assert.equal(a.messages.length, 4);
          assert.equal(a.proposals.length, 2);
          assert.equal(
            a.proposals.filter((p) => p.status === 'pending').length,
            1,
          );
          assert.equal(a.canCreateBooking, false);
          assert.equal(
            (
              await pool.query(
                "SELECT next_value::integer AS value FROM gradstudio.id_counters WHERE namespace='message'",
              )
            ).rows[0].value,
            5,
          );
          assert.equal(
            (
              await pool.query(
                "SELECT next_value::integer AS value FROM gradstudio.id_counters WHERE namespace='conversation'",
              )
            ).rows[0].value,
            1025,
          );
        },
      );
    } finally {
      await pool.end();
    }
  },
);
