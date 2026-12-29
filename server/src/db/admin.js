import bcrypt from 'bcryptjs';
import { iso } from './reminders.js';

const publicColumns = 'id, full_name, email, role, active';

function accountView(row) {
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    role: row.role,
    active: row.active,
  };
}

export async function listAccounts(pool) {
  const { rows } = await pool.query(`SELECT ${publicColumns}, created_at
    FROM gradstudio.users WHERE role = 'Admin' ORDER BY created_at, id`);
  return {
    accounts: rows.map((row) => ({
      ...accountView(row),
      createdAt: iso(row.created_at),
    })),
  };
}

export async function createAccount(pool, { fullName, email, password }, now) {
  const hash = await bcrypt.hash(password, 10);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const {
      rows: [counter],
    } = await client.query(`UPDATE gradstudio.id_counters
      SET next_value = next_value + 1 WHERE namespace = 'admin' RETURNING next_value - 1 AS value`);
    const id = 'usr_admin_' + String(counter.value).padStart(2, '0');
    const {
      rows: [row],
    } = await client.query(
      `INSERT INTO gradstudio.users
      (id, full_name, email, password_hash, role, active, created_at, updated_at)
      VALUES ($1, $2, $3, $4, 'Admin', true, $5, $5)
      RETURNING ${publicColumns}, created_at`,
      [id, fullName, email, hash, now],
    );
    await client.query('COMMIT');
    return { account: { ...accountView(row), createdAt: iso(row.created_at) } };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function setStatus(pool, id, active, now) {
  const {
    rows: [row],
  } = await pool.query(
    `UPDATE gradstudio.users SET active = $2, updated_at = $3
    WHERE id = $1 AND role = 'Admin' RETURNING ${publicColumns}, updated_at`,
    [id, active, now],
  );
  return row
    ? { account: { ...accountView(row), updatedAt: iso(row.updated_at) } }
    : null;
}

function settingsView(row) {
  return {
    weekdayHours: {
      openTime: row.weekday_open.slice(0, 5),
      closeTime: row.weekday_close.slice(0, 5),
    },
    weekendHours: {
      openTime: row.weekend_open.slice(0, 5),
      closeTime: row.weekend_close.slice(0, 5),
    },
    reminderHoursBefore: row.reminder_hours_before,
    updatedAt: iso(row.updated_at),
  };
}

export async function readSettings(pool) {
  const {
    rows: [row],
  } = await pool.query('SELECT * FROM gradstudio.studio_settings WHERE id = 1');
  return { settings: settingsView(row) };
}

export async function saveSettings(
  pool,
  { weekdayHours, weekendHours, reminderHoursBefore },
  now,
) {
  const {
    rows: [row],
  } = await pool.query(
    `UPDATE gradstudio.studio_settings
    SET weekday_open = $1, weekday_close = $2, weekend_open = $3, weekend_close = $4,
      reminder_hours_before = $5, updated_at = $6 WHERE id = 1 RETURNING *`,
    [
      weekdayHours.openTime,
      weekdayHours.closeTime,
      weekendHours.openTime,
      weekendHours.closeTime,
      reminderHoursBefore,
      now,
    ],
  );
  return { settings: settingsView(row) };
}
