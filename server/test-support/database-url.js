import { readEnvironment } from '../src/config/env.js';

// An external DATABASE_URL explicitly selects the disposable grading/test DB.
// Local runs without that override stay isolated from the development DB.
export function resolveTestDatabaseUrl(
  external = readEnvironment({ envFile: false }),
  configured = readEnvironment(),
) {
  const explicit = Object.hasOwn(external, 'DATABASE_URL');
  const url = new URL(
    explicit ? external.DATABASE_URL : configured.DATABASE_URL,
  );
  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !url.hostname ||
    !url.pathname.slice(1)
  ) {
    throw new Error('Test DATABASE_URL must identify a PostgreSQL database');
  }
  if (!explicit) url.pathname += '_test';
  return url;
}
