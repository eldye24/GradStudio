import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parse } from 'dotenv';

const localEnv = fileURLToPath(new URL('../../.env', import.meta.url));

export function readEnvironment({ source = process.env, envFile = localEnv } = {}) {
  let local = {};
  if (envFile !== false) {
    try {
      local = parse(readFileSync(envFile));
    } catch (error) {
      if (error.code !== 'ENOENT') throw new Error('Cannot read environment file');
    }
  }
  return { ...local, ...source };
}

export function loadConfig(options) {
  const env = readEnvironment(options);
  if (typeof env.JWT_SECRET !== 'string' || !env.JWT_SECRET.trim()) {
    throw new Error('JWT_SECRET is required and must not be blank');
  }
  const portText = String(env.PORT ?? '3001');
  if (!/^\d+$/.test(portText) || Number(portText) < 1 || Number(portText) > 65535) {
    throw new Error('PORT must be an integer from 1 to 65535');
  }
  if (typeof env.DATABASE_URL !== 'string' || !env.DATABASE_URL.trim()) {
    throw new Error('DATABASE_URL is required');
  }
  try {
    const url = new URL(env.DATABASE_URL);
    if (!['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname || !url.pathname.slice(1)) {
      throw new Error();
    }
  } catch {
    throw new Error('DATABASE_URL must be a PostgreSQL connection URL');
  }
  return Object.freeze({ port: Number(portText), databaseUrl: env.DATABASE_URL, jwtSecret: env.JWT_SECRET });
}

// Seed does not issue tokens or start HTTP, and therefore does not need JWT_SECRET.
export function loadSeedConfig(options) {
  const env = readEnvironment(options);
  try {
    const url = new URL(env.DATABASE_URL);
    if (!['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname || !url.pathname.slice(1)) throw new Error();
  } catch { throw new Error('DATABASE_URL must be a PostgreSQL connection URL'); }
  if (typeof env.UPLOAD_DIR !== 'string' || !env.UPLOAD_DIR.trim()) throw new Error('UPLOAD_DIR is required for seed');
  return Object.freeze({ databaseUrl: env.DATABASE_URL, uploadDir: env.UPLOAD_DIR });
}
