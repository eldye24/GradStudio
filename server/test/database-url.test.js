import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveTestDatabaseUrl } from '../test-support/database-url.js';

test('test database uses explicit grading URL verbatim regardless of its database name', () => {
  const supplied = 'postgresql://localhost:5432/grading';
  assert.equal(
    resolveTestDatabaseUrl(
      { DATABASE_URL: supplied },
      { DATABASE_URL: 'postgresql://localhost/development' },
    ).href,
    supplied,
  );
});

test('local test database remains separate from the configured development database', () => {
  assert.equal(
    resolveTestDatabaseUrl(
      {},
      { DATABASE_URL: 'postgresql://localhost/development' },
    ).pathname,
    '/development_test',
  );
});

test('an explicitly empty database URL fails instead of falling back to development', () => {
  assert.throws(() =>
    resolveTestDatabaseUrl(
      { DATABASE_URL: '' },
      { DATABASE_URL: 'postgresql://localhost/development' },
    ),
  );
});
