import { HttpError } from '../middleware/http-error.js';
import { transaction } from '../db/chat.js';
import { readBooking } from '../db/bookings.js';
import { lockBooking, pendingSessions } from '../db/payments.js';
import * as db from '../db/staff.js';

const statuses = ['Chưa bắt đầu', 'Đang làm', 'Hoàn thành'];
const titles = {
  makeup: 'Trang điểm',
  photography: 'Chụp ảnh',
  editing: 'Chỉnh ảnh',
};
export const invalid = (field, message) =>
  new HttpError(400, 'VALIDATION_ERROR', 'Invalid staff parameters.', [
    { field, message },
  ]);
export function validateId(value, field) {
  if (typeof value !== 'string' || !value.trim() || value.includes('\0'))
    throw invalid(field, 'Must be a non-empty string without NUL characters.');
}
export function taskLock(t, b) {
  if (b.status === 'Đã hủy') return 'Booking đã hủy';
  if (t.task_type !== 'editing' && b.remaining_paid)
    return `Công việc ${titles[t.task_type]} đã bị khóa sau khi khách thanh toán đủ 70%.`;
  if (t.task_type === 'editing') {
    if (b.final_file_url)
      return 'Công việc Chỉnh ảnh đã bị khóa sau khi có liên kết ảnh hoàn thiện.';
    if (!b.remaining_paid || !b.selected_ids.length)
      return 'Khách cần lưu ảnh đã chọn và thanh toán 70% còn lại.';
  }
  return null;
}
// Shared by all booking mutations: owner -> booking -> session/task, matching checkout/settlement.
export async function lockedBooking(client, id) {
  const initial = await readBooking(client, id);
  if (!initial) throw new HttpError(404, 'NOT_FOUND', 'Booking was not found.');
  await client.query('SELECT id FROM gradstudio.users WHERE id=$1 FOR UPDATE', [
    initial.customer_id,
  ]);
  await lockBooking(client, id);
  return readBooking(client, id);
}
export async function listTasks({ pool }, user, params) {
  const filters = {};
  for (const name of ['date', 'status']) {
    const values = params.getAll(name);
    if (
      values.length > 1 ||
      [...params.keys()].some((k) => k.startsWith(name + '['))
    )
      throw invalid(name, 'Must be one scalar value.');
    if (!values.length) continue;
    const value = values[0];
    if (name === 'status' && !statuses.includes(value))
      throw invalid(name, 'Invalid task status.');
    if (
      name === 'date' &&
      (!/^\d{4}-\d{2}-\d{2}$/.test(value) ||
        value.startsWith('0000') ||
        !Number.isFinite(Date.parse(value)) ||
        new Date(value).toISOString().slice(0, 10) !== value)
    )
      throw invalid(name, 'Must be a real YYYY-MM-DD date.');
    filters[name] = value;
  }
  return transaction(
    pool,
    async (client) => {
      const result = [];
      for (const t of await db.tasks(client, user.id, filters)) {
        const b = await readBooking(client, t.booking_id),
          reason = taskLock(t, b),
          cancelled = b.status === 'Đã hủy';
        result.push({
          id: t.id,
          bookingId: b.id,
          bookingCode: b.id,
          customerName: b.customer_name,
          packageName: b.package_name,
          serviceType: b.service_type,
          taskType: t.task_type,
          taskTitle: titles[t.task_type],
          taskDescription: t.description,
          date: t.date,
          startTime: t.start_time?.slice(0, 5) ?? null,
          endTime: t.end_time?.slice(0, 5) ?? null,
          location: t.location,
          status: t.status,
          isLocked: reason !== null,
          lockReason: reason,
          isBookingCancelled: cancelled,
          statusNote: cancelled ? 'Booking đã hủy' : null,
        });
      }
      return { tasks: result };
    },
    { readOnly: true },
  );
}
export async function patchTask({ pool, config }, user, id, body) {
  validateId(id, 'taskId');
  if (!body || Array.isArray(body) || !statuses.includes(body.status))
    throw invalid('status', 'Invalid task status.');
  return transaction(pool, async (client) => {
    const initial = await db.task(client, id);
    if (!initial) throw new HttpError(404, 'NOT_FOUND', 'Task was not found.');
    if (initial.assignee_id !== user.id)
      throw new HttpError(
        403,
        'FORBIDDEN',
        'You are not assigned to this task.',
      );
    const b = await lockedBooking(client, initial.booking_id);
    const pending = await pendingSessions(client, b.id);
    const t = await db.task(client, id, true);
    if (t.assignee_id !== user.id)
      throw new HttpError(
        403,
        'FORBIDDEN',
        'You are not assigned to this task.',
      );
    const reason = taskLock(t, b);
    if (reason)
      throw new HttpError(409, 'TASK_LOCKED', reason, [
        { field: 'status', message: reason },
      ]);
    const active = pending.find(
      (s) => s.phase === 'final' && Date.now() < s.expires_at.getTime(),
    );
    if (
      active &&
      t.task_type !== 'editing' &&
      t.status === 'Hoàn thành' &&
      body.status !== 'Hoàn thành'
    )
      throw new HttpError(
        409,
        'PENDING_PAYMENT_BLOCK',
        'Payment is pending until ' + active.expires_at.toISOString() + '.',
      );
    const now = new Date(config.appNow || Date.now())
      .toISOString()
      .replace('.000Z', 'Z');
    await db.updateTask(client, id, body.status, now);
    return {
      task: {
        id,
        bookingId: b.id,
        taskTitle: titles[t.task_type],
        status: body.status,
        isLocked: false,
        updatedAt: now,
      },
    };
  });
}
