import { Link, useLocation, useParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import BookingCheckout from './BookingCheckout.jsx';
import {
  BookingDataError,
  BookingField,
  BookingStatus,
} from './CustomerBookingUi.jsx';
import {
  awaitingDeposit,
  formatAmount,
  formatReminderTime,
  formatShootDate,
  galleryPath,
  useBookingResource,
} from './customerBookingData.js';

const reminderChannels = { account: 'Trong tài khoản', email: 'Email' };

function BookingReminders({ bookingId }) {
  const query = new URLSearchParams({ bookingId });
  const { data, loading, error, retry } = useBookingResource(
    '/api/reminders?' + query,
  );

  return (
    <section
      className="booking-card grid gap-4"
      aria-labelledby="booking-reminders"
    >
      <h2 id="booking-reminders">Nhắc lịch</h2>
      {loading && <p role="status">Đang tải nhắc lịch…</p>}
      {error && (
        <BookingDataError message="Không thể tải nhắc lịch." onRetry={retry} />
      )}
      {data?.reminders.length === 0 && <p>Chưa có nhắc lịch nào.</p>}
      {data?.reminders.length > 0 && (
        <ul className="m-0 grid list-none gap-3 p-0">
          {data.reminders.map((reminder) => (
            <li key={reminder.id} className="rounded-xl bg-slate-50 p-4">
              <p className="font-semibold">
                {reminder.isCurrent
                  ? 'Lịch hiện hành'
                  : 'Lịch sử — lịch cũ đã ngừng hiệu lực'}
              </p>
              <details className="reminder-details">
                <summary>Nội dung nhắc lịch</summary>
                <p>{reminder.subject}</p>
                <p>{reminder.content}</p>
              </details>
              <dl className="m-0 grid gap-2">
                <BookingField label="Dự kiến gửi">
                  <time dateTime={reminder.scheduledSendAt}>
                    {formatReminderTime(reminder.scheduledSendAt)}
                  </time>
                </BookingField>
                {reminder.sentAt && (
                  <BookingField label="Đã gửi lúc">
                    <time dateTime={reminder.sentAt}>
                      {formatReminderTime(reminder.sentAt)}
                    </time>
                  </BookingField>
                )}
                <BookingField label="Kênh gửi">
                  {reminder.channels
                    .map((channel) => reminderChannels[channel] ?? channel)
                    .join(' · ')}
                </BookingField>
                <BookingField label="Trạng thái email">
                  {reminder.emailStatus}
                </BookingField>
              </dl>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function BookingDetails({ booking }) {
  const { schedule, paymentSummary: payment } = booking;
  const slots = [
    { label: 'Trang điểm', slot: schedule.makeupSlot },
    { label: 'Chụp ảnh', slot: schedule.shootSlot },
  ];

  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-[3fr_2fr]">
      <section
        className="booking-card booking-schedule grid content-start gap-4"
        aria-labelledby="booking-schedule"
      >
        <h2 id="booking-schedule">Lịch đã thống nhất</h2>
        <p className="font-semibold text-indigo-800">
          <time dateTime={schedule.shootDate}>
            {formatShootDate(schedule.shootDate)}
          </time>
        </p>
        <ol className="m-0 grid list-none gap-3 p-0">
          {slots
            .filter(({ slot }) => slot)
            .map(({ label, slot }) => (
              <li
                className="rounded-lg border-0 border-l-4 border-solid border-indigo-400 bg-indigo-50 p-3"
                key={label}
              >
                <p className="font-semibold">{label}</p>
                <p>
                  {slot.startTime}–{slot.endTime}
                </p>
                <p className="text-slate-600">
                  {[slot.staffName, slot.roomName].filter(Boolean).join(' · ')}
                </p>
              </li>
            ))}
        </ol>
      </section>
      <section
        className="booking-card booking-payment grid content-start gap-4"
        aria-labelledby="booking-info"
      >
        <h2 id="booking-info">Thông tin đặt lịch</h2>
        <dl className="m-0 grid gap-3">
          <BookingField label="Gói">{booking.packageName}</BookingField>
          <BookingField label="Loại chụp">{booking.serviceType}</BookingField>
          <BookingField label="Tổng tiền">
            {formatAmount(payment.totalAmount)}
          </BookingField>
          <BookingField label={`Cọc ${payment.depositPercent}%`}>
            <span className="payment-value">
              {formatAmount(payment.depositAmount)}
              <small>
                {payment.depositPaid ? 'Đã thanh toán' : 'Chưa thanh toán'}
              </small>
            </span>
          </BookingField>
          <BookingField label={`Còn lại ${100 - payment.depositPercent}%`}>
            <span className="payment-value">
              {formatAmount(payment.remainingAmount)}
              <small>
                {payment.remainingPaid ? 'Đã thanh toán' : 'Chưa thanh toán'}
              </small>
            </span>
          </BookingField>
        </dl>
        {payment.lastPaymentError && (
          <p role="alert" className="rounded-xl bg-rose-50 p-3 text-rose-900">
            Thanh toán thất bại. {payment.lastPaymentError}
          </p>
        )}
        {payment.depositHeldReason && (
          <p
            role="status"
            className="rounded-xl bg-amber-50 p-3 text-amber-900"
          >
            Studio đã nhận tiền cọc. Khung giờ đã được đặt, studio sẽ sắp xếp
            lịch mới.
          </p>
        )}
        {booking.status === awaitingDeposit && !payment.depositPaid && (
          <div className="booking-next-step">
            <p className="studio-eyebrow">Bước tiếp theo</p>
            <p>Thanh toán cọc để studio xác nhận lịch chụp.</p>
            <BookingCheckout bookingId={booking.id} phase="deposit">
              Thanh toán cọc {payment.depositPercent}%
            </BookingCheckout>
          </div>
        )}
        {['Đã đặt lịch', 'Hoàn thành'].includes(booking.status) && (
          <div className="booking-next-step">
            <p className="studio-eyebrow">Thư viện của bạn</p>
            <p>Xem ảnh và theo dõi tiến trình giao ảnh tại thư viện.</p>
            <Link className="booking-button" to={galleryPath(booking.id)}>
              Xem thư viện ảnh
            </Link>
          </div>
        )}
      </section>
    </div>
  );
}

export default function CustomerBookingDetailPage() {
  const { id } = useParams();
  const { token } = useAuth();
  return <BookingDetail key={JSON.stringify([token, id])} id={id} />;
}

function BookingDetail({ id }) {
  const { state } = useLocation();
  const { data, loading, error, retry } = useBookingResource(
    '/api/bookings/' + encodeURIComponent(id),
  );
  const booking = data?.booking;
  const status =
    booking?.status ??
    (loading && state?.paymentResult?.bookingId === id
      ? state.paymentResult.bookingStatus
      : null);

  return (
    <section className="customer-bookings" aria-labelledby="booking-title">
      <Link
        className="w-fit text-sm font-semibold text-indigo-800 underline underline-offset-4"
        to="/my-bookings"
      >
        ← Lịch chụp của tôi
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 id="booking-title">
          Chi tiết lịch chụp{booking && ' · ' + booking.bookingCode}
        </h1>
        {status && <BookingStatus status={status} />}
      </div>
      {loading && <p role="status">Đang tải chi tiết lịch chụp…</p>}
      {error && (
        <BookingDataError
          message={
            error.status === 404
              ? 'Không tìm thấy lịch chụp.'
              : error.status === 403
                ? 'Bạn không có quyền xem lịch chụp này.'
                : 'Không thể tải chi tiết lịch chụp.'
          }
          onRetry={retry}
        />
      )}
      {!loading && !error && !booking && <p>Chưa có thông tin lịch chụp.</p>}
      {booking && (
        <>
          <BookingDetails booking={booking} />
          <BookingReminders bookingId={booking.id} />
        </>
      )}
    </section>
  );
}
