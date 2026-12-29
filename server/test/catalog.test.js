import assert from 'node:assert/strict';
import { test } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { createPool } from '../src/db/pool.js';
import { migrate } from '../src/db/migrate.js';
import { managedTables } from '../src/db/fixtures.js';
import { resolveTestDatabaseUrl } from '../test-support/database-url.js';

const extras = [
  {
    code: 'makeup',
    label: 'Trang điểm chuyên nghiệp',
    requiresStaffRole: 'makeup',
  },
  {
    code: 'costume',
    label: 'Thuê lễ phục tốt nghiệp',
    requiresStaffRole: null,
  },
];
const summary = {
  id: 'package / unusual',
  name: 'Test package',
  serviceType: 'Tốt nghiệp cá nhân',
  durationMinutes: 120,
  makeupIncluded: true,
  editedPhotoLimit: 30,
  price: 1800000,
  priceUnit: 'per_booking',
  depositPercent: 30,
  depositAmount: 540000,
  includes: ['Two hours', 'Thirty photos'],
};
const second = {
  ...summary,
  id: 'pkg_person',
  name: 'Per person',
  serviceType: 'Kỷ yếu lớp',
  durationMinutes: 180,
  makeupIncluded: false,
  editedPhotoLimit: 40,
  price: 350000,
  priceUnit: 'per_person',
  depositAmount: 105000,
  includes: [],
};
const gallery = Array.from({ length: 55 }, (_, i) => ({
  id: `gal_${String(i).padStart(2, '0')}`,
  title: `Portfolio ${i}`,
  serviceType: i % 2 ? second.serviceType : summary.serviceType,
  imageUrl: `/assets/gallery/${i}.svg`,
  alt: `Illustration ${i}`,
  photographerName: `Photographer ${i}`,
}));
const reviews = Array.from({ length: 35 }, (_, i) => ({
  id: `rev_${String(i).padStart(2, '0')}`,
  customerName: `Customer ${i}`,
  packageName: i % 2 ? second.name : summary.name,
  rating: i < 4 ? 4 : 5,
  comment: `Review ${i}`,
  createdAt: `2026-10-${String(1 + Math.floor(i / 2)).padStart(2, '0')}T08:30:00Z`,
})).reverse();

