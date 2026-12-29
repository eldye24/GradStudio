import { LoadState } from './AdminChatField.jsx';
import { heading, panel, timeRange } from './adminChatData.js';

export default function ResourceCalendar({ availability, bookings }) {
  const { date, staff = [], rooms = [], studioHours } = availability.data ?? {};
  const reservations = (bookings.data?.bookings ?? []).filter(
    ({ schedule, status }) =>
      schedule?.shootDate === date &&
      ['Đã đặt lịch', 'Hoàn thành'].includes(status),
  );
  const resources = [
    ...staff.map((item) => ({
      ...item,
      id: item.staffId,
      name: item.staffName,
    })),
    ...rooms.map((item) => ({ ...item, id: item.roomId, name: item.roomName })),
  ];

  return (
    <section
      className={`${panel} space-y-3 p-4`}
      aria-labelledby="resource-calendar"
    >
      <h2 className={heading} id="resource-calendar">
        Lịch tài nguyên
      </h2>
      <LoadState resource={availability} label="lịch tài nguyên" />
      <LoadState resource={bookings} label="thông tin booking" />
      {availability.status === 'idle' && <p>Chọn ngày chụp để xem lịch.</p>}
      {studioHours && (
        <p className="text-sm">
          Giờ mở cửa {studioHours.openTime}–{studioHours.closeTime}
        </p>
      )}
      {availability.status === 'ready' && !resources.length && (
        <p role="status">Chưa có tài nguyên cho ngày này.</p>
      )}
      {resources.map(({ id, name, specialty, busySlots, freeSlots }) => (
        <article
          key={id}
          className="min-w-0 space-y-2 rounded-xl bg-slate-50 p-3 text-sm"
        >
          <h3 className="m-0 text-base">
            {name}
            {specialty && ` · ${specialty}`}
          </h3>
          <ul className="m-0 list-none space-y-2 p-0">
            {[
              ...busySlots.map((slot) => ({ ...slot, busy: true })),
              ...freeSlots,
            ]
              .sort((first, second) =>
                first.startTime.localeCompare(second.startTime),
              )
              .map((slot, index) => {
                const reservation =
                  slot.busy &&
                  reservations.find(({ schedule }) =>
                    [schedule.makeupSlot, schedule.shootSlot].some(
                      (assignment) =>
                        (assignment?.staffId === id ||
                          assignment?.roomId === id) &&
                        timeRange(assignment) === timeRange(slot),
                    ),
                  );
                return (
                  <li
                    key={index}
                    className={`rounded-lg p-2 ${slot.busy ? 'bg-amber-50 text-amber-950' : 'bg-emerald-50 text-emerald-950'}`}
                  >
                    <strong>
                      {timeRange(slot)} · {slot.busy ? 'Bận' : 'Trống'}
                    </strong>
                    {slot.busy && <div>{slot.reason}</div>}
                    {reservation && (
                      <div>
                        {reservation.customerName} · {reservation.serviceType}
                      </div>
                    )}
                  </li>
                );
              })}
          </ul>
        </article>
      ))}
    </section>
  );
}
