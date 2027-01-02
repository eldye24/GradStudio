export function filterBookings(
  bookings,
  { search = '', status = '', date = '' },
) {
  const query = search.trim().toLocaleLowerCase('vi-VN');
  return bookings.filter(
    (booking) =>
      (!status || booking.status === status) &&
      (!date || booking.schedule.shootDate === date) &&
      [booking.bookingCode, booking.customerName, booking.packageName].some(
        (value) => value?.toLocaleLowerCase('vi-VN').includes(query),
      ),
  );
}
export function weekDates(anchor) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(anchor ?? '')) return [];
  const date = new Date(anchor + 'T00:00:00Z');
  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== anchor
  )
    return [];
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, offset) => {
    const day = new Date(date);
    day.setUTCDate(day.getUTCDate() + offset);
    return day.toISOString().slice(0, 10);
  });
}
export function moveWeek(anchor, direction) {
  const date = new Date(weekDates(anchor)[0] + 'T00:00:00Z');
  date.setUTCDate(date.getUTCDate() + direction * 7);
  return date.toISOString().slice(0, 10);
}
