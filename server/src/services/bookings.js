import { HttpError } from '../middleware/http-error.js';
import {
  transaction,
  conversationById,
  updateConversation,
} from '../db/chat.js';
import { findPackage } from '../db/catalog.js';
import { lockBooking, pendingSessions } from '../db/payments.js';
import {
  lockResources,
  releaseReservations,
  disableReminders,
  confirmSchedule,
} from '../db/booking-schedule.js';
import * as db from '../db/bookings.js';
import { checkSchedule, validateSchedule } from './schedule.js';

const object = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const id = (v) =>
  typeof v === 'string' && Boolean(v.trim()) && !v.includes('\0');
const iso = (v) => new Date(v).toISOString().replace(/\.000Z$/, 'Z');
const invalid = (details) =>
  new HttpError(
    400,
    'VALIDATION_ERROR',
    'Invalid booking parameters.',
    details.filter(
      (detail, index) =>
        details.findIndex((item) => item.field === detail.field) === index,
    ),
  );
const missing = (message) => new HttpError(404, 'NOT_FOUND', message);
const conflict = (code, message, details = []) =>
  new HttpError(409, code, message, details);
const statuses = ['Chờ cọc 30%', 'Đã đặt lịch', 'Hoàn thành', 'Đã hủy'];
const stages = ['unpaid_deposit', 'deposit_paid', 'fully_paid'];
const field = (name, message) => ({ field: name, message });
const validCount = (value) =>
  Number.isInteger(value) && value >= 1 && value <= 1000;
const validText = (value, max) =>
  typeof value === 'string' &&
  !value.includes('\0') &&
  [...value].length <= max;

function priceBooking(unitPrice, quantity) {
  const total = BigInt(unitPrice) * BigInt(quantity);
  if (total > BigInt(Number.MAX_SAFE_INTEGER))
    throw invalid([
      field(
        'soLuongNguoi',
        'Calculated total exceeds the supported integer VND range.',
      ),
    ]);
  const deposit = (total * 30n + 50n) / 100n;
  return { total, deposit, remaining: total - deposit };
}

