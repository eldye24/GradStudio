import test from 'node:test';
import assert from 'node:assert/strict';
import { shouldClearRejectedSession } from '../src/context/authRecovery.js';

test('401 clears the active rejected session even when browser storage was removed', () => {
  assert.equal(
    shouldClearRejectedSession('expired', 'expired', undefined),
    true,
  );
  assert.equal(
    shouldClearRejectedSession('expired', 'expired', 'expired'),
    true,
  );
});

test('late 401 never clears a newer session or an unrelated anonymous request', () => {
  assert.equal(shouldClearRejectedSession('old', 'new', 'new'), false);
  assert.equal(shouldClearRejectedSession('old', 'old', 'new'), false);
  assert.equal(shouldClearRejectedSession(undefined, 'new', 'new'), false);
  assert.equal(shouldClearRejectedSession('old', undefined, undefined), false);
});
