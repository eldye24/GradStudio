import jwt from 'jsonwebtoken';
import { findAccountById } from '../db/users.js';
import { userProfile, validRole } from '../services/auth.js';
import { HttpError } from './http-error.js';

const unauthorized = () =>
  new HttpError(401, 'UNAUTHORIZED', 'Missing or invalid Bearer token.');

export function authenticate({ pool, config }) {
  return async (req, res, next) => {
    const match = /^Bearer ([^\s]+)$/i.exec(req.get('Authorization') || '');
    if (!match) throw unauthorized();
    let claims;
    try {
      claims = jwt.verify(match[1], config.jwtSecret, {
        algorithms: ['HS256'],
      });
      if (
        typeof claims.sub !== 'string' ||
        !claims.sub.trim() ||
        !validRole(claims.role) ||
        !Number.isFinite(claims.exp)
      )
        throw unauthorized();
    } catch {
      throw unauthorized();
    }
    // Keep DB failures outside the JWT catch: outages are safe 500s, not false 401s.
    const account = await findAccountById(pool, claims.sub);
    if (!account?.active)
      throw new HttpError(
        401,
        'UNAUTHORIZED',
        'Account is missing or inactive.',
      );
    req.auth = { user: userProfile(account, claims.role) };
    next();
  };
}

// Ownership/assignment checks belong to each future business endpoint.
export function requireRoles(roles, message = 'Access denied for this role.') {
  return (req, res, next) => {
    if (!req.auth) throw unauthorized();
    if (!roles.includes(req.auth.user.role))
      throw new HttpError(403, 'FORBIDDEN', message);
    next();
  };
}
