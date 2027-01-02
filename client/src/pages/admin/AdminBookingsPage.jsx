import { useState } from 'react';
import ListFilters from '../../components/ListFilters.jsx';
import { useApiResource } from '../../api/useApiResource.js';
import { BookingResourceState } from './AdminBookingUi.jsx';
import {
  BookingCards,
  BookingTable,
  BookingWeek,
} from './BookingListViews.jsx';
import { filterBookings } from './bookingList.js';
import './bookingWorkspace.css';

export default function AdminBookingsPage() {
  const resource = useApiResource('/api/bookings');
  const bookings = resource.data?.bookings ?? [];
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [date, setDate] = useState('');
  const [view, setView] = useState('table');
  const [anchor, setAnchor] = useState('');
  const visible = filterBookings(bookings, { search, status, date });
  const weekAnchor =
    date ||
    anchor ||
    visible[0]?.schedule.shootDate ||
    bookings[0]?.schedule.shootDate;
  const ready = !resource.loading && !resource.error;
  return (
    <section className="admin-bookings booking-overview mx-auto space-y-4 px-4 py-6 text-left sm:px-6">
      <header className="booking-overview-heading">
        <div>
          <p className="studio-eyebrow">LỊCH HẸN & KHÁCH HÀNG</p>
          <h1>Quản lý lịch đặt</h1>
        </div>
        <div
          className="booking-view-switch"
          role="group"
          aria-label="Cách xem lịch đặt"
        >
          <button
            type="button"
            aria-pressed={view === 'table'}
            onClick={() => setView('table')}
          >
            Bảng
          </button>
          <button
            type="button"
            aria-pressed={view === 'week'}
            onClick={() => setView('week')}
          >
            Lịch tuần
          </button>
        </div>
      </header>
      <BookingResourceState resource={resource} label="lịch đặt" />
      {ready && bookings.length > 0 && (
        <>
          <ListFilters
            {...{ search, setSearch, status, setStatus, date, setDate }}
            statuses={['Chờ cọc 30%', 'Đã đặt lịch', 'Hoàn thành', 'Đã hủy']}
            count={visible.length}
            total={bookings.length}
            compact
          >
            <div
              className="booking-quick-filters"
              role="group"
              aria-label="Lọc nhanh trạng thái"
            >
              {[
                ['Chờ cọc 30%', 'Chờ cọc'],
                ['Đã đặt lịch', 'Đã đặt lịch'],
              ].map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={status === value}
                  onClick={() => setStatus(status === value ? '' : value)}
                >
                  {label}
                  <span>
                    {
                      bookings.filter((b) => !value || b.status === value)
                        .length
                    }
                  </span>
                </button>
              ))}
            </div>
          </ListFilters>
          {visible.length === 0 && (
            <p className="list-empty" role="status">
              Không có lịch đặt phù hợp. Hãy thử đổi hoặc xóa bộ lọc.
            </p>
          )}
          {view === 'week' ? (
            <BookingWeek
              bookings={visible}
              anchor={weekAnchor}
              onAnchor={(next) => {
                setDate('');
                setAnchor(next);
              }}
            />
          ) : (
            <>
              <BookingTable bookings={visible} />
              <BookingCards bookings={visible} />
            </>
          )}
        </>
      )}
      {ready && bookings.length === 0 && (
        <p className="list-empty">Chưa có lịch đặt nào.</p>
      )}
    </section>
  );
}
