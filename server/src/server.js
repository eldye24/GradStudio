import { pathToFileURL } from 'node:url';
import { createApp } from './app.js';
import { loadConfig } from './config/env.js';
import { createPool } from './db/pool.js';

export async function startServer(config) {
  const pool = createPool(config);
  let server;
  let stopping;
  const stop = () => {
    if (!stopping) {
      stopping = (async () => {
        let deadline;
        try {
          if (server) {
            const closed = new Promise((resolve, reject) =>
              server.close((error) => (error ? reject(error) : resolve())),
            );
            // Allow in-flight requests to finish, then force-close at the shutdown deadline.
            deadline = setTimeout(() => server.closeAllConnections(), 3000);
            deadline.unref();
            await closed;
          }
        } finally {
          clearTimeout(deadline);
          await pool.end();
        }
      })();
    }
    return stopping;
  };
  try {
    await pool.query('SELECT 1');
    server = await new Promise((resolve, reject) => {
      const listener = createApp({ pool, config }).listen(
        config.port,
        '0.0.0.0',
        () => resolve(listener),
      );
      listener.once('error', reject);
    });
    return { server, pool, stop };
  } catch {
    await stop();
    throw new Error('Startup failed: database or HTTP listener unavailable');
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    const config = loadConfig({
      envFile: process.argv.includes('--no-env-file') ? false : undefined,
    });
    const runtime = await startServer(config);
    console.log(`Server ready on port ${config.port}`);
    let shuttingDown = false;
    const shutdown = () => {
      if (shuttingDown) return;
      shuttingDown = true;
      const deadline = setTimeout(() => process.exit(1), 5000);
      runtime.stop().then(
        () => {
          clearTimeout(deadline);
          console.log('Server stopped');
        },
        () => {
          console.error('Shutdown failed');
          process.exitCode = 1;
        },
      );
    };
    process.once('SIGINT', shutdown);
    process.once('SIGTERM', shutdown);
    runtime.pool.on('error', () => {
      console.error('Database connection lost');
      process.exitCode = 1;
      shutdown();
    });
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
