import { isActiveUser, requireAuth } from '../lib/auth.mjs';
import { timestamp } from '../lib/booking.mjs';
import {
  EMAIL_ALREADY_EXISTS,
  NOT_FOUND,
  VALIDATION_ERROR,
} from '../lib/errors.mjs';
import { isObject, isTime, readBody, readPathId } from '../lib/input.mjs';
import { sendError, sendJson } from '../lib/respond.mjs';
import { settings, users } from '../lib/state.mjs';

const accountAccess = requireAuth(
  ['Superadmin'],
  'Only Superadmin can manage Admin accounts.',
);
const settingsReadAccess = requireAuth(['Superadmin', 'Admin']);
const settingsWriteAccess = requireAuth(['Superadmin']);

function accountView(account) {
  const { id, fullName, email, role } = account;
  return { id, fullName, email, role, active: isActiveUser(account) };
}

function listAccounts(req, res) {
  const accounts = users
    .filter(({ role }) => role === 'Admin')
    .map((account) => ({
      ...accountView(account),
      createdAt: account.createdAt,
    }));
  return sendJson(res, 200, { accounts }, req);
}

async function createAccount(req, res) {
  const { fullName, email, password } = await readBody(req);
  const name = typeof fullName === 'string' ? fullName.trim() : '';
  const details = [];
  if (name.length < 2 || name.length > 80) {
    details.push({
      field: 'fullName',
      message: 'Full name must be between 2 and 80 characters.',
    });
  }
  if (
    typeof email !== 'string' ||
    email.length > 120 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    details.push({
      field: 'email',
      message: 'Email must be a valid email address of at most 120 characters.',
    });
  }
  if (typeof password !== 'string' || password.length < 6) {
    details.push({
      field: 'password',
      message: 'Password must be at least 6 characters.',
    });
  } else if (password.length > 72) {
    details.push({
      field: 'password',
      message: 'Password must be at most 72 characters.',
    });
  }
  if (details.length)
    return sendError(
      res,
      req,
      VALIDATION_ERROR,
      'Invalid Admin account payload.',
      details,
    );

  const normalizedEmail = email.toLowerCase();
  if (users.some((user) => user.email.toLowerCase() === normalizedEmail)) {
    return sendError(
      res,
      req,
      EMAIL_ALREADY_EXISTS,
      `An account with email '${normalizedEmail}' already exists.`,
      [{ field: 'email', message: 'Email is already in use.' }],
    );
  }

  let number = 2;
  let id = 'usr_admin_02';
  while (users.some((user) => user.id === id)) {
    number += 1;
    id = `usr_admin_${String(number).padStart(2, '0')}`;
  }
  const createdAt = timestamp();
  const account = {
    id,
    fullName: name,
    email: normalizedEmail,
    password,
    role: 'Admin',
    active: true,
    homeRoute: '/studio',
    createdAt,
  };
  users.push(account);
  return sendJson(
    res,
    201,
    { account: { ...accountView(account), createdAt } },
    req,
  );
}

async function updateAccountStatus(req, res) {
  const { active } = await readBody(req);
  const id = readPathId(req.params.accountId);
  const account = users.find((user) => user.id === id && user.role === 'Admin');
  if (!account)
    return sendError(
      res,
      req,
      NOT_FOUND,
      `Admin account '${id}' was not found.`,
    );
  if (typeof active !== 'boolean') {
    return sendError(res, req, VALIDATION_ERROR, 'Invalid account status.', [
      { field: 'active', message: 'active must be a boolean.' },
    ]);
  }
  const updatedAt = timestamp();
  Object.assign(account, { active, updatedAt });
  return sendJson(
    res,
    200,
    { account: { ...accountView(account), updatedAt } },
    req,
  );
}

function getSettings(req, res) {
  return sendJson(res, 200, { settings }, req);
}

function validateHours(details, field, hours) {
  if (!isObject(hours)) {
    details.push({
      field,
      message: `${field} must be an object with openTime and closeTime.`,
    });
    return;
  }
  const { openTime, closeTime } = hours;
  if (!isTime(openTime))
    details.push({
      field: `${field}.openTime`,
      message: 'openTime must use HH:mm format.',
    });
  if (!isTime(closeTime)) {
    details.push({
      field: `${field}.closeTime`,
      message: 'closeTime must use HH:mm format.',
    });
  } else if (isTime(openTime) && closeTime <= openTime) {
    details.push({
      field: `${field}.closeTime`,
      message: 'closeTime must be after openTime.',
    });
  }
}

async function updateSettings(req, res) {
  const { weekdayHours, weekendHours, reminderHoursBefore } =
    await readBody(req);
  const details = [];
  validateHours(details, 'weekdayHours', weekdayHours);
  validateHours(details, 'weekendHours', weekendHours);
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
  if (details.length)
    return sendError(
      res,
      req,
      VALIDATION_ERROR,
      'Invalid studio settings.',
      details,
    );

  Object.assign(settings, {
    weekdayHours: {
      openTime: weekdayHours.openTime,
      closeTime: weekdayHours.closeTime,
    },
    weekendHours: {
      openTime: weekendHours.openTime,
      closeTime: weekendHours.closeTime,
    },
    reminderHoursBefore,
    updatedAt: timestamp(),
  });
  return getSettings(req, res);
}

export default [
  {
    method: 'GET',
    path: '/api/admin/accounts',
    handler: (req, res) =>
      accountAccess(req, res, () => listAccounts(req, res)),
  },
  {
    method: 'POST',
    path: '/api/admin/accounts',
    handler: (req, res) =>
      accountAccess(req, res, () => createAccount(req, res)),
  },
  {
    method: 'PATCH',
    path: '/api/admin/accounts/{accountId}/status',
    handler: (req, res) =>
      accountAccess(req, res, () => updateAccountStatus(req, res)),
  },
  {
    method: 'GET',
    path: '/api/admin/settings',
    handler: (req, res) =>
      settingsReadAccess(req, res, () => getSettings(req, res)),
  },
  {
    method: 'PUT',
    path: '/api/admin/settings',
    handler: (req, res) =>
      settingsWriteAccess(req, res, () => updateSettings(req, res)),
  },
];
