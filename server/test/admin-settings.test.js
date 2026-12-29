import assert from 'node:assert/strict';
import { test } from 'node:test';
import request from 'supertest';
import { setup } from '../test-support/g8.js';
import { createApp } from '../src/app.js';
test('S1 S4 G11 atomic persistent studio settings', async (t) => {
  const { app, auth, pool, config } = await setup(t);
  const api = (m, b, r = 'superadmin', target = app) => {
    const q = auth(request(target)[m]('/api/admin/settings'), r);
    return b === undefined ? q : q.send(b);
  };
  const old = (await api('get').expect(200)).body.settings;
  await api('get', undefined, 'thao').expect(200);
  for (const r of ['linh', 'tuan', null])
    await api('get', undefined, r).expect(r === null ? 401 : 403);
  const body = {
    weekdayHours: { openTime: '09:00', closeTime: '18:00' },
    weekendHours: { openTime: '10:00', closeTime: '17:00' },
    reminderHoursBefore: 1,
  };
  for (const role of ['thao', 'linh', 'tuan'])
    await api('put', body, role).expect(403);
  const rows = async (table) =>
    (
      await pool.query(
        `SELECT to_jsonb(t) AS row FROM gradstudio.${table} t ORDER BY to_jsonb(t)::text`,
      )
    ).rows;
  const tables = ['bookings', 'resource_intervals', 'reminders', 'staff_tasks'];
  const before = await Promise.all(tables.map(rows));
  for (const n of [0, 169, 1.5, '24', null])
    await api('put', { ...body, reminderHoursBefore: n }).expect(400);
  for (const hours of [
    {},
    { openTime: '24:00', closeTime: '20:00' },
    { openTime: '18:00', closeTime: '08:00' },
    null,
  ])
    await api('put', { ...body, weekdayHours: hours }).expect(400);
  const invalid = await api('put', {
    weekdayHours: { closeTime: '18:00' },
    weekendHours: { openTime: '20:00', closeTime: '19:00' },
    reminderHoursBefore: '48',
  }).expect(400);
  assert.deepEqual(invalid.body.error.details.map((d) => d.field).sort(), [
    'reminderHoursBefore',
    'weekdayHours.openTime',
    'weekendHours.closeTime',
  ]);
  assert.deepEqual((await api('get').expect(200)).body.settings, old);
  for (const n of [1, 168]) {
    const saved = (
      await api('put', { ...body, reminderHoursBefore: n }).expect(200)
    ).body.settings;
    assert.equal(saved.reminderHoursBefore, n);
    assert.deepEqual(saved.weekdayHours, body.weekdayHours);
  }
  assert.deepEqual(await Promise.all(tables.map(rows)), before);
  const fresh = createApp({ pool, config });
  assert.equal(
    (await api('get', undefined, 'superadmin', fresh).expect(200)).body.settings
      .reminderHoursBefore,
    168,
  );
  const other = {
    weekdayHours: { openTime: '07:00', closeTime: '19:00' },
    weekendHours: { openTime: '06:00', closeTime: '16:00' },
    reminderHoursBefore: 36,
  };
  await Promise.all([
    api('put', body).expect(200),
    api('put', other).expect(200),
  ]);
  const { updatedAt, ...final } = (await api('get').expect(200)).body.settings;
  assert.ok(updatedAt);
  assert.ok(
    [body, other].some((b) => JSON.stringify(b) === JSON.stringify(final)),
  );
});

test('S4 G11 settings change subsequent schedule and reschedule reminders', async (t) => {
  const { app, auth, pool } = await setup(t);
  const api = (m, p, b, r = 'thao') => {
    const q = auth(request(app)[m]('/api' + p), r);
    return b === undefined ? q : q.send(b);
  };
  const slot = {
    shootDate: '2026-10-26',
    makeupSlot: { startTime: '13:00', endTime: '14:00', staffId: 'usr_mai' },
    shootSlot: {
      startTime: '14:00',
      endTime: '16:00',
      staffId: 'usr_tuan',
      roomId: 'room_b',
    },
  };
  const settings = {
    weekdayHours: { openTime: '15:00', closeTime: '20:00' },
    weekendHours: { openTime: '08:00', closeTime: '20:00' },
    reminderHoursBefore: 48,
  };
  await api('put', '/admin/settings', settings, 'superadmin').expect(200);
  const check = (
    await api('post', '/schedule/check', {
      date: slot.shootDate,
      makeupSlot: slot.makeupSlot,
      shootSlot: slot.shootSlot,
    }).expect(400)
  ).body;
  assert.equal(check.error.code, 'OUTSIDE_BUSINESS_HOURS');
  await api('patch', '/bookings/GS-1027', slot).expect(400);
  await api(
    'put',
    '/admin/settings',
    { ...settings, weekdayHours: { openTime: '08:00', closeTime: '20:00' } },
    'superadmin',
  ).expect(200);
  const old = (
    await pool.query(
      "SELECT * FROM gradstudio.reminders WHERE booking_id='GS-1027' ORDER BY occurrence_no",
    )
  ).rows;
  await api('patch', '/bookings/GS-1027', slot).expect(200);
  const rows = (
    await pool.query(
      "SELECT * FROM gradstudio.reminders WHERE booking_id='GS-1027' ORDER BY occurrence_no",
    )
  ).rows;
  assert.equal(rows.at(-1).reminder_hours_before, 48);
  assert.equal(
    rows.at(-1).scheduled_send_at.toISOString(),
    '2026-10-24T06:00:00.000Z',
  );
  for (let i = 0; i < old.length; i++)
    assert.equal(
      rows[i].scheduled_send_at.toISOString(),
      old[i].scheduled_send_at.toISOString(),
    );
});
