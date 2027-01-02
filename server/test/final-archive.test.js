import assert from 'node:assert/strict';
import { test } from 'node:test';
import request from 'supertest';
import { readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { setup } from '../test-support/g8.js';
import { createApp } from '../src/app.js';
import { migrate } from '../src/db/migrate.js';

test('private ZIP delivery preserves legacy bookings and enforces receipt and ownership', async (t) => {
  const { app, auth, pool, config, reset, files, folder } = await setup(t);
  const path = '/api/bookings/GS-1025/final-delivery/archive';
  const zip = await readFile(
    new URL(
      '../../client/public/assets/deliveries/gs-1025-final.zip',
      import.meta.url,
    ),
  );
  const upload = (bytes = zip, role = 'thao', target = path) =>
    auth(request(app).post(target), role).attach('archive', bytes, {
      filename: 'album.zip',
      contentType: 'application/zip',
    });
  const download = (role = 'linh', target = path, targetApp = app) =>
    auth(request(targetApp).get(target), role)
      .buffer(true)
      .parse((res, done) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('error', done);
        res.on('end', () => {
          const bytes = Buffer.concat(chunks);
          try {
            done(
              null,
              res.headers['content-type']?.includes('application/json')
                ? JSON.parse(bytes.toString())
                : bytes,
            );
          } catch (error) {
            done(error);
          }
        });
      });
  const detail = async () =>
    (await auth(request(app).get('/api/bookings/GS-1025'), 'linh').expect(200))
      .body.booking;
  const snapshot = async () => ({
    rows: (
      await pool.query(
        'SELECT to_jsonb(b) AS booking, to_jsonb(c) AS conversation FROM gradstudio.bookings b JOIN gradstudio.conversations c ON c.id=b.conversation_id WHERE b.id=$1',
        ['GS-1025'],
      )
    ).rows,
    files: await files(),
  });
  const error = async (r, status, code) => {
    assert.equal(r.status, status, JSON.stringify(r.body));
    assert.equal(r.body.error.code, code);
    assert.ok(Array.isArray(r.body.error.details));
  };
  const receive = () =>
    auth(request(app).post('/api/bookings/GS-1025/confirm-delivery'), 'linh');

  await t.test(
    'additive migration preserves old booking data and reapplies idempotently',
    async () => {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query(
          'ALTER TABLE gradstudio.bookings DROP CONSTRAINT final_archive_metadata, DROP COLUMN final_archive_key, DROP COLUMN final_archive_name, DROP COLUMN final_archive_size, DROP COLUMN final_archive_sha256',
        );
        await client.query(
          'DELETE FROM gradstudio.schema_migrations WHERE version=$1',
          ['003_final_archive'],
        );
        const before = (
          await client.query(
            'SELECT to_jsonb(b) AS row FROM gradstudio.bookings b ORDER BY id',
          )
        ).rows;
        await migrate(client);
        await migrate(client);
        const after = (
          await client.query(
            "SELECT to_jsonb(b)-'final_archive_key'-'final_archive_name'-'final_archive_size'-'final_archive_sha256' AS row FROM gradstudio.bookings b ORDER BY id",
          )
        ).rows;
        assert.deepEqual(after, before);
        await client.query('SAVEPOINT invalid_archive');
        await assert.rejects(
          client.query(
            'UPDATE gradstudio.bookings SET final_archive_key=$2 WHERE id=$1',
            ['GS-1025', 'incomplete'],
          ),
          (error) => error.code === '23514',
        );
        await client.query('ROLLBACK TO SAVEPOINT invalid_archive');
      } finally {
        await client.query('ROLLBACK');
        client.release();
      }
    },
  );

  await t.test(
    'uploads exact ZIP, persists across app recreation, downloads only after receipt',
    async () => {
      const saved = await upload()
        .field('deliveryNote', 'Album hoàn thiện.')
        .expect(200);
      assert.equal(saved.body.booking.finalFileUrl, path);
      assert.deepEqual(saved.body.booking.finalArchive, {
        filename: 'album.zip',
        byteSize: zip.length,
        downloadUrl: path,
      });
      assert.equal((await detail()).finalArchive.byteSize, zip.length);
      await error(await download(), 409, 'DELIVERY_LOCKED');
      const admin = await download('thao').expect(200);
      assert.deepEqual(admin.body, zip);
      await receive().expect(200);
      const restarted = createApp({ pool, config });
      const response = await download('linh', path, restarted).expect(200);
      assert.deepEqual(response.body, zip);
      assert.equal(
        response.headers['content-type'].split(';')[0],
        'application/zip',
      );
      assert.match(
        response.headers['content-disposition'],
        /attachment; filename="GradStudio-GS-1025.zip"/,
      );
      assert.equal(Number(response.headers['content-length']), zip.length);
      assert.equal(response.headers['cache-control'], 'private, no-store');
      assert.equal(response.headers['x-content-type-options'], 'nosniff');
      const before = (await snapshot()).rows;
      await upload().expect(200);
      const after = (await snapshot()).rows;
      for (const key of ['status', 'completed_at', 'remaining_amount'])
        assert.deepEqual(after[0].booking[key], before[0].booking[key]);
      assert.deepEqual(after[0].conversation, before[0].conversation);
    },
  );

  await t.test(
    'legacy URL still works; completed legacy booking can add a ZIP; saving URL clears ZIP metadata',
    async () => {
      await reset();
      const legacy = 'https://example.test/album.zip';
      const patch = () =>
        auth(
          request(app).patch('/api/bookings/GS-1025/final-delivery'),
          'thao',
        ).send({ finalFileUrl: legacy });
      await patch().expect(200);
      assert.equal((await detail()).finalFileUrl, legacy);
      assert.equal((await detail()).finalArchive, undefined);
      await error(await download('thao'), 404, 'NOT_FOUND');
      await upload().expect(200);
      await patch().expect(200);
      assert.equal((await detail()).finalArchive, undefined);
      await receive().expect(200);
      const before = (await snapshot()).rows;
      await upload().expect(200);
      assert.equal((await detail()).status, 'Hoàn thành');
      assert.deepEqual(
        (await snapshot()).rows[0].conversation,
        before[0].conversation,
      );
      await download().expect(200);
    },
  );

  await t.test(
    'roles, owner, missing bookings and eligibility fail before storing data',
    async () => {
      await reset();
      const before = await snapshot();
      await error(await upload(zip, null), 401, 'UNAUTHORIZED');
      await error(await download(null), 401, 'UNAUTHORIZED');
      for (const role of ['linh', 'customer2', 'tuan', 'superadmin'])
        await error(await upload(zip, role), 403, 'FORBIDDEN');
      for (const role of ['customer2', 'tuan', 'superadmin'])
        await error(await download(role), 403, 'FORBIDDEN');
      await error(
        await upload(zip, 'thao', path.replace('GS-1025', 'GS-9999')),
        404,
        'NOT_FOUND',
      );
      await error(
        await download('linh', path.replace('GS-1025', 'GS-9999')),
        404,
        'NOT_FOUND',
      );
      await error(
        await upload(zip, 'thao', path.replace('GS-1025', 'GS-1027')),
        409,
        'DELIVERY_LOCKED',
      );
      await error(
        await upload(zip, 'thao', path + '?ignored=1'),
        400,
        'VALIDATION_ERROR',
      );
      await error(
        await download('thao', path + '?ignored=1'),
        400,
        'VALIDATION_ERROR',
      );
      assert.deepEqual(await snapshot(), before);
      for (const sql of [
        "UPDATE gradstudio.staff_tasks SET status='Đang làm' WHERE id='task_1025_edit'",
        "UPDATE gradstudio.payment_evidence SET applied_to_booking=false,applied_amount=NULL WHERE booking_id='GS-1025' AND phase='final'",
        "UPDATE gradstudio.bookings SET status='Đã hủy',cancel_reason='Fixture only' WHERE id='GS-1025'",
      ]) {
        await reset();
        await pool.query(sql);
        const state = await snapshot();
        await error(await upload(), 409, 'DELIVERY_LOCKED');
        assert.deepEqual(await snapshot(), state);
      }
    },
  );

  await t.test(
    'rejects invalid ZIPs and multipart fields without changing the previous delivery',
    async () => {
      await reset();
      await upload().expect(200);
      const before = await snapshot();
      for (const bytes of [
        Buffer.from('not a zip'),
        Buffer.from('PK\x03\x04truncated'),
        zip.subarray(0, zip.length - 10),
      ])
        await error(await upload(bytes), 400, 'VALIDATION_ERROR');
      await error(
        await upload().field('deliveryNote', 'x'.repeat(301)),
        400,
        'VALIDATION_ERROR',
      );
      await error(
        await upload().field('unknown', 'ignored'),
        400,
        'VALIDATION_ERROR',
      );
      await error(
        await upload().field('deliveryNote', 'a').field('deliveryNote', 'b'),
        400,
        'VALIDATION_ERROR',
      );
      await error(
        await auth(request(app).post(path), 'thao').field(
          'deliveryNote',
          'no file',
        ),
        400,
        'VALIDATION_ERROR',
      );
      await error(
        await upload().attach('archive', zip, 'second.zip'),
        400,
        'VALIDATION_ERROR',
      );
      assert.deepEqual(await snapshot(), before);
    },
  );

  await t.test(
    'database failure cleans new batch and preserves the active ZIP',
    async () => {
      await reset();
      await upload().expect(200);
      const before = await snapshot();
      await pool.query(
        "CREATE FUNCTION gradstudio.fail_archive() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'test failure'; END $$; CREATE TRIGGER fail_archive BEFORE UPDATE ON gradstudio.bookings FOR EACH ROW EXECUTE FUNCTION gradstudio.fail_archive()",
      );
      try {
        await error(await upload(), 500, 'INTERNAL_ERROR');
        assert.deepEqual(await snapshot(), before);
      } finally {
        await pool.query(
          'DROP TRIGGER fail_archive ON gradstudio.bookings; DROP FUNCTION gradstudio.fail_archive()',
        );
      }
    },
  );

  await t.test(
    'rejects encrypted, unsafe paths and oversize input; replacements serialize',
    async () => {
      await reset();
      await upload().expect(200);
      const before = await snapshot();
      const central = zip.indexOf(Buffer.from([80, 75, 1, 2]));
      const encrypted = Buffer.from(zip);
      encrypted.writeUInt16LE(
        encrypted.readUInt16LE(central + 8) | 1,
        central + 8,
      );
      const traversal = Buffer.from(zip);
      Buffer.from('../bad.txt').copy(traversal, 30);
      Buffer.from('../bad.txt').copy(traversal, central + 46);
      for (const bytes of [encrypted, traversal])
        await error(await upload(bytes), 400, 'VALIDATION_ERROR');
      await error(
        await upload(Buffer.alloc(104857601)),
        413,
        'VALIDATION_ERROR',
      );
      assert.deepEqual(await snapshot(), before);
      const results = await Promise.all([
        upload().field('deliveryNote', 'one'),
        upload().field('deliveryNote', 'two'),
      ]);
      assert.deepEqual(
        results.map((r) => r.status),
        [200, 200],
      );
      assert.ok(['one', 'two'].includes((await detail()).deliveryNote));
      await receive().expect(200);
      assert.deepEqual((await download().expect(200)).body, zip);
    },
  );

  await t.test(
    'private ZIP cannot bypass auth; missing or corrupt stored bytes return 404',
    async () => {
      await reset();
      await upload().expect(200);
      await receive().expect(200);
      const row = (
        await pool.query(
          'SELECT final_archive_key FROM gradstudio.bookings WHERE id=$1',
          ['GS-1025'],
        )
      ).rows[0];
      await request(app)
        .get('/uploads/' + row.final_archive_key)
        .expect(404);
      await request(app).get(path).expect(401);
      const file = join(folder, row.final_archive_key);
      await writeFile(file, Buffer.from('corrupt'));
      await error(await download(), 404, 'NOT_FOUND');
      await rm(file);
      await error(await download(), 404, 'NOT_FOUND');
    },
  );
});
