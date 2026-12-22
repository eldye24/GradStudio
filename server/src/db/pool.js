import pg from 'pg';

export function createPool(config) {
  return new pg.Pool({
    connectionString: config.databaseUrl,
    connectionTimeoutMillis: 3000,
    query_timeout: 3000,
    statement_timeout: 3000,
    // Return an identifiable lock error before query/statement deadlines race.
    lock_timeout: 2000,
    max: 10,
  });
}