function inputBody(body) {
  if (!object(body)) throw invalid([field('body', 'Must be an object.')]);
  const errors = [];
  for (const key of ['conversationId', 'proposalId', 'packageId'])
    if (!id(body[key]))
      errors.push(
        field(key, 'Must be a non-empty string without NUL characters.'),
      );
  if (!object(body.staffAssignments))
    errors.push(field('staffAssignments', 'Must be an assignment object.'));
  else {
    for (const key of ['photographerStaffId', 'retoucherStaffId'])
      if (!id(body.staffAssignments[key]))
        errors.push(
          field('staffAssignments.' + key, 'Must be a non-empty staff ID.'),
        );
    if (
      body.staffAssignments.makeupStaffId !== null &&
      !id(body.staffAssignments.makeupStaffId)
    )
      errors.push(
        field('staffAssignments.makeupStaffId', 'Must be a staff ID or null.'),
      );
  }
  if (body.extras !== undefined) {
    if (!object(body.extras))
      errors.push(field('extras', 'Must be an object.'));
    else
      for (const key of ['makeup', 'costume'])
        if (
          body.extras[key] !== undefined &&
          typeof body.extras[key] !== 'boolean'
        )
          errors.push(field('extras.' + key, 'Must be a boolean.'));
  }
  if (
    body.notes !== undefined &&
    (typeof body.notes !== 'string' ||
      [...body.notes].length > 500 ||
      body.notes.includes('\0'))
  )
    errors.push(
      field(
        'notes',
        'Must be a string of at most 500 characters without NUL characters.',
      ),
    );
  if (errors.length) throw invalid(errors);
  return {
    conversationId: body.conversationId,
    proposalId: body.proposalId,
    packageId: body.packageId,
    soLuongNguoi: body.soLuongNguoi,
    notes: body.notes,
    extras:
      body.extras === undefined
        ? undefined
        : { makeup: body.extras.makeup, costume: body.extras.costume },
    staffAssignments: {
      makeupStaffId: body.staffAssignments.makeupStaffId,
      photographerStaffId: body.staffAssignments.photographerStaffId,
      retoucherStaffId: body.staffAssignments.retoucherStaffId,
    },
  };
}
function remainingPaymentLock(row) {
  const shootDone = row.photography_done,
    selected = row.selected_ids.length > 0;
  const lockReason =
    shootDone && selected
      ? null
      : !shootDone && !selected
        ? 'Công việc Chụp ảnh chưa Hoàn thành và khách chưa lưu danh sách ảnh chọn.'
        : !shootDone
          ? 'Công việc Chụp ảnh chưa Hoàn thành.'
          : 'Khách chưa lưu danh sách ảnh chọn.';
  return {
    remainingPaymentLocked: lockReason !== null,
    remainingPaymentLockReason: lockReason,
  };
}
function serialize(row, { list = false } = {}) {
  const slot = (makeup = false) =>
    makeup && !row.makeup_staff_id
      ? null
      : {
          startTime: (makeup ? row.makeup_start : row.shoot_start).slice(0, 5),
          endTime: (makeup ? row.makeup_end : row.shoot_end).slice(0, 5),
          staffId: makeup ? row.makeup_staff_id : row.photographer_id,
          staffName: makeup ? row.makeup_name : row.photographer_name,
          ...(makeup ? {} : { roomId: row.room_id, roomName: row.room_name }),
        };
  return {
    id: row.id,
    bookingCode: row.id,
    ...(!list
      ? {
          conversationId: row.conversation_id,
          proposalId: row.proposal_id,
          customerId: row.customer_id,
        }
      : {}),
    customerName: row.customer_name,
    customerEmail: row.customer_email,
    ...(!list ? { packageId: row.package_id } : {}),
    packageName: row.package_name,
    serviceType: row.service_type,
    ...(!list
      ? {
          durationMinutes: row.duration_minutes,
          editedPhotoLimit: row.edited_photo_limit,
        }
      : {}),
    soLuongNguoi: row.so_luong_nguoi,
    extras: { makeup: row.makeup_enabled, costume: row.costume_enabled },
    status: row.status,
    paymentSummary: {
      totalAmount: Number(row.total_amount),
      depositPercent: row.deposit_percent,
      depositAmount: Number(row.deposit_amount),
      depositPaid: row.deposit_paid,
      remainingAmount: Number(row.remaining_amount),
      remainingPaid: row.remaining_paid,
      ...remainingPaymentLock(row),
      depositHeldReason:
        row.status === 'Chờ cọc 30%' && row.deposit_paid
          ? 'schedule-taken-by-other-booking'
          : null,
      lastPaymentError: row.last_payment_error ?? null,
    },
    schedule: {
      shootDate: row.date,
      makeupSlot: slot(true),
      shootSlot: slot(),
      ...(!list
        ? {
            retoucherStaffId: row.retoucher_id,
            retoucherStaffName: row.retoucher_name,
          }
        : {}),
    },
    ...(!list
      ? {
          originalRequest: row.original_request,
          previewPhotos: row.previews.map((p) => ({
            id: p.id,
            url: `/api/bookings/${encodeURIComponent(row.id)}/previews/${encodeURIComponent(p.id)}`,
            filename: p.filename,
          })),
          selectedPhotoIds: row.selected_ids,
          finalFileUrl: row.final_file_url,
          createdAt: iso(row.created_at),
          updatedAt: iso(row.updated_at),
        }
      : {}),
  };
}
async function full(client, row, user) {
  const booking = serialize(row);
  if (user.role === 'Admin')
    booking.paymentReconciliation = (
      await db.reconciliation(client, row.id)
    ).map((e) => ({
      evidenceId: e.id,
      sessionId: e.session_id,
      phase: e.phase,
      kind: e.evidence_kind,
      actualWireAmount: e.actual_wire_amount,
      appliedToBooking: e.applied_to_booking,
      appliedAmount:
        e.applied_amount === null ? null : Number(e.applied_amount),
      reason: e.reconciliation_reason,
      recordedAt: iso(e.recorded_at),
    }));
  return { booking };
}
export async function createBooking({ pool, config }, user, body) {
  const input = inputBody(body);
  return transaction(pool, async (client) => {
    let c = await conversationById(client, input.conversationId);
    if (!c) throw missing('Conversation was not found.');
    // Shared chat lock order: customer -> conversation -> proposal. Re-read after waiting.
    await client.query(
      'SELECT id FROM gradstudio.users WHERE id=$1 FOR UPDATE',
      [c.customer_id],
    );
    c = await conversationById(client, c.id, true);
    if (c.booking_id)
      throw conflict('BOOKING_ALREADY_EXISTS', 'Hội thoại đã có booking.');
    const p = (
      await client.query(
        `SELECT *,to_char(shoot_date,'YYYY-MM-DD') AS date FROM gradstudio.schedule_proposals WHERE id=$1 FOR UPDATE`,
        [input.proposalId],
      )
    ).rows[0];
    if (!p) throw missing('Proposal was not found.');
    if (
      p.conversation_id !== c.id ||
      p.status !== 'accepted' ||
      !p.responded_at ||
      c.status !== 'Đã chốt lịch'
    )
      throw conflict(
        'PROPOSAL_NOT_ACCEPTED',
        'Cannot create booking until the customer accepts the schedule proposal in chat.',
        [
          field(
            'proposalId',
            `Proposal '${p.id}' has status '${p.status}', expected an active accepted proposal for this conversation.`,
          ),
        ],
      );
    await client.query(
      'SELECT id FROM gradstudio.packages WHERE id=$1 FOR SHARE',
      [input.packageId],
    );
    const pkg = await findPackage(client, input.packageId);
    if (!pkg) throw missing('Package was not found.');
    const errors = [];
    if (pkg.service_type === 'Kỷ yếu lớp') {
      if (!validCount(input.soLuongNguoi))
        errors.push(
          field(
            'soLuongNguoi',
            'Must be an integer from 1 to 1000 for Kỷ yếu lớp.',
          ),
        );
    } else if (input.soLuongNguoi != null)
      errors.push(
        field('soLuongNguoi', 'Omit or pass null for a fixed-price package.'),
      );
    const defaults = {
      makeup:
        pkg.makeup_included ||
        (c.inquiry
          ? c.inquiry.extras.includes('makeup')
          : Boolean(p.makeup_staff_id)),
      costume: c.inquiry?.extras.includes('costume') ?? false,
    };
    input.extras = {
      makeup: input.extras?.makeup ?? defaults.makeup,
      costume: input.extras?.costume ?? defaults.costume,
    };
    if (
      (pkg.makeup_included && !input.extras.makeup) ||
      input.extras.makeup !== Boolean(p.makeup_staff_id)
    )
      errors.push(
        field(
          'extras.makeup',
          'Make-up must match the package requirements and accepted proposal.',
        ),
      );
    if (input.staffAssignments.makeupStaffId !== p.makeup_staff_id)
      errors.push(
        field(
          'staffAssignments.makeupStaffId',
          'Must match the accepted proposal.',
        ),
      );
    if (input.staffAssignments.photographerStaffId !== p.photographer_id)
      errors.push(
        field(
          'staffAssignments.photographerStaffId',
          'Must match the accepted proposal.',
        ),
      );
    const staffFields = [
      ['makeupStaffId', 'makeup'],
      ['photographerStaffId', 'photography'],
      ['retoucherStaffId', 'editing'],
    ];
    for (const [key, specialty] of staffFields) {
      const staffId = input.staffAssignments[key];
      if (staffId === null) continue;
      const staff = (
        await client.query(
          'SELECT role,active,staff_specialties FROM gradstudio.users WHERE id=$1',
          [staffId],
        )
      ).rows[0];
      if (!staff) throw missing('Assigned staff was not found.');
      if (
        staff.role !== 'Staff' ||
        !staff.active ||
        !staff.staff_specialties.includes(specialty)
      )
        errors.push(
          field(
            'staffAssignments.' + key,
            'Must identify active Staff with the required specialty.',
          ),
        );
    }
    if (errors.length) throw invalid(errors);
    const money = priceBooking(
      pkg.price,
      pkg.price_unit === 'per_person' ? input.soLuongNguoi : 1,
    );
    const checked = await checkSchedule(
      { pool: client },
      {
        date: p.date,
        makeupSlot: p.makeup_staff_id
          ? {
              startTime: p.makeup_start.slice(0, 5),
              endTime: p.makeup_end.slice(0, 5),
              staffId: p.makeup_staff_id,
            }
          : null,
        shootSlot: {
          startTime: p.shoot_start.slice(0, 5),
          endTime: p.shoot_end.slice(0, 5),
          staffId: p.photographer_id,
          roomId: p.room_id,
        },
      },
    );
    if (checked.hasConflict)
      throw conflict(
        'SCHEDULE_CONFLICT',
        checked.conflicts.map((x) => x.reason).join('; '),
        checked.conflicts.map((x) =>
          field(
            x.resourceId === p.makeup_staff_id ? 'makeupSlot' : 'shootSlot',
            x.reason,
          ),
        ),
      );
    const bookingId = await db.allocateBookingId(client);
    const now = iso(config.appNow || new Date());
    await db.insertBooking(client, bookingId, c, p, pkg, input, money, now);
    return full(client, await db.readBooking(client, bookingId), user);
  });
}
export async function selectPhotos({ pool, config }, user, bookingId, body) {
  if (!id(bookingId))
    throw invalid([
      field('bookingId', 'Must be a non-empty string without NUL characters.'),
    ]);
  if (!object(body)) throw invalid([field('body', 'Must be an object.')]);
  const { selectedPhotoIds } = body;
  if (
    !Array.isArray(selectedPhotoIds) ||
    !selectedPhotoIds.every(id) ||
    new Set(selectedPhotoIds).size !== selectedPhotoIds.length
  ) {
    throw invalid([
      field(
        'selectedPhotoIds',
        'Must be an array of unique, non-empty preview IDs without NUL characters.',
      ),
    ]);
  }

  return transaction(pool, async (client) => {
    const booking = await loadLockedBooking(client, bookingId, user);
    if (booking.remaining_paid) {
      throw conflict(
        'PHOTO_SELECTION_LOCKED',
        'Selected photos are locked after the remaining 70% payment is completed.',
        [
          field(
            'selectedPhotoIds',
            'Booking ' + bookingId + ' has already completed final payment.',
          ),
        ],
      );
    }
    if (booking.status !== 'Đã đặt lịch' || !booking.photography_done) {
      throw conflict(
        'INVALID_STATE_TRANSITION',
        'Photo selection requires a confirmed booking and a completed photography task.',
      );
    }

    const limit = booking.edited_photo_limit;
    const count = selectedPhotoIds.length;
    const range = [
      field(
        'selectedPhotoIds',
        'selectedPhotoIds must contain between 1 and ' + limit + ' items.',
      ),
    ];
    if (!count)
      throw new HttpError(
        400,
        'PHOTO_SELECTION_EMPTY',
        'Customer must select at least 1 photo for retouching.',
        range,
      );
    if (count > limit)
      throw new HttpError(
        400,
        'PHOTO_LIMIT_EXCEEDED',
        'Selection exceeds the booking’s edited photo limit.',
        range,
      );
    const previewIds = new Set(booking.previews.map((photo) => photo.id));
    if (!selectedPhotoIds.every((photoId) => previewIds.has(photoId))) {
      throw invalid([
        field(
          'selectedPhotoIds',
          'Every selected photo must belong to this booking’s preview gallery.',
        ),
      ]);
    }

    await db.replaceSelection(
      client,
      bookingId,
      selectedPhotoIds,
      config.appNow || new Date(),
    );
    const saved = await db.readBooking(client, bookingId);
    return {
      bookingId,
      selectedCount: saved.selected_ids.length,
      editedPhotoLimit: saved.edited_photo_limit,
      selectedPhotoIds: saved.selected_ids,
      ...remainingPaymentLock(saved),
      updatedAt: iso(saved.updated_at),
    };
  });
}

