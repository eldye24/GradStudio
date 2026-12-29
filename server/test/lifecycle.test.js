import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { createServer } from 'node:net';
import { test } from 'node:test';
import { loadConfig, readEnvironment } from '../src/config/env.js';
import { startServer } from '../src/server.js';

async function freePort() {
  const socket = createServer();
  await new Promise((resolve) => socket.listen(0, '127.0.0.1', resolve));
  const { port } = socket.address();
  await new Promise((resolve) => socket.close(resolve));
  return port;
}

test(
  'real PostgreSQL startup binds all interfaces and stop closes HTTP and pool',
  { timeout: 15000 },
  async () => {
    const external = readEnvironment({ envFile: false });
    const source = readEnvironment();
    const url = new URL(source.DATABASE_URL);
    if (!external.DATABASE_URL) url.pathname += '_test';
    const config = loadConfig({
      source: {
        PORT: String(await freePort()),
        DATABASE_URL: url.href,
        JWT_SECRET: randomBytes(32).toString('hex'),
      },
      envFile: false,
    });
    const runtime = await startServer(config);
    try {
      assert.equal(runtime.server.address().address, '0.0.0.0');
      assert.equal(
        (await runtime.pool.query('SELECT 1 AS connected')).rows[0].connected,
        1,
      );
      const response = await fetch(
        `http://127.0.0.1:${config.port}/api/not-implemented`,
      );
      assert.equal(response.status, 404);
      assert.equal((await response.json()).error.code, 'NOT_FOUND');
    } finally {
      await runtime.stop();
    }
    await runtime.stop();
    assert.equal(runtime.server.listening, false);
    assert.equal(runtime.pool.ended, true);
  },
);

test(
  'unreachable local PostgreSQL fails startup promptly with a safe diagnostic',
  { timeout: 10000 },
  async () => {
    const port = await freePort();
    await assert.rejects(
      startServer({
        port: await freePort(),
        databaseUrl: `postgresql://127.0.0.1:${port}/unreachable_test`,
        jwtSecret: randomBytes(32).toString('hex'),
      }),
      { message: 'Startup failed: database or HTTP listener unavailable' },
    );
  },
);
