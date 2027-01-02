import { LoadState } from './AdminChatField.jsx';
import { BookingStatus } from '../customer/CustomerBookingUi.jsx';

export function BookingResourceState({ resource, label }) {
  const status = resource.loading
    ? 'loading'
    : resource.error
      ? 'error'
      : 'ready';
  return (
    <LoadState resource={{ status, retry: resource.retry }} label={label} />
  );
}

export function BookingStatuses({ booking }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <BookingStatus status={booking.status} />
      <BookingPaymentStatus booking={booking} />
    </div>
  );
}

export function BookingPaymentStatus({ booking }) {
  const { remainingPaid, depositPaid } = booking.paymentSummary;
  const paymentStatus = remainingPaid
    ? 'Đã thanh toán đủ'
    : depositPaid
      ? 'Đã cọc'
      : 'Chưa cọc';

  return (
    <span className="rounded-full bg-slate-100 px-3 py-1 text-sm font-semibold text-slate-800">
      {paymentStatus}
    </span>
  );
}
