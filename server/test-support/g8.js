import { mkdtemp, rm, readdir, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { createPool } from '../src/db/pool.js';
import { seedDatabase } from '../src/db/seed.js';
import { resolveTestDatabaseUrl } from './database-url.js';

export async function setup(t) {
  const folder = await mkdtemp(join(tmpdir(), 'g8-previews-')),
    databaseUrl = resolveTestDatabaseUrl().href;
  const pool = createPool({ databaseUrl });
  const config = {
    databaseUrl,
    jwtSecret: randomBytes(32).toString('hex'),
    appNow: '2026-10-23T14:00:00+07:00',
    uploadDir: folder,
    vnpay: {
      tmnCode: 'TEST1234',
      hashSecret: 'local testing key',
      url: 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html',
      returnUrl: 'http://localhost:4173/payment/vnpay-return',
    },
  };
  const app = createApp({ pool, config }),
    tokens = {};
  const reset = () => seedDatabase({ databaseUrl, uploadDir: folder });
  t.after(async () => {
    await pool.end();
    await rm(folder, { recursive: true, force: true });
  });
  await reset();
  for (const name of [
    'tuan',
    'mai',
    'staff3',
    'linh',
    'customer2',
    'thao',
    'superadmin',
  ])
    tokens[name] = (
      await request(app)
        .post('/api/auth/login')
        .send({ email: name + '@gradstudio.test', password: 'password123' })
        .expect(200)
    ).body.token;
  const auth = (r, name = 'tuan') =>
    name === null
      ? r
      : r.set('Authorization', 'Bearer ' + (tokens[name] ?? name));
  const upload = (files, name = 'tuan', booking = 'GS-1027', target = app) => {
    let r = auth(
      request(target).post('/api/bookings/' + booking + '/previews'),
      name,
    );
    for (const f of files)
      r = r.attach(f.field ?? 'photos', f.bytes, {
        filename: f.filename ?? 'sample.png',
        contentType: f.mime ?? 'image/png',
      });
    return r;
  };
  const files = async () => {
    const result = [];
    async function walk(dir, prefix = '') {
      for (const e of await readdir(dir, { withFileTypes: true })) {
        const key = prefix + e.name;
        if (e.isDirectory()) await walk(join(dir, e.name), key + '/');
        else
          result.push([
            key,
            (await readFile(join(dir, e.name))).toString('base64'),
          ]);
      }
    }
    await walk(folder);
    return result.sort((a, b) => a[0].localeCompare(b[0]));
  };
  const snapshot = async () => ({
    files: await files(),
    rows: (
      await pool.query(
        'SELECT to_jsonb(p) AS row FROM gradstudio.preview_photos p ORDER BY id',
      )
    ).rows,
  });
  const png = await readFile(
    new URL('../db/fixtures/preview-sample.png', import.meta.url),
  );
  const jpeg = await readFile(
    new URL(
      '../../client/public/assets/gallery/grad-solo-01.jpg',
      import.meta.url,
    ),
  );
  // Complete, tiny lossless WebP fixture, not substituted for submitted bytes by the server.
  const webp = Buffer.from(
    'UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=',
    'base64',
  );
  return {
    folder,
    pool,
    config,
    app,
    tokens,
    reset,
    auth,
    upload,
    files,
    snapshot,
    png,
    jpeg,
    webp,
  };
}
