import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { readEnvironment } from '../src/config/env.js';

const entry = fileURLToPath(new URL('../src/server.js', import.meta.url));
const cwd = fileURLToPath(new URL('..', import.meta.url));

async function freePort() {
  const socket = createServer();
  await new Promise((resolve) => socket.listen(0, '127.0.0.1', resolve));
  const { port } = socket.address();
  await new Promise((resolve) => socket.close(resolve));
  return port;
}

function launch(env) {
  const child = spawn(process.execPath, [entry, '--no-env-file'], {
    cwd,
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let output = '';
  child.stdout.on('data', (data) => {
    output += data;
  });
  child.stderr.on('data', (data) => {
    output += data;
  });
  const exited = once(child, 'exit');
  return { child, exited, output: () => output };
}

async function dispose(run) {
  if (run.child.exitCode === null && run.child.signalCode === null)
    run.child.kill();
  await run.exited;
}

async function awaitReady(run, port) {
  const deadline = Date.now() + 10000;
  while (Date.now() < deadline) {
    assert.equal(run.child.exitCode, null, 'control server must stay running');
    try {
      const response = await fetch(
        `http://127.0.0.1:${port}/api/not-implemented`,
        { signal: AbortSignal.timeout(500) },
      );
      assert.equal(response.status, 404);
      assert.equal((await response.json()).error.code, 'NOT_FOUND');
      return;
    } catch (error) {
      if (error.code === 'ERR_ASSERTION') throw error;
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  assert.fail(
    'control server did not answer HTTP within 10 seconds; check the dedicated test database',
  );
}

test(
  'S2 startup requires JWT_SECRET, with a working PostgreSQL and HTTP control',
  { timeout: 25000 },
  async () => {
    const external = readEnvironment({ envFile: false });
    const local = readEnvironment();
    assert.ok(
      local.DATABASE_URL,
      'configure DATABASE_URL before running startup tests',
    );
    const database = new URL(local.DATABASE_URL);
    // Explicit external DATABASE_URL is the dedicated grading/test DB. Local development uses a sibling DB.
    if (!external.DATABASE_URL) database.pathname += '_test';
    const env = {
      ...external,
      DATABASE_URL: database.href,
      PORT: String(await freePort()),
      JWT_SECRET: randomBytes(32).toString('hex'),
    };
    const control = launch(env);
    try {
      await awaitReady(control, env.PORT);
    } finally {
      await dispose(control);
    }
    for (const value of [undefined, '', '   ']) {
      const invalid = { ...env, PORT: String(await freePort()) };
      if (value === undefined) delete invalid.JWT_SECRET;
      else invalid.JWT_SECRET = value;
      const run = launch(invalid);
      let timer;
      try {
        const result = await Promise.race([
          run.exited,
          new Promise((resolve) => {
            timer = setTimeout(() => resolve(null), 1500);
          }),
        ]);
        assert.ok(
          result,
          'server must exit when JWT_SECRET is missing or blank, rather than listen',
        );
        assert.notEqual(
          result[0],
          0,
          'missing JWT_SECRET must have a nonzero exit code',
        );
        assert.match(run.output(), /JWT_SECRET/);
        assert.doesNotMatch(
          run.output(),
          /Server ready|database or HTTP listener unavailable/,
        );
      } finally {
        clearTimeout(timer);
        await dispose(run);
      }
    }
  },
);
