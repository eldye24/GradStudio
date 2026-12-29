import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { findUserByEmail } from '../db/users.js';
import { HttpError } from '../middleware/http-error.js';

const homeRoutes = Object.freeze({
  Customer: '/booking',
  Admin: '/studio',
  Staff: '/staff',
  Superadmin: '/admin',
});
export const validRole = (role) => Object.hasOwn(homeRoutes, role);

export function userProfile(account, role) {
  return {
    id: account.id,
    fullName: account.full_name,
    email: account.email,
    role,
    homeRoute: homeRoutes[role],
  };
}

export async function login({ pool, config }, { email, password }) {
  const account = await findUserByEmail(pool, email);
  if (
    !account ||
    !(await bcrypt.compare(password, account.password_hash)) ||
    !account.active
  ) {
    throw new HttpError(
      401,
      'INVALID_CREDENTIALS',
      'Email or password is incorrect.',
    );
  }
  // jsonwebtoken uses the real clock; business time must never be injected here.
  const token = jwt.sign({ role: account.role }, config.jwtSecret, {
    algorithm: 'HS256',
    subject: account.id,
    expiresIn: '24h',
  });
  return {
    token,
    tokenType: 'Bearer',
    user: userProfile(account, account.role),
  };
}
