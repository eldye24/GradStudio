import assert from 'node:assert/strict';
import { test } from 'node:test';
import request from 'supertest';
import { setup } from '../test-support/g8.js';

test(
  'R9/S4 reminder API, delivery and R7 history',
  { timeout: 120000 },
  async (t) => {
    const { app, pool, config, auth, reset } = await setup(t);
    const get = (query = '', role = 'linh') =>
      auth(request(app).get('/api/reminders' + query), role);
    await get('?bookingId=GS-1027').expect(200); // Red: endpoint must actually exist.
    const { runReminders } = await import('../src/services/reminders.js');
    t.beforeEach(reset);
    const due = { ...config, appNow: '2026-10-24T09:00:00+07:00' };
    const rows = async () =>
      (
        await pool.query(
          "SELECT * FROM gradstudio.reminders WHERE booking_id='GS-1027' ORDER BY occurrence_no",
        )
      ).rows;
    const attempts = async () =>
      (
        await pool.query(
          'SELECT * FROM gradstudio.reminder_attempts ORDER BY attempted_at',
        )
      ).rows;
    const run = (transport, options = due) =>
      runReminders({ pool, config: options, transport });
    const cancel = () =>
      auth(request(app).post('/api/bookings/GS-1027/cancel'), 'thao')
        .send({ cancelReason: 'Khách hoãn lịch chụp' })
        .expect(200);
    const move = () =>
      auth(request(app).patch('/api/bookings/GS-1027'), 'thao')
        .send({
          shootDate: '2026-10-26',
          makeupSlot: {
            startTime: '13:00',
            endTime: '14:00',
            staffId: 'usr_mai',
          },
          shootSlot: {
            startTime: '14:00',
            endTime: '16:00',
            staffId: 'usr_tuan',
            roomId: 'room_b',
          },
        })
        .expect(200);

    await t.test(
      'S4 roles, ownership, scalar filters, inactive accounts and contract fields',
      async () => {
        const r = (await get('?bookingId=GS-1027').expect(200)).body
          .reminders[0];
        assert.equal(r.id, 'rem_1027_1');
        assert.equal(r.isCurrent, true);
        assert.equal(r.scheduledSendAt, '2026-10-24T02:00:00Z');
        assert.equal(r.sentAt, null);
        assert.deepEqual(r.channels, ['account', 'email']);
        assert.equal(r.shootDate, '2026-10-25');
        assert.equal(r.anchorTime, '09:00');
        assert.deepEqual(
          Object.keys(r).sort(),
          [
            'id',
            'bookingId',
            'bookingCode',
            'packageName',
            'recipientEmail',
            'shootDate',
            'anchorTime',
            'channels',
            'staffNames',
            'roomName',
            'reminderHoursBefore',
            'scheduledSendAt',
            'isCurrent',
            'emailStatus',
            'sentAt',
            'subject',
            'content',
          ].sort(),
        );
        await get('?bookingId=GS-1027', 'customer2').expect(403);
        await get('?bookingId=missing').expect(404);
        for (const q of [
          'bookingId=',
          'bookingId=a&bookingId=b',
          'bookingId[]=GS-1027',
          'bookingId[x]=GS-1027',
          'bookingId=%00',
        ])
          await get('?' + q).expect(400);
        for (const role of ['tuan', 'superadmin'])
          await get('', role).expect(403);
        for (const role of [null, 'invalid']) await get('', role).expect(401);
        const all = (await get('', 'thao').expect(200)).body.reminders;
        assert.ok(all.length > 0);
        assert.ok(
          (await get('', 'customer2').expect(200)).body.reminders.every(
            (r) => r.bookingId !== 'GS-1027',
          ),
        );
        await pool.query(
          "UPDATE gradstudio.users SET active=false WHERE id='usr_linh'",
        );
        await get().expect(401);
        assert.equal((await attempts()).length, 0);
      },
    );
    await t.test(
      'R9 due boundary, stored content, repeat and concurrent runners',
      async () => {
        const mails = [];
        const transport = {
          sendMail: async (mail) => {
            mails.push(mail);
            return { messageId: 'local-id' };
          },
        };
        await run(transport, config);
        assert.equal(mails.length, 0);
        const result = await run(transport);
        assert.equal(result.sent, 1);
        const sent = (await rows())[0];
        const stamp = sent.sent_at.toISOString();
        assert.equal(mails[0].to, sent.recipient_email);
        assert.equal(mails[0].subject, sent.subject);
        assert.equal(mails[0].text, sent.content);
        assert.match(mails[0].text, /GS-1027.*09:00.*Phòng B/);
        await run(transport);
        assert.equal(mails.length, 1);
        assert.equal((await rows())[0].sent_at.toISOString(), stamp);
        assert.equal((await attempts())[0].smtp_message_id, 'local-id');
        await reset();
        mails.length = 0;
        await Promise.all([run(transport), run(transport)]);
        assert.equal(mails.length, 1);
      },
    );
    await t.test(
      'R9 failure retries only next invocation and cancellation prevents retry',
      async () => {
        let calls = 0;
        const bad = {
          sendMail: async () => {
            calls++;
            throw Object.assign(new Error('private SMTP password'), {
              code: 'ECONNECTION',
            });
          },
        };
        assert.equal((await run(bad)).failed, 1);
        assert.equal(calls, 1);
        assert.equal((await rows())[0].email_status, 'Gửi lỗi');
        assert.equal((await rows())[0].sent_at, null);
        assert.equal(
          (await get('?bookingId=GS-1027')).text.includes('private SMTP'),
          false,
        );
        const mails = [];
        await run({
          sendMail: async (m) => {
            mails.push(m);
            return { messageId: 'retry' };
          },
        });
        assert.equal(mails.length, 1);
        assert.equal((await rows())[0].id, 'rem_1027_1');
        assert.equal((await attempts()).length, 2);
        await reset();
        await run(bad);
        await cancel();
        await run(bad);
        assert.equal(calls, 2);
      },
    );
    await t.test(
      'R9 reschedule preserves sent history and sends the new occurrence separately',
      async () => {
        let calls = 0;
        const transport = {
          sendMail: async () => {
            calls++;
            return { messageId: 'ok' };
          },
        };
        await run(transport);
        await move();
        const history = await rows();
        assert.equal(history.length, 2);
        assert.equal(history[0].is_current, false);
        assert.equal(history[0].email_status, 'Đã gửi');
        assert.ok(history[0].sent_at);
        await run(transport);
        assert.equal(calls, 1);
        await run(transport, { ...due, appNow: '2026-10-25T13:00:00+07:00' });
        assert.equal(calls, 2);
        assert.equal(
          (await get('?bookingId=GS-1027')).body.reminders.length,
          2,
        );
      },
    );
    await t.test(
      'R9 owner lock serializes cancellation with SMTP and unknown attempts block blind retries',
      async () => {
        let release, entered;
        const ready = new Promise((r) => (entered = r)),
          gate = new Promise((r) => (release = r));
        const sending = run({
          sendMail: async () => {
            entered();
            await gate;
            return { messageId: 'race' };
          },
        });
        await ready;
        const cancelling = cancel().then((r) => r);
        release();
        await sending;
        await cancelling;
        assert.equal((await rows())[0].is_current, false);
        assert.equal((await rows())[0].email_status, 'Đã gửi');
        await reset();
        await pool.query(
          "INSERT INTO gradstudio.reminder_attempts(id,reminder_id,run_id,attempted_at,outcome) VALUES('unknown','rem_1027_1','11111111-1111-1111-1111-111111111111',now(),'unknown')",
        );
        let calls = 0;
        await run({
          sendMail: async () => {
            calls++;
          },
        });
        assert.equal(calls, 0);
      },
    );
    await t.test(
      'R9 skips account-only/unpaid occurrences and settings never recalculate a saved due time',
      async () => {
        let calls = 0;
        const transport = {
          sendMail: async () => {
            calls++;
            return { messageId: 'ok' };
          },
        };
        await pool.query(
          "UPDATE gradstudio.reminders SET channels=ARRAY['account'] WHERE id='rem_1027_1'",
        );
        await run(transport);
        assert.equal(calls, 0);
        await pool.query(
          "UPDATE gradstudio.reminders SET channels=ARRAY['email'] WHERE id='rem_1027_1'",
        );
        await pool.query(
          "UPDATE gradstudio.bookings SET status='Chờ cọc 30%' WHERE id='GS-1027'",
        );
        await run(transport);
        assert.equal(calls, 0);
        await pool.query(
          "UPDATE gradstudio.bookings SET status='Đã đặt lịch' WHERE id='GS-1027'",
        );
        await pool.query(
          'UPDATE gradstudio.studio_settings SET reminder_hours_before=168',
        );
        await run(transport, config);
        assert.equal(calls, 0);
        await run(transport);
        assert.equal(calls, 1);
        assert.equal(
          (await rows())[0].scheduled_send_at.toISOString(),
          '2026-10-24T02:00:00.000Z',
        );
      },
    );
    await t.test(
      'R9 reschedule waits for SMTP and retains the old sent occurrence',
      async () => {
        let release, entered;
        const ready = new Promise((r) => (entered = r)),
          gate = new Promise((r) => (release = r));
        const sending = run({
          sendMail: async () => {
            entered();
            await gate;
            return { messageId: 'move-race' };
          },
        });
        await ready;
        const moving = move().then((r) => r);
        release();
        await sending;
        await moving;
        const history = await rows();
        assert.equal(history[0].email_status, 'Đã gửi');
        assert.equal(history[0].is_current, false);
        assert.equal(history[1].is_current, true);
        assert.equal(history[1].email_status, 'Chưa gửi');
      },
    );
    await t.test(
      'R9 database failure after SMTP preserves durable unknown and releases runner locks',
      async (t) => {
        t.after(async () => {
          await pool.query(
            'DROP TRIGGER IF EXISTS r9_fail_result ON gradstudio.reminders',
          );
          await pool.query(
            'DROP FUNCTION IF EXISTS gradstudio.r9_fail_result()',
          );
        });
        await pool.query(`CREATE OR REPLACE FUNCTION gradstudio.r9_fail_result() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'controlled result write failure'; END $$;
      CREATE TRIGGER r9_fail_result BEFORE UPDATE ON gradstudio.reminders FOR EACH ROW EXECUTE FUNCTION gradstudio.r9_fail_result()`);
        let calls = 0;
        const transport = {
          sendMail: async () => {
            calls++;
            return { messageId: 'accepted-before-db-failure' };
          },
        };
        await assert.rejects(run(transport), /controlled result write failure/);
        assert.equal(calls, 1);
        assert.equal((await attempts())[0].outcome, 'unknown');
        await pool.query('DROP TRIGGER r9_fail_result ON gradstudio.reminders');
        const result = await run(transport);
        assert.equal(result.unknown, 1);
        assert.equal(calls, 1);
      },
    );
  },
);
