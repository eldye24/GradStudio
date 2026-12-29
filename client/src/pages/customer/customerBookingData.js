export { useApiResource as useBookingResource } from '../../api/useApiResource.js';

export const awaitingDeposit = 'Chờ cọc 30%';
export const g7BookingStatuses = new Set([
  awaitingDeposit,
  'Đã đặt lịch',
  'Hoàn thành',
]);
export const pendingPayment = 'Chờ thanh toán';

export const bookingPath = (id) => '/my-bookings/' + encodeURIComponent(id);
export const galleryPath = (id) => '/gallery/' + encodeURIComponent(id);

const shootDateFormat = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'full',
  timeZone: 'UTC',
});
const reminderTimeFormat = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'short',
  timeStyle: 'short',
  timeZone: 'Asia/Ho_Chi_Minh',
});

export const formatShootDate = (date) => shootDateFormat.format(new Date(date));
export const formatReminderTime = (time) =>
  reminderTimeFormat.format(new Date(time));
export const formatAmount = (amount, currency = 'VND') =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency }).format(
    amount,
  );
