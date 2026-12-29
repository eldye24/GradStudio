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

const candidate = (makeup = '13:00', shoot = '14:00', end = '16:00') => ({
  date: '2026-10-24',
  makeupSlot: { startTime: makeup, endTime: shoot, staffId: 'usr_mai' },
  shootSlot: {
    startTime: shoot,
    endTime: end,
    staffId: 'usr_tuan',
    roomId: 'room_b',
  },
});
const afternoon = candidate();
const alternative = {
  ...afternoon,
  makeupSlot: { ...afternoon.makeupSlot, staffName: 'Mai' },
  shootSlot: { ...afternoon.shootSlot, staffName: 'Tuấn', roomName: 'Phòng B' },
};

test(
  'R1 schedule HTTP contract on isolated PostgreSQL with rollback-only fixtures',
  { timeout: 60000 },
  async (t) => {
    const url = resolveTestDatabaseUrl();
    const pool = createPool({ databaseUrl: url.href });
    pool.options.max = 1;
    const config = {
      jwtSecret: randomBytes(32).toString('hex'),
      appNow: '2099-01-01T00:00:00+07:00',
    };
    const app = createApp({ pool, config });
    const tokens = {};
    const post = (body = afternoon, token = tokens.thao) =>
      request(app)
        .post('/api/schedule/check')
        .set('Authorization', `Bearer ${token}`)
        .send(body);
    const get = (query = 'date=2026-10-24', token = tokens.thao) =>
      request(app)
        .get(`/api/schedule/availability?${query}`)
        .set('Authorization', `Bearer ${token}`);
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
    const invalid = async (body, fields) => {
      const response = await post(body).expect(400);
      assert.equal(response.body.error.code, 'VALIDATION_ERROR');
      assert.deepEqual(
        response.body.error.details.map((d) => d.field).sort(),
        fields.sort(),
      );
      for (const d of response.body.error.details)
        assert.ok(typeof d.message === 'string' && d.message.length);
    };
    const busy = async (id, resource, start, end) =>
      pool.query(
        `INSERT INTO gradstudio.resource_intervals
    (id,resource_id,interval_kind,busy_date,start_time,end_time) VALUES ($1,$2,'preexisting','2026-10-24',$3,$4)`,
        [id, resource, start, end],
      );
    try {
      await pool.query('BEGIN');
      await migrate(pool);
      await pool.query(
        `TRUNCATE ${managedTables.map((n) => `gradstudio.${n}`).join(', ')}`,
      );
      await insertFixtures(
        pool,
        JSON.parse(
          await readFile(
            new URL('../db/fixtures/catalog.json', import.meta.url),
          ),
        ),
        100,
      );
      t.diagnostic(
        `Dedicated schedule target: ${url.hostname}:${url.port || '5432'}${url.pathname}; rollback-only fixtures`,
      );
      for (const name of ['thao', 'linh', 'mai', 'superadmin'])
        tokens[name] = (
          await request(app)
            .post('/api/auth/login')
            .send({ email: `${name}@gradstudio.test`, password: 'password123' })
            .expect(200)
        ).body.token;
      const initial = await snapshot();

      await t.test(
        'R1 Mai at 09:00 and contract example 1 name the busy interval and include the afternoon alternative',
        async () => {
          for (const input of [
            candidate('09:00', '10:00', '12:00'),
            candidate('08:00', '09:00', '11:00'),
          ]) {
            const { body } = await post(input).expect(200);
            assert.equal(body.hasConflict, true);
            assert.deepEqual(body.conflicts, [
              {
                resourceType: 'staff',
                resourceId: 'usr_mai',
                resourceName: 'Mai',
                conflictStart: '08:00',
                conflictEnd: '12:00',
                reason: 'Mai bận 08:00–12:00',
              },
            ]);
            assert.ok(
              body.suggestedSlots.length > 0 && body.suggestedSlots.length <= 3,
            );
            assert.ok(
              body.suggestedSlots.some(
                (s) => JSON.stringify(s) === JSON.stringify(alternative),
              ),
            );
            for (const s of body.suggestedSlots) {
              assert.equal((await post(s).expect(200)).body.hasConflict, false);
              const minutes = (value) =>
                Number(value.slice(0, 2)) * 60 + Number(value.slice(3));
              for (const field of ['makeupSlot', 'shootSlot'])
                assert.equal(
                  minutes(s[field].endTime) - minutes(s[field].startTime),
                  minutes(input[field].endTime) -
                    minutes(input[field].startTime),
                );
            }
          }
          assert.deepEqual((await post().expect(200)).body, {
            date: '2026-10-24',
            dayType: 'weekend',
            studioHours: { openTime: '08:00', closeTime: '20:00' },
            hasConflict: false,
            conflicts: [],
            suggestedSlots: [],
          });
          assert.deepEqual(await snapshot(), initial);
        },
      );

      await t.test(
        'R1 availability matches the check, clips and merges busy intervals for free time',
        async () => {
          const { body } = await get().expect(200);
          const mai = body.staff.find((s) => s.staffId === 'usr_mai');
          assert.deepEqual(mai, {
            staffId: 'usr_mai',
            staffName: 'Mai',
            specialty: 'Make-up',
            busySlots: [
              {
                startTime: '08:00',
                endTime: '12:00',
                reason: 'Mai bận 08:00–12:00',
              },
            ],
            freeSlots: [{ startTime: '12:00', endTime: '20:00' }],
          });
          assert.equal(
            body.staff.find((s) => s.staffId === 'usr_tuan').specialty,
            'Photographer',
          );
          assert.deepEqual(body.rooms, [
            {
              roomId: 'room_b',
              roomName: 'Phòng B',
              busySlots: [],
              freeSlots: [{ startTime: '08:00', endTime: '20:00' }],
            },
          ]);
          await busy('overlap', 'usr_mai', '11:00', '13:00');
          await busy('adjacent', 'usr_mai', '13:00', '14:00');
          await busy('outside', 'usr_mai', '19:00', '23:00');
          assert.deepEqual(
            (await get().expect(200)).body.staff.find(
              (s) => s.staffId === 'usr_mai',
            ).freeSlots,
            [{ startTime: '14:00', endTime: '19:00' }],
          );
          await pool.query(
            "DELETE FROM gradstudio.resource_intervals WHERE id IN ('overlap','adjacent','outside')",
          );
        },
      );

      await t.test(
        'R1 separate photographer and room clashes, adjacency, optional makeup and no alternatives',
        async () => {
          for (const [id, resource, type] of [
            ['staff_busy', 'usr_tuan', 'staff'],
            ['room_busy', 'room_b', 'room'],
          ]) {
            await busy(id, resource, '14:00', '16:00');
            const result = (await post().expect(200)).body;
            assert.equal(result.conflicts.length, 1);
            assert.equal(result.conflicts[0].resourceType, type);
            assert.equal(result.conflicts[0].resourceId, resource);
            assert.equal(result.conflicts[0].conflictStart, '14:00');
            assert.equal(result.conflicts[0].conflictEnd, '16:00');
            assert.match(result.conflicts[0].reason, /bận 14:00–16:00/);
            await pool.query(
              'DELETE FROM gradstudio.resource_intervals WHERE id=$1',
              [id],
            );
          }
          await busy('adjacent', 'usr_tuan', '12:00', '14:00');
          assert.equal((await post().expect(200)).body.hasConflict, false);
          await pool.query(
            "DELETE FROM gradstudio.resource_intervals WHERE id='adjacent'",
          );
          for (const makeupSlot of [null, undefined])
            assert.equal(
              (
                await post({
                  ...candidate('08:00', '09:00', '11:00'),
                  makeupSlot,
                }).expect(200)
              ).body.hasConflict,
              false,
            );
          await busy('all_day', 'room_b', '08:00', '20:00');
          assert.deepEqual((await post().expect(200)).body.suggestedSlots, []);
          await pool.query(
            "DELETE FROM gradstudio.resource_intervals WHERE id='all_day'",
          );
        },
      );

      await t.test(
        'R1 confirmed booking intervals block, waiting/cancelled do not; exclusion affects only its booking',
        async () => {
          const input = {
            ...candidate('09:00', '10:00', '12:00'),
            date: '2026-10-25',
          };
          assert.equal(
            (await post(input).expect(200)).body.conflicts.length,
            3,
          );
          assert.equal(
            (await post({ ...input, excludeBookingId: 'GS-1027' }).expect(200))
              .body.hasConflict,
            false,
          );
          for (const status of ['Chờ cọc 30%', 'Đã hủy']) {
            await pool.query(
              "UPDATE gradstudio.bookings SET status=$1,cancel_reason='Test cancellation' WHERE id='GS-1027'",
              [status],
            );
            assert.equal(
              (await post(input).expect(200)).body.hasConflict,
              false,
            );
            assert.deepEqual(
              (await get('date=2026-10-25').expect(200)).body.rooms[0]
                .busySlots,
              [],
            );
          }
          await pool.query(
            "UPDATE gradstudio.bookings SET status='Đã đặt lịch',cancel_reason=NULL WHERE id='GS-1027'",
          );
          assert.equal((await post(input).expect(200)).body.hasConflict, true);
          assert.equal(
            (
              await post({
                ...candidate('08:00', '09:00', '11:00'),
                excludeBookingId: 'GS-1027',
              }).expect(200)
            ).body.hasConflict,
            true,
          );
        },
      );

      await t.test(
        'R1 operating hours come from weekday/weekend settings, boundary inclusive; past/same-day permitted',
        async () => {
          await pool.query(
            "UPDATE gradstudio.studio_settings SET weekday_open='09:00',weekday_close='17:00',weekend_open='10:00',weekend_close='18:00'",
          );
          for (const [date, dayType, openTime, closeTime] of [
            ['2026-10-23', 'weekday', '09:00', '17:00'],
            ['2026-10-24', 'weekend', '10:00', '18:00'],
            ['2000-01-01', 'weekend', '10:00', '18:00'],
            ['2099-01-01', 'weekday', '09:00', '17:00'],
          ]) {
            const input = {
              date,
              shootSlot: {
                ...afternoon.shootSlot,
                startTime: openTime,
                endTime: closeTime,
              },
            };
            const result = (await post(input).expect(200)).body;
            assert.equal(result.dayType, dayType);
            assert.deepEqual(result.studioHours, { openTime, closeTime });
            assert.deepEqual(
              (await get(`date=${date}`).expect(200)).body.studioHours,
              result.studioHours,
            );
            const response = await post({
              ...input,
              shootSlot: { ...input.shootSlot, startTime: '08:00' },
            }).expect(400);
            assert.equal(response.body.error.code, 'OUTSIDE_BUSINESS_HOURS');
            assert.deepEqual(
              response.body.error.details.map((d) => d.field),
              ['shootSlot'],
            );
            assert.ok(
              response.body.error.message.includes(`${openTime}–${closeTime}`),
            );
          }
          await pool.query(
            "UPDATE gradstudio.studio_settings SET weekday_open='08:00',weekday_close='20:00',weekend_open='08:00',weekend_close='20:00'",
          );
          const response = await post({
            date: '2026-10-24',
            makeupSlot: null,
            shootSlot: {
              ...afternoon.shootSlot,
              startTime: '19:00',
              endTime: '21:00',
            },
          }).expect(400);
          assert.deepEqual(response.body, {
            error: {
              code: 'OUTSIDE_BUSINESS_HOURS',
              message:
                'Khung giờ yêu cầu (19:00–21:00) nằm ngoài giờ mở cửa cuối tuần của studio (08:00–20:00).',
              details: [
                {
                  field: 'shootSlot',
                  message: 'Giờ mở cửa T7–CN là 08:00–20:00.',
                },
              ],
            },
          });
        },
      );

      await t.test(
        'R1 malformed dates/times, required fields, nested types and unknown resources are validated',
        async () => {
          await post().expect(200);
          await invalid({}, ['date', 'shootSlot']);
          for (const date of [
            '2026-02-29',
            '2026-04-31',
            '0000-01-01',
            '2026-1-01',
            '2026-10-24T00:00:00Z',
            null,
            [],
            {},
          ])
            await invalid({ ...afternoon, date }, ['date']);
          for (const slot of [null, [], false, '14:00'])
            await invalid({ ...afternoon, shootSlot: slot }, ['shootSlot']);
          for (const value of ['24:00', '14:60', '9:00', 1, null, [], {}])
            await invalid(
              {
                ...afternoon,
                shootSlot: { ...afternoon.shootSlot, startTime: value },
              },
              ['shootSlot.startTime'],
            );
          for (const value of ['14:00', '13:00'])
            await invalid(
              {
                ...afternoon,
                shootSlot: { ...afternoon.shootSlot, endTime: value },
              },
              ['shootSlot.endTime'],
            );
          await invalid(
            {
              ...afternoon,
              makeupSlot: { ...afternoon.makeupSlot, endTime: '15:00' },
            },
            ['makeupSlot.endTime'],
          );
          await invalid({ ...afternoon, shootSlot: {} }, [
            'shootSlot.startTime',
            'shootSlot.endTime',
            'shootSlot.staffId',
            'shootSlot.roomId',
          ]);
          for (const value of ['', 1, null, [], {}, '\0'])
            await invalid({ ...afternoon, excludeBookingId: value }, [
              'excludeBookingId',
            ]);
          for (const [field, value] of [
            ['makeupSlot', { ...afternoon.makeupSlot, staffId: 'missing' }],
            ['shootSlot', { ...afternoon.shootSlot, roomId: 'missing' }],
            ['shootSlot', { ...afternoon.shootSlot, staffId: 'missing' }],
            ['excludeBookingId', 'missing'],
          ]) {
            assert.equal(
              (await post({ ...afternoon, [field]: value }).expect(404)).body
                .error.code,
              'NOT_FOUND',
            );
          }
          await request(app)
            .post('/api/schedule/check')
            .set('Authorization', `Bearer ${tokens.thao}`)
            .set('Content-Type', 'application/json')
            .send('{')
            .expect(400);
          await invalid({ ...afternoon, makeupSlot: [] }, ['makeupSlot']);
          assert.equal(
            (
              await post({
                ...afternoon,
                role: 'Superadmin',
                status: 'Đã đặt lịch',
                shootSlot: { ...afternoon.shootSlot, price: 0 },
              }).expect(200)
            ).body.hasConflict,
            false,
          );
        },
      );

      await t.test(
        'R1 availability rejects missing, repeated and structured date queries with positive control',
        async () => {
          await get().expect(200);
          for (const query of [
            '',
            'date=',
            'date=2026-02-30',
            'date=2026-10-24&date=2026-10-25',
            'date[]=2026-10-24',
            'date[x]=2026-10-24',
            'date[$ne]=null',
          ]) {
            const { body } = await get(query).expect(400);
            assert.equal(body.error.code, 'VALIDATION_ERROR');
            assert.deepEqual(
              body.error.details.map((d) => d.field),
              ['date'],
            );
          }
        },
      );

      await t.test(
        'S4 schedule endpoints require active Admin authentication, with success controls',
        async () => {
          await post().expect(200);
          await get().expect(200);
          for (const path of [
            '/api/schedule/check',
            '/api/schedule/availability?date=2026-10-24',
          ]) {
            const call = () =>
              path.includes('check')
                ? request(app).post(path).send(afternoon)
                : request(app).get(path);
            assert.equal(
              (await call().expect(401)).body.error.code,
              'UNAUTHORIZED',
            );
            for (const name of ['linh', 'mai', 'superadmin'])
              assert.equal(
                (
                  await call()
                    .set('Authorization', `Bearer ${tokens[name]}`)
                    .expect(403)
                ).body.error.code,
                'FORBIDDEN',
              );
            assert.equal(
              (await call().set('Authorization', 'Bearer invalid').expect(401))
                .body.error.code,
              'UNAUTHORIZED',
            );
          }
          await pool.query(
            "UPDATE gradstudio.users SET active=false WHERE id='usr_thao'",
          );
          await post().expect(401);
          await get().expect(401);
          await pool.query(
            "UPDATE gradstudio.users SET active=true WHERE id='usr_thao'",
          );
          await post().expect(200);
        },
      );

      await t.test(
        'S1 schedule injection-like values neither widen results nor mutate any table; reads are side-effect free',
        async () => {
          const before = await snapshot();
          await post().expect(200);
          await get().expect(200);
          for (const payload of [
            "' OR '1'='1",
            "'; DROP TABLE gradstudio.users; --",
            '{"$ne":null}',
          ]) {
            await invalid({ ...afternoon, date: payload }, ['date']);
            await get(`date=${encodeURIComponent(payload)}`).expect(400);
            for (const field of ['staffId', 'roomId'])
              await post({
                ...afternoon,
                shootSlot: { ...afternoon.shootSlot, [field]: payload },
              }).expect(404);
            await post({
              ...afternoon,
              makeupSlot: { ...afternoon.makeupSlot, staffId: payload },
            }).expect(404);
            await post({ ...afternoon, excludeBookingId: payload }).expect(404);
          }
          assert.deepEqual(await snapshot(), before);
          assert.deepEqual(await snapshot(), initial);
        },
      );
    } finally {
      await pool.query('ROLLBACK');
      await pool.end();
    }
  },
);
