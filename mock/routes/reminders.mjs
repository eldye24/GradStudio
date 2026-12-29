import { requireAuth } from '../lib/auth.mjs';
import { findBooking } from '../lib/booking.mjs';
import { FORBIDDEN, NOT_FOUND, VALIDATION_ERROR } from '../lib/errors.mjs';
import { sendError, sendJson } from '../lib/respond.mjs';
import { bookings, reminders } from '../lib/state.mjs';

const authenticate = requireAuth(['Customer', 'Admin']);

function listReminders(req, res) {
  const bookingId = req.searchParams.get('bookingId');
  const isAdmin = req.user.role === 'Admin';
  let accessibleBookings = bookings;

  if (bookingId !== null) {
    if (!/^GS-\d+$/.test(bookingId)) {
      return sendError(res, req, VALIDATION_ERROR, 'Invalid reminder filter.', [
        {
          field: 'bookingId',
          message: 'bookingId must be a booking code, e.g. GS-1024.',
        },
      ]);
    }
    const booking = findBooking(bookingId);
    if (!booking)
      return sendError(
        res,
        req,
        NOT_FOUND,
        `Booking '${bookingId}' was not found.`,
      );
    if (!isAdmin && booking.customerId !== req.user.id) {
      return sendError(
        res,
        req,
        FORBIDDEN,
        'You do not have access to this booking.',
      );
    }
    accessibleBookings = [booking];
  }

  const ids = new Set(
    accessibleBookings
      .filter(({ customerId }) => isAdmin || customerId === req.user.id)
      .map(({ id }) => id),
  );
  return sendJson(
    res,
    200,
    { reminders: reminders.filter((item) => ids.has(item.bookingId)) },
    req,
  );
}

export default [
  {
    method: 'GET',
    path: '/api/reminders',
    handler: (req, res) =>
      authenticate(req, res, () => listReminders(req, res)),
  },
];
