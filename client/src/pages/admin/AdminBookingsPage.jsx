import { Link } from 'react-router-dom';
import { useApiResource } from '../../api/useApiResource.js';
import { chatButton } from '../../chat/ChatHistory.jsx';
import { formatShootDate } from '../customer/customerBookingData.js';
import { BookingResourceState, BookingStatuses } from './AdminBookingUi.jsx';
import { heading, panel, timeRange } from './adminChatData.js';

export default function AdminBookingsPage() {
  const resource = useApiResource('/api/bookings');
  const bookings = resource.data?.bookings ?? [];

  return (
    <section className="admin-bookings mx-auto max-w-5xl space-y-4 px-4 py-6 text-left text-slate-950 [color-scheme:light] sm:px-6">
      <h1 className="m-0 text-2xl font-bold">Quản lý lịch đặt</h1>
      <BookingResourceState resource={resource} label="danh sách booking" />
      {!resource.loading &&
        !resource.error &&
        (bookings.length === 0 ? (
          <p className={`${panel} p-4`}>Chưa có booking nào.</p>
        ) : (
          <ul className="m-0 grid list-none gap-3 p-0">
            {bookings.map((booking) => (
              <li
                key={booking.id}
                className={`${panel} flex flex-wrap items-center justify-between gap-4 p-4`}
              >
                <div className="min-w-0 space-y-1">
                  <p className="m-0 text-sm font-semibold text-indigo-800">
                    {booking.bookingCode}
                  </p>
                  <h2 className={heading}>{booking.customerName}</h2>
                  <p className="m-0 text-sm">{booking.packageName}</p>
                  <p className="m-0 text-sm text-slate-600">
                    <time dateTime={booking.schedule.shootDate}>
                      {formatShootDate(booking.schedule.shootDate)}
                    </time>
                    {' · '}
                    {timeRange(booking.schedule.shootSlot)}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <BookingStatuses booking={booking} />
                  <Link
                    className={`${chatButton} inline-flex box-border items-center no-underline`}
                    to={`/admin/bookings/${encodeURIComponent(booking.id)}`}
                    aria-label={`Xem chi tiết ${booking.bookingCode}`}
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
