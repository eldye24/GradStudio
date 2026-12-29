import { randomBytes, randomUUID } from 'node:crypto';
import { HttpError } from '../middleware/http-error.js';
import { transaction } from '../db/chat.js';
import { readBooking } from '../db/bookings.js';
import * as db from '../db/payments.js';
import { gatewayConfig, checkoutUrl } from './vnpay.js';

const iso = (date) => new Date(date).toISOString().replace('.000Z', 'Z');
const validId = (value) =>
  typeof value === 'string' && Boolean(value.trim()) && !value.includes('\0');
const invalid = (details) =>
  new HttpError(
    400,
    'VALIDATION_ERROR',
    'Invalid payment parameters.',
    details,
  );
const field = (name, message) => ({ field: name, message });
const conflict = (code, message) => new HttpError(409, code, message);
const missing = () =>
  new HttpError(404, 'NOT_FOUND', 'Payment session or booking was not found.');
export function validateId(id) {
  if (!validId(id))
    throw invalid([
      field('sessionId', 'Must be a non-empty string without NUL characters.'),
    ]);
}

function inputBody(body) {
  if (body === null || typeof body !== 'object' || Array.isArray(body))
    throw invalid([field('body', 'Must be an object.')]);
  const errors = [];
  if (!validId(body.bookingId))
    errors.push(
      field('bookingId', 'Must be a non-empty string without NUL characters.'),
    );
  if (!['deposit', 'final'].includes(body.phase))
    errors.push(field('phase', 'Must be deposit or final.'));
  const returnUrl = validId(body.bookingId)
    ? '/booking/' + encodeURIComponent(body.bookingId) + '/payment-result'
    : null;
  if (
    body.returnUrl !== undefined &&
    (typeof body.returnUrl !== 'string' || body.returnUrl !== returnUrl)
  )
    errors.push(
      field(
        'returnUrl',
        'Must be the local payment result path for this booking.',
      ),
    );
  if (errors.length) throw invalid(errors);
  // Explicit allowlist: monetary, identity, status and gateway overrides are ignored.
  return { bookingId: body.bookingId, phase: body.phase, returnUrl };
}

function eligible(booking, phase) {
  if (phase === 'deposit' ? booking.deposit_paid : booking.remaining_paid)
    throw conflict(
      'DUPLICATE_PAYMENT',
      'This payment phase has already been paid.',
    );
  if (phase === 'deposit') {
    if (booking.status !== 'Chờ cọc 30%')
      throw conflict(
        'INVALID_STATE_TRANSITION',
        'Booking is not awaiting a deposit.',
      );
  } else {
    if (booking.status !== 'Đã đặt lịch' || !booking.deposit_paid)
      throw conflict(
        'INVALID_STATE_TRANSITION',
        'Final payment requires a confirmed booking and paid deposit.',
      );
    if (!booking.photography_done)
      throw conflict(
        'INVALID_STATE_TRANSITION',
        'Complete photography before paying the remaining 70%.',
      );
    if (!booking.selected_ids.length)
      throw conflict(
        'INVALID_STATE_TRANSITION',
        'Choose photos before paying the remaining 70%.',
      );
    if (
      booking.selected_ids.length > booking.edited_photo_limit ||
      !booking.selected_ids.every((id) =>
        booking.previews.some((photo) => photo.id === id),
      )
    ) {
      throw conflict(
        'INVALID_STATE_TRANSITION',
        'Saved photo selection is invalid.',
      );
    }
  }
}

function provider(row) {
  return {
    provider: row.provider,
    providerTxnRef: row.provider_txn_ref,
    providerTransactionNo: row.provider_transaction_no,
    providerResponseCode: row.provider_response_code,
    providerTransactionStatus: row.provider_transaction_status,
    reconciliationRequired: row.reconciliation_required,
    reconciliationReason: row.reconciliation_reason,
  };
}
function basic(row) {
  return {
    sessionId: row.id,
    bookingId: row.booking_id,
    phase: row.phase,
    amount: Number(row.expected_amount),
    currency: row.currency,
    status: row.status,
  };
}