function validDeliveryUrl(value) {
  if (
    typeof value !== 'string' ||
    [...value].length > 500 ||
    /[\s\\\x00-\x1f\x7f]/u.test(value)
  )
    return false;
  const local = value.startsWith('/assets/deliveries/');
  const absolute = /^https?:\/\/([^/?#]+)([^?#]*)/iu.exec(value);
  if (!local && (!absolute || absolute[1].includes('@'))) return false;

  try {
    const url = local ? new URL(value, 'http://localhost') : new URL(value);
    const rawPath = local ? value.split(/[?#]/u, 1)[0] : absolute[2];
    let path = decodeURIComponent(rawPath);
    // Check the original path because URL parsing resolves dot segments before inspection.
    // Decode additional layers of separators, dots and controls used in traversal.
    for (;;) {
      if (
        /[\\\x00-\x1f\x7f]/u.test(path) ||
        /\[[^\]]*\]\(/u.test(path) ||
        path
          .split(/[?#]/u, 1)[0]
          .split('/')
          .some((part) => part === '.' || part === '..')
      )
        return false;
      const decoded = path.replace(
        /%(?:25|2e|2f|5c|3f|23|0[0-9a-f]|1[0-9a-f]|7f)/giu,
        (escape) => String.fromCharCode(Number.parseInt(escape.slice(1), 16)),
      );
      if (decoded === path) break;
      path = decoded;
    }
    if (!local) return true;
    const directory = '/assets/deliveries/';
    return (
      url.pathname.startsWith(directory) &&
      path.startsWith(directory) &&
      Boolean(
        path.split(/[?#]/u, 1)[0].slice(directory.length).replaceAll('/', ''),
      )
    );
  } catch {
    return false;
  }
}

async function loadLockedBooking(client, bookingId, customer) {
  const initial = await db.readBooking(client, bookingId);
  if (!initial) throw missing('Booking was not found.');
  if (customer && initial.customer_id !== customer.id)
    throw new HttpError(403, 'FORBIDDEN', 'You do not own this booking.');

  // The same owner -> booking lock order serializes staff changes, checkout and settlement.
  const {
    rows: [owner],
  } = await client.query(
    'SELECT active FROM gradstudio.users WHERE id=$1 FOR UPDATE',
    [initial.customer_id],
  );
  if (customer && !owner?.active)
    throw new HttpError(401, 'UNAUTHORIZED', 'Account is missing or inactive.');
  if (!(await lockBooking(client, bookingId)))
    throw missing('Booking was not found.');
  const booking = await db.readBooking(client, bookingId);
  if (customer && booking.customer_id !== customer.id)
    throw new HttpError(403, 'FORBIDDEN', 'You do not own this booking.');
  return booking;
}

function rescheduleInput(body, bookingId) {
  if (!object(body)) throw invalid([field('body', 'Must be an object.')]);
  const { shootDate, makeupSlot, shootSlot, soLuongNguoi, reason } = body;
  const errors = [];
  let schedule;
  try {
    schedule = validateSchedule({
      date: shootDate,
      makeupSlot,
      shootSlot,
      excludeBookingId: bookingId,
    });
  } catch (error) {
    if (!(error instanceof HttpError) || error.code !== 'VALIDATION_ERROR')
      throw error;
    errors.push(
      ...error.details.map((detail) =>
        detail.field === 'date' ? { ...detail, field: 'shootDate' } : detail,
      ),
    );
  }
  if (soLuongNguoi !== undefined && !validCount(soLuongNguoi))
    errors.push(field('soLuongNguoi', 'Nhập số nguyên từ 1 đến 1000.'));
  if (reason !== undefined && !validText(reason, 300))
    errors.push(field('reason', 'Lý do phải là văn bản tối đa 300 ký tự.'));
  if (errors.length) throw invalid(errors);
  return { ...schedule, soLuongNguoi, reason };
}

async function assertNoPendingPayment(client, bookingId) {
  const sessions = await pendingSessions(client, bookingId);
  const session = sessions.find((row) => row.expires_at.getTime() > Date.now());
  if (!session) return;
  const expiry = iso(session.expires_at);
  throw conflict(
    'PENDING_PAYMENT_BLOCK',
    `Không thể đổi lịch hoặc hủy booking ${bookingId} vì khách đang có giao dịch thanh toán còn hiệu lực đến ${expiry}.`,
    [
      field(
        'bookingId',
        `Giao dịch thanh toán ${session.id} hết hạn lúc ${expiry}.`,
      ),
    ],
  );
}

function assertManageable(booking, action) {
  if (!['Chờ cọc 30%', 'Đã đặt lịch'].includes(booking.status)) {
    throw conflict(
      'INVALID_STATE_TRANSITION',
      `Không thể ${action} booking ở trạng thái ${booking.status}.`,
    );
  }
}

async function assertScheduleStaff(client, input) {
  const assignments = [['shootSlot', input.shootSlot.staffId, 'photography']];
  if (input.makeupSlot)
    assignments.push(['makeupSlot', input.makeupSlot.staffId, 'makeup']);
  const { rows } = await client.query(
    'SELECT id,role,active,staff_specialties FROM gradstudio.users WHERE id=ANY($1::text[])',
    [assignments.map(([, staffId]) => staffId)],
  );
  const errors = [];
  for (const [slot, staffId, specialty] of assignments) {
    const staff = rows.find((row) => row.id === staffId);
    if (!staff) throw missing('Assigned staff was not found.');
    if (
      staff.role !== 'Staff' ||
      !staff.active ||
      !staff.staff_specialties.includes(specialty)
    ) {
      errors.push(
        field(
          slot + '.staffId',
          'Chọn nhân viên đang hoạt động có chuyên môn phù hợp.',
        ),
      );
    }
  }
  if (errors.length) throw invalid(errors);
}

export async function rescheduleBooking(
  { pool, config },
  user,
  bookingId,
  body,
) {
  if (!id(bookingId))
    throw invalid([
      field('bookingId', 'Must be a non-empty string without NUL characters.'),
    ]);
  const input = rescheduleInput(body, bookingId);
  return transaction(pool, async (client) => {
    const booking = await loadLockedBooking(client, bookingId);
    await assertNoPendingPayment(client, bookingId);
    assertManageable(booking, 'đổi lịch');
    if (booking.photography_started) {
      throw conflict(
        'INVALID_STATE_TRANSITION',
        'Không thể đổi lịch khi công việc Chụp ảnh đang làm hoặc đã hoàn thành.',
      );
    }
    if (booking.makeup_enabled !== Boolean(input.makeupSlot)) {
      throw invalid([
        field(
          'makeupSlot',
          booking.makeup_enabled
            ? 'Cần nhập lịch trang điểm.'
            : 'Booking này không có trang điểm.',
        ),
      ]);
    }
    let money;
    if (input.soLuongNguoi !== undefined) {
      if (booking.deposit_paid || booking.status !== 'Chờ cọc 30%') {
        throw conflict(
          'INVALID_STATE_TRANSITION',
          'Chỉ đổi số người khi booking đang chờ và chưa nhận cọc.',
        );
      }
      if (
        booking.service_type !== 'Kỷ yếu lớp' ||
        booking.price_unit !== 'per_person'
      ) {
        throw invalid([
          field('soLuongNguoi', 'Chỉ áp dụng cho gói Kỷ yếu lớp.'),
        ]);
      }
      money = priceBooking(booking.unit_price, input.soLuongNguoi);
    }

    // Owner and booking remain locked while we wait for the shared resource order.
    await lockResources(client, booking, input);
    const checked = await checkSchedule({ pool: client }, input);
    await assertScheduleStaff(client, input);
    if (checked.hasConflict) {
      const details = checked.conflicts.map((item) =>
        field(
          item.resourceType === 'staff' &&
            item.resourceId === input.makeupSlot?.staffId
            ? 'makeupSlot'
            : 'shootSlot',
          item.reason,
        ),
      );
      details[0].suggestedSlots = checked.suggestedSlots;
      throw conflict(
        'SCHEDULE_CONFLICT',
        checked.conflicts.map((item) => item.reason).join('. '),
        details,
      );
    }

    const now = config.appNow || new Date();
    await db.saveSchedule(client, bookingId, input, money, now);
    if (booking.status === 'Đã đặt lịch' || booking.deposit_paid) {
      await releaseReservations(client, bookingId);
      await disableReminders(client, bookingId);
      await confirmSchedule(
        client,
        await db.readBooking(client, bookingId),
        now,
      );
    }
    return full(client, await db.readBooking(client, bookingId), user);
  });
}

export async function cancelBooking({ pool, config }, bookingId, body) {
  if (!id(bookingId))
    throw invalid([
      field('bookingId', 'Must be a non-empty string without NUL characters.'),
    ]);
  const reason =
    typeof body?.cancelReason === 'string' ? body.cancelReason.trim() : '';
  if (!validText(body?.cancelReason, 300) || [...reason].length < 3) {
    throw invalid([
      field('cancelReason', 'Nhập lý do hủy từ 3 đến 300 ký tự.'),
    ]);
  }
  return transaction(pool, async (client) => {
    const booking = await loadLockedBooking(client, bookingId);
    await assertNoPendingPayment(client, bookingId);
    assertManageable(booking, 'hủy');
    if (booking.status === 'Đã đặt lịch') await lockResources(client, booking);
    const row = await db.saveCancellation(
      client,
      bookingId,
      reason,
      config.appNow || new Date(),
    );
    await releaseReservations(client, bookingId);
    await disableReminders(client, bookingId);
    return {
      booking: {
        id: row.id,
        bookingCode: row.id,
        status: row.status,
        cancelReason: row.cancel_reason,
        updatedAt: iso(row.updated_at),
      },
      conversationStatus: row.conversation_status,
    };
  });
}

export async function attachFinalDelivery({ pool, config }, bookingId, body) {
  if (!id(bookingId))
    throw invalid([
      field('bookingId', 'Must be a non-empty string without NUL characters.'),
    ]);
  if (!object(body))
    throw invalid([
      field('finalFileUrl', 'Provide a valid final delivery URL.'),
    ]);
  const { finalFileUrl, deliveryNote } = body;
  const errors = [];
  if (!validDeliveryUrl(finalFileUrl))
    errors.push(
      field(
        'finalFileUrl',
        'Nhập URL HTTP(S) hợp lệ hoặc đường dẫn file dưới /assets/deliveries/, tối đa 500 ký tự.',
      ),
    );
  if (
    deliveryNote !== undefined &&
    (typeof deliveryNote !== 'string' ||
      [...deliveryNote].length > 300 ||
      deliveryNote.includes('\0'))
  ) {
    errors.push(
      field('deliveryNote', 'Ghi chú phải là văn bản tối đa 300 ký tự.'),
    );
  }
  if (errors.length) throw invalid(errors);

  return transaction(pool, async (client) => {
    const booking = await loadLockedBooking(client, bookingId);
    if (
      booking.status !== 'Đã đặt lịch' ||
      !booking.remaining_paid ||
      !booking.editing_done
    ) {
      const reason =
        booking.status !== 'Đã đặt lịch'
          ? 'Booking phải ở trạng thái Đã đặt lịch.'
          : 'Công việc Chỉnh ảnh chưa ở trạng thái Hoàn thành hoặc khách chưa thanh toán đủ 70%.';
      throw conflict(
        'DELIVERY_LOCKED',
        'Cannot attach final delivery link until 70% balance is paid and retouching task is completed.',
        [field('finalFileUrl', reason)],
      );
    }
    const row = await db.saveFinalDelivery(
      client,
      bookingId,
      finalFileUrl,
      deliveryNote,
      config.appNow || new Date(),
    );
    return {
      booking: {
        id: row.id,
        bookingCode: row.id,
        status: row.status,
        finalFileUrl: row.final_file_url,
        deliveryNote: row.delivery_note,
        updatedAt: iso(row.updated_at),
      },
    };
  });
}

export async function confirmDelivery({ pool, config }, customer, bookingId) {
  if (!id(bookingId))
    throw invalid([
      field('bookingId', 'Must be a non-empty string without NUL characters.'),
    ]);
  return transaction(pool, async (client) => {
    const booking = await loadLockedBooking(client, bookingId, customer);
    if (
      booking.status !== 'Đã đặt lịch' ||
      !booking.remaining_paid ||
      !booking.final_file_url
    ) {
      throw conflict(
        'INVALID_STATE_TRANSITION',
        'Booking is not ready for delivery confirmation.',
      );
    }
    const now = config.appNow || new Date();
    const row = await db.completeBooking(client, bookingId, now);
    const conversationStatus = 'Hoàn thành';
    if (
      (await updateConversation(
        client,
        booking.conversation_id,
        conversationStatus,
        now,
      )) !== 1
    ) {
      throw new Error(
        'Delivery confirmation did not update the linked conversation.',
      );
    }
    return {
      booking: {
        id: row.id,
        bookingCode: row.id,
        status: row.status,
        finalFileUrl: row.final_file_url,
        completedAt: iso(row.completed_at),
      },
      conversationStatus,
    };
  });
}

export async function bookingDetail({ pool }, user, bookingId) {
  if (!id(bookingId))
    throw invalid([
      field('bookingId', 'Must be a non-empty string without NUL characters.'),
    ]);
  return transaction(
    pool,
    async (client) => {
      const row = await db.readBooking(client, bookingId);
      if (!row) throw missing('Booking was not found.');
      if (
        (user.role === 'Customer' && row.customer_id !== user.id) ||
        (user.role === 'Staff' &&
          ![
            row.makeup_staff_id,
            row.photographer_id,
            row.retoucher_id,
          ].includes(user.id))
      )
        throw new HttpError(
          403,
          'FORBIDDEN',
          'You do not own or have an assignment to this booking.',
        );
      const { booking } = await full(client, row, user);
      return {
        booking: {
          ...booking,
          photographyCompleted: row.photography_done,
          editingCompleted: row.editing_done,
          deliveryNote: row.delivery_note,
          ...(row.final_archive_key
            ? {
                finalArchive: {
                  filename: row.final_archive_name,
                  byteSize: Number(row.final_archive_size),
                  downloadUrl: row.final_file_url,
                },
              }
            : {}),
        },
      };
    },
    { readOnly: true },
  );
}
export async function bookingList({ pool }, user, params) {
  const errors = [];
  const values = {};
  for (const [name, allowed] of [
    ['status', statuses],
    ['paymentStage', stages],
  ]) {
    const all = params.getAll(name);
    if (
      all.length > 1 ||
      [...params.keys()].some((k) => k.startsWith(name + '[')) ||
      (all.length && !allowed.includes(all[0]))
    )
      errors.push(
        field(
          name,
          'Must be one scalar value from: ' + allowed.join(', ') + '.',
        ),
      );
    if (all.length) values[name] = all[0];
  }
  if (errors.length) throw invalid(errors);
  const rows = await db.readBookings(pool, user, values.status);
  return {
    bookings: rows
      .filter(
        (r) =>
          !values.paymentStage ||
          (values.paymentStage === 'unpaid_deposit'
            ? !r.deposit_paid
            : values.paymentStage === 'deposit_paid'
              ? r.deposit_paid && !r.remaining_paid
              : r.deposit_paid && r.remaining_paid),
      )
      .map((r) => serialize(r, { list: true })),
  };
}
