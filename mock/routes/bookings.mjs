import { isActiveUser, readUsers, requireAuth } from '../lib/auth.mjs';
import {
  activePayment,
  awaitingDeposit,
  cancelled,
  cancelUnsentReminders,
  completed,
  confirmBookingSchedule,
  confirmed,
  findBooking,
  isAssignedStaff,
  paymentSummary,
  sendPendingPaymentBlock,
  syncTaskLocks,
  taskStatus,
  timestamp,
} from '../lib/booking.mjs';
import {
  BOOKING_ALREADY_EXISTS,
  DELIVERY_LOCKED,
  FORBIDDEN,
  INVALID_STATE_TRANSITION,
  NOT_FOUND,
  PHOTO_LIMIT_EXCEEDED,
  PHOTO_SELECTION_EMPTY,
  PHOTO_SELECTION_LOCKED,
  PROPOSAL_NOT_ACCEPTED,
  VALIDATION_ERROR,
} from '../lib/errors.mjs';
import { isObject, readBody, readPathId } from '../lib/input.mjs';
import { sendError, sendJson } from '../lib/respond.mjs';
import {
  checkScheduleConflict,
  scheduleConflictError,
  validateSchedule,
} from '../lib/schedule.mjs';
import { bookings, conversations, proposals } from '../lib/state.mjs';
import { findPackage } from './catalog.mjs';

const adminOnly = requireAuth(['Admin']);
const customerOnly = requireAuth(['Customer']);
const customerOrAdmin = requireAuth(['Customer', 'Admin']);
const bookingReaders = requireAuth(['Customer', 'Admin', 'Staff']);
const mutableStatuses = [awaitingDeposit, confirmed];
const bookingStatuses = [...mutableStatuses, completed, cancelled];
const paymentStages = ['unpaid_deposit', 'deposit_paid', 'fully_paid'];
const yearbook = 'Kỷ yếu lớp';

function withBooking(authenticate, handler) {
  return (req, res) =>
    authenticate(req, res, () => {
      const id = readPathId(req.params.bookingId);
      const booking = findBooking(id);
      if (!booking)
        return sendError(
          res,
          req,
          NOT_FOUND,
          "Booking '" + id + "' was not found.",
        );
      const { role, id: userId } = req.user;
      if (
        (role === 'Customer' && booking.customerId !== userId) ||
        (role === 'Staff' && !isAssignedStaff(booking, userId))
      ) {
        return sendError(
          res,
          req,
          FORBIDDEN,
          'You do not have access to this booking.',
        );
      }
      return handler(req, res, booking);
    });
}

function bookingView(booking) {
  const { notes, rescheduleReason, ...view } = booking;
  return { ...view, paymentSummary: paymentSummary(booking) };
}

function pricing(pkg, headcount) {
  const totalAmount = pkg.price * (headcount ?? 1);
  const depositAmount = Math.round(totalAmount * 0.3);
  return {
    totalAmount,
    depositPercent: 30,
    depositAmount,
    remainingAmount: totalAmount - depositAmount,
  };
}

function validHeadcount(count) {
  return Number.isInteger(count) && count >= 1 && count <= 1000;
}

function headcountDetail() {
  return {
    field: 'soLuongNguoi',
    message: 'soLuongNguoi must be an integer between 1 and 1000.',
  };
}

function validateNote(details, field, value, limit) {
  if (
    value !== undefined &&
    (typeof value !== 'string' || value.length > limit)
  ) {
    details.push({
      field,
      message: field + ' must be a string of at most ' + limit + ' characters.',
    });
  }
}

function nextBookingCode(conversationId) {
  const number = /^conv_(\d+)$/.exec(conversationId)?.[1];
  if (number && !findBooking('GS-' + number)) return 'GS-' + number;
  let fallback = 1028;
  while (
    findBooking('GS-' + fallback) ||
    conversations.some(({ id }) => id === 'conv_' + fallback)
  )
    fallback++;
  return 'GS-' + fallback;
}

