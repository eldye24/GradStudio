import assert from 'node:assert/strict';
import test from 'node:test';
import {
  filterBookings,
  weekDates,
  moveWeek,
} from '../src/pages/admin/bookingList.js';

test('calendar weeks start on Monday across month and year boundaries', () => {
  assert.deepEqual(weekDates('2027-01-03'), [
    '2026-12-28',
    '2026-12-29',
    '2026-12-30',
    '2026-12-31',
    '2027-01-01',
    '2027-01-02',
    '2027-01-03',
  ]);
  assert.equal(moveWeek('2026-12-28', 1), '2027-01-04');
  assert.equal(moveWeek('2027-01-04', -1), '2026-12-28');
  assert.deepEqual(weekDates('2026-02-30'), []);
});

test('calendar and table share exact status, date and case-insensitive search filters', () => {
  const rows = [
    {
      bookingCode: 'GS-1',
      customerName: 'Linh',
      packageName: 'Premium',
      status: 'Chờ cọc 30%',
      schedule: { shootDate: '2026-10-24' },
    },
    {
      bookingCode: 'GS-2',
      customerName: 'Linh',
      packageName: 'Premium',
      status: 'Đã đặt lịch',
      schedule: { shootDate: '2026-10-25' },
    },
    {
      bookingCode: 'GS-3',
      customerName: 'Hân',
      packageName: 'CV',
      status: 'Đã hủy',
      schedule: { shootDate: '2026-10-25' },
    },
  ];
  assert.deepEqual(
    filterBookings(rows, {
      search: ' LINH ',
      status: 'Đã đặt lịch',
      date: '2026-10-25',
    }),
    [rows[1]],
  );
  assert.deepEqual(filterBookings(rows, { search: 'gs-1' }), [rows[0]]);
  assert.equal(filterBookings(rows, { date: '2026-10-25' }).length, 2);
  assert.equal(filterBookings(rows, {}).length, 3);
});
