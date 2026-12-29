import assert from 'node:assert/strict';
import { test } from 'node:test';
import request from 'supertest';
import { setup } from '../test-support/g8.js';

const bookingId = 'GS-1025';
const conversationId = 'conv_1025';
const finalFileUrl = '/assets/deliveries/gs-1025-final.zip';
const deliveryNote = 'Album mẫu đã chỉnh sửa.';
const confirmed = 'Đã đặt lịch';
const completed = 'Hoàn thành';

test('R6 final delivery through Express and PostgreSQL', async (t) => {
  const { app, auth, config, pool, reset } = await setup(t);
  const now = new Date(config.appNow).toISOString().replace('.000Z', 'Z');
  const patch = (
    body = { finalFileUrl, deliveryNote },
    role = 'thao',
    id = bookingId,
  ) =>
    auth(request(app).patch(`/api/bookings/${id}/final-delivery`), role).send(
      body,
    );
  const receive = (role = 'linh', id = bookingId) =>
    auth(request(app).post(`/api/bookings/${id}/confirm-delivery`), role);
  const booking = async (role = 'linh') =>
    (
      await auth(request(app).get('/api/bookings/' + bookingId), role).expect(
        200,
      )
    ).body.booking;
  const conversation = async () =>
    (
      await auth(
        request(app).get('/api/conversations/' + conversationId),
        'linh',
      ).expect(200)
    ).body.conversation;
  const task = (status) =>
    auth(request(app).patch('/api/staff/tasks/task_1025_edit'), 'tuan').send({
      status,
    });
  const snapshot = async () =>
    (
      await pool.query(
        `
    SELECT to_jsonb(b) AS booking, to_jsonb(c) AS conversation
    FROM gradstudio.bookings b JOIN gradstudio.conversations c ON c.id=b.conversation_id
    WHERE b.id=$1`,
        [bookingId],
      )
    ).rows[0];
  const expectError = async (response, status, code) => {
    assert.equal(response.status, status, JSON.stringify(response.body));
    assert.equal(response.body.error.code, code);
    return response.body.error;
  };

  await t.test(
    'R6 Admin attaches a link and note without completing the booking or chat, then editing locks',
    async () => {
      assert.equal((await booking()).finalFileUrl, null);
      assert.equal((await booking()).deliveryNote, null);
      await task(completed).expect(200);
      const saved = await patch().expect(200);
      assert.deepEqual(saved.body, {
        booking: {
          id: bookingId,
          bookingCode: bookingId,
          status: confirmed,
          finalFileUrl,
          deliveryNote,
          updatedAt: now,
        },
      });
      for (const role of ['thao', 'linh']) {
        const read = await booking(role);
        assert.deepEqual(
          [read.status, read.finalFileUrl, read.deliveryNote, read.updatedAt],
          [confirmed, finalFileUrl, deliveryNote, now],
        );
      }
      assert.equal((await conversation()).status, 'Đã chốt lịch');
      await expectError(await task('Đang làm'), 409, 'TASK_LOCKED');
      const tasks = (
        await auth(request(app).get('/api/staff/tasks'), 'tuan').expect(200)
      ).body.tasks;
      const editing = tasks.find((item) => item.id === 'task_1025_edit');
      assert.deepEqual([editing.status, editing.isLocked], [completed, true]);
    },
  );

  await t.test(
    'R6 Admin booking GET exposes completed, incomplete and absent editing tasks',
    async () => {
      await reset();
      assert.equal((await booking('thao')).editingCompleted, true);
      await task('Đang làm').expect(200);
      const inProgress = await booking('thao');
      assert.equal(inProgress.editingCompleted, false);
      assert.equal(inProgress.paymentSummary.remainingPaid, true);
      await expectError(await patch(), 409, 'DELIVERY_LOCKED');
      await task(completed).expect(200);
      assert.equal((await booking('thao')).editingCompleted, true);
      await pool.query('DELETE FROM gradstudio.staff_tasks WHERE id=$1', [
        'task_1025_edit',
      ]);
      assert.equal((await booking('thao')).editingCompleted, false);
    },
  );

  await t.test(
    'R6 rejects both actions when capture exists but was not applied',
    async () => {
      await reset();
      await patch().expect(200);
      await pool.query(
        `UPDATE gradstudio.payment_evidence SET
      applied_to_booking=false, applied_amount=NULL, reconciliation_reason='captured-after-expiry'
      WHERE booking_id=$1 AND phase='final'`,
        [bookingId],
      );
      const before = await snapshot();
      assert.equal((await booking()).paymentSummary.remainingPaid, false);
      await expectError(await patch(), 409, 'DELIVERY_LOCKED');
      await expectError(await receive(), 409, 'INVALID_STATE_TRANSITION');
      assert.deepEqual(await snapshot(), before);
    },
  );

  await t.test(
    'R6 a pending checkout session is insufficient for either delivery action',
    async () => {
      await reset();
      await auth(
        request(app).put('/api/bookings/GS-1023/selected-photos'),
        'linh',
      )
        .send({ selectedPhotoIds: ['prv_01'] })
        .expect(200);
      await auth(request(app).post('/api/payments/checkout'), 'linh')
        .send({ bookingId: 'GS-1023', phase: 'final' })
        .expect(201);
      await pool.query(
        'UPDATE gradstudio.staff_tasks SET status=$2 WHERE id=$1',
        ['task_1023_edit', completed],
      );
      await expectError(
        await patch(undefined, 'thao', 'GS-1023'),
        409,
        'DELIVERY_LOCKED',
      );
      await pool.query(
        'UPDATE gradstudio.bookings SET final_file_url=$2 WHERE id=$1',
        ['GS-1023', finalFileUrl],
      );
      await expectError(
        await receive('linh', 'GS-1023'),
        409,
        'INVALID_STATE_TRANSITION',
      );
    },
  );

  await t.test(
    'R6 rejects incomplete editing, missing delivery link and invalid booking status',
    async () => {
      await reset();
      await expectError(await receive(), 409, 'INVALID_STATE_TRANSITION');
      await task('Đang làm').expect(200);
      await expectError(await patch(), 409, 'DELIVERY_LOCKED');
      assert.equal((await booking()).finalFileUrl, null);
      await task(completed).expect(200);
      await patch().expect(200);
      await pool.query(
        'UPDATE gradstudio.bookings SET status=$2,cancel_reason=$3 WHERE id=$1',
        [bookingId, 'Đã hủy', 'Fixture kiểm tra trạng thái.'],
      );
      const before = await snapshot();
      await expectError(await patch(), 409, 'DELIVERY_LOCKED');
      await expectError(await receive(), 409, 'INVALID_STATE_TRANSITION');
      assert.deepEqual(await snapshot(), before);
    },
  );

  await t.test(
    'R6 validates every invalid field and preserves saved URL, note and timestamp',
    async () => {
      await reset();
      const absolute = 'https://example.test/album.zip?signature=demo';
      await patch({
        finalFileUrl: absolute,
        deliveryNote: 'Ả'.repeat(300),
      }).expect(200);
      await patch({ finalFileUrl }).expect(200);
      assert.equal((await booking()).deliveryNote, 'Ả'.repeat(300));
      await pool.query(
        'UPDATE gradstudio.bookings SET updated_at=$2 WHERE id=$1',
        [bookingId, '2026-10-22T00:00:00Z'],
      );
      const before = await snapshot();
      const invalidUrls = [
        '',
        null,
        42,
        '[album](https://example.test/album.zip)',
        'https://[album](album.zip)',
        'https://user:password@example.test/album.zip',
        'http://@example.test/album.zip',
        '//example.test/album.zip',
        'javascript:alert(1)',
        'ftp://example.test/album.zip',
        '/assets/gallery/album.zip',
        '/assets/deliveries/',
        '/assets/deliveries/../album.zip',
        '/assets/deliveries/%2e%2e/album.zip',
        '/assets/deliveries/%252e%252e%252falbum.zip',
        '/assets/deliveries/%2e%2e%5calbum.zip',
        'https://example.test/docs/%2e%2e/album.zip',
        '/assets/deliveries/%00album.zip',
        '/assets/deliveries/broken%.zip',
        'https://example.test/' + 'x'.repeat(500),
      ];
      for (const value of invalidUrls) {
        const error = await expectError(
          await patch({ finalFileUrl: value, deliveryNote: 'x'.repeat(301) }),
          400,
          'VALIDATION_ERROR',
        );
        assert.deepEqual(error.details.map((item) => item.field).sort(), [
          'deliveryNote',
          'finalFileUrl',
        ]);
      }
      for (const value of [null, {}, 'text\0']) {
        const error = await expectError(
          await patch({ finalFileUrl, deliveryNote: value }),
          400,
          'VALIDATION_ERROR',
        );
        assert.deepEqual(
          error.details.map((item) => item.field),
          ['deliveryNote'],
        );
      }
      assert.deepEqual(await snapshot(), before);
      await patch({ finalFileUrl, deliveryNote: '' }).expect(200);
      assert.equal((await booking()).deliveryNote, '');
    },
  );

  await t.test(
    'R6 authenticates both routes, checks role and ownership, and returns 404 for missing bookings',
    async () => {
      await reset();
      const before = await snapshot();
      await expectError(await patch(undefined, null), 401, 'UNAUTHORIZED');
      await expectError(await receive(null), 401, 'UNAUTHORIZED');
      for (const role of ['linh', 'tuan', 'superadmin']) {
        await expectError(await patch(undefined, role), 403, 'FORBIDDEN');
      }
      for (const role of ['thao', 'tuan', 'superadmin', 'customer2']) {
        await expectError(await receive(role), 403, 'FORBIDDEN');
      }
      await expectError(
        await patch(undefined, 'thao', 'GS-9999'),
        404,
        'NOT_FOUND',
      );
      await expectError(await receive('linh', 'GS-9999'), 404, 'NOT_FOUND');
      assert.deepEqual(await snapshot(), before);
      await patch().expect(200);
      await receive().expect(200);
    },
  );

  await t.test(
    'R6 Linh confirms once, with atomic booking and conversation timestamps and no body overrides',
    async () => {
      await reset();
      await patch({
        finalFileUrl,
        deliveryNote,
        status: completed,
        remainingAmount: 0,
        customerId: 'usr_customer2',
      }).expect(200);
      assert.equal((await booking()).status, confirmed);
      const result = await receive()
        .send({
          status: 'Đã hủy',
          remainingAmount: 0,
          customerId: 'usr_customer2',
        })
        .expect(200);
      assert.deepEqual(result.body, {
        booking: {
          id: bookingId,
          bookingCode: bookingId,
          status: completed,
          finalFileUrl,
          completedAt: now,
        },
        conversationStatus: completed,
      });
      const after = await snapshot();
      const read = await booking();
      assert.deepEqual(
        [
          read.status,
          read.finalFileUrl,
          read.deliveryNote,
          read.updatedAt,
          read.customerId,
          read.paymentSummary.remainingAmount,
        ],
        [completed, finalFileUrl, deliveryNote, now, 'usr_linh', 1260000],
      );
      assert.equal(
        new Date(after.booking.completed_at).toISOString(),
        new Date(now).toISOString(),
      );
      const chat = await conversation();
      assert.deepEqual([chat.status, chat.updatedAt], [completed, now]);
      config.appNow = '2026-10-28T14:00:00+07:00';
      try {
        await expectError(await receive(), 409, 'INVALID_STATE_TRANSITION');
        await expectError(await patch(), 409, 'DELIVERY_LOCKED');
        assert.deepEqual(await snapshot(), after);
      } finally {
        config.appNow = now;
      }
    },
  );

  await t.test(
    'R6 conversation write failure rolls back the booking write',
    async () => {
      await reset();
      await patch().expect(200);
      const before = await snapshot();
      await pool.query(`
      CREATE FUNCTION gradstudio.fail_delivery_conversation() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        IF NEW.id = 'conv_1025' AND NEW.status = 'Hoàn thành' THEN
          RAISE EXCEPTION 'Forced conversation write failure';
        END IF;
        RETURN NEW;
      END $$;
      CREATE TRIGGER fail_delivery_conversation BEFORE UPDATE ON gradstudio.conversations
      FOR EACH ROW EXECUTE FUNCTION gradstudio.fail_delivery_conversation();
    `);
      try {
        await expectError(await receive(), 500, 'INTERNAL_ERROR');
        assert.deepEqual(await snapshot(), before);
      } finally {
        await pool.query(
          'DROP TRIGGER fail_delivery_conversation ON gradstudio.conversations; DROP FUNCTION gradstudio.fail_delivery_conversation()',
        );
      }
      await receive().expect(200);
    },
  );

  await t.test(
    'R6 two simultaneous confirmations can only complete the booking once',
    async () => {
      await reset();
      await patch().expect(200);
      const results = await Promise.all([receive(), receive()]);
      assert.deepEqual(
        results.map((result) => result.status).sort(),
        [200, 409],
      );
      await expectError(
        results.find((result) => result.status === 409),
        409,
        'INVALID_STATE_TRANSITION',
      );
      assert.equal((await booking()).status, completed);
      assert.equal((await conversation()).status, completed);
    },
  );

  await t.test(
    'R6 concurrent delivery and editing reversion leave consistent state',
    async () => {
      await reset();
      const [delivery, revert] = await Promise.all([patch(), task('Đang làm')]);
      const { finalFileUrl: stored } = await booking();
      if (delivery.status === 200) {
        await expectError(revert, 409, 'TASK_LOCKED');
        assert.equal(stored, finalFileUrl);
      } else {
        await expectError(delivery, 409, 'DELIVERY_LOCKED');
        assert.equal(revert.status, 200);
        assert.equal(stored, null);
      }
    },
  );
});