async function createBooking(req, res) {
  const payload = await readBody(req);
  const {
    conversationId,
    proposalId,
    packageId,
    staffAssignments,
    notes,
    soLuongNguoi = null,
  } = payload;
  const details = [];
  for (const field of ['conversationId', 'proposalId', 'packageId']) {
    if (typeof payload[field] !== 'string' || !payload[field].trim()) {
      details.push({ field, message: field + ' is required.' });
    }
  }
  validateNote(details, 'notes', notes, 500);
  if (details.length)
    return sendError(
      res,
      req,
      VALIDATION_ERROR,
      'Invalid booking payload.',
      details,
    );

  const users = await readUsers();
  const conversation = conversations.find(({ id }) => id === conversationId);
  if (!conversation)
    return sendError(
      res,
      req,
      NOT_FOUND,
      "Conversation '" + conversationId + "' was not found.",
    );
  if (
    conversation.bookingId ||
    bookings.some((booking) => booking.conversationId === conversationId)
  ) {
    return sendError(
      res,
      req,
      BOOKING_ALREADY_EXISTS,
      'Hội thoại đã có booking.',
    );
  }
  const proposal = proposals.find(
    (item) => item.id === proposalId && item.conversationId === conversationId,
  );
  if (!proposal)
    return sendError(
      res,
      req,
      NOT_FOUND,
      "Proposal '" + proposalId + "' was not found.",
    );
  const latest = proposals.findLast(
    (item) => item.conversationId === conversationId,
  );
  if (
    proposal.status !== 'accepted' ||
    proposal !== latest ||
    conversation.status !== 'Đã chốt lịch'
  ) {
    return sendError(
      res,
      req,
      PROPOSAL_NOT_ACCEPTED,
      'Cannot create booking until the customer accepts the active schedule proposal in chat.',
      [
        {
          field: 'proposalId',
          message:
            "Proposal '" +
            proposalId +
            "' must be the active accepted proposal.",
        },
      ],
    );
  }
  const pkg = findPackage(packageId);
  if (!pkg)
    return sendError(
      res,
      req,
      NOT_FOUND,
      "Package '" + packageId + "' was not found.",
    );
  if (pkg.serviceType === yearbook && !validHeadcount(soLuongNguoi))
    details.push(headcountDetail());
  if (pkg.serviceType !== yearbook && soLuongNguoi !== null) {
    details.push({
      field: 'soLuongNguoi',
      message:
        'soLuongNguoi must be omitted or null for a fixed-price package.',
    });
  }

  const { inquiry, customerId, customerName, customerEmail } = conversation;
  const extras =
    payload.extras === undefined
      ? {
          makeup: inquiry
            ? inquiry.extras.includes('makeup')
            : Boolean(proposal.makeupSlot),
          costume: inquiry?.extras.includes('costume') ?? false,
        }
      : payload.extras;
  const validExtras =
    isObject(extras) &&
    typeof extras.makeup === 'boolean' &&
    typeof extras.costume === 'boolean';
  const needsMakeup = pkg.makeupIncluded || extras?.makeup === true;
  if (!validExtras)
    details.push({
      field: 'extras',
      message: 'extras must contain boolean makeup and costume values.',
    });
  else if (needsMakeup !== Boolean(proposal.makeupSlot)) {
    details.push({
      field: 'extras.makeup',
      message: 'Make-up requirements must match the accepted proposal.',
    });
  }

  const { makeupStaffId, photographerStaffId, retoucherStaffId } = isObject(
    staffAssignments,
  )
    ? staffAssignments
    : {};
  if (!isObject(staffAssignments)) {
    details.push({
      field: 'staffAssignments',
      message: 'staffAssignments is required.',
    });
  } else {
    if (
      makeupStaffId !== null &&
      (typeof makeupStaffId !== 'string' || !makeupStaffId.trim())
    ) {
      details.push({
        field: 'staffAssignments.makeupStaffId',
        message: 'Provide a make-up staff ID or null.',
      });
    }
    for (const field of ['photographerStaffId', 'retoucherStaffId']) {
      if (
        typeof staffAssignments[field] !== 'string' ||
        !staffAssignments[field].trim()
      ) {
        details.push({
          field: 'staffAssignments.' + field,
          message: field + ' is required.',
        });
      }
    }
  }
  if (details.length)
    return sendError(
      res,
      req,
      VALIDATION_ERROR,
      'Invalid booking payload.',
      details,
    );
  const staff = users.filter(
    (user) => user.role === 'Staff' && isActiveUser(user),
  );
  for (const staffId of [
    makeupStaffId,
    photographerStaffId,
    retoucherStaffId,
  ]) {
    if (staffId !== null && !staff.some(({ id }) => id === staffId)) {
      return sendError(
        res,
        req,
        NOT_FOUND,
        "Staff '" + staffId + "' was not found.",
      );
    }
  }
  if (makeupStaffId !== (proposal.makeupSlot?.staffId ?? null)) {
    details.push({
      field: 'staffAssignments.makeupStaffId',
      message: 'Make-up assignment must match the accepted proposal.',
    });
  }
  if (photographerStaffId !== proposal.shootSlot.staffId) {
    details.push({
      field: 'staffAssignments.photographerStaffId',
      message: 'Photography assignment must match the accepted proposal.',
    });
  }
  const { shootDate } = proposal;
  const { slots, error } = validateSchedule(proposal, {
    dateField: 'shootDate',
    details,
  });
  if (error)
    return sendError(res, req, error.code, error.message, error.details);
  const conflicts = checkScheduleConflict(shootDate, slots);
  if (conflicts.conflicts.length) {
    const conflict = scheduleConflictError(conflicts);
    return sendError(
      res,
      req,
      conflict.code,
      conflict.message,
      conflict.details,
    );
  }

  const id = nextBookingCode(conversationId);
  const createdAt = timestamp();
  const booking = {
    id,
    bookingCode: id,
    conversationId,
    proposalId,
    customerId,
    customerName,
    customerEmail,
    packageId,
    packageName: pkg.name,
    serviceType: pkg.serviceType,
    durationMinutes: pkg.durationMinutes,
    editedPhotoLimit: pkg.editedPhotoLimit,
    soLuongNguoi,
    extras: { makeup: needsMakeup, costume: extras.costume },
    status: awaitingDeposit,
    paymentSummary: {
      ...pricing(pkg, soLuongNguoi),
      depositPaid: false,
      remainingPaid: false,
      depositHeldReason: null,
      lastPaymentError: null,
    },
    schedule: {
      shootDate,
      ...slots,
      retoucherStaffId,
      retoucherStaffName: staff.find(({ id }) => id === retoucherStaffId)
        .fullName,
    },
    originalRequest: inquiry
      ? {
          date: inquiry.preferredDate,
          startTime: inquiry.preferredStartTime,
          changeReason: proposal.changeReason ?? null,
        }
      : null,
    notes,
    previewPhotos: [],
    selectedPhotoIds: [],
    finalFileUrl: null,
    createdAt,
    updatedAt: createdAt,
  };
  bookings.push(booking);
  Object.assign(conversation, { bookingId: id, updatedAt: createdAt });
  return sendJson(res, 201, { booking: bookingView(booking) }, req);
}

