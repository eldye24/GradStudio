import { PENDING_PAYMENT_BLOCK } from './errors.mjs';
import { sendError } from './respond.mjs';
import { bookings, payments, reminders, settings, tasks } from './state.mjs';

export const awaitingDeposit = 'Chờ cọc 30%';
export const confirmed = 'Đã đặt lịch';
export const completed = 'Hoàn thành';
export const cancelled = 'Đã hủy';
export const paymentPending = 'Chờ thanh toán';
export const paymentPaid = 'Đã thanh toán';
export const paymentFailed = 'Thất bại';
export const depositHeld = 'schedule-taken-by-other-booking';

export function timestamp(ms = Date.now()) {
  return new Date(ms).toISOString();
}

export function findBooking(id) {
  return bookings.find(
    (booking) => booking.id === id || booking.bookingCode === id,
  );
}

export function bookingTasks(booking) {
  return tasks.filter(({ bookingId }) => bookingId === booking.id);
}

export function taskAssignee(booking, title) {
  const { makeupSlot, shootSlot, retoucherStaffId } = booking.schedule;
  if (title === 'Trang điểm') return makeupSlot?.staffId;
  if (title === 'Chụp ảnh') return shootSlot.staffId;
  if (title === 'Chỉnh ảnh') return retoucherStaffId;
}

export function isAssignedStaff(booking, userId) {
  return ['Trang điểm', 'Chụp ảnh', 'Chỉnh ảnh'].some(
    (title) => taskAssignee(booking, title) === userId,
  );
}

export function taskStatus(booking, title) {
  return bookingTasks(booking).find(({ taskTitle }) => taskTitle === title)
    ?.status;
}

export function paymentSummary(booking) {
  const photographed = taskStatus(booking, 'Chụp ảnh') === completed;
  const selected = booking.selectedPhotoIds.length > 0;
  let remainingPaymentLockReason = null;
  if (!photographed && !selected) {
    remainingPaymentLockReason =
      'Công việc Chụp ảnh chưa Hoàn thành và khách chưa lưu danh sách ảnh chọn.';
  } else if (!photographed) {
    remainingPaymentLockReason = 'Công việc Chụp ảnh chưa Hoàn thành.';
  } else if (!selected) {
    remainingPaymentLockReason = 'Khách chưa lưu danh sách ảnh chọn.';
  }
  return {
    ...booking.paymentSummary,
    remainingPaymentLocked: remainingPaymentLockReason !== null,
    remainingPaymentLockReason,
  };
}

export function isPaymentExpired(session, now = Date.now()) {
  return (
    session.status === paymentPending && now >= Date.parse(session.expiresAt)
  );
}

export function activePayment(booking, now = Date.now()) {
  return payments.find(
    (session) =>
      session.bookingId === booking.id &&
      session.status === paymentPending &&
      !isPaymentExpired(session, now),
  );
}

export function sendPendingPaymentBlock(res, req, session) {
  const { bookingId, sessionId, expiresAt } = session;
  return sendError(
    res,
    req,
    PENDING_PAYMENT_BLOCK,
    `Booking ${bookingId} đang có giao dịch thanh toán còn hiệu lực đến ${expiresAt}.`,
    [
      {
        field: 'bookingId',
        message: `Giao dịch thanh toán ${sessionId} hết hạn lúc ${expiresAt}.`,
      },
    ],
  );
}

export function syncTaskLocks(booking) {
  for (const task of bookingTasks(booking)) {
    const editing = task.taskTitle === 'Chỉnh ảnh';
    let lockReason = null;
    if (booking.status === cancelled) lockReason = 'Booking đã hủy';
    else if (editing && booking.finalFileUrl)
      lockReason = 'Booking đã có liên kết giao ảnh.';
    else if (
      editing &&
      (!booking.paymentSummary.remainingPaid ||
        !booking.selectedPhotoIds.length)
    ) {
      lockReason = 'Khách chưa chọn ảnh và thanh toán 70% còn lại.';
    } else if (!editing && booking.paymentSummary.remainingPaid) {
      lockReason = `Công việc ${task.taskTitle} đã bị khóa sau khi khách thanh toán đủ 70%.`;
    }
    Object.assign(task, {
      isLocked: lockReason !== null,
      lockReason,
      isBookingCancelled: booking.status === cancelled,
      statusNote:
        booking.status === cancelled ? 'Booking đã hủy' : task.statusNote,
    });
  }
}

