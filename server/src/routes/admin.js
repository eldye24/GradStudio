import { Router } from 'express';
import { authenticate, requireRoles } from '../middleware/auth.js';
import { HttpError } from '../middleware/http-error.js';
import { validEmail, validNewPassword } from './auth-validation.js';
import * as service from '../services/admin.js';

const invalid = (details, message = 'Invalid Admin account payload.') =>
  new HttpError(400, 'VALIDATION_ERROR', message, details);
const invalidId = {
  field: 'accountId',
  message: 'accountId must be a non-empty string with valid URL encoding.',
};
const validTime = (value) =>
  typeof value === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);

function accountPayload(body) {
  const details = [];
  const fullName =
    typeof body?.fullName === 'string' ? body.fullName.trim() : '';
  if (
    !body ||
    typeof body.fullName !== 'string' ||
    body.fullName.length > 80 ||
    fullName.length < 2 ||
    fullName.includes('\0')
  ) {
    details.push({
      field: 'fullName',
      message: 'Full name must contain 2 to 80 characters.',
    });
  }
  if (!validEmail(body?.email))
    details.push({
      field: 'email',
      message: 'Email must be a valid email address.',
    });
  if (!validNewPassword(body?.password)) {
    details.push({
      field: 'password',
      message:
        'Password must be at least 6 characters and at most 72 UTF-8 bytes.',
    });
  }
  if (details.length) throw invalid(details);
  return { fullName, email: body.email, password: body.password };
}

function settingsPayload(body) {
  const details = [];
  const settings = {};
  for (const group of ['weekdayHours', 'weekendHours']) {
    const hours = body?.[group];
    if (!hours || typeof hours !== 'object' || Array.isArray(hours)) {
      details.push({
        field: group,
        message: 'Opening hours must be an object.',
      });
      continue;
    }
    const { openTime, closeTime } = hours;
    if (!validTime(openTime))
      details.push({
        field: group + '.openTime',
        message: 'Time must use HH:mm.',
      });
    if (!validTime(closeTime))
      details.push({
        field: group + '.closeTime',
        message: 'Time must use HH:mm.',
      });
    else if (validTime(openTime) && openTime >= closeTime) {
      details.push({
        field: group + '.closeTime',
        message: 'Closing time must be after opening time.',
      });
    }
    settings[group] = { openTime, closeTime };
  }
  const reminderHoursBefore = body?.reminderHoursBefore;
  if (
    !Number.isInteger(reminderHoursBefore) ||
    reminderHoursBefore < 1 ||
    reminderHoursBefore > 168
  ) {
    details.push({
      field: 'reminderHoursBefore',
      message: 'reminderHoursBefore must be an integer between 1 and 168.',
    });
  }
  if (details.length) throw invalid(details, 'Invalid studio settings.');
  return { ...settings, reminderHoursBefore };
}

export function adminRouter(deps) {
  const router = Router();
  router.use(authenticate(deps));
  router.use(
    '/accounts',
    requireRoles(['Superadmin'], 'Only Superadmin can manage Admin accounts.'),
  );

  router.get('/accounts', async (_req, res) =>
    res.json(await service.listAccounts(deps)),
  );
  router.post('/accounts', async (req, res) =>
    res
      .status(201)
      .json(await service.createAccount(deps, accountPayload(req.body))),
  );
  router.patch('/accounts/:accountId/status', async (req, res) => {
    const { accountId } = req.params;
    const details = [];
    if (!accountId.trim() || accountId.includes('\0')) details.push(invalidId);
    if (typeof req.body?.active !== 'boolean')
      details.push({ field: 'active', message: 'active must be a boolean.' });
    if (details.length) throw invalid(details);
    res.json(await service.setStatus(deps, accountId, req.body.active));
  });

  router.get(
    '/settings',
    requireRoles(['Superadmin', 'Admin']),
    async (_req, res) => res.json(await service.readSettings(deps)),
  );
  router.put(
    '/settings',
    requireRoles(['Superadmin'], 'Only Superadmin can change system settings.'),
    async (req, res) =>
      res.json(await service.saveSettings(deps, settingsPayload(req.body))),
  );

  // Express decodes path parameters before invoking the status handler.
  router.use((error, req, _res, next) =>
    next(
      error instanceof URIError && req.method === 'PATCH'
        ? invalid([invalidId])
        : error,
    ),
  );
  return router;
}
