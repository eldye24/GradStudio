import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { HttpError } from '../middleware/http-error.js';

const checksumFields = ['vnp_SecureHash', 'vnp_SecureHashType'];
const invalid = (details) =>
  new HttpError(
    400,
    'VALIDATION_ERROR',
    'Invalid payment verification payload.',
    details,
  );
const detail = (field, message) => ({
  field: 'vnpayReturnQuery' + (field ? '.' + field : ''),
  message,
});

function validPayDate(value) {
  if (!/^(?!0000)\d{14}$/.test(value)) return false;
  const stamp =
    value.slice(0, 4) +
    '-' +
    value.slice(4, 6) +
    '-' +
    value.slice(6, 8) +
    'T' +
    value.slice(8, 10) +
    ':' +
    value.slice(10, 12) +
    ':' +
    value.slice(12, 14) +
    '+07:00';
  const instant = Date.parse(stamp);
  return (
    Number.isFinite(instant) &&
    new Date(instant + 7 * 3600000)
      .toISOString()
      .slice(0, 19)
      .replace(/[-:T]/g, '') === value
  );
}

// Incoming PAY differs from outgoing PAY: empty optional values are signed pairs.
// Decode each key/value exactly once; never collapse duplicates using URLSearchParams.
export function parseReturn(body) {
  if (body === null || typeof body !== 'object' || Array.isArray(body))
    throw invalid([{ field: 'body', message: 'Must be an object.' }]);
  const errors = [];
  if (Object.hasOwn(body, 'outcome'))
    errors.push({
      field: 'outcome',
      message: 'Client-supplied payment outcomes are not accepted.',
    });
  const raw = body.vnpayReturnQuery;
  if (typeof raw !== 'string' || !raw.length)
    errors.push(detail('', 'A non-empty raw VNPay return query is required.'));
  else if (
    Buffer.byteLength(raw, 'utf8') > 8192 ||
    raw.startsWith('?') ||
    /[#<>\u0000-\u001f\u007f]/.test(raw) ||
    raw.includes('://')
  )
    errors.push(
      detail(
        '',
        'Must be a raw return query of 1–8192 UTF-8 bytes without URL, fragment or HTML.',
      ),
    );
  if (errors.length) throw invalid(errors);
  const fields = Object.create(null);
  try {
    for (const pair of raw.split('&')) {
      const equals = pair.indexOf('=');
      if (equals < 1) throw new Error();
      const decode = (value) => decodeURIComponent(value.replaceAll('+', ' '));
      const key = decode(pair.slice(0, equals)),
        value = decode(pair.slice(equals + 1));
      if (
        !/^vnp_[A-Za-z0-9_]+$/.test(key) ||
        Object.hasOwn(fields, key) ||
        /[\u0000-\u001f\u007f]/.test(value)
      )
        throw new Error();
      // encodeURIComponent also rejects an unpaired surrogate supplied in JSON.
      encodeURIComponent(value);
      fields[key] = value;
    }
  } catch {
    throw invalid([
      detail(
        '',
        'Malformed form encoding, duplicate keys or disallowed return fields.',
      ),
    ]);
  }
  const required = {
    vnp_TmnCode: /^[A-Za-z0-9]{8}$/,
    vnp_TxnRef: /^[A-Za-z0-9]{1,100}$/,
    vnp_Amount: /^\d{1,12}$/,
    vnp_BankCode: /^[A-Za-z0-9]{3,20}$/,
    vnp_TransactionNo: /^\d{1,15}$/,
    vnp_ResponseCode: /^\d{2}$/,
    vnp_TransactionStatus: /^\d{2}$/,
    vnp_SecureHash: /^[a-fA-F0-9]{128}$/,
  };
  for (const [key, format] of Object.entries(required))
    if (!Object.hasOwn(fields, key) || !format.test(fields[key]))
      errors.push(detail(key, 'Required field has an invalid format.'));
  if (!fields.vnp_OrderInfo || [...fields.vnp_OrderInfo].length > 255)
    errors.push(detail('vnp_OrderInfo', 'Must contain 1–255 characters.'));
  for (const [key, format] of [
    ['vnp_BankTranNo', /^[A-Za-z0-9]{1,255}$/],
    ['vnp_CardType', /^[A-Za-z]{2,20}$/],
  ]) {
    if (fields[key] && !format.test(fields[key]))
      errors.push(detail(key, 'Invalid optional field format.'));
  }
  if (fields.vnp_PayDate && !validPayDate(fields.vnp_PayDate))
    errors.push(
      detail('vnp_PayDate', 'Must be a valid GMT+7 yyyyMMddHHmmss timestamp.'),
    );
  if (
    Object.hasOwn(fields, 'vnp_SecureHashType') &&
    !/^HmacSHA512$/i.test(fields.vnp_SecureHashType)
  )
    errors.push(detail('vnp_SecureHashType', 'Only HmacSHA512 is accepted.'));
  if (errors.length) throw invalid(errors);
  return fields;
}

export function verifyReturn(fields, secret) {
  const signedFields = Object.fromEntries(
    Object.entries(fields).filter(([key]) => !checksumFields.includes(key)),
  );
  const canonical = Object.keys(signedFields)
    .sort()
    .map(
      (key) =>
        encodeURIComponent(key) +
        '=' +
        encodeURIComponent(signedFields[key]).replaceAll('%20', '+'),
    )
    .join('&');
  const expected = createHmac('sha512', secret)
    .update(canonical, 'utf8')
    .digest();
  const received = Buffer.from(fields.vnp_SecureHash, 'hex');
  if (
    received.length !== expected.length ||
    !timingSafeEqual(expected, received)
  )
    throw new HttpError(
      400,
      'PAYMENT_SIGNATURE_INVALID',
      'VNPay signature verification failed.',
      [detail('vnp_SecureHash', 'VNPay signature verification failed.')],
    );
  return {
    fields: signedFields,
    hash: createHash('sha256').update(canonical, 'utf8').digest('hex'),
  };
}
