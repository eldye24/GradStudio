import { setTimeout } from 'node:timers/promises';

const delays = new Map([
  ['normal', 150],
  ['slow', 2_000],
  ['error', 0],
  ['empty', 0],
]);

export function getMockMode(value = process.env.MOCK_MODE) {
  return delays.has(value) ? value : 'normal';
}

export function waitForMockMode(mode) {
  const delay = delays.get(mode);
  if (delay > 0) return setTimeout(delay);
}

export function shouldForceError(mode, method, pathname) {
  return (
    mode === 'error' && !(method === 'POST' && pathname === '/api/auth/login')
  );
}

export function emptyArrays(_key, value) {
  return Array.isArray(value) ? [] : value;
}