// Reuse only the persisted original PAY request, never reconstruct or re-sign it.
// The database is trusted storage; validate its legacy bindings without returning it on mismatch.
function storedCheckout(row) {
  try {
    const url = new URL(row.checkout_url),
      q = url.searchParams;
    if (
      row.provider !== 'vnpay' ||
      url.origin !== 'https://sandbox.vnpayment.vn' ||
      url.pathname !== '/paymentv2/vpcpay.html' ||
      url.username ||
      url.password ||
      url.hash ||
      [...q.keys()].length !== new Set(q.keys()).size
    )
      return null;
    const time = (date) =>
      new Date(date.getTime() + 7 * 3600000)
        .toISOString()
        .slice(0, 19)
        .replace(/[-:T]/g, '');
    const expected = {
      vnp_Version: '2.1.0',
      vnp_Command: 'pay',
      vnp_TmnCode: row.merchant_code,
      vnp_TxnRef: row.provider_txn_ref,
      vnp_Amount: (BigInt(row.expected_amount) * 100n).toString(),
      vnp_CurrCode: row.currency,
      vnp_CreateDate: time(row.created_at),
      vnp_ExpireDate: time(row.expires_at),
      vnp_OrderInfo: row.order_info,
      vnp_IpAddr: row.request_ip,
      vnp_OrderType: 'other',
      vnp_Locale: 'vn',
      vnp_ReturnUrl: 'http://localhost:4173/payment/vnpay-return',
    };
    if (
      [...q.keys()].length !== Object.keys(expected).length + 1 ||
      !/^[a-f0-9]{128}$/i.test(q.get('vnp_SecureHash') ?? '') ||
      Object.entries(expected).some(
        ([key, value]) => !value || q.get(key) !== value,
      )
    )
      return null;
    return row.checkout_url;
  } catch {
    return null;
  }
}

export async function pendingPayment({ pool }, user, bookingId, phase) {
  if (!validId(bookingId))
    throw invalid([
      field('bookingId', 'Must be a non-empty string without NUL characters.'),
    ]);
  if (!['deposit', 'final'].includes(phase))
    throw invalid([field('phase', 'Must be deposit or final.')]);
  return transaction(
    pool,
    async (client) => {
      const booking = await readBooking(client, bookingId);
      if (!booking) throw missing();
      if (user.role !== 'Customer' || booking.customer_id !== user.id)
        throw new HttpError(403, 'FORBIDDEN', 'You do not own this booking.');
      const now = new Date(),
        row = await db.latestSession(client, bookingId, phase, now);
      const risk = await db.phaseRisk(client, bookingId, phase);
      let allowed = true;
      try {
        eligible(booking, phase);
      } catch (error) {
        if (!(error instanceof HttpError) || error.status !== 409) throw error;
        allowed = false;
      }
      const result = {
        session: null,
        bookingStatus: booking.status,
        depositHeldReason:
          booking.status === 'Chờ cọc 30%' && booking.deposit_paid
            ? 'schedule-taken-by-other-booking'
            : null,
        canCheckout:
          allowed &&
          !risk &&
          !(await db.hasActiveSession(client, bookingId, now)),
      };
      if (!row) return result;
      const expired =
        row.status === 'Chờ thanh toán' &&
        !row.processed_at &&
        !row.reconciliation_required &&
        now >= row.expires_at;
      const url = storedCheckout(row);
      const reason = risk
        ? 'reconciliation-required'
        : row.processed_at || row.status !== 'Chờ thanh toán'
          ? 'processed'
          : expired
            ? 'expired'
            : !allowed
              ? 'ineligible'
              : !url
                ? 'checkout-unavailable'
                : null;
      result.session = {
        ...basic(row),
        status: expired ? 'Thất bại' : row.status,
        ...provider(row),
        createdAt: iso(row.created_at),
        expiresAt: iso(row.expires_at),
        processedAt: row.processed_at ? iso(row.processed_at) : null,
        failureReason: expired ? 'timeout' : row.failure_reason,
        checkoutUrl: reason ? null : url,
        resumeUnavailableReason: reason,
      };
      return result;
    },
    { readOnly: true },
  );
}

