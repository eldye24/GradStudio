import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { setup } from '../test-support/g8.js';

test(
  'S1 S4 S5 real preview upload batches on PostgreSQL',
  { timeout: 120000 },
  async (t) => {
    const c = await setup(t);
    t.beforeEach(c.reset);
    await t.test(
      'S5 PNG/JPEG/WebP bytes persist with safe generated paths and incremental galleries',
      async () => {
        const inputs = [
          { bytes: c.png },
          { bytes: c.jpeg, filename: '../../index.js', mime: 'image/jpeg' },
          { bytes: c.webp, filename: 'sample.webp', mime: 'image/webp' },
        ];
        const r = await c.upload(inputs).expect(201);
        assert.equal(r.body.addedCount, 3);
        assert.equal(r.body.totalPreviewCount, 3);
        assert.equal(r.body.previewPhotos.length, 3);
        for (const [i, p] of r.body.previewPhotos.entries()) {
          assert.ok(p.id);
          assert.equal(p.uploadedBy, 'Tuấn');
          assert.ok(Date.parse(p.uploadedAt));
          assert.equal(p.url, `/api/bookings/GS-1027/previews/${p.id}`);
          const row = (
            await c.pool.query(
              'SELECT * FROM gradstudio.preview_photos WHERE id=$1',
              [p.id],
            )
          ).rows[0];
          assert.ok(!row.storage_key.includes('..'));
          assert.ok(!row.storage_key.includes('index.js'));
          assert.deepEqual(
            await readFile(join(c.folder, row.storage_key)),
            inputs[i].bytes,
          );
          assert.equal(
            row.mime_type,
            ['image/png', 'image/jpeg', 'image/webp'][i],
          );
        }
        const second = await c.upload([{ bytes: c.png }]).expect(201);
        assert.equal(second.body.addedCount, 1);
        assert.equal(second.body.totalPreviewCount, 4);
        assert.equal(second.body.previewPhotos.length, 1);
      },
    );
    await t.test(
      'S5 invalid batches leave existing files and metadata untouched',
      async () => {
        await c.upload([{ bytes: c.png }]).expect(201);
        const before = await c.snapshot();
        const badBatches = [
          [],
          [{ bytes: Buffer.alloc(0) }],
          [
            {
              bytes: Buffer.from('<html>bad</html>'),
              filename: 'photo.jpg',
              mime: 'image/jpeg',
            },
          ],
          [{ bytes: c.png }, { bytes: Buffer.from('html') }],
          [{ bytes: c.png, field: 'other' }],
          Array.from({ length: 11 }, () => ({ bytes: c.png })),
          [{ bytes: c.png, filename: 'a'.repeat(121) }],
          [{ bytes: Buffer.alloc(5242881) }],
        ];
        for (const batch of badBatches) {
          const r = await c.upload(batch);
          assert.ok([400, 413].includes(r.status), JSON.stringify(r.body));
          assert.equal(r.body.error.code, 'VALIDATION_ERROR');
          assert.ok(
            r.body.error.details.some((x) => x.field.startsWith('photos')),
          );
          assert.deepEqual(await c.snapshot(), before);
        }
        const max = Buffer.alloc(5242880);
        c.png.copy(max);
        await c.upload([{ bytes: max }]).expect(201);
      },
    );
    await t.test(
      'S4 authorization and booking state are checked before upload storage',
      async () => {
        await c.upload([{ bytes: c.png }], 'mai').expect(201);
        const before = await c.snapshot();
        for (const name of ['linh', 'thao', 'superadmin', 'staff3'])
          await c.upload([{ bytes: c.png }], name).expect(403);
        for (const name of [null, 'invalid'])
          await c.upload([{ bytes: c.png }], name).expect(401);
        assert.deepEqual(await c.snapshot(), before);
        for (const [status, extra] of [
          ['Chờ cọc 30%', ''],
          [
            'Hoàn thành',
            ",completed_at=now(),final_file_url='https://example.test/final'",
          ],
          ['Đã hủy', ",cancel_reason='test cancellation'"],
        ]) {
          await c.pool.query(
            'UPDATE gradstudio.bookings SET status=$1' +
              extra +
              " WHERE id='GS-1027'",
            [status],
          );
          await c.upload([{ bytes: c.png }]).expect(409);
          assert.deepEqual(await c.snapshot(), before);
        }
        await c.upload([{ bytes: c.png }], 'tuan', 'missing').expect(404);
        await c.upload([{ bytes: c.png }], 'tuan', '%00').expect(400);
      },
    );
    await t.test(
      'S5 multipart truncation and DB failure roll back full batches and clean disk',
      async () => {
        await c.upload([{ bytes: c.png }]).expect(201);
        const before = await c.snapshot();
        const malformed = await c
          .auth(
            (await import('supertest'))
              .default(c.app)
              .post('/api/bookings/GS-1027/previews'),
          )
          .set('Content-Type', 'multipart/form-data; boundary=foo')
          .send(
            '--foo\r\nContent-Disposition: form-data; name="photos"; filename="test.png"\r\nContent-Type: image/png\r\n\r\nbroken',
          );
        assert.equal(malformed.status, 400);
        assert.deepEqual(await c.snapshot(), before);
        await c.pool.query(
          `CREATE FUNCTION gradstudio.g8_reject() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'controlled test failure'; END $$`,
        );
        await c.pool.query(
          'CREATE TRIGGER g8_reject BEFORE INSERT ON gradstudio.preview_photos FOR EACH ROW EXECUTE FUNCTION gradstudio.g8_reject()',
        );
        try {
          await c.upload([{ bytes: c.png }, { bytes: c.jpeg }]).expect(500);
          assert.deepEqual(await c.snapshot(), before);
        } finally {
          await c.pool.query(
            'DROP TRIGGER g8_reject ON gradstudio.preview_photos',
          );
          await c.pool.query('DROP FUNCTION gradstudio.g8_reject()');
        }
      },
    );
  },
);
