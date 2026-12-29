import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parse } from 'dotenv';

const localEnv = fileURLToPath(new URL('../../.env', import.meta.url));

export function readEnvironment({
  source = process.env,
  envFile = localEnv,
} = {}) {
  let local = {};
  if (envFile !== false) {
    try {
      local = parse(readFileSync(envFile));
    } catch (error) {
      if (error.code !== 'ENOENT')
        throw new Error('Cannot read environment file');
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
  if (
    !/^\d+$/.test(portText) ||
    Number(portText) < 1 ||
    Number(portText) > 65535
  ) {
    throw new Error('PORT must be an integer from 1 to 65535');
  }
  if (typeof env.DATABASE_URL !== 'string' || !env.DATABASE_URL.trim()) {
    throw new Error('DATABASE_URL is required');
  }
  try {
    const url = new URL(env.DATABASE_URL);
    if (
      !['postgres:', 'postgresql:'].includes(url.protocol) ||
      !url.hostname ||
      !url.pathname.slice(1)
    ) {
      throw new Error();
    }
  } catch {
    throw new Error('DATABASE_URL must be a PostgreSQL connection URL');
  }
  const appNow = env.APP_NOW || null;
  if (appNow !== null) {
    const match =
      /^(\d{4}-\d{2}-\d{2})T((?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d)(?:\.\d{1,3})?(Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.exec(
        appNow,
      );
    const calendar = match && new Date(`${match[1]}T00:00:00Z`);
    if (
      !match ||
      match[1].startsWith('0000') ||
      !Number.isFinite(Date.parse(appNow)) ||
      !Number.isFinite(calendar.getTime()) ||
      calendar.toISOString().slice(0, 10) !== match[1]
    ) {
      throw new Error(
        'APP_NOW must be a valid ISO timestamp with an explicit UTC offset',
      );
    }
  }
  // Gateway validity is checked only at checkout, so missing payment configuration
  // does not prevent unrelated APIs or persisted-session reads from starting.
  const vnpay = Object.freeze({
    tmnCode: env.VNP_TMN_CODE,
    hashSecret: env.VNP_HASH_SECRET,
    url: env.VNP_URL,
    returnUrl: env.VNP_RETURN_URL,
  });
  const uploadDir = env.UPLOAD_DIR?.trim() || 'uploads';
  const smtp = Object.freeze({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    user: env.SMTP_USER,
    pass: env.SMTP_PASS,
    from: env.MAIL_FROM,
  });
  return Object.freeze({
    port: Number(portText),
    databaseUrl: env.DATABASE_URL,
    jwtSecret: env.JWT_SECRET,
    appNow,
    vnpay,
    uploadDir,
    smtp,
  });
}

// Seed does not issue tokens or start HTTP, and therefore does not need JWT_SECRET.
export function loadSeedConfig(options) {
  const env = readEnvironment(options);
  try {
    const url = new URL(env.DATABASE_URL);
    if (
      !['postgres:', 'postgresql:'].includes(url.protocol) ||
      !url.hostname ||
      !url.pathname.slice(1)
    )
      throw new Error();
  } catch {
    throw new Error('DATABASE_URL must be a PostgreSQL connection URL');
  }
  if (typeof env.UPLOAD_DIR !== 'string' || !env.UPLOAD_DIR.trim())
    throw new Error('UPLOAD_DIR is required for seed');
  return Object.freeze({
    databaseUrl: env.DATABASE_URL,
    uploadDir: env.UPLOAD_DIR,
  });
}
