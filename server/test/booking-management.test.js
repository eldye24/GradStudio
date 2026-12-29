import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { test } from 'node:test';
import request from 'supertest';
import { setup } from '../test-support/g8.js';

const confirmed = 'GS-1027';
const schedule = (shootDate = '2026-10-26') => ({
  shootDate,
  makeupSlot: { startTime: '13:00', endTime: '14:00', staffId: 'usr_mai' },
  shootSlot: {
    startTime: '14:00',
    endTime: '16:00',
    staffId: 'usr_tuan',
    roomId: 'room_b',
  },
});
const cancelReason = 'Khách cần hoãn lịch.';

test(
  'R7 Admin booking management on isolated PostgreSQL',
  { timeout: 120_000 },
  async (t) => {
    const { app, pool, auth, reset, config } = await setup(t);
    t.beforeEach(reset);
    const api = (method, path, body, role = 'thao') => {
      const req = auth(request(app)[method]('/api' + path), role);
      return body === undefined ? req : req.send(body);
    };
    const move = (body = schedule(), id = confirmed, role = 'thao') =>
      api('patch', '/bookings/' + id, body, role);
    const cancel = (id = confirmed, role = 'thao', body = { cancelReason }) =>
      api('post', '/bookings/' + id + '/cancel', body, role);
    const booking = async (id = confirmed) =>
      (await api('get', '/bookings/' + id).expect(200)).body.booking;
    const sql = (query, args) =>
      pool.query(query, args).then((result) => result.rows);
    const effects = (id) =>
      Promise.all([
        sql(
          'SELECT * FROM gradstudio.resource_intervals WHERE booking_id=$1 ORDER BY id',
          [id],
        ),
        sql(
          'SELECT * FROM gradstudio.staff_tasks WHERE booking_id=$1 ORDER BY id',
          [id],
        ),
        sql(
          'SELECT * FROM gradstudio.reminders WHERE booking_id=$1 ORDER BY occurrence_no',
          [id],
        ),
      ]);
    const evidence = (id) =>
      sql(
        'SELECT * FROM gradstudio.payment_evidence WHERE booking_id=$1 ORDER BY id',
        [id],
      );
    const snapshot = async (id) => [
      await booking(id),
      await effects(id),
      await evidence(id),
    ];
    const check = async ({ shootDate, ...slots }) =>
      (
        await api('post', '/schedule/check', {
          date: shootDate,
          ...slots,
        }).expect(200)
      ).body;
    const create = async (role = 'linh') => {
      if (role === 'customer2')
        await sql(
          "UPDATE gradstudio.conversations SET status='Hoàn thành' WHERE id='conv_1021'",
        );
      const c = (
        await api(
          'post',
          '/conversations',
          {
            packageId: 'pkg_grad_premium',
            serviceType: 'Tốt nghiệp cá nhân',
            preferredDate: '2026-10-24',
            preferredStartTime: '14:00',
            extras: ['makeup'],
            initialMessage: 'Đặt lịch chụp chiều.',
          },
          role,
        ).expect(201)
      ).body.conversation;
      const p = (
        await api(
          'post',
          `/conversations/${c.id}/proposals`,
          schedule('2026-10-24'),
        ).expect(201)
      ).body.proposal;
      await api(
        'post',
        `/conversations/${c.id}/proposals/${p.id}/respond`,
        { decision: 'accepted' },
        role,
      ).expect(200);
      return (
        await api('post', '/bookings', {
          conversationId: c.id,
          proposalId: p.id,
          packageId: 'pkg_grad_premium',
          staffAssignments: {
            makeupStaffId: 'usr_mai',
            photographerStaffId: 'usr_tuan',
            retoucherStaffId: 'usr_tuan',
          },
        }).expect(201)
      ).body.booking;
    };
    const checkout = async (bookingId, phase = 'deposit', role = 'linh') =>
      (
        await api(
          'post',
          '/payments/checkout',
          { bookingId, phase },
          role,
        ).expect(201)
      ).body.session;
    const settle = (session, role = 'linh', code = '00') => {
      const query = new URLSearchParams(
        Object.entries({
          vnp_Amount: String(session.amount * 100),
          vnp_BankCode: 'NCB',
          vnp_OrderInfo: new URL(session.checkoutUrl).searchParams.get(
            'vnp_OrderInfo',
          ),
          vnp_ResponseCode: code,
          vnp_TmnCode: config.vnpay.tmnCode,
          vnp_TransactionNo: code === '00' ? '123456789' : '0',
          vnp_TransactionStatus: code === '00' ? '00' : '02',
          vnp_TxnRef: session.providerTxnRef,
        }).sort(([a], [b]) => a.localeCompare(b)),
      ).toString();
      const hash = createHmac('sha512', config.vnpay.hashSecret)
        .update(query)
        .digest('hex');
      return api(
        'post',
        '/payments/callback',
        { vnpayReturnQuery: query + '&vnp_SecureHash=' + hash },
        role,
      );
    };

    await t.test(
      'R7 Admin-only mutations validate fields and preserve all data on refusal',
      async () => {
        const before = await snapshot(confirmed);
        for (const role of ['linh', 'tuan', 'superadmin', null]) {
          await move(schedule(), confirmed, role).expect(
            role === null ? 401 : 403,
          );
          await cancel(confirmed, role).expect(role === null ? 401 : 403);
        }
        const countOnly = await move({ soLuongNguoi: 8 }).expect(400);
        assert.deepEqual(
          countOnly.body.error.details.map((d) => d.field).sort(),
          ['shootDate', 'shootSlot'],
        );
        const bad = await move({
          ...schedule(),
          reason: 'x'.repeat(301),
          shootSlot: { startTime: '24:00', endTime: '18:00', staffId: 1 },
        }).expect(400);
        assert.deepEqual(bad.body.error.details.map((d) => d.field).sort(), [
          'reason',
          'shootSlot.roomId',
          'shootSlot.staffId',
          'shootSlot.startTime',
        ]);
        const noMakeup = await move({ ...schedule(), makeupSlot: null }).expect(
          400,
        );
        assert.equal(noMakeup.body.error.details[0].field, 'makeupSlot');
        await move({
          ...schedule(),
          shootSlot: { ...schedule().shootSlot, staffId: 'usr_mai' },
        }).expect(400);
        await move({
          ...schedule(),
          shootSlot: { ...schedule().shootSlot, roomId: 'missing' },
        }).expect(404);
        await move(schedule(), 'missing').expect(404);
        await cancel(confirmed, 'thao', { cancelReason: '  ' }).expect(400);
        await cancel(confirmed, 'thao', {
          cancelReason: 'x'.repeat(301),
        }).expect(400);
        assert.deepEqual(await snapshot(confirmed), before);
        await move().expect(200);
        await cancel().expect(200);
      },
    );

    await t.test(
      'R7 unpaid class count uses the booking price snapshot and creates no effects',
      async () => {
        const initial = await create();
        // Exercise a historical price and an odd rounding case independently of today's catalog.
        await sql(
          `UPDATE gradstudio.bookings SET service_type='Kỷ yếu lớp',price_unit='per_person',unit_price=101,
      so_luong_nguoi=5,total_amount=505,deposit_amount=152,remaining_amount=353 WHERE id=$1`,
          [initial.id],
        );
        await move({ ...schedule(), soLuongNguoi: 1001 }, initial.id).expect(
          400,
        );
        const saved = (
          await move(
            {
              ...schedule(),
              reason: 'Đổi ngày chụp',
              soLuongNguoi: 7,
              totalAmount: 1,
              customerId: 'usr_customer2',
              packageId: 'override',
              status: 'Hoàn thành',
            },
            initial.id,
          ).expect(200)
        ).body.booking;
        assert.equal(saved.status, 'Chờ cọc 30%');
        assert.equal(saved.soLuongNguoi, 7);
        assert.deepEqual(
          [
            saved.paymentSummary.totalAmount,
            saved.paymentSummary.depositAmount,
            saved.paymentSummary.remainingAmount,
          ],
          [707, 212, 495],
        );
        const read = await booking(initial.id);
        for (const key of ['originalRequest', 'customerId', 'packageId'])
          assert.deepEqual(read[key], initial[key]);
        assert.deepEqual(await effects(initial.id), [[], [], []]);
        assert.equal((await check(schedule())).hasConflict, false);
      },
    );

    await t.test(
      'R7 confirmed move preserves task identities and reminder history, then cancellation releases the new slot',
      async () => {
        const old = {
          shootDate: '2026-10-25',
          makeupSlot: {
            ...schedule().makeupSlot,
            startTime: '09:00',
            endTime: '10:00',
          },
          shootSlot: {
            ...schedule().shootSlot,
            startTime: '10:00',
            endTime: '12:00',
          },
        };
        await sql(
          "UPDATE gradstudio.reminders SET email_status='Gửi lỗi' WHERE id='rem_1027_1'",
        );
        await sql(`INSERT INTO gradstudio.reminder_attempts(id,reminder_id,run_id,attempted_at,outcome,error_message)
      VALUES('r7_attempt','rem_1027_1','11111111-1111-1111-1111-111111111111',clock_timestamp(),'error','SMTP fixture error')`);
        const attempts = () =>
          sql(
            "SELECT * FROM gradstudio.reminder_attempts WHERE id='r7_attempt'",
          );
        const originalAttempts = await attempts();
        assert.equal((await check(old)).hasConflict, true);
        await move(old).expect(200); // Own reservation must not collide.
        await sql(
          "UPDATE gradstudio.reminders SET email_status='Đã gửi',sent_at=scheduled_send_at WHERE booking_id=$1 AND is_current",
          [confirmed],
        );
        await sql(
          'UPDATE gradstudio.studio_settings SET reminder_hours_before=96',
        );
        await sql(
          "INSERT INTO gradstudio.resources(id,resource_type,room_name) VALUES('room_r7','room','Phòng R7')",
        );
        const next = {
          ...schedule(),
          shootSlot: {
            ...schedule().shootSlot,
            staffId: 'usr_staff3',
            roomId: 'room_r7',
          },
        };
        const [, oldTasks, history] = await effects(confirmed);
        const paid = await evidence(confirmed);
        await move(next).expect(200);
        const [slots, tasks, reminders] = await effects(confirmed);
        assert.deepEqual(slots.map((s) => s.resource_id).sort(), [
          'room_r7',
          'usr_mai',
          'usr_staff3',
        ]);
        assert.deepEqual(
          tasks.map((x) => x.id),
          oldTasks.map((x) => x.id),
        );
        assert.equal(
          (await booking()).schedule.shootSlot.staffId,
          'usr_staff3',
        );
        const shoot = tasks.find((x) => x.task_type === 'photography'),
          edit = tasks.find((x) => x.task_type === 'editing');
        assert.deepEqual(
          [shoot.assignee_id, shoot.start_time, shoot.end_time, shoot.location],
          ['usr_staff3', '14:00:00', '16:00:00', 'Phòng R7'],
        );
        assert.deepEqual(
          [
            edit.task_date,
            edit.start_time,
            edit.end_time,
            edit.location,
            edit.status,
          ],
          [
            shoot.task_date,
            null,
            null,
            null,
            oldTasks.find((x) => x.id === edit.id).status,
          ],
        );
        assert.deepEqual(
          reminders.slice(0, 2),
          history.map((r) => ({ ...r, is_current: false })),
        );
        assert.equal(reminders[0].email_status, 'Đã hủy');
        assert.equal(reminders[0].sent_at, null);
        assert.equal(reminders[1].email_status, 'Đã gửi');
        assert.equal(
          reminders[2].scheduled_send_at.toISOString(),
          '2026-10-22T06:00:00.000Z',
        );
        assert.equal(reminders[2].email_status, 'Chưa gửi');
        assert.equal(reminders[2].is_current, true);
        assert.deepEqual(await attempts(), originalAttempts);
        assert.equal((await check(old)).hasConflict, false);
        assert.equal((await check(next)).hasConflict, true);
        const response = (await cancel().expect(200)).body;
        assert.equal(response.booking.cancelReason, cancelReason);
        assert.equal(response.booking.updatedAt, '2026-10-23T07:00:00Z');
        assert.equal(response.conversationStatus, 'Đã chốt lịch');
        assert.equal((await booking()).status, 'Đã hủy');
        const [released, retained, disabled] = await effects(confirmed);
        assert.deepEqual(released, []);
        assert.deepEqual(retained, tasks);
        assert.deepEqual(disabled, [
          ...reminders.slice(0, 2),
          { ...reminders[2], is_current: false, email_status: 'Đã hủy' },
        ]);
        assert.deepEqual(await evidence(confirmed), paid);
        assert.deepEqual(await attempts(), originalAttempts);
        assert.equal((await check(next)).hasConflict, false);
        const jobs = (
          await api('get', '/staff/tasks', undefined, 'staff3').expect(200)
        ).body.tasks;
        const job = jobs.find((x) => x.id === 'task_1027_shoot');
        assert.deepEqual(
          [job.isLocked, job.isBookingCancelled, job.statusNote],
          [true, true, 'Booking đã hủy'],
        );
        assert.equal(
          (await cancel().expect(409)).body.error.code,
          'INVALID_STATE_TRANSITION',
        );
      },
    );

    await t.test(
      'R7 a held deposit confirms once and does not write a second payment',
      async () => {
        const { id } = await create();
        const session = await checkout(id);
        await sql(
          "INSERT INTO gradstudio.resource_intervals(id,resource_id,interval_kind,busy_date,start_time,end_time) VALUES('r7_busy','room_b','preexisting','2026-10-24','14:00','16:00')",
        );
        const result = (await settle(session).expect(200)).body;
        assert.equal(
          result.depositHeldReason,
          'schedule-taken-by-other-booking',
        );
        const held = await snapshot(id);
        const conflict = await move(schedule('2026-10-24'), id).expect(409);
        assert.equal(conflict.body.error.code, 'SCHEDULE_CONFLICT');
        assert.ok(conflict.body.error.details[0].suggestedSlots.length);
        await move({ ...schedule(), soLuongNguoi: 4 }, id).expect(409);
        assert.deepEqual(await snapshot(id), held);
        const updated = (await move(schedule(), id).expect(200)).body.booking;
        assert.equal(updated.status, 'Đã đặt lịch');
        assert.equal(updated.paymentSummary.depositPaid, true);
        assert.equal(updated.paymentSummary.depositHeldReason, null);
        assert.deepEqual(
          (await effects(id)).map((rows) => rows.length),
          [3, 3, 1],
        );
        assert.deepEqual(await evidence(id), held[2]);
        await settle(session).expect(200);
        assert.deepEqual(
          (await effects(id)).map((rows) => rows.length),
          [3, 3, 1],
        );
      },
    );

    await t.test(
      'R7 conflicts, outside hours, and disallowed states leave records unchanged',
      async () => {
        const before = await snapshot(confirmed);
        const morning = {
          shootDate: '2026-10-24',
          makeupSlot: {
            ...schedule().makeupSlot,
            startTime: '09:00',
            endTime: '10:00',
          },
          shootSlot: {
            ...schedule().shootSlot,
            startTime: '10:00',
            endTime: '12:00',
          },
        };
        const r = await move(morning).expect(409);
        assert.equal(r.body.error.code, 'SCHEDULE_CONFLICT');
        assert.match(r.body.error.message, /Mai bận 08:00–12:00/);
        assert.equal(r.body.error.details[0].field, 'makeupSlot');
        assert.deepEqual(
          (
            await move({
              ...morning,
              makeupSlot: { ...morning.makeupSlot, startTime: '07:00' },
            }).expect(400)
          ).body.error.code,
          'OUTSIDE_BUSINESS_HOURS',
        );
        assert.equal(
          (await move().expect(200)).body.booking.status,
          'Đã đặt lịch',
        );
        assert.deepEqual(await evidence(confirmed), before[2]);
        for (const status of ['Đang làm', 'Hoàn thành']) {
          await sql(
            "UPDATE gradstudio.staff_tasks SET status=$1 WHERE id='task_1027_shoot'",
            [status],
          );
          const locked = await snapshot(confirmed);
          assert.equal(
            (await move(morning).expect(409)).body.error.code,
            'INVALID_STATE_TRANSITION',
          );
          assert.deepEqual(await snapshot(confirmed), locked);
        }
        await api('patch', '/bookings/GS-1025/final-delivery', {
          finalFileUrl: '/assets/deliveries/gs-1025-final.zip',
        }).expect(200);
        await api(
          'post',
          '/bookings/GS-1025/confirm-delivery',
          undefined,
          'linh',
        ).expect(200);
        assert.equal(
          (await cancel('GS-1025').expect(409)).body.error.code,
          'INVALID_STATE_TRANSITION',
        );
      },
    );

    await t.test(
      'R7 pending deposit and balance lock both mutations until real expiry or failure',
      async () => {
        const { id } = await create();
        const pendingDeposit = await checkout(id);
        await sql(
          "INSERT INTO gradstudio.photo_selections VALUES('GS-1023','prv_01',1)",
        );
        const pendingFinal = await checkout('GS-1023', 'final');
        for (const [bookingId, session] of [
          [id, pendingDeposit],
          ['GS-1023', pendingFinal],
        ]) {
          const before = await snapshot(bookingId);
          for (const res of [
            await move(schedule(), bookingId).expect(409),
            await cancel(bookingId).expect(409),
          ]) {
            assert.equal(res.body.error.code, 'PENDING_PAYMENT_BLOCK');
            assert.ok(res.body.error.message.includes(session.expiresAt));
          }
          assert.deepEqual(await snapshot(bookingId), before);
        }
        await sql(
          "UPDATE gradstudio.payment_sessions SET created_at=now()-interval '16 minutes',expires_at=now()-interval '1 minute' WHERE id=$1",
          [pendingDeposit.sessionId],
        );
        await move(schedule(), id).expect(200);
        await settle(pendingFinal, 'linh', '24').expect(200);
        await cancel('GS-1023').expect(200);
      },
    );

    await t.test(
      'R7 competing deposit settlement and reschedule cannot reserve the same slot',
      async () => {
        const plan = schedule('2026-10-24');
        const { id } = await create('customer2');
        const session = await checkout(id, 'deposit', 'customer2');
        const [patch, callback] = await Promise.all([
          move(plan),
          settle(session, 'customer2').expect(200),
        ]);
        assert.ok([200, 409].includes(patch.status));
        const moved = patch.status === 200;
        assert.equal(
          callback.body.bookingStatus,
          moved ? 'Chờ cọc 30%' : 'Đã đặt lịch',
        );
        assert.equal(
          (await booking()).schedule.shootDate,
          moved ? plan.shootDate : '2026-10-25',
        );
        assert.deepEqual(
          (await effects(id)).map((rows) => rows.length),
          moved ? [0, 0, 0] : [3, 3, 1],
        );
        assert.deepEqual(
          await sql(
            "SELECT DISTINCT booking_id FROM gradstudio.resource_intervals WHERE busy_date=$1 AND resource_id='room_b'",
            [plan.shootDate],
          ),
          [{ booking_id: moved ? confirmed : id }],
        );
      },
    );

    await t.test(
      'R7 write failures roll back move and cancellation completely',
      async () => {
        const before = await snapshot(confirmed);
        await sql(
          "CREATE FUNCTION gradstudio.r7_fail() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'controlled rollback'; END $$",
        );
        try {
          await sql(
            'CREATE TRIGGER r7_fail AFTER INSERT ON gradstudio.reminders FOR EACH ROW EXECUTE FUNCTION gradstudio.r7_fail()',
          );
          await move().expect(500);
          assert.deepEqual(await snapshot(confirmed), before);
          await sql('DROP TRIGGER r7_fail ON gradstudio.reminders');
          await sql(
            'CREATE TRIGGER r7_fail AFTER UPDATE ON gradstudio.reminders FOR EACH ROW EXECUTE FUNCTION gradstudio.r7_fail()',
          );
          await cancel().expect(500);
          assert.deepEqual(await snapshot(confirmed), before);
        } finally {
          await sql('DROP FUNCTION gradstudio.r7_fail() CASCADE');
        }
        await move().expect(200);
        await cancel().expect(200);
      },
    );

    await t.test(
      'R7 two owners moving to one slot produce one winner and preserve the losing plan',
      async () => {
        // Historical confirmed booking with photography reset only in the disposable fixture.
        await sql(
          "UPDATE gradstudio.staff_tasks SET status='Chưa bắt đầu' WHERE booking_id='GS-1023' AND task_type='photography'",
        );
        await sql(
          "UPDATE gradstudio.conversations SET customer_id='usr_customer2' WHERE id='conv_1023'",
        );
        const ids = [confirmed, 'GS-1023'];
        const before = await Promise.all(ids.map(snapshot));
        const responses = await Promise.all(
          ids.map((id) => move(schedule(), id)),
        );
        assert.deepEqual(responses.map((r) => r.status).sort(), [200, 409]);
        const loser = responses.findIndex((r) => r.status === 409);
        assert.equal(responses[loser].body.error.code, 'SCHEDULE_CONFLICT');
        assert.deepEqual(await snapshot(ids[loser]), before[loser]);
        const winner = 1 - loser;
        assert.equal(
          (await booking(ids[winner])).schedule.shootDate,
          schedule().shootDate,
        );
        assert.deepEqual(
          await sql(
            "SELECT DISTINCT booking_id FROM gradstudio.resource_intervals WHERE busy_date=$1 AND resource_id='room_b'",
            [schedule().shootDate],
          ),
          [{ booking_id: ids[winner] }],
        );
        assert.equal(
          (await effects(ids[winner]))[2].filter((r) => r.is_current).length,
          1,
        );
      },
    );

    await t.test(
      'R7 task and reservation write failures restore booking and reminder state',
      async () => {
        const before = await snapshot(confirmed);
        await sql(
          "CREATE FUNCTION gradstudio.r7_fail() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'controlled rollback'; END $$",
        );
        try {
          for (const [table, event] of [
            ['staff_tasks', 'UPDATE'],
            ['resource_intervals', 'INSERT'],
          ]) {
            await sql(
              `CREATE TRIGGER r7_fail AFTER ${event} ON gradstudio.${table} FOR EACH ROW EXECUTE FUNCTION gradstudio.r7_fail()`,
            );
            try {
              await move().expect(500);
              assert.deepEqual(await snapshot(confirmed), before);
            } finally {
              await sql(`DROP TRIGGER r7_fail ON gradstudio.${table}`);
            }
          }
        } finally {
          await sql('DROP FUNCTION gradstudio.r7_fail()');
        }
        await move().expect(200);
      },
    );
  },
);
