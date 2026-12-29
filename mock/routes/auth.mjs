import { text } from 'node:stream/consumers';
import {
  createToken,
  isActiveUser,
  readUsers,
  requireAuth,
} from '../lib/auth.mjs';
import { INVALID_CREDENTIALS, VALIDATION_ERROR } from '../lib/errors.mjs';
import { sendError, sendJson } from '../lib/respond.mjs';

function profile({ id, fullName, email, role, homeRoute }) {
  return { id, fullName, email, role, homeRoute };
}

async function login(req, res) {
  const body = await text(req);
  let payload;
  try {
    payload = JSON.parse(body);
  } catch {
    // A body that cannot be parsed has no usable login fields.
  }

  const { email, password } = payload ?? {};
  const details = [];
  if (
    typeof email !== 'string' ||
    email.length > 120 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    details.push({
      field: 'email',
      message: 'Email must be a valid email address.',
    });
  }
  if (typeof password !== 'string' || password.length === 0) {
    details.push({ field: 'password', message: 'Password is required.' });
  } else if (password.length < 6 || password.length > 72) {
    details.push({
      field: 'password',
      message: 'Password must be between 6 and 72 characters.',
    });
  }
  if (details.length) {
    return sendError(
      res,
      req,
      VALIDATION_ERROR,
      'Invalid login payload.',
      details,
    );
  }

  const normalizedEmail = email.toLowerCase();
  const users = await readUsers();
  const user = users.find(
    (account) => account.email.toLowerCase() === normalizedEmail,
  );
  if (!user || !isActiveUser(user) || user.password !== password) {
    return sendError(
      res,
      req,
      INVALID_CREDENTIALS,
      'Email or password is incorrect.',
    );
  }

  return sendJson(
    res,
    200,
    {
      token: createToken(user.id),
      tokenType: 'Bearer',
      user: profile(user),
    },
    req,
  );
}

const authenticate = requireAuth();

function me(req, res) {
  return authenticate(req, res, () =>
    sendJson(res, 200, { user: profile(req.user) }, req),
  );
}

function logout(req, res) {
  return authenticate(req, res, () =>
    sendJson(res, 200, { loggedOut: true, redirectRoute: '/' }, req),
  );
}

export default [
  { method: 'POST', path: '/api/auth/login', handler: login },
  { method: 'GET', path: '/api/auth/me', handler: me },
  { method: 'POST', path: '/api/auth/logout', handler: logout },
];
