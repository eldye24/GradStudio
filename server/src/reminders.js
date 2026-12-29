import { loadConfig } from './config/env.js';
import { createPool } from './db/pool.js';
import { createMailTransport, runReminders } from './services/reminders.js';

let pool, transport;
try {
  const config = loadConfig();
  transport = createMailTransport(config);
  pool = createPool(config);
  const result = await runReminders({ pool, config, transport });
  console.log(JSON.stringify(result));
  if (result.failed || result.unknown) process.exitCode = 1;
} catch {
  console.error(
    'Reminder command failed. Check database connectivity and SMTP_HOST, SMTP_PORT, SMTP_USER/SMTP_PASS, MAIL_FROM configuration.',
  );
  process.exitCode = 1;
} finally {
  try {
    transport?.close();
  } finally {
    await pool?.end();
  }
}
