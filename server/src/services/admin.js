import { HttpError } from '../middleware/http-error.js';
import * as db from '../db/admin.js';

export const listAccounts = ({ pool }) => db.listAccounts(pool);

export async function createAccount({ pool }, body) {
  try {
    return await db.createAccount(pool, body, new Date());
  } catch (error) {
    if (error.code === '23505' && error.constraint === 'users_email_ci') {
      throw new HttpError(
        409,
        'EMAIL_ALREADY_EXISTS',
        `An account with email '${body.email}' already exists.`,
        [{ field: 'email', message: 'Email is already in use.' }],
      );
    }
    throw error;
  }
}

export async function setStatus({ pool }, id, active) {
  const result = await db.setStatus(pool, id, active, new Date());
  if (!result)
    throw new HttpError(404, 'NOT_FOUND', `Account '${id}' was not found.`);
  return result;
}

export const readSettings = ({ pool }) => db.readSettings(pool);
export const saveSettings = ({ pool, config }, body) =>
  db.saveSettings(pool, body, config.appNow || new Date());
