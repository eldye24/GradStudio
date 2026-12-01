import { readFile } from 'node:fs/promises';
import { FORBIDDEN, UNAUTHORIZED } from './errors.mjs';
import { sendError } from './respond.mjs';

const usersFile = new URL('../data/users.json', import.meta.url);

export function createToken(userId) {
  return `token-${userId}`;
}

async function readUsers() {
  try {
    return JSON.parse(await readFile(usersFile, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}

export function requireAuth(allowedRoles) {
  return async (req, res, next) => {
    const token = /^Bearer\s+(token-\S+)$/i.exec(req.headers.authorization ?? '')?.[1];
    if (!token) {
      return sendError(res, req, UNAUTHORIZED, 'A valid Bearer token is required.');
    }

    const users = await readUsers();
    const user = users.find(({ id }) => id != null && createToken(id) === token);
    if (!user) {
      return sendError(res, req, UNAUTHORIZED, 'A valid Bearer token is required.');
    }
    if (allowedRoles && !allowedRoles.includes(user.role)) {
      return sendError(res, req, FORBIDDEN, 'Your role cannot access this endpoint.');
    }

    req.user = user;
    return next();
  };
}