test(
  'public catalog HTTP contract with isolated real PostgreSQL fixtures',
  { timeout: 60000 },
  async (t) => {
    const url = resolveTestDatabaseUrl();
    const pool = createPool({ databaseUrl: url.href });
    // Keep the real pool on one connection so every HTTP query shares this rollback-only transaction.
    pool.options.max = 1;
    const app = createApp({ pool });
    const get = async (path) =>
      (await request(app).get(`/api/catalog/${path}`).expect(200)).body;
    const invalid = async (path, fields) => {
      const response = await request(app)
        .get(`/api/catalog/${path}`)
        .expect(400);
      assert.deepEqual(Object.keys(response.body), ['error']);
      assert.deepEqual(Object.keys(response.body.error).sort(), [
        'code',
        'details',
        'message',
      ]);
      assert.equal(response.body.error.code, 'VALIDATION_ERROR');
      assert.equal(typeof response.body.error.message, 'string');
      if (/^(gallery|reviews)\?/.test(path))
        assert.equal(response.body.error.message, 'Invalid query parameters.');
      assert.deepEqual(
        response.body.error.details.map((d) => d.field).sort(),
        [...fields].sort(),
      );
      for (const detail of response.body.error.details) {
        assert.deepEqual(Object.keys(detail).sort(), ['field', 'message']);
        assert.ok(detail.message.length > 0);
      }
      assert.doesNotMatch(response.text, /SELECT|stack|password_hash/);
    };
    try {
      await pool.query('BEGIN');
      const target = (await pool.query('SELECT current_database() AS name'))
        .rows[0].name;
      assert.equal(target, decodeURIComponent(url.pathname.slice(1)));
      t.diagnostic(
        `Dedicated catalog test target: ${url.hostname}:${url.port || '5432'}/${target}; rollback-only fixtures`,
      );
      await migrate(pool);
      await pool.query(
        `TRUNCATE ${managedTables.map((name) => `gradstudio.${name}`).join(', ')}`,
      );
      // Reverse insertion order and tied sort values expose accidental reliance on insertion order.
      for (const [id, type, price, unit, sort] of [
        ['srv_z', second.serviceType, 350000, 'per_person', 1],
        ['srv_empty', 'x'.repeat(80), 0, 'per_booking', 2],
        ['srv_a', summary.serviceType, 1800000, 'per_booking', 1],
      ])
        await pool.query(
          'INSERT INTO gradstudio.services VALUES ($1,$2,$3,$4,$5,$6)',
          [id, type, `Description ${id}`, price, unit, sort],
        );
      for (const [p, service] of [
        [second, 'srv_z'],
        [summary, 'srv_a'],
      ]) {
        await pool.query(
          `INSERT INTO gradstudio.packages
        (id,service_id,name,duration_minutes,makeup_included,edited_photo_limit,price,deposit_percent,includes,sort_order)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,0)`,
          [
            p.id,
            service,
            p.name,
            p.durationMinutes,
            p.makeupIncluded,
            p.editedPhotoLimit,
            p.price,
            p.depositPercent,
            p.includes,
          ],
        );
      }
      await pool.query(`INSERT INTO gradstudio.packages
      (id,service_id,name,duration_minutes,makeup_included,edited_photo_limit,price,includes,sort_order)
      VALUES ('pkg_a','srv_a','Another',60,false,10,101,'{}',0)`);
      for (const [i, g] of [...gallery.entries()].reverse())
        await pool.query(
          'INSERT INTO gradstudio.gallery_items VALUES ($1,$2,$3,$4,$5,$6,$7)',
          [
            g.id,
            i % 2 ? 'srv_z' : 'srv_a',
            g.title,
            g.imageUrl,
            g.alt,
            g.photographerName,
            Math.floor(i / 2),
          ],
        );
      for (const r of [...reviews].reverse())
        await pool.query(
          'INSERT INTO gradstudio.reviews VALUES ($1,$2,$3,$4,$5,$6)',
          [
            r.id,
            r.packageName === summary.name ? summary.id : second.id,
            r.customerName,
            r.rating,
            r.comment,
            r.createdAt,
          ],
        );

      await t.test(
        'S3 real catalog returns 200 and expected data without granting cross-origin access',
        async () => {
          const baseline = await request(app)
            .get('/api/catalog/services')
            .expect(200)
            .expect('Content-Type', /json/);
          assert.deepEqual(
            baseline.body.services.map((service) => service.id),
            ['srv_a', 'srv_z', 'srv_empty'],
          );
          assert.equal(
            baseline.body.services[0].packages.find(
              (pkg) => pkg.id === summary.id,
            ).price,
            1800000,
          );
          for (const origin of ['http://attacker.example', 'null']) {
            const response = await request(app)
              .get('/api/catalog/services')
              .set('Origin', origin)
              .expect(200)
              .expect('Content-Type', /json/);
            assert.deepEqual(response.body, baseline.body);
            assert.equal(
              response.headers['access-control-allow-origin'],
              undefined,
            );
            assert.equal(
              response.headers['access-control-allow-credentials'],
              undefined,
            );
          }
        },
      );

      await t.test(
        'services projects only contract fields, prices, packages and exact filters',
        async () => {
          const another = {
            ...summary,
            id: 'pkg_a',
            name: 'Another',
            durationMinutes: 60,
            makeupIncluded: false,
            editedPhotoLimit: 10,
            price: 101,
            depositAmount: 30,
            includes: [],
          };
          const services = [
            {
              id: 'srv_a',
              serviceType: summary.serviceType,
              description: 'Description srv_a',
              startingPrice: 1800000,
              priceUnit: 'per_booking',
              packages: [summary, another],
            },
            {
              id: 'srv_z',
              serviceType: second.serviceType,
              description: 'Description srv_z',
              startingPrice: 350000,
              priceUnit: 'per_person',
              packages: [second],
            },
            {
              id: 'srv_empty',
              serviceType: 'x'.repeat(80),
              description: 'Description srv_empty',
              startingPrice: 0,
              priceUnit: 'per_booking',
              packages: [],
            },
          ];
          assert.deepEqual(await get('services'), { services });
          assert.deepEqual(
            await get(
              `services?serviceType=${encodeURIComponent(summary.serviceType)}`,
            ),
            { services: [services[0]] },
          );
          assert.deepEqual(
            await get(`services?serviceType=${'x'.repeat(80)}`),
            { services: [services[2]] },
          );
          assert.deepEqual(await get('services?serviceType=unknown'), {
            services: [],
          });
          assert.deepEqual(await get('services?serviceType=Tốt'), {
            services: [],
          });
          assert.deepEqual(await get('services?unknown=ignored'), { services });
        },
      );

      await t.test(
        'package detail supports existing nonempty IDs, both price units and derived amounts',
        async () => {
          for (const p of [summary, second])
            assert.deepEqual(
              await get(`packages/${encodeURIComponent(p.id)}`),
              {
                package: {
                  ...p,
                  remainingAmount: p.price - p.depositAmount,
                  availableExtras: extras,
                },
              },
            );
          const result = await request(app)
            .get('/api/catalog/packages/pkg_unknown')
            .expect(404);
          assert.deepEqual(result.body, {
            error: {
              code: 'NOT_FOUND',
              message: "Package 'pkg_unknown' was not found.",
              details: [],
            },
          });
        },
      );

      await t.test(
        'gallery supports exact category filtering, default and boundary limits with stable ordering',
        async () => {
          assert.deepEqual(await get('gallery'), {
            items: gallery.slice(0, 12),
          });
          for (const limit of [1, 50])
            assert.deepEqual(await get(`gallery?limit=${limit}`), {
              items: gallery.slice(0, limit),
            });
          const matching = gallery.filter(
            (g) => g.serviceType === second.serviceType,
          );
          assert.deepEqual(
            await get(
              `gallery?serviceType=${encodeURIComponent(second.serviceType)}&limit=50`,
            ),
            { items: matching },
          );
          assert.deepEqual(await get('gallery?serviceType=unknown'), {
            items: [],
          });
          assert.deepEqual(await get('gallery?serviceType=Tốt'), { items: [] });
          assert.deepEqual(await get(`gallery?serviceType=${'x'.repeat(80)}`), {
            items: [],
          });
        },
      );

      await t.test(
        'reviews returns newest first, global aggregate independent of the limit and exact public fields',
        async () => {
          assert.deepEqual(await get('reviews'), {
            averageRating: 4.9,
            totalReviews: 35,
            reviews: reviews.slice(0, 6),
          });
          for (const limit of [1, 30])
            assert.deepEqual(await get(`reviews?limit=${limit}`), {
              averageRating: 4.9,
              totalReviews: 35,
              reviews: reviews.slice(0, limit),
            });
        },
      );

      await t.test(
        'validates scalar types, repeated keys, decimal integers and all query bounds before use',
        async () => {
          for (const endpoint of ['services', 'gallery']) {
            for (const query of [
              `serviceType=${'x'.repeat(81)}`,
              'serviceType=a&serviceType=b',
              'serviceType[]=a',
              'serviceType[foo]=a',
              'serviceType[$ne]=null',
            ])
              await invalid(`${endpoint}?${query}`, ['serviceType']);
          }
          for (const [endpoint, max] of [
            ['gallery', 50],
            ['reviews', 30],
          ]) {
            for (const value of [
              '',
              '0',
              '-1',
              String(max + 1),
              '1.5',
              'abc',
              '1e1',
              '0x10',
              'Infinity',
              'NaN',
              ' 1',
              '1 ',
            ]) {
              await invalid(`${endpoint}?limit=${encodeURIComponent(value)}`, [
                'limit',
              ]);
            }
            for (const query of [
              'limit=1&limit=2',
              'limit[]=1',
              'limit[x]=1',
              'limit[$ne]=null',
            ])
              await invalid(`${endpoint}?${query}`, ['limit']);
          }
          await invalid(`gallery?serviceType=${'x'.repeat(81)}&limit=0`, [
            'serviceType',
            'limit',
          ]);
        },
      );

      await t.test(
        'validates blank and malformed encoded package paths with field errors',
        async () => {
          for (const id of ['%20', '%20%20', '%E0%A4%A', '%FF'])
            await invalid(`packages/${id}`, ['packageId']);
        },
      );

      await t.test(
        'S1 catalog injection-like parameters never widen results, mutate PostgreSQL or cause 500; positive controls succeed',
        async () => {
          const snapshot = async () => {
            const result = {};
            for (const name of managedTables)
              result[name] = (
                await pool.query(
                  `SELECT to_jsonb(t) AS row FROM gradstudio.${name} t ORDER BY to_jsonb(t)::text`,
                )
              ).rows;
            return result;
          };
          const before = await snapshot();
          assert.equal((await get('services')).services.length, 3);
          assert.deepEqual(
            await get(`packages/${encodeURIComponent(summary.id)}`),
            {
              package: {
                ...summary,
                remainingAmount: 1260000,
                availableExtras: extras,
              },
            },
          );
          assert.deepEqual(await get('gallery?limit=1'), {
            items: gallery.slice(0, 1),
          });
          assert.equal((await get('reviews?limit=1')).totalReviews, 35);
          for (const payload of [
            "' OR '1'='1",
            "'; DROP TABLE gradstudio.users; --",
            '{"$ne":null}',
          ]) {
            const encoded = encodeURIComponent(payload);
            assert.deepEqual(await get(`services?serviceType=${encoded}`), {
              services: [],
            });
            assert.deepEqual(await get(`gallery?serviceType=${encoded}`), {
              items: [],
            });
            const missing = await request(app)
              .get(`/api/catalog/packages/${encoded}`)
              .expect(404);
            assert.equal(missing.body.error.code, 'NOT_FOUND');
            assert.deepEqual(missing.body.error.details, []);
            await invalid(`gallery?limit=${encoded}`, ['limit']);
            await invalid(`reviews?limit=${encoded}`, ['limit']);
          }
          assert.deepEqual(await snapshot(), before);
        },
      );

      await t.test(
        'empty catalog collections return 200 and zero review aggregate',
        async () => {
          await pool.query('DELETE FROM gradstudio.reviews');
          await pool.query('DELETE FROM gradstudio.gallery_items');
          await pool.query('DELETE FROM gradstudio.packages');
          await pool.query('DELETE FROM gradstudio.services');
          assert.deepEqual(await get('services'), { services: [] });
          assert.deepEqual(await get('gallery'), { items: [] });
          assert.deepEqual(await get('reviews'), {
            averageRating: 0,
            totalReviews: 0,
            reviews: [],
          });
        },
      );
    } finally {
      await pool.query('ROLLBACK');
      await pool.end();
    }
  },
);