export async function createCheckout({ pool, config }, user, body, ip) {
  const input = inputBody(body);
  return transaction(pool, async (client) => {
    // Follow the existing chat/booking owner-first order. Never take a session lock
    // before its booking; a future callback must use this same order.
    const initial = await readBooking(client, input.bookingId);
    if (!initial) throw missing();
    if (initial.customer_id !== user.id)
      throw new HttpError(403, 'FORBIDDEN', 'You do not own this booking.');
    const account = (
      await client.query(
        'SELECT id,active FROM gradstudio.users WHERE id=$1 FOR UPDATE',
        [user.id],
      )
    ).rows[0];
    if (!account?.active)
      throw new HttpError(
        401,
        'UNAUTHORIZED',
        'Account is missing or inactive.',
      );
    if (!(await db.lockBooking(client, input.bookingId))) throw missing();
    // READ COMMITTED re-read after waiting: paid evidence/tasks/selection may have changed.
    const booking = await readBooking(client, input.bookingId);
    if (booking.customer_id !== user.id)
      throw new HttpError(403, 'FORBIDDEN', 'You do not own this booking.');
    if (await db.phaseRisk(client, booking.id, input.phase))
      throw conflict(
        'PAYMENT_RECONCILIATION_REQUIRED',
        'This payment phase requires offline reconciliation before another charge.',
      );
    const pending = await db.pendingSessions(client, booking.id);
    const now = Date.now();
    for (const old of pending) {
      if (now < old.expires_at.getTime())
        throw conflict(
          'PENDING_PAYMENT_BLOCK',
          'Payment is pending until ' + iso(old.expires_at) + '.',
        );
      if (old.processed_at || old.reconciliation_required)
        throw conflict(
          'PAYMENT_RECONCILIATION_REQUIRED',
          'The existing payment requires reconciliation.',
        );
    }
    eligible(booking, input.phase);
    const gateway = gatewayConfig(config);
    const createdAt = new Date(Math.floor(now / 1000) * 1000),
      expiresAt = new Date(createdAt.getTime() + 900000);
    const session = {
      id: 'pay_' + randomUUID(),
      bookingId: booking.id,
      phase: input.phase,
      reference: randomBytes(16).toString('hex'),
      merchant: gateway.tmnCode,
      amount:
        input.phase === 'deposit'
          ? booking.deposit_amount
          : booking.remaining_amount,
      orderInfo:
        'GradStudio ' +
        booking.id.replace(/[^A-Za-z0-9]/g, '') +
        ' ' +
        input.phase,
      returnUrl: input.returnUrl,
      ip,
      createdAt,
      expiresAt,
    };
    // Validate and sign before writes. Any later insert failure rolls retirement back too.
    session.checkoutUrl = checkoutUrl(gateway, session);
    for (const old of pending) await db.retireTimeout(client, old.id);
    const row = await db.insertSession(client, session);
    return {
      session: {
        ...basic(row),
        timeoutMinutes: 15,
        checkoutUrl: row.checkout_url,
        returnUrl: row.return_url,
        createdAt: iso(row.created_at),
        expiresAt: iso(row.expires_at),
        ...provider(row),
      },
    };
  });
}

export async function sessionDetail({ pool }, user, id) {
  validateId(id);
  return transaction(
    pool,
    async (client) => {
      const row = await db.readSession(client, id);
      if (!row) throw missing();
      const booking = await readBooking(client, row.booking_id);
      if (user.role !== 'Admin' && booking.customer_id !== user.id)
        throw new HttpError(
          403,
          'FORBIDDEN',
          'You do not own this payment session.',
        );
      // Derived timeout only: preserve processed/reconciliation results, no provider invention.
      const expired =
        row.status === 'Chờ thanh toán' &&
        !row.processed_at &&
        !row.reconciliation_required &&
        Date.now() >= row.expires_at.getTime();
      return {
        session: {
          ...basic(row),
          status: expired ? 'Thất bại' : row.status,
          expiresAt: iso(row.expires_at),
          ...provider(row),
          failureReason: expired ? 'timeout' : row.failure_reason,
          processedAt: row.processed_at ? iso(row.processed_at) : null,
        },
        bookingStatus: booking.status,
        depositHeldReason:
          booking.status === 'Chờ cọc 30%' && booking.deposit_paid
            ? 'schedule-taken-by-other-booking'
            : null,
      };
    },
    { readOnly: true },
  );
}
