import { Link } from 'react-router-dom';
import { BookingStatuses, BookingPaymentStatus } from './AdminBookingUi.jsx';
import { BookingStatus } from '../customer/CustomerBookingUi.jsx';
import { timeRange } from './adminChatData.js';
import { formatShootDate } from '../customer/customerBookingData.js';
import { moveWeek, weekDates } from './bookingList.js';
const detailPath = (booking) =>
  '/admin/bookings/' + encodeURIComponent(booking.id);
const shortDate = new Intl.DateTimeFormat('vi-VN', {
  weekday: 'short',
  day: '2-digit',
  month: '2-digit',
  timeZone: 'UTC',
});
export function BookingTable({ bookings }) {
  return (
    <div className="booking-table-wrap">
      <table className="booking-table">
        <caption className="sr-only">Danh sách lịch đặt, giờ Việt Nam</caption>
        <thead>
          <tr>
            {[
              'Mã lịch',
              'Khách hàng',
              'Ngày/giờ',
              'Gói chụp',
              'Trạng thái',
              'Thanh toán',
              'Chi tiết',
            ].map((label, index) => (
              <th key={index} scope="col">
                {label || <span className="sr-only">Thao tác</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {bookings.map((booking) => (
            <tr key={booking.id}>
              <th scope="row">
                <Link to={detailPath(booking)}>{booking.bookingCode}</Link>
              </th>
              <td>{booking.customerName}</td>
              <td>
                <time dateTime={booking.schedule.shootDate}>
                  {shortDate.format(new Date(booking.schedule.shootDate))}
                </time>
                <span className="booking-cell-secondary">
                  {timeRange(booking.schedule.shootSlot)}
                </span>
              </td>
              <td>{booking.packageName}</td>
              <td>
                <BookingStatus status={booking.status} />
              </td>
              <td>
                <BookingPaymentStatus booking={booking} />
              </td>
              <td>
                <Link
                  className="booking-view-link"
                  aria-label={'Xem chi tiết ' + booking.bookingCode}
                  to={detailPath(booking)}
                >
                  Chi tiết ↗
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export function BookingCards({ bookings }) {
  return (
    <ul className="booking-mobile-cards">
      {bookings.map((booking) => (
        <li key={booking.id}>
          <Link to={detailPath(booking)} className="booking-view-link">
            {booking.bookingCode} · {booking.customerName}
          </Link>
          <p>{booking.packageName}</p>
          <p>{formatShootDate(booking.schedule.shootDate)}</p>
          <p>{timeRange(booking.schedule.shootSlot)} · giờ Việt Nam</p>
          <BookingStatuses booking={booking} />
        </li>
      ))}
    </ul>
  );
}
export function BookingWeek({ bookings, anchor, onAnchor }) {
  const days = weekDates(anchor);
  if (!days.length) return null;
  return (
    <section className="booking-week" aria-label="Lịch đặt theo tuần">
      <div className="booking-week-heading">
        <button type="button" onClick={() => onAnchor(moveWeek(anchor, -1))}>
          ← Tuần trước
        </button>
        <p>
          {days[0].split('-').reverse().join('/')} –{' '}
          {days[6].split('-').reverse().join('/')} · giờ Việt Nam
        </p>
        <button type="button" onClick={() => onAnchor(moveWeek(anchor, 1))}>
          Tuần sau →
        </button>
      </div>
      <p className="booking-week-note">
        Lịch đặt theo hồ sơ hiện có. Lịch chờ cọc chưa giữ tài nguyên; đây không
        phải lịch trống để xác nhận đặt chỗ.
      </p>
      <div className="booking-week-days">
        {days.map((day) => {
          const items = bookings
            .filter((booking) => booking.schedule.shootDate === day)
            .toSorted((a, b) =>
              (a.schedule.shootSlot?.startTime ?? '').localeCompare(
                b.schedule.shootSlot?.startTime ?? '',
              ),
            );
          return (
            <section key={day}>
              <h2>
                <time dateTime={day}>{shortDate.format(new Date(day))}</time>
              </h2>
              {items.length ? (
                items.map((booking) => (
                  <Link
                    className="booking-week-event"
                    key={booking.id}
                    to={detailPath(booking)}
                    data-cancelled={booking.status === 'Đã hủy'}
                  >
                    <strong>{timeRange(booking.schedule.shootSlot)}</strong>
                    <span>{booking.customerName}</span>
                    <small>
                      {booking.bookingCode} ·{' '}
                      {booking.schedule.shootSlot?.roomName}
                    </small>
                    <span>{booking.status}</span>
                  </Link>
                ))
              ) : (
                <p className="booking-week-note">
                  Không có lịch đặt trong bộ lọc.
                </p>
              )}
            </section>
          );
        })}
      </div>
    </section>
  );
}
