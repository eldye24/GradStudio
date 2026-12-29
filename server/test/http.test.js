import assert from 'node:assert/strict';
import { test } from 'node:test';
import express from 'express';
import request from 'supertest';
import { createApp } from '../src/app.js';

function testApp() {
  const apiRouter = express.Router();
  apiRouter.post('/test-json', (req, res) => res.json({ received: req.body }));
  apiRouter.get('/test-error', async () => {
    throw new Error('private database diagnostic');
  });
  return createApp({ apiRouter });
}

test('unknown API route returns the canonical 404 envelope', async () => {
  const response = await request(createApp())
    .get('/api/not-implemented')
    .expect(404)
    .expect('Content-Type', /json/);
  assert.deepEqual(response.body, {
    error: { code: 'NOT_FOUND', message: 'API route not found.', details: [] },
  });
});

test('JSON parser accepts valid input and rejects malformed JSON over HTTP', async () => {
  const app = testApp();
  const good = await request(app)
    .post('/api/test-json')
    .send({ hello: 'world' })
    .expect(200);
  assert.deepEqual(good.body, { received: { hello: 'world' } });
  const bad = await request(app)
    .post('/api/test-json')
    .set('Content-Type', 'application/json')
    .send('{"hello":')
    .expect(400);
  assert.deepEqual(bad.body, {
    error: {
      code: 'VALIDATION_ERROR',
      message: 'Invalid JSON body.',
      details: [{ field: 'body', message: 'Must contain valid JSON.' }],
    },
  });
});

test('unexpected async errors return safe 500 without internal details', async () => {
  const response = await request(testApp()).get('/api/test-error').expect(500);
  assert.deepEqual(response.body, {
    error: {
      code: 'INTERNAL_ERROR',
      message: 'An unexpected error occurred.',
      details: [],
    },
  });
  assert.doesNotMatch(response.text, /private|stack|database/);
});

test('JSON body limit returns a validation envelope over HTTP', async () => {
  const response = await request(testApp())
    .post('/api/test-json')
    .send({ text: 'a'.repeat(102400) })
    .expect(413);
  assert.equal(response.body.error.code, 'VALIDATION_ERROR');
  assert.equal(response.body.error.details[0].field, 'body');
});

test('production app exposes no test routes or CORS origin', async () => {
  const response = await request(createApp())
    .get('/api/test-error')
    .set('Origin', 'http://attacker.example')
    .expect(404);
  assert.equal(response.headers['access-control-allow-origin'], undefined);
});
