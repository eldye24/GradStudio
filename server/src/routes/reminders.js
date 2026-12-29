import { Router } from 'express';
import { authenticate, requireRoles } from '../middleware/auth.js';
import { HttpError } from '../middleware/http-error.js';
import { listReminders } from '../db/reminders.js';

export function remindersRouter(dependencies) {
  const router = Router(),
    { pool } = dependencies;
  router.use(authenticate(dependencies), requireRoles(['Customer', 'Admin']));
  router.get('/', async (req, res) => {
    const query = new URLSearchParams(
      req.originalUrl.split('?').slice(1).join('?'),
    );
    const ids = query.getAll('bookingId'),
      id = ids[0];
    if (
      ids.length > 1 ||
      [...query.keys()].some((k) => k.startsWith('bookingId[')) ||
      (id !== undefined &&
        (!id.trim() || id.length > 120 || /[\x00-\x1f\x7f]/.test(id)))
    ) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'Invalid booking filter.', [
        {
          field: 'bookingId',
          message:
            'Must be one non-empty scalar booking ID, up to 120 characters.',
        },
      ]);
    }
    if (id !== undefined) {
      const b = (
        await pool.query(
          'SELECT c.customer_id FROM gradstudio.bookings b JOIN gradstudio.conversations c ON c.id=b.conversation_id WHERE b.id=$1',
          [id],
        )
      ).rows[0];
      if (!b) throw new HttpError(404, 'NOT_FOUND', 'Booking was not found.');
      if (
        req.auth.user.role === 'Customer' &&
        b.customer_id !== req.auth.user.id
      )
        throw new HttpError(403, 'FORBIDDEN', 'You do not own this booking.');
    }
    res.json({
      reminders: await listReminders(pool, req.auth.user, id ?? null),
    });
  });
  return router;
}
