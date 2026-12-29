import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
import { test } from 'node:test';
import request from 'supertest';
import { setup } from '../test-support/g8.js';
import { runReminders } from '../src/services/reminders.js';

test(
  'R9/R7 slow SMTP returns retryable contention for booking mutations',
  { timeout: 30000 },
  async (t) => {
    const { app, pool, config, auth, reset } = await setup(t);
    t.beforeEach(reset);
    const snapshot = async () =>
      (
        await pool.query(`SELECT to_jsonb(b) AS booking,
    (SELECT jsonb_agg(to_jsonb(r) ORDER BY id) FROM gradstudio.reminders r WHERE r.booking_id=b.id) AS reminders,
    (SELECT jsonb_agg(to_jsonb(t) ORDER BY id) FROM gradstudio.staff_tasks t WHERE t.booking_id=b.id) AS tasks,
    (SELECT jsonb_agg(to_jsonb(s) ORDER BY id) FROM gradstudio.resource_intervals s WHERE s.booking_id=b.id) AS slots
    FROM gradstudio.bookings b WHERE b.id='GS-1027'`)
      ).rows;
    const mutations = {
      cancel: () =>
        auth(request(app).post('/api/bookings/GS-1027/cancel'), 'thao').send({
          cancelReason: 'Khách hoãn lịch chụp',
        }),
      reschedule: () =>
        auth(request(app).patch('/api/bookings/GS-1027'), 'thao').send({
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
        }),
    };
    for (const [name, mutate] of Object.entries(mutations))
      await t.test(
        'R9/R7 ' +
          name +
          ' during 4.2-second SMTP rolls back and retries safely',
        async () => {
          let entered,
            finished = false;
          const started = new Promise((resolve) => (entered = resolve));
          const sending = runReminders({
            pool,
            config: { ...config, appNow: '2026-10-24T09:00:00+07:00' },
            transport: {
              sendMail: async () => {
                entered();
                await delay(4200);
                finished = true;
                return { messageId: 'slow-smtp' };
              },
            },
          });
          await started;
          try {
            const before = await snapshot(),
              start = Date.now(),
              response = await mutate();
            t.diagnostic(
              `${name}: HTTP ${response.status} after ${Date.now() - start}ms`,
            );
            assert.equal(response.status, 503);
            assert.equal(response.headers['retry-after'], '2');
            assert.deepEqual(response.body, {
              error: {
                code: 'RESOURCE_BUSY',
                message:
                  'Hệ thống đang xử lý lịch hẹn. Vui lòng thử lại sau 2 giây.',
                details: [],
              },
            });
            assert.equal(
              finished,
              false,
              'contention response must arrive while SMTP is still active',
            );
            assert.deepEqual(
              await snapshot(),
              before,
              'refused mutation must not alter booking or related data',
            );
            assert.equal((await sending).sent, 1);
            await mutate().expect(200);
            const reminders = (
              await pool.query(
                "SELECT * FROM gradstudio.reminders WHERE booking_id='GS-1027' ORDER BY occurrence_no",
              )
            ).rows;
            assert.equal(reminders[0].email_status, 'Đã gửi');
            assert.ok(reminders[0].sent_at);
            assert.equal(reminders[0].is_current, false);
            assert.equal(reminders.length, name === 'cancel' ? 1 : 2);
            if (name === 'reschedule') {
              assert.equal(reminders[1].is_current, true);
              assert.equal(reminders[1].email_status, 'Chưa gửi');
            }
            assert.equal(
              (
                await pool.query(
                  'SELECT count(*)::int AS count FROM gradstudio.reminder_attempts',
                )
              ).rows[0].count,
              1,
            );
          } finally {
            await sending;
          }
        },
      );
  },
);
