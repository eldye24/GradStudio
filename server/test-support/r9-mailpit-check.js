// Manual acceptance only: local Mailpit and the dedicated *_test PostgreSQL DB.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { loadConfig } from '../src/config/env.js';
import { resolveTestDatabaseUrl } from './database-url.js';
import { seedDatabase } from '../src/db/seed.js';
import { startServer } from '../src/server.js';

const config = {
  ...loadConfig(),
  databaseUrl: resolveTestDatabaseUrl().href,
  port: 3002,
  appNow: '2026-10-24T09:00:00+07:00',
  uploadDir: 'uploads/r9-acceptance',
};
if (!new URL(config.databaseUrl).pathname.endsWith('_test'))
  throw new Error(
    'Manual acceptance requires a dedicated database ending in _test.',
  );
await seedDatabase(config);
const runtime = await startServer(config);
const base = 'http://127.0.0.1:3002/api',
  mailpit = 'http://127.0.0.1:8025/api/v1';
async function api(path, token, body, method = body ? 'POST' : 'GET') {
  const r = await fetch(base + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  assert.ok(r.ok, `API ${path}: ${r.status}`);
  return r.json();
}
const login = async (name) =>
  (
    await api('/auth/login', null, {
      email: name + '@gradstudio.test',
      password: 'password123',
    })
  ).token;
const command = (port) =>
  new Promise((resolve, reject) => {
    const windows = process.platform === 'win32';
    const child = spawn(windows ? 'npm.cmd' : 'npm', ['run', 'reminders'], {
      shell: windows,
      windowsHide: true,
      cwd: new URL('..', import.meta.url),
      env: {
        ...process.env,
        DATABASE_URL: config.databaseUrl,
        JWT_SECRET: config.jwtSecret,
        APP_NOW: config.appNow,
        SMTP_HOST: '127.0.0.1',
        SMTP_PORT: String(port),
        SMTP_USER: '',
        SMTP_PASS: '',
        MAIL_FROM: 'GradStudio <reminders@gradstudio.test>',
      },
    });
    let output = '';
    child.stdout.on('data', (b) => (output += b));
    child.stderr.on('data', (b) => (output += b));
    child.on('error', reject);
    child.on('exit', (code) => {
      console.log(JSON.stringify({ code, output: output.trim() }));
      resolve(code);
    });
  });
const messages = async () =>
  (await (await fetch(mailpit + '/messages')).json()).messages;
try {
  const linh = await login('linh'),
    admin = await login('thao'),
    initial = (await messages()).length;
  assert.equal(await command(1025), 0);
  assert.equal((await messages()).length, initial + 1);
  let reminder = (await api('/reminders?bookingId=GS-1027', linh)).reminders[0];
  assert.equal(reminder.emailStatus, 'Đã gửi');
  assert.equal(reminder.sentAt, '2026-10-24T02:00:00Z');
  const msg = (await messages())[0];
  const detail = await (await fetch(mailpit + '/message/' + msg.ID)).json();
  assert.equal(detail.To[0].Address, reminder.recipientEmail);
  assert.equal(detail.Subject, reminder.subject);
  assert.equal(detail.Text.trim(), reminder.content);
  assert.equal(await command(1025), 0);
  assert.equal((await messages()).length, initial + 1);
  console.log(
    'MAILPIT fresh-seed GS-1027 content/recipient/status/sentAt and repeat: PASS',
  );
  await api(
    '/bookings/GS-1027',
    admin,
    {
      shootDate: '2026-10-26',
      makeupSlot: { startTime: '13:00', endTime: '14:00', staffId: 'usr_mai' },
      shootSlot: {
        startTime: '14:00',
        endTime: '16:00',
        staffId: 'usr_tuan',
        roomId: 'room_b',
      },
    },
    'PATCH',
  );
  config.appNow = '2026-10-25T13:00:00+07:00';
  assert.equal(await command(1), 1);
  reminder = (await api('/reminders?bookingId=GS-1027', linh)).reminders.find(
    (r) => r.isCurrent,
  );
  assert.equal(reminder.emailStatus, 'Gửi lỗi');
  assert.equal(reminder.sentAt, null);
  const failedId = reminder.id;
  assert.equal(await command(1025), 0);
  reminder = (await api('/reminders?bookingId=GS-1027', linh)).reminders.find(
    (r) => r.isCurrent,
  );
  assert.equal(reminder.id, failedId);
  assert.equal(reminder.emailStatus, 'Đã gửi');
  assert.equal((await messages()).length, initial + 2);
  await api('/bookings/GS-1027/cancel', admin, {
    cancelReason: 'Nghiệm thu hủy lịch R9',
  });
  assert.equal(await command(1025), 0);
  assert.equal((await messages()).length, initial + 2);
  console.log(
    'MAILPIT SMTP failure/retry same occurrence, R7 move/history/cancel: PASS',
  );
  console.log(
    'Acceptance API ready on port 3002; Linh account has two sent historical occurrences.',
  );
  if (!process.argv.includes('--serve')) await runtime.stop();
} catch (error) {
  await runtime.stop().catch(() => {});
  throw error;
}
