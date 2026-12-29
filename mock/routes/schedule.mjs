import { requireAuth } from '../lib/auth.mjs';
import { ERROR_STATUS, VALIDATION_ERROR, createError } from '../lib/errors.mjs';
import { isDate, readBody } from '../lib/input.mjs';
import { sendError, sendJson } from '../lib/respond.mjs';
import {
  checkScheduleConflict,
  getAvailability,
  scheduleConflictError,
  suggestSlots,
  validateSchedule,
} from '../lib/schedule.mjs';

const adminOnly = requireAuth(['Admin']);

async function check(req, res) {
  const payload = await readBody(req);
  const { day, slots, error } = validateSchedule(payload);
  if (error)
    return sendError(res, req, error.code, error.message, error.details);

  const { excludeBookingId } = payload;
  const result = checkScheduleConflict(day.date, slots, excludeBookingId);
  if (result.conflicts.length) {
    const { code, message, details } = scheduleConflictError(result);
    return sendJson(
      res,
      ERROR_STATUS[code],
      {
        ...createError(code, message, details),
        ...day,
        hasConflict: true,
        conflicts: result.conflicts,
        suggestedSlots: suggestSlots(day, slots, excludeBookingId),
      },
      req,
    );
  }

  return sendJson(
    res,
    200,
    { ...day, hasConflict: false, conflicts: [], suggestedSlots: [] },
    req,
  );
}

function availability(req, res) {
  const date = req.searchParams.get('date');
  if (!isDate(date)) {
    return sendError(res, req, VALIDATION_ERROR, 'Invalid availability date.', [
      { field: 'date', message: 'date must use YYYY-MM-DD format.' },
    ]);
  }
  return sendJson(res, 200, getAvailability(date), req);
}

export default [
  {
    method: 'POST',
    path: '/api/schedule/check',
    handler: (req, res) => adminOnly(req, res, () => check(req, res)),
  },
  {
    method: 'GET',
    path: '/api/schedule/availability',
    handler: (req, res) => adminOnly(req, res, () => availability(req, res)),
  },
];