export function cancelUnsentReminders(booking) {
  for (const reminder of reminders) {
    if (
      reminder.bookingId === booking.id &&
      reminder.emailStatus === 'Chưa gửi'
    )
      reminder.emailStatus = cancelled;
  }
}

function scheduleReminder(booking) {
  const {
    id: bookingId,
    bookingCode,
    packageName,
    customerEmail: recipientEmail,
  } = booking;
  const { shootDate, makeupSlot, shootSlot } = booking.schedule;
  const { reminderHoursBefore } = settings;
  const anchorTime = makeupSlot?.startTime ?? shootSlot.startTime;
  const scheduledSendAt = timestamp(
    Date.parse(`${shootDate}T${anchorTime}:00+07:00`) -
      reminderHoursBefore * 60 * 60 * 1000,
  ).replace('.000Z', 'Z');
  const displayDate = shootDate.split('-').reverse().join('/');
  const staffNames = [makeupSlot?.staffName, shootSlot.staffName].filter(
    Boolean,
  );
  const roomName = shootSlot.roomName;
  const makeup = makeupSlot ? `Make-up: ${makeupSlot.staffName}, ` : '';
  const number =
    reminders.filter((reminder) => reminder.bookingId === bookingId).length + 1;
  reminders.push({
    id: `rem_${bookingCode.slice(3)}_${number}`,
    bookingId,
    bookingCode,
    packageName,
    recipientEmail,
    shootDate,
    anchorTime,
    channels: ['account', 'email'],
    staffNames,
    roomName,
    reminderHoursBefore,
    scheduledSendAt,
    emailStatus: 'Chưa gửi',
    sentAt: null,
    subject: `[GradStudio] Nhắc lịch chụp ${bookingCode} ngày ${displayDate} lúc ${anchorTime}`,
    content: `Nhắc lịch hẹn mã ${bookingCode} vào ngày ${displayDate} bắt đầu lúc ${anchorTime} (${makeup}Chụp: ${shootSlot.staffName} tại ${roomName}).`,
  });
}

export function confirmBookingSchedule(booking) {
  booking.status = confirmed;
  booking.paymentSummary.depositHeldReason = null;

  const {
    id: bookingId,
    bookingCode,
    customerName,
    packageName,
    serviceType,
  } = booking;
  const { shootDate: date, makeupSlot, shootSlot } = booking.schedule;
  const shootDescription =
    serviceType === 'Tốt nghiệp cá nhân' && booking.durationMinutes % 60 === 0
      ? `Chụp ảnh tốt nghiệp cá nhân (${booking.durationMinutes / 60} giờ, chọn ${booking.editedPhotoLimit} ảnh chỉnh sửa)`
      : `Chụp ảnh theo ${packageName}.`;
  const assignments = [
    ['shoot', 'Chụp ảnh', shootSlot, 'photography', shootDescription],
    ['edit', 'Chỉnh ảnh', null, 'retouching', 'Chỉnh sửa ảnh khách đã chọn.'],
  ];
  if (makeupSlot) {
    assignments.unshift([
      'makeup',
      'Trang điểm',
      makeupSlot,
      'makeup',
      'Trang điểm trước buổi chụp.',
    ]);
  }
  const existing = bookingTasks(booking);
  for (const [suffix, taskTitle, slot, taskType, description] of assignments) {
    const task = existing.find((item) => item.taskTitle === taskTitle);
    const staffId = taskAssignee(booking, taskTitle);
    const timing = {
      date: slot ? date : null,
      startTime: slot?.startTime ?? null,
      endTime: slot?.endTime ?? null,
      location: slot?.roomName ?? null,
    };
    if (task) Object.assign(task, timing, { staffId });
    else
      tasks.push({
        id: `task_${bookingCode.slice(3)}_${suffix}`,
        bookingId,
        bookingCode,
        customerName,
        packageName,
        serviceType,
        staffId,
        taskType,
        taskTitle,
        taskDescription: description,
        ...timing,
        status: 'Chưa bắt đầu',
        statusNote: null,
      });
  }
  syncTaskLocks(booking);
  cancelUnsentReminders(booking);
  scheduleReminder(booking);
}
