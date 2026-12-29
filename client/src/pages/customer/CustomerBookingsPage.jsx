import { Link } from 'react-router-dom';
import { BookingDataError, BookingStatus } from './CustomerBookingUi.jsx';
import {
  bookingPath,
  formatShootDate,
  g7BookingStatuses,
  useBookingResource,
} from './customerBookingData.js';
import './customerBookings.css';

export default function CustomerBookingsPage() {
  const { data, loading, error, retry } = useBookingResource('/api/bookings');
  const bookings =
    data?.bookings.filter(({ status }) => g7BookingStatuses.has(status)) ?? [];

  return (
    <section className="customer-bookings" aria-labelledby="bookings-title">
      <h1 id="bookings-title">Lịch chụp của tôi</h1>
      {loading && <p role="status">Đang tải lịch chụp…</p>}
      {error && (
        <BookingDataError message="Không thể tải lịch chụp." onRetry={retry} />
      )}
      {!loading &&
        !error &&
        (bookings.length === 0 ? (
          <p className="booking-card">Bạn chưa có lịch chụp nào.</p>
        ) : (
          <ul className="m-0 grid list-none gap-4 p-0">
            {bookings.map((booking) => (
              <li
                className="booking-card flex flex-wrap items-center justify-between gap-4"
                key={booking.id}
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-indigo-800">
                    {booking.bookingCode}
                  </p>
                  <h2>{booking.packageName}</h2>
                  <p className="text-slate-600">
                    <time dateTime={booking.schedule.shootDate}>
                      {formatShootDate(booking.schedule.shootDate)}
                    </time>
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <BookingStatus status={booking.status} />
                  <Link
                    className="booking-button booking-button-secondary"
                    to={bookingPath(booking.id)}
                    aria-label={'Xem chi tiết ' + booking.bookingCode}
                  >
                    Xem chi tiết
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        ))}
    </section>
  );
}
