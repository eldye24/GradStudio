import { loadConfig } from '../config/env.js';
import { createPool } from './pool.js';
import { migrate } from './migrate.js';

const pool = createPool(loadConfig());
try {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock($1)', [174230024]);
    await migrate(client);
    await client.query('COMMIT');
    console.log('Versioned migrations applied; existing data retained.');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
} catch {
  console.error(
    'Migration failed; check database access and migration history.',
  );
  process.exitCode = 1;
} finally {
  await pool.end();
}
