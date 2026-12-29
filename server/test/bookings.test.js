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
  changeReason: 'Mai bận 08:00–12:00',
};
const assignments = {
  makeupStaffId: 'usr_mai',
  photographerStaffId: 'usr_tuan',
  retoucherStaffId: 'usr_tuan',
};
const lockedBoth =
  'Công việc Chụp ảnh chưa Hoàn thành và khách chưa lưu danh sách ảnh chọn.';
const summary = {
  totalAmount: 1800000,
  depositPercent: 30,
  depositAmount: 540000,
  depositPaid: false,
  remainingAmount: 1260000,
  remainingPaid: false,
  remainingPaymentLocked: true,
  remainingPaymentLockReason: lockedBoth,
  depositHeldReason: null,
  lastPaymentError: null,
};

test(
  'R2 R3 S1 S4 booking create/read on isolated PostgreSQL',
  { timeout: 120000 },
  async (t) => {
    const url = resolveTestDatabaseUrl();
    const pool = createPool({ databaseUrl: url.href });
    const config = {
      jwtSecret: randomBytes(32).toString('hex'),
      appNow: '2026-10-23T14:00:00+07:00',
    };
    const app = createApp({ pool, config });
    const tokens = {};
    const call = (method, path, body, name = 'thao', target = app) => {
      const req = request(target)[method]('/api' + path);
      if (name !== null)
        req.set('Authorization', `Bearer ${tokens[name] ?? name}`);
      return body === undefined ? req : req.send(body);
    };
    const reset = async () => {
      const c = await pool.connect();
      try {
        await c.query('BEGIN');
        await migrate(c);
        await c.query(
          `TRUNCATE ${managedTables.map((n) => `gradstudio.${n}`).join(',')}`,
        );
        await insertFixtures(
          c,
          JSON.parse(
            await readFile(
              new URL('../db/fixtures/catalog.json', import.meta.url),
            ),
          ),
          100,
        );
        await c.query('COMMIT');
      } catch (e) {
        await c.query('ROLLBACK');
        throw e;
      } finally {
        c.release();
      }
    };
    const setup = async ({
      accept = true,
      decision = 'accepted',
      body = inquiry,
      slot = afternoon,
    } = {}) => {
      const conversation = (
        await call('post', '/conversations', body, 'linh').expect(201)
      ).body.conversation;
      const p = (
        await call(
          'post',
          `/conversations/${conversation.id}/proposals`,
          slot,
        ).expect(201)
      ).body.proposal;
      if (accept)
        await call(
          'post',
          `/conversations/${conversation.id}/proposals/${p.id}/respond`,
          { decision },
          'linh',
        ).expect(200);
      return {
        conversationId: conversation.id,
        proposalId: p.id,
        packageId: body.packageId,
        staffAssignments: {
          ...assignments,
          makeupStaffId: slot.makeupSlot?.staffId ?? null,
        },
      };
    };
    const create = async (body) =>
      (await call('post', '/bookings', body).expect(201)).body.booking;
    const detail = async (id = 'GS-1024', name = 'thao', target = app) =>
      (
        await call('get', '/bookings/' + id, undefined, name, target).expect(
          200,
        )
      ).body.booking;
    const snapshot = async () => {
      const data = {};
      for (const table of managedTables)
        data[table] = (
          await pool.query(
            `SELECT to_jsonb(t) AS row FROM gradstudio.${table} t ORDER BY to_jsonb(t)::text`,
          )
        ).rows;
      return data;
    };
    const refused = async (body, status, code, field) => {
      const before = await snapshot();
      const r = await call('post', '/bookings', body).expect(status);
      assert.equal(r.body.error.code, code);
      if (field) assert.ok(r.body.error.details.some((d) => d.field === field));
      assert.deepEqual(await snapshot(), before);
      return r;
    };
    // Controlled persisted payment data tests only the GET projection. No fake success API is introduced.
    const evidence = async ({
      id = 'late',
      booking = 'GS-1024',
      phase = 'deposit',
      applied = false,
      reason = 'captured-after-expiry',
      failure = null,
      wire = '54000000',
      kind = 'capture',
    } = {}) => {
      await pool.query(
        `INSERT INTO gradstudio.payment_sessions(id,booking_id,phase,provider_txn_ref,merchant_code,expected_amount,order_info,return_url,checkout_url,request_ip,status,failure_reason,reconciliation_required,reconciliation_reason,created_at,expires_at,processed_at)
      VALUES($1::text,$2,$3,$1::text,'TEST1234',540000,'controlled GET fixture','http://localhost/return','http://localhost/checkout','127.0.0.1',$4,$5,$6,$7,'2026-10-23T07:00:00Z','2026-10-23T07:15:00Z','2026-10-23T07:20:00Z')`,
        [
          id,
          booking,
          phase,
          failure ? 'Thất bại' : 'Đã thanh toán',
          failure,
          reason !== null,
          reason,
        ],
      );
      await pool.query(
        `INSERT INTO gradstudio.payment_evidence(id,session_id,booking_id,phase,source,evidence_kind,canonical_result_hash,verified_fields,actual_wire_amount,merchant_code,provider_transaction_no,response_code,transaction_status,applied_to_booking,applied_amount,reconciliation_reason,recorded_at)
      VALUES($1,$2,$3,$4,'verified_return',$5,$2,'{}',$6,'TEST1234',$7,'00','00',$8,$9,$10,'2026-10-23T07:20:00Z')`,
        [
          'e_' + id,
          id,
          booking,
          phase,
          kind,
          wire,
          String(100 + id.length),
          applied,
          applied ? 540000 : null,
          reason,
        ],
      );
    };
    try {
      await reset();
      for (const name of [
        'linh',
        'customer2',
        'thao',
        'mai',
        'tuan',
        'staff3',
        'superadmin',
      ])
        tokens[name] = (
          await request(app)
            .post('/api/auth/login')
            .send({ email: name + '@gradstudio.test', password: 'password123' })
            .expect(200)
        ).body.token;
      t.diagnostic(
        `Test DB: ${url.hostname}:${url.port || '5432'}${url.pathname}; fixtures created without development seed`,
      );
      t.beforeEach(reset);

      await t.test(
        'R2 pending, rejected and replaced proposals refuse; active customer acceptance creates GS-1024',
        async () => {
          const body = await setup({ accept: false });
          const r = await refused(
            body,
            409,
            'PROPOSAL_NOT_ACCEPTED',
            'proposalId',
          );
          assert.equal(
            r.body.error.message,
            'Cannot create booking until the customer accepts the schedule proposal in chat.',
          );
          await call(
            'post',
            `/conversations/${body.conversationId}/proposals/${body.proposalId}/respond`,
            { decision: 'rejected' },
            'linh',
          ).expect(200);
          await refused(body, 409, 'PROPOSAL_NOT_ACCEPTED', 'proposalId');
          const replacement = (
            await call(
              'post',
              `/conversations/${body.conversationId}/proposals`,
              afternoon,
            ).expect(201)
          ).body.proposal.id;
          await refused(body, 409, 'PROPOSAL_NOT_ACCEPTED', 'proposalId');
          body.proposalId = replacement;
          await refused(body, 409, 'PROPOSAL_NOT_ACCEPTED', 'proposalId');
          await call(
            'post',
            `/conversations/${body.conversationId}/proposals/${replacement}/respond`,
            { decision: 'accepted' },
            'linh',
          ).expect(200);
          const b = await create(body);
          assert.equal(b.id, 'GS-1024');
          assert.equal(b.proposalId, replacement);
          assert.equal(b.conversationId, body.conversationId);
          assert.equal(b.status, 'Chờ cọc 30%');
          const chat = (
            await call(
              'get',
              '/conversations/' + body.conversationId,
              undefined,
              'linh',
            ).expect(200)
          ).body;
          assert.equal(chat.conversation.bookingId, b.id);
          assert.equal(chat.canCreateBooking, false);
        },
      );
      await t.test(
        'R2 replacing accepted proposal invalidates acceptance until customer agrees again',
        async () => {
          const body = await setup();
          const old = body.proposalId;
          body.proposalId = (
            await call(
              'post',
              `/conversations/${body.conversationId}/proposals`,
              afternoon,
            ).expect(201)
          ).body.proposal.id;
          await refused(
            { ...body, proposalId: old },
            409,
            'PROPOSAL_NOT_ACCEPTED',
            'proposalId',
          );
          await refused(body, 409, 'PROPOSAL_NOT_ACCEPTED', 'proposalId');
          await call(
            'post',
            `/conversations/${body.conversationId}/proposals/${body.proposalId}/respond`,
            { decision: 'accepted' },
            'linh',
          ).expect(200);
          await create(body);
        },
      );
      await t.test(
        'R2 foreign proposal and missing references refuse without writes with successful control',
        async () => {
          const body = await setup();
          await refused(
            { ...body, proposalId: 'prop_1022_1' },
            409,
            'PROPOSAL_NOT_ACCEPTED',
            'proposalId',
          );
          for (const field of ['conversationId', 'proposalId', 'packageId'])
            await refused({ ...body, [field]: 'missing' }, 404, 'NOT_FOUND');
          await refused(
            {
              ...body,
              staffAssignments: { ...assignments, retoucherStaffId: 'missing' },
            },
            404,
            'NOT_FOUND',
          );
          await create(body);
          await refused(body, 409, 'BOOKING_ALREADY_EXISTS');
        },
      );
      await t.test(
        'R3 full create/detail contract, ignored overrides and no slot/tasks/reminders/payments or history edits',
        async () => {
          const body = await setup();
          const before = await snapshot();
          const b = await create({
            ...body,
            totalAmount: 1,
            depositAmount: 1,
            remainingAmount: 0,
            status: 'Hoàn thành',
            customerId: 'usr_customer2',
            owner: 'usr_customer2',
            role: 'Superadmin',
            schedule: { shootDate: '1900-01-01' },
            notes: 'Internal note',
            unknown: 'discard',
          });
          assert.deepEqual(b, {
            id: 'GS-1024',
            bookingCode: 'GS-1024',
            conversationId: 'conv_1024',
            proposalId: 'prop_1024_1',
            customerId: 'usr_linh',
            customerName: 'Nguyễn Thúy Linh',
            customerEmail: 'linh@gradstudio.test',
            packageId: 'pkg_grad_premium',
            packageName: 'Gói Tốt nghiệp Premium',
            serviceType: 'Tốt nghiệp cá nhân',
            durationMinutes: 120,
            editedPhotoLimit: 30,
            soLuongNguoi: null,
            extras: { makeup: true, costume: false },
            status: 'Chờ cọc 30%',
            paymentSummary: summary,
            schedule: {
              shootDate: '2026-10-24',
              makeupSlot: { ...afternoon.makeupSlot, staffName: 'Mai' },
              shootSlot: {
                ...afternoon.shootSlot,
                staffName: 'Tuấn',
                roomName: 'Phòng B',
              },
              retoucherStaffId: 'usr_tuan',
              retoucherStaffName: 'Tuấn',
            },
            originalRequest: {
              date: '2026-10-24',
              startTime: '09:00',
              changeReason: afternoon.changeReason,
            },
            previewPhotos: [],
            selectedPhotoIds: [],
            finalFileUrl: null,
            createdAt: '2026-10-23T07:00:00Z',
            updatedAt: '2026-10-23T07:00:00Z',
            paymentReconciliation: [],
          });
          assert.deepEqual(await detail(), {
            ...b,
            photographyCompleted: false,
            editingCompleted: false,
            deliveryNote: null,
          });
          const after = await snapshot();
          for (const name of [
            'messages',
            'schedule_proposals',
            'resource_intervals',
            'staff_tasks',
            'reminders',
            'reminder_attempts',
            'payment_evidence',
            'payment_sessions',
            'conversations',
          ])
            assert.deepEqual(after[name], before[name], name);
          assert.equal(
            (
              await pool.query(
                "SELECT notes FROM gradstudio.bookings WHERE id='GS-1024'",
              )
            ).rows[0].notes,
            'Internal note',
          );
          const available = (
            await call('post', '/schedule/check', {
              date: afternoon.shootDate,
              makeupSlot: afternoon.makeupSlot,
              shootSlot: afternoon.shootSlot,
            }).expect(200)
          ).body;
          assert.equal(available.hasConflict, false);
        },
      );
      await t.test(
        'R3 class count is required from booking body, bounded and integer; exact half-up rounding and snapshots persist',
        async () => {
          const pkg = JSON.parse(
            await readFile(
              new URL('../db/fixtures/catalog.json', import.meta.url),
            ),
          ).services.find((s) => s.serviceType === 'Kỷ yếu lớp').packages[0];
          const body = await setup({
            body: {
              ...inquiry,
              extras: [],
              packageId: pkg.id,
              serviceType: 'Kỷ yếu lớp',
              soLuongNguoi: 30,
            },
            slot: { ...afternoon, makeupSlot: null },
          });
          for (const n of [undefined, null, 0, 1001, 1.5, '30'])
            await refused(
              { ...body, soLuongNguoi: n },
              400,
              'VALIDATION_ERROR',
              'soLuongNguoi',
            );
          // Odd unit price exercises the documented nearest-VND .5 boundary, without changing seed.
          await pool.query(
            'UPDATE gradstudio.packages SET price=350005 WHERE id=$1',
            [pkg.id],
          );
          const b = await create({ ...body, soLuongNguoi: 3 });
          assert.equal(b.paymentSummary.totalAmount, 1050015);
          assert.equal(b.paymentSummary.depositAmount, 315005);
          assert.equal(b.paymentSummary.remainingAmount, 735010);
          assert.equal(b.soLuongNguoi, 3);
          await pool.query(
            'UPDATE gradstudio.packages SET price=1,name=$2,duration_minutes=1,edited_photo_limit=1 WHERE id=$1',
            [pkg.id, 'Changed catalog'],
          );
          assert.deepEqual(await detail(), {
            ...b,
            photographyCompleted: false,
            editingCompleted: false,
            deliveryNote: null,
          });
        },
      );
      await t.test(
        'R3 safe-integer overflow refuses instead of truncating money; largest valid fixed price stays exact',
        async () => {
          const body = await setup();
          await pool.query(
            "UPDATE gradstudio.packages SET price=9007199254740991 WHERE id='pkg_grad_premium'",
          );
          const b = await create(body);
          assert.equal(b.paymentSummary.totalAmount, 9007199254740991);
          assert.equal(b.paymentSummary.depositAmount, 2702159776422297);
          assert.equal(b.paymentSummary.remainingAmount, 6305039478318694);
          const classBody = await setup({
            body: {
              ...inquiry,
              extras: [],
              packageId: 'pkg_yearbook',
              serviceType: 'Kỷ yếu lớp',
              soLuongNguoi: 2,
            },
            slot: { ...afternoon, makeupSlot: null },
          });
          await pool.query(
            "UPDATE gradstudio.packages SET price=9007199254740991 WHERE id='pkg_yearbook'",
          );
          await refused(
            { ...classBody, soLuongNguoi: 2 },
            400,
            'VALIDATION_ERROR',
            'soLuongNguoi',
          );
        },
      );
      await t.test(
        'R2 schedule recheck uses accepted plan and refuses current conflicts and opening hours with positive control',
        async () => {
          const body = await setup();
          await pool.query(
            "INSERT INTO gradstudio.resource_intervals(id,resource_id,interval_kind,busy_date,start_time,end_time) VALUES('test_busy','room_b','preexisting','2026-10-24','14:00','16:00')",
          );
          await refused(body, 409, 'SCHEDULE_CONFLICT');
          await pool.query(
            "DELETE FROM gradstudio.resource_intervals WHERE id='test_busy'",
          );
          await pool.query(
            "UPDATE gradstudio.studio_settings SET weekend_close='15:00'",
          );
          await refused(body, 400, 'OUTSIDE_BUSINESS_HOURS');
          await pool.query(
            "UPDATE gradstudio.studio_settings SET weekend_close='20:00'",
          );
          await create(body);
        },
      );
      await t.test(
        'S1 body types, nested IDs, extras and assignment matching validate with no mass assignment',
        async () => {
          const body = await setup();
          for (const invalid of [null, [], {}, 'text'])
            await refused(invalid, 400, 'VALIDATION_ERROR');
          for (const field of ['conversationId', 'proposalId', 'packageId'])
            for (const value of [null, 12, [], {}, '', 'x\0'])
              await refused(
                { ...body, [field]: value },
                400,
                'VALIDATION_ERROR',
                field,
              );
          for (const extra of [
            { makeup: 'true' },
            { makeup: false },
            { costume: 1 },
            [],
          ])
            await refused({ ...body, extras: extra }, 400, 'VALIDATION_ERROR');
          for (const a of [
            null,
            [],
            {},
            { ...assignments, makeupStaffId: null },
            { ...assignments, photographerStaffId: 'usr_staff3' },
            { ...assignments, retoucherStaffId: 'usr_linh' },
          ])
            await refused(
              { ...body, staffAssignments: a },
              400,
              'VALIDATION_ERROR',
            );
          await refused(
            { ...body, notes: 'a'.repeat(501) },
            400,
            'VALIDATION_ERROR',
            'notes',
          );
          await refused(
            { ...body, soLuongNguoi: 2 },
            400,
            'VALIDATION_ERROR',
            'soLuongNguoi',
          );
          await create({
            ...body,
            extras: { makeup: true, costume: true, price: 1 },
            staffAssignments: { ...assignments, role: 'Admin' },
          });
        },
      );
      await t.test(
        'S4 create/list/detail role and ownership with positive controls; planned assigned Staff can read only detail',
        async () => {
          const body = await setup();
          const before = await snapshot();
          for (const name of [
            'linh',
            'customer2',
            'tuan',
            'staff3',
            'superadmin',
          ])
            await call('post', '/bookings', body, name).expect(403);
          assert.deepEqual(await snapshot(), before);
          await create(body);
          for (const name of ['thao', 'linh', 'mai', 'tuan']) {
            const b = await detail('GS-1024', name);
            assert.equal(b.id, 'GS-1024');
            if (name !== 'thao')
              assert.equal(Object.hasOwn(b, 'paymentReconciliation'), false);
          }
          for (const name of ['customer2', 'staff3', 'superadmin'])
            await call('get', '/bookings/GS-1024', undefined, name).expect(403);
          for (const name of ['tuan', 'staff3', 'superadmin'])
            await call('get', '/bookings', undefined, name).expect(403);
          assert.deepEqual(
            (await call('get', '/bookings', undefined, 'customer2').expect(200))
              .body,
            { bookings: [] },
          );
          assert.equal(
            (await call('get', '/bookings', undefined, 'linh').expect(200)).body
              .bookings.length,
            4,
          );
          await detail('GS-1023', 'tuan');
          await call('get', '/bookings/missing', undefined, 'tuan').expect(404);
        },
      );
      await t.test(
        'S4 missing/invalid tokens and inactive account refuse all endpoints and recover after unlocking',
        async () => {
          const body = await setup();
          await create(body);
          for (const name of [null, 'invalid.jwt.token'])
            for (const [method, path, payload] of [
              ['post', '/bookings', body],
              ['get', '/bookings'],
              ['get', '/bookings/GS-1024'],
            ])
              await call(method, path, payload, name).expect(401);
          await pool.query(
            "UPDATE gradstudio.users SET active=false WHERE id='usr_thao'",
          );
          for (const [method, path, payload] of [
            ['post', '/bookings', body],
            ['get', '/bookings'],
            ['get', '/bookings/GS-1024'],
          ])
            await call(method, path, payload).expect(401);
          await pool.query(
            "UPDATE gradstudio.users SET active=true WHERE id='usr_thao'",
          );
          await detail();
        },
      );
      await t.test(
        'R3 list filters and full persisted fixture details reflect tasks, selection, payment and protected previews',
        async () => {
          await create(await setup());
          for (const [filter, ids] of [
            ['unpaid_deposit', ['GS-1024']],
            ['deposit_paid', ['GS-1023', 'GS-1027']],
            ['fully_paid', ['GS-1025']],
          ]) {
            const rows = (
              await call('get', '/bookings?paymentStage=' + filter).expect(200)
            ).body.bookings;
            assert.deepEqual(rows.map((b) => b.id).sort(), ids);
            for (const b of rows)
              assert.equal(Object.hasOwn(b, 'paymentReconciliation'), false);
          }
          const waiting = (
            await call(
              'get',
              '/bookings?status=' + encodeURIComponent('Chờ cọc 30%'),
            ).expect(200)
          ).body.bookings;
          assert.equal(waiting.length, 1);
          assert.deepEqual(waiting[0].paymentSummary, summary);
          assert.deepEqual(
            (
              await call(
                'get',
                '/bookings?status=' + encodeURIComponent('Hoàn thành'),
              ).expect(200)
            ).body,
            { bookings: [] },
          );
          const b = await detail('GS-1023');
          assert.equal(b.paymentSummary.depositPaid, true);
          assert.equal(b.paymentSummary.remainingPaid, false);
          assert.equal(b.paymentSummary.remainingPaymentLocked, true);
          assert.deepEqual(b.previewPhotos, [
            {
              id: 'prv_01',
              url: '/api/bookings/GS-1023/previews/prv_01',
              filename: 'IMG_1001.PNG',
            },
            {
              id: 'prv_02',
              url: '/api/bookings/GS-1023/previews/prv_02',
              filename: 'IMG_1002.PNG',
            },
          ]);
          assert.deepEqual(b.selectedPhotoIds, []);
          assert.equal(b.originalRequest, null);
          const paid = await detail('GS-1025');
          assert.equal(paid.paymentSummary.remainingPaid, true);
          assert.equal(paid.paymentSummary.remainingPaymentLocked, false);
          assert.equal(paid.paymentSummary.remainingPaymentLockReason, null);
          assert.deepEqual(paid.selectedPhotoIds, ['prv_1025_01']);
          const encoded = JSON.stringify(paid);
          for (const forbidden of [
            'password_hash',
            'storage_key',
            'merchant_code',
            'checkout_url',
            'jwtSecret',
          ])
            assert.equal(encoded.includes(forbidden), false);
          // Controlled task/selection fixtures cover the two independent remaining-payment gates.
          await pool.query(
            "INSERT INTO gradstudio.photo_selections VALUES ('GS-1023','prv_01',1)",
          );
          assert.equal(
            (await detail('GS-1023')).paymentSummary.remainingPaymentLocked,
            false,
          );
          await pool.query(
            "UPDATE gradstudio.staff_tasks SET status='Đang làm' WHERE id='task_1023_shoot'",
          );
          assert.equal(
            (await detail('GS-1023')).paymentSummary.remainingPaymentLocked,
            true,
          );
          await pool.query(
            "UPDATE gradstudio.bookings SET final_file_url='/assets/deliveries/test.zip' WHERE id='GS-1025'",
          );
          assert.equal(
            (await detail('GS-1025')).finalFileUrl,
            '/assets/deliveries/test.zip',
          );
        },
      );
      await t.test(
        'S1 malformed path encoding, scalar query forms and injection-like input are safe with successful control',
        async () => {
          await create(await setup());
          const before = await snapshot();
          for (const path of ['/%FF', '/%', '/%E0%A4%A', '/%20', '/%00']) {
            const r = await call('get', '/bookings' + path).expect(400);
            assert.equal(r.body.error.code, 'VALIDATION_ERROR');
            assert.equal(r.body.error.details[0].field, 'bookingId');
          }
          for (const query of [
            'status=x',
            'paymentStage=x',
            'status=a&status=b',
            'status[]=a',
            'status[x]=a',
            'paymentStage[]=a',
            'paymentStage=a&paymentStage=b',
            'status=' + encodeURIComponent("' OR '1'='1"),
          ])
            await call('get', '/bookings?' + query).expect(400);
          await call(
            'get',
            '/bookings/' + encodeURIComponent("' OR '1'='1"),
          ).expect(404);
          await call('get', '/bookings/missing').expect(404);
          await detail('%47S-1024');
          assert.deepEqual(await snapshot(), before);
        },
      );
      await t.test(
        'R3 held applied deposit is paid while waiting; unapplied late receipts remain separate and Admin-only',
        async () => {
          await create(await setup());
          await evidence({ id: 'held', applied: true, reason: null });
          const held = await detail();
          assert.equal(held.status, 'Chờ cọc 30%');
          assert.equal(held.paymentSummary.depositPaid, true);
          assert.equal(
            held.paymentSummary.depositHeldReason,
            'schedule-taken-by-other-booking',
          );
          // Different transaction numbers avoid provider binding collisions. This fixture is not a verified gateway run.
          await evidence({
            id: 'latefinal',
            phase: 'final',
            wire: '126000000',
          });
          const before = await snapshot();
          const b = await detail();
          assert.equal(b.paymentSummary.remainingPaid, false);
          assert.deepEqual(b.paymentReconciliation, [
            {
              evidenceId: 'e_latefinal',
              sessionId: 'latefinal',
              phase: 'final',
              kind: 'capture',
              actualWireAmount: '126000000',
              appliedToBooking: false,
              appliedAmount: null,
              reason: 'captured-after-expiry',
              recordedAt: '2026-10-23T07:20:00Z',
            },
          ]);
          assert.equal(
            Object.hasOwn(
              await detail('GS-1024', 'linh'),
              'paymentReconciliation',
            ),
            false,
          );
          assert.deepEqual(await snapshot(), before);
        },
      );
      await t.test(
        'R3 late deposit alone never marks deposit paid and latest persisted failure is read',
        async () => {
          await create(await setup());
          await evidence({
            failure: 'review-required',
            kind: 'provider review',
          });
          const b = await detail();
          assert.equal(b.paymentSummary.depositPaid, false);
          assert.equal(b.paymentSummary.depositHeldReason, null);
          assert.equal(b.paymentSummary.lastPaymentError, 'review-required');
          assert.equal(b.paymentReconciliation.length, 1);
          assert.equal(
            (
              await call('get', '/bookings?paymentStage=unpaid_deposit').expect(
                200,
              )
            ).body.bookings[0].id,
            'GS-1024',
          );
        },
      );
      await t.test(
        'R2 concurrent creates yield exactly one booking and one 409 without 500',
        async () => {
          const body = await setup();
          const responses = await Promise.all([
            call('post', '/bookings', body),
            call('post', '/bookings', body),
          ]);
          assert.deepEqual(responses.map((r) => r.status).sort(), [201, 409]);
          assert.equal(
            responses.find((r) => r.status === 409).body.error.code,
            'BOOKING_ALREADY_EXISTS',
          );
          assert.equal(
            (
              await pool.query(
                'SELECT count(*)::int AS n FROM gradstudio.bookings WHERE conversation_id=$1',
                [body.conversationId],
              )
            ).rows[0].n,
            1,
          );
          await detail();
        },
      );
      const waitBlocked = async (count) => {
        const end = Date.now() + 5000;
        while (Date.now() < end) {
          const n = (
            await pool.query(
              "SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname=current_database() AND wait_event_type='Lock' AND query LIKE 'SELECT id FROM gradstudio.users WHERE id=%FOR UPDATE' ",
            )
          ).rows[0].n;
          if (n >= count) return;
          await new Promise((resolve) => setTimeout(resolve, 10));
        }
        assert.fail('expected customer-row lock wait');
      };
      for (const first of ['booking', 'proposal'])
        await t.test(
          'R2 proposal replacement race: ' + first + ' transaction first',
          async () => {
            const body = await setup();
            const blocker = await pool.connect();
            let a, b;
            try {
              await blocker.query('BEGIN');
              await blocker.query(
                "SELECT id FROM gradstudio.users WHERE id='usr_linh' FOR UPDATE",
              );
              const booking = () =>
                call('post', '/bookings', body).then((r) => r);
              const proposal = () =>
                call(
                  'post',
                  `/conversations/${body.conversationId}/proposals`,
                  afternoon,
                ).then((r) => r);
              a = first === 'booking' ? booking() : proposal();
              await waitBlocked(1);
              b = first === 'booking' ? proposal() : booking();
              await waitBlocked(2);
              await blocker.query('COMMIT');
              const [ra, rb] = await Promise.all([a, b]);
              if (first === 'booking') {
                assert.equal(ra.status, 201);
                assert.equal(rb.status, 409);
                assert.equal(rb.body.error.code, 'BOOKING_ALREADY_EXISTS');
                await detail();
              } else {
                assert.equal(ra.status, 201);
                assert.equal(rb.status, 409);
                assert.equal(rb.body.error.code, 'PROPOSAL_NOT_ACCEPTED');
                assert.equal(
                  (
                    await pool.query(
                      "SELECT count(*)::int AS n FROM gradstudio.bookings WHERE id='GS-1024'",
                    )
                  ).rows[0].n,
                  0,
                );
                body.proposalId = ra.body.proposal.id;
                await call(
                  'post',
                  `/conversations/${body.conversationId}/proposals/${body.proposalId}/respond`,
                  { decision: 'accepted' },
                  'linh',
                ).expect(200);
                await create(body);
              }
            } finally {
              await blocker.query('ROLLBACK');
              blocker.release();
              await Promise.allSettled([a, b].filter(Boolean));
            }
          },
        );
      await t.test(
        'R2 forced post-insert failure rolls back booking, links, counters and all other rows',
        async () => {
          const body = await setup();
          const before = await snapshot();
          await pool.query(
            `CREATE FUNCTION gradstudio.booking_test_fail() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'controlled SQL secret'; END $$`,
          );
          await pool.query(
            'CREATE TRIGGER booking_test_fail AFTER INSERT ON gradstudio.bookings FOR EACH ROW EXECUTE FUNCTION gradstudio.booking_test_fail()',
          );
          try {
            const r = await call('post', '/bookings', body).expect(500);
            assert.deepEqual(r.body, {
              error: {
                code: 'INTERNAL_ERROR',
                message: 'An unexpected error occurred.',
                details: [],
              },
            });
            assert.deepEqual(await snapshot(), before);
          } finally {
            await pool.query(
              'DROP TRIGGER booking_test_fail ON gradstudio.bookings',
            );
            await pool.query('DROP FUNCTION gradstudio.booking_test_fail()');
          }
          assert.equal((await create(body)).id, 'GS-1024');
        },
      );
      await t.test(
        'S1 overlapping assignment failures return one detail per field with valid creation control',
        async () => {
          const body = await setup();
          const r = await refused(
            {
              ...body,
              staffAssignments: {
                ...assignments,
                photographerStaffId: 'usr_linh',
                makeupStaffId: 'usr_tuan',
              },
            },
            400,
            'VALIDATION_ERROR',
          );
          const fields = r.body.error.details.map((d) => d.field);
          assert.deepEqual([...new Set(fields)], fields);
          assert.ok(fields.includes('staffAssignments.photographerStaffId'));
          assert.ok(fields.includes('staffAssignments.makeupStaffId'));
          await create(body);
        },
      );
      await t.test(
        'R3 latest processed success clears old payment error; pending attempt does not invent a result',
        async () => {
          await create(await setup());
          // Only read-model fixtures: no gateway API or fabricated success integration claim.
          for (const [id, status, failure, processed, created] of [
            [
              'oldfailure',
              'Thất bại',
              'insufficient-funds',
              '2026-10-23T06:01:00Z',
              '2026-10-23T06:00:00Z',
            ],
            [
              'newsuccess',
              'Đã thanh toán',
              null,
              '2026-10-23T07:01:00Z',
              '2026-10-23T07:00:00Z',
            ],
            ['pending', 'Chờ thanh toán', null, null, '2026-10-23T08:00:00Z'],
          ])
            await pool.query(
              `INSERT INTO gradstudio.payment_sessions(id,booking_id,phase,provider_txn_ref,merchant_code,expected_amount,order_info,return_url,checkout_url,request_ip,status,failure_reason,processed_at,created_at,expires_at)
        VALUES($1::text,'GS-1024','deposit',$1::text,'TEST1234',540000,'read test','http://localhost/return','http://localhost/checkout','127.0.0.1',$2,$3,$4,$5::timestamptz,$5::timestamptz+interval '15 minutes')`,
              [id, status, failure, processed, created],
            );
          const before = await snapshot();
          const b = await detail();
          assert.equal(b.paymentSummary.lastPaymentError, null);
          assert.equal(
            b.paymentSummary.depositPaid,
            false,
            'session success without applied evidence cannot settle booking',
          );
          assert.deepEqual(await snapshot(), before);
        },
      );
      await t.test(
        'R2 PostgreSQL persists booking through app and pool recreation without reseeding',
        async () => {
          const b = await create(await setup());
          const freshPool = createPool({ databaseUrl: url.href });
          try {
            const freshApp = createApp({ pool: freshPool, config });
            assert.deepEqual(await detail('GS-1024', 'thao', freshApp), {
              ...b,
              photographyCompleted: false,
              editingCompleted: false,
              deliveryNote: null,
            });
          } finally {
            await freshPool.end();
          }
        },
      );
    } finally {
      await pool.end();
    }
  },
);