function listBookings(req, res) {
  const status = req.searchParams.get('status');
  const stage = req.searchParams.get('paymentStage');
  const details = [];
  if (status !== null && !bookingStatuses.includes(status)) {
    details.push({ field: 'status', message: 'Invalid booking status.' });
  }
  if (stage !== null && !paymentStages.includes(stage)) {
    details.push({ field: 'paymentStage', message: 'Invalid payment stage.' });
  }
  if (details.length)
    return sendError(
      res,
      req,
      VALIDATION_ERROR,
      'Invalid booking filters.',
      details,
    );
  const results = bookings
    .filter(
      (booking) =>
        req.user.role === 'Admin' || req.user.id === booking.customerId,
    )
    .filter((booking) => status === null || booking.status === status)
    .filter(
      ({ paymentSummary: { remainingPaid, depositPaid } }) =>
        stage === null ||
        stage ===
          (remainingPaid
            ? 'fully_paid'
            : depositPaid
              ? 'deposit_paid'
              : 'unpaid_deposit'),
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((booking) => {
      const {
        id,
        bookingCode,
        customerName,
        customerEmail,
        packageName,
        serviceType,
        soLuongNguoi,
        extras,
        status,
      } = booking;
      const { shootDate, makeupSlot, shootSlot } = booking.schedule;
      return {
        id,
        bookingCode,
        customerName,
        customerEmail,
        packageName,
        serviceType,
        soLuongNguoi,
        extras,
        status,
        paymentSummary: paymentSummary(booking),
        schedule: { shootDate, makeupSlot, shootSlot },
      };
    });
  return sendJson(res, 200, { bookings: results }, req);
}

function getBooking(req, res, booking) {
  const photographyCompleted = taskStatus(booking, 'Chụp ảnh') === completed;
  const editingCompleted = taskStatus(booking, 'Chỉnh ảnh') === completed;
  return sendJson(
    res,
    200,
    {
      booking: {
        ...bookingView(booking),
        photographyCompleted,
        editingCompleted,
      },
    },
    req,
  );
}

async function reschedule(req, res, booking) {
  const { shootDate, makeupSlot, shootSlot, soLuongNguoi, reason } =
    await readBody(req);
  if (
    !mutableStatuses.includes(booking.status) ||
    ['Đang làm', completed].includes(taskStatus(booking, 'Chụp ảnh'))
  ) {
    return sendError(
      res,
      req,
      INVALID_STATE_TRANSITION,
      'Booking cannot be rescheduled in its current state.',
    );
  }
  const pending = activePayment(booking);
  if (pending) return sendPendingPaymentBlock(res, req, pending);
  if (
    soLuongNguoi !== undefined &&
    (booking.status !== awaitingDeposit || booking.paymentSummary.depositPaid)
  ) {
    return sendError(
      res,
      req,
      INVALID_STATE_TRANSITION,
      'Headcount can only change before the deposit is paid.',
    );
  }
  const details = [];
  validateNote(details, 'reason', reason, 300);
  if (soLuongNguoi !== undefined) {
    if (booking.serviceType !== yearbook)
      details.push({
        field: 'soLuongNguoi',
        message: 'Headcount applies only to Kỷ yếu lớp.',
      });
    else if (!validHeadcount(soLuongNguoi)) details.push(headcountDetail());
  }
  if (booking.extras.makeup !== (makeupSlot != null)) {
    details.push({
      field: 'makeupSlot',
      message: booking.extras.makeup
        ? 'A make-up slot is required.'
        : 'Omit the make-up slot.',
    });
  }
  const { slots, error } = validateSchedule(
    { shootDate, makeupSlot, shootSlot },
    { dateField: 'shootDate', details },
  );
  if (error)
    return sendError(res, req, error.code, error.message, error.details);
  const conflicts = checkScheduleConflict(shootDate, slots, booking.id);
  if (conflicts.conflicts.length) {
    const conflict = scheduleConflictError(conflicts);
    return sendError(
      res,
      req,
      conflict.code,
      conflict.message,
      conflict.details,
    );
  }

  const scheduleChanged =
    shootDate !== booking.schedule.shootDate ||
    ['makeupSlot', 'shootSlot'].some((field) => {
      const before = booking.schedule[field];
      const after = slots[field];
      return ['startTime', 'endTime', 'staffId', 'roomId'].some(
        (key) => before?.[key] !== after?.[key],
      );
    });
  Object.assign(booking.schedule, { shootDate, ...slots });
  if (soLuongNguoi !== undefined) {
    booking.soLuongNguoi = soLuongNguoi;
    Object.assign(
      booking.paymentSummary,
      pricing(findPackage(booking.packageId), soLuongNguoi),
    );
  }
  if (
    booking.paymentSummary.depositPaid &&
    (scheduleChanged || booking.status === awaitingDeposit)
  ) {
    confirmBookingSchedule(booking);
  }
  if (reason !== undefined) booking.rescheduleReason = reason;
  booking.updatedAt = timestamp();
  const { id, bookingCode, status, schedule, updatedAt } = booking;
  return sendJson(
    res,
    200,
    {
      booking: {
        id,
        bookingCode,
        status,
        soLuongNguoi: booking.soLuongNguoi,
        paymentSummary: paymentSummary(booking),
        schedule: {
          shootDate: schedule.shootDate,
          makeupSlot: schedule.makeupSlot,
          shootSlot: schedule.shootSlot,
        },
        updatedAt,
      },
    },
    req,
  );
}

async function cancelBooking(req, res, booking) {
  const payload = await readBody(req);
  if (!mutableStatuses.includes(booking.status)) {
    return sendError(
      res,
      req,
      INVALID_STATE_TRANSITION,
      'Booking cannot be cancelled in its current state.',
    );
  }
  const pending = activePayment(booking);
  if (pending) return sendPendingPaymentBlock(res, req, pending);
  const cancelReason =
    typeof payload.cancelReason === 'string' ? payload.cancelReason.trim() : '';
  if (cancelReason.length < 3 || cancelReason.length > 300) {
    return sendError(
      res,
      req,
      VALIDATION_ERROR,
      'Invalid cancellation reason.',
      [
        {
          field: 'cancelReason',
          message: 'cancelReason must be between 3 and 300 characters.',
        },
      ],
    );
  }
  Object.assign(booking, {
    status: cancelled,
    cancelReason,
    updatedAt: timestamp(),
  });
  cancelUnsentReminders(booking);
  syncTaskLocks(booking);
  const { id, bookingCode, status, updatedAt } = booking;
  const conversation = conversations.find(
    (item) => item.id === booking.conversationId,
  );
  return sendJson(
    res,
    200,
    {
      booking: { id, bookingCode, status, cancelReason, updatedAt },
      conversationStatus: conversation.status,
    },
    req,
  );
}

async function selectPhotos(req, res, booking) {
  const { selectedPhotoIds } = await readBody(req);
  const { bookingCode: bookingId, editedPhotoLimit } = booking;
  if (booking.paymentSummary.remainingPaid) {
    return sendError(
      res,
      req,
      PHOTO_SELECTION_LOCKED,
      'Selected photos are locked after the remaining 70% payment is completed.',
      [
        {
          field: 'selectedPhotoIds',
          message:
            'Booking ' + bookingId + ' has already completed final payment.',
        },
      ],
    );
  }
  if (!Array.isArray(selectedPhotoIds)) {
    return sendError(res, req, VALIDATION_ERROR, 'Invalid photo selection.', [
      {
        field: 'selectedPhotoIds',
        message: 'selectedPhotoIds must be an array.',
      },
    ]);
  }
  const selectedCount = selectedPhotoIds.length;
  const countDetails = [
    {
      field: 'selectedPhotoIds',
      message:
        'selectedPhotoIds must contain between 1 and ' +
        editedPhotoLimit +
        ' items.',
    },
  ];
  if (!selectedCount)
    return sendError(
      res,
      req,
      PHOTO_SELECTION_EMPTY,
      'Customer must select at least 1 photo for retouching.',
      countDetails,
    );
  if (selectedCount > editedPhotoLimit)
    return sendError(
      res,
      req,
      PHOTO_LIMIT_EXCEEDED,
      'Too many photos selected.',
      countDetails,
    );
  const previewIds = new Set(booking.previewPhotos.map(({ id }) => id));
  const seen = new Set();
  const details = [];
  for (const [index, id] of selectedPhotoIds.entries()) {
    const field = 'selectedPhotoIds[' + index + ']';
    if (!previewIds.has(id))
      details.push({
        field,
        message: 'Expected a preview ID from this booking.',
      });
    else if (seen.has(id))
      details.push({ field, message: 'Preview IDs must be unique.' });
    seen.add(id);
  }
  if (details.length)
    return sendError(
      res,
      req,
      VALIDATION_ERROR,
      'Invalid photo selection.',
      details,
    );
  if (
    booking.status !== confirmed ||
    taskStatus(booking, 'Chụp ảnh') !== completed
  ) {
    return sendError(
      res,
      req,
      INVALID_STATE_TRANSITION,
      'Photography must be complete before selecting photos.',
    );
  }
  const updatedAt = timestamp();
  Object.assign(booking, { selectedPhotoIds, updatedAt });
  const { remainingPaymentLocked, remainingPaymentLockReason } =
    paymentSummary(booking);
  return sendJson(
    res,
    200,
    {
      bookingId,
      selectedCount,
      editedPhotoLimit,
      selectedPhotoIds,
      remainingPaymentLocked,
      remainingPaymentLockReason,
      updatedAt,
    },
    req,
  );
}

function validFinalUrl(value) {
  if (typeof value !== 'string' || value.length > 500 || /[\s\\]/u.test(value))
    return false;
  const local = value.startsWith('/assets/deliveries/');
  if (!local && !/^https?:\/\/[^/]/i.test(value)) return false;
  try {
    const rawPath = value
      .replace(/^https?:\/\/[^/?#]*/i, '')
      .split(/[?#]/, 1)[0];
    const decodedPath = decodeURIComponent(rawPath);
    if (
      decodedPath.split('/').some((part) => part === '..' || part === '.') ||
      decodedPath.includes('\\')
    )
      return false;
    const url = new URL(value, 'http://localhost');
    return (
      !url.username &&
      !url.password &&
      (!local ||
        (url.pathname.startsWith('/assets/deliveries/') &&
          url.pathname !== '/assets/deliveries/'))
    );
  } catch {
    return false;
  }
}

async function attachDelivery(req, res, booking) {
  const { finalFileUrl, deliveryNote } = await readBody(req);
  const details = [];
  validateNote(details, 'deliveryNote', deliveryNote, 300);
  if (!validFinalUrl(finalFileUrl)) {
    details.push({
      field: 'finalFileUrl',
      message: 'Provide an HTTP(S) URL or a file under /assets/deliveries/.',
    });
  }
  if (details.length)
    return sendError(
      res,
      req,
      VALIDATION_ERROR,
      'Invalid delivery payload.',
      details,
    );
  if (
    booking.status !== confirmed ||
    !booking.paymentSummary.remainingPaid ||
    taskStatus(booking, 'Chỉnh ảnh') !== completed
  ) {
    return sendError(
      res,
      req,
      DELIVERY_LOCKED,
      'Cannot attach final delivery link until 70% balance is paid and retouching task is completed.',
      [
        {
          field: 'finalFileUrl',
          message:
            'Công việc Chỉnh ảnh chưa ở trạng thái Hoàn thành hoặc khách chưa thanh toán đủ 70%.',
        },
      ],
    );
  }
  const updatedAt = timestamp();
  Object.assign(booking, { finalFileUrl, updatedAt });
  if (deliveryNote !== undefined) booking.deliveryNote = deliveryNote;
  syncTaskLocks(booking);
  const { id, bookingCode, status } = booking;
  return sendJson(
    res,
    200,
    {
      booking: {
        id,
        bookingCode,
        status,
        finalFileUrl,
        deliveryNote: booking.deliveryNote,
        updatedAt,
      },
    },
    req,
  );
}

function confirmDelivery(req, res, booking) {
  if (
    booking.status !== confirmed ||
    !booking.paymentSummary.remainingPaid ||
    !booking.finalFileUrl
  ) {
    return sendError(
      res,
      req,
      INVALID_STATE_TRANSITION,
      'Booking is not ready for delivery confirmation.',
    );
  }
  const completedAt = timestamp();
  Object.assign(booking, {
    status: completed,
    completedAt,
    updatedAt: completedAt,
  });
  const conversation = conversations.find(
    (item) => item.id === booking.conversationId,
  );
  Object.assign(conversation, { status: completed, updatedAt: completedAt });
  const { id, bookingCode, status, finalFileUrl } = booking;
  return sendJson(
    res,
    200,
    {
      booking: { id, bookingCode, status, finalFileUrl, completedAt },
      conversationStatus: completed,
    },
    req,
  );
}

const path = '/api/bookings';
const detailPath = path + '/{bookingId}';
export default [
  {
    method: 'POST',
    path,
    handler: (req, res) => adminOnly(req, res, () => createBooking(req, res)),
  },
  {
    method: 'GET',
    path,
    handler: (req, res) =>
      customerOrAdmin(req, res, () => listBookings(req, res)),
  },
  {
    method: 'GET',
    path: detailPath,
    handler: withBooking(bookingReaders, getBooking),
  },
  {
    method: 'PATCH',
    path: detailPath,
    handler: withBooking(adminOnly, reschedule),
  },
  {
    method: 'POST',
    path: detailPath + '/cancel',
    handler: withBooking(adminOnly, cancelBooking),
  },
  {
    method: 'PUT',
    path: detailPath + '/selected-photos',
    handler: withBooking(customerOnly, selectPhotos),
  },
  {
    method: 'PATCH',
    path: detailPath + '/final-delivery',
    handler: withBooking(adminOnly, attachDelivery),
  },
  {
    method: 'POST',
    path: detailPath + '/confirm-delivery',
    handler: withBooking(customerOnly, confirmDelivery),
  },
];
