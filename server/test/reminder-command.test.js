import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawn } from 'node:child_process';
import { setup } from '../test-support/g8.js';
import { smtpPeer } from '../test-support/smtp.js';
import { loadConfig } from '../src/config/env.js';
import { createMailTransport } from '../src/services/reminders.js';

test('R9 SMTP configuration is lazy, safe and supports optional authentication', () => {
  const source = {
    DATABASE_URL: 'postgresql://localhost/test',
    JWT_SECRET: 'local test only',
  };
  assert.doesNotThrow(() => loadConfig({ source, envFile: false }));
  assert.throws(
    () => createMailTransport(loadConfig({ source, envFile: false })),
    /SMTP/,
  );
  for (const extra of [
    {},
    { SMTP_USER: 'test', SMTP_PASS: 'local-password' },
  ]) {
    const config = loadConfig({
      source: {
        ...source,
        SMTP_HOST: '127.0.0.1',
        SMTP_PORT: '1025',
        MAIL_FROM: 'test@gradstudio.test',
        ...extra,
      },
      envFile: false,
    });
    const transport = createMailTransport(config);
    assert.equal(transport.options.socketTimeout, 5000);
    assert.equal(Boolean(transport.options.auth), Boolean(extra.SMTP_USER));
    transport.close();
  }
});

test(
  'R9 separate commands use real SMTP, concurrent claim, refusal, retry and cleanup',
  { timeout: 45000 },
  async (t) => {
    const { pool, config, reset } = await setup(t);
    const peer = await smtpPeer(t),
      bad = await smtpPeer(t, 'refuse'),
      lost = await smtpPeer(t, 'lost'),
      hang = await smtpPeer(t, 'hang');
    const invoke = (port, extra = {}) =>
      new Promise((resolve, reject) => {
        const child = spawn(process.execPath, ['src/reminders.js'], {
          cwd: new URL('..', import.meta.url),
          env: {
            ...process.env,
            DATABASE_URL: config.databaseUrl,
            JWT_SECRET: config.jwtSecret,
            APP_NOW: '2026-10-24T09:00:00+07:00',
            SMTP_HOST: '127.0.0.1',
            SMTP_PORT: String(port),
            MAIL_FROM: 'GradStudio <reminders@gradstudio.test>',
            SMTP_USER: '',
            SMTP_PASS: '',
            ...extra,
          },
          windowsHide: true,
        });
        let output = '';
        child.stdout.on('data', (b) => (output += b));
        child.stderr.on('data', (b) => (output += b));
        child.on('error', reject);
        child.on('exit', (code) => resolve({ code, output }));
      });
    const state = async () =>
      (
        await pool.query(
          "SELECT email_status,sent_at FROM gradstudio.reminders WHERE id='rem_1027_1'",
        )
      ).rows[0];
    const pair = await Promise.all([invoke(peer.port), invoke(peer.port)]);
    assert.ok(pair.every((r) => r.code === 0));
    assert.equal(peer.messages.length, 1);
    const original = await state();
    assert.equal(original.email_status, 'Đã gửi');
    assert.ok(original.sent_at);
    await invoke(peer.port);
    assert.equal(peer.messages.length, 1);
    assert.deepEqual(await state(), original);
    await reset();
    assert.equal((await invoke(bad.port)).code, 1);
    assert.equal((await state()).email_status, 'Gửi lỗi');
    assert.equal(
      (
        await pool.query(
          'SELECT count(*)::int AS count FROM gradstudio.reminder_attempts',
        )
      ).rows[0].count,
      1,
    );
    assert.equal((await invoke(peer.port)).code, 0);
    assert.equal((await state()).email_status, 'Đã gửi');
    await reset();
    assert.equal((await invoke(lost.port)).code, 1);
    const unknown = (
      await pool.query('SELECT outcome FROM gradstudio.reminder_attempts')
    ).rows[0].outcome;
    assert.equal(unknown, 'unknown');
    const count = peer.messages.length;
    assert.equal((await invoke(peer.port)).code, 1);
    assert.equal(peer.messages.length, count);
    await reset();
    const start = Date.now();
    assert.equal((await invoke(hang.port)).code, 1);
    assert.ok(Date.now() - start < 12000);
    assert.equal((await invoke(peer.port)).code, 0); // timeout releases DB locks and command resources
    const missing = await invoke(peer.port, {
      MAIL_FROM: '',
      SMTP_PASS: 'DO-NOT-PRINT',
    });
    assert.equal(missing.code, 1);
    assert.equal(missing.output.includes('DO-NOT-PRINT'), false);
  },
);
