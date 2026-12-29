import { text } from 'node:stream/consumers';

export function readPathId(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export async function readBody(req) {
  const body = await text(req);
  try {
    const payload = JSON.parse(body);
    return isObject(payload) ? payload : {};
  } catch {
    return {};
  }
}

export function isDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return false;
  const date = new Date(`${value}T00:00:00Z`);
  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

export function isTime(value) {
  return typeof value === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
}
