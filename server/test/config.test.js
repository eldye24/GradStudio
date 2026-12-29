import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { loadConfig } from '../src/config/env.js';

const source = {
  DATABASE_URL: 'postgresql://localhost/gradstudio_test',
  JWT_SECRET: randomBytes(32).toString('hex'),
};

test('PORT validates integer range and configuration can be injected without local .env', () => {
  for (const PORT of [
    '',
    '0',
    '65536',
    '1.2',
    '-1',
    'abc',
    '3001x',
    ' 3001 ',
  ]) {
    assert.throws(
      () => loadConfig({ source: { ...source, PORT }, envFile: false }),
      /PORT/,
    );
  }
  for (const PORT of ['1', '3001', '65535']) {
    assert.equal(
      loadConfig({ source: { ...source, PORT }, envFile: false }).port,
      Number(PORT),
    );
  }
  assert.equal(loadConfig({ source, envFile: false }).port, 3001);
});

test('DATABASE_URL is required and must be a PostgreSQL URL', () => {
  for (const DATABASE_URL of [
    undefined,
    '',
    ' ',
    'invalid',
    'https://localhost/db',
    'postgresql://localhost/',
  ]) {
    assert.throws(
      () => loadConfig({ source: { ...source, DATABASE_URL }, envFile: false }),
      /DATABASE_URL/,
    );
  }
});

test('external values including empty JWT_SECRET override .env; disabled loading never restores a secret', () => {
  const folder = mkdtempSync(join(tmpdir(), 'gradstudio-config-'));
  const envFile = join(folder, '.env');
  try {
    writeFileSync(
      envFile,
      `PORT=3002\nJWT_SECRET=${randomBytes(32).toString('hex')}\n`,
    );
    assert.equal(
      loadConfig({ source: { ...source, PORT: '3003' }, envFile }).port,
      3003,
    );
    assert.throws(
      () => loadConfig({ source: { ...source, JWT_SECRET: '' }, envFile }),
      /JWT_SECRET/,
    );
    assert.throws(
      () =>
        loadConfig({
          source: { DATABASE_URL: source.DATABASE_URL },
          envFile: false,
        }),
      /JWT_SECRET/,
    );
  } finally {
    rmSync(folder, { recursive: true });
  }
});
