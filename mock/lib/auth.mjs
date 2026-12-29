import { FORBIDDEN, UNAUTHORIZED } from './errors.mjs';
import { sendError } from './respond.mjs';
import { users } from './state.mjs';

export function createToken(userId) {
  return `token-${userId}`;
}

export async function readUsers() {
  return users;
}

export function isActiveUser(user) {
  return user.active !== false;
}

export function requireAuth(
  allowedRoles,
  forbiddenMessage = 'Your role cannot access this endpoint.',
) {
  return async (req, res, next) => {
    const token = /^Bearer\s+(token-\S+)$/i.exec(
      req.headers.authorization ?? '',
    )?.[1];
    const users = token ? await readUsers() : [];
    const user = users.find(
      (account) =>
        account.id != null &&
        isActiveUser(account) &&
        createToken(account.id) === token,
    );
    if (!user) {
      return sendError(
        res,
        req,
        UNAUTHORIZED,
        'Missing or invalid Bearer token.',
      );
    }
    if (allowedRoles && !allowedRoles.includes(user.role)) {
      return sendError(res, req, FORBIDDEN, forbiddenMessage);
    }

    req.user = user;
    return next();
  };
}
