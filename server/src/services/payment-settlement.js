import { HttpError } from '../middleware/http-error.js';
import { transaction } from '../db/chat.js';
import { readBooking } from '../db/bookings.js';
import { lockBooking } from '../db/payments.js';
import { lockResources, confirmSchedule } from '../db/booking-schedule.js';
import * as db from '../db/payment-settlement.js';
import { gatewayConfig } from './vnpay.js';
import { parseReturn, verifyReturn } from './vnpay-return.js';
import { checkSchedule } from './schedule.js';

const iso = (date) => new Date(date).toISOString().replace('.000Z', 'Z');
const mismatch = () =>
  new HttpError(
    409,
    'PAYMENT_REFERENCE_MISMATCH',
    'Verified transaction conflicts with a payment session binding.',
  );
const envelope = (error) => ({
  error: { code: error.code, message: error.message, details: error.details },
});
const fieldError = (code, message, key) =>
  new HttpError(400, code, message, [
    { field: 'vnpayReturnQuery.' + key, message },
  ]);
function eligible(b, phase) {
  if (phase === 'deposit') return b.status === 'Chờ cọc 30%' && !b.deposit_paid;
  return (
    b.status === 'Đã đặt lịch' &&
    b.deposit_paid &&
    !b.remaining_paid &&
    b.photography_done &&
    b.selected_ids.length > 0 &&
    b.selected_ids.length <= b.edited_photo_limit &&
    b.selected_ids.every((id) => b.previews.some((p) => p.id === id))
  );
}
function response(s, b, f, { status, reason = null, failure = null }) {
  return {
    session: {
      sessionId: s.id,
      bookingId: s.booking_id,
      phase: s.phase,
      amount: Number(s.expected_amount),
      status,
      failureReason: failure,
      processedAt: iso(s.processed_at),
      provider: s.provider,
      providerTxnRef: s.provider_txn_ref,
      providerTransactionNo: f.vnp_TransactionNo,
      providerResponseCode: f.vnp_ResponseCode,
      providerTransactionStatus: f.vnp_TransactionStatus,
      reconciliationRequired: reason !== null,
      reconciliationReason: reason,
    },
    bookingStatus: b.status,
    depositHeldReason:
      b.status === 'Chờ cọc 30%' && b.deposit_paid
        ? 'schedule-taken-by-other-booking'
        : null,
    redirectUrl: s.return_url + '?sessionId=' + encodeURIComponent(s.id),
  };
}

export async function settleReturn({ pool, config }, user, body) {
  const parsed = parseReturn(body),
    gateway = gatewayConfig(config),
    result = verifyReturn(parsed, gateway.hashSecret),
    f = result.fields;
  const merchantError = () =>
    fieldError(
      'PAYMENT_MERCHANT_MISMATCH',
      'Verified merchant does not match this integration.',
      'vnp_TmnCode',
    );
  if (f.vnp_TmnCode !== gateway.tmnCode) throw merchantError();
  return transaction(pool, async (client) => {
    let s = await db.byReference(client, f.vnp_TxnRef);
    if (!s)
      throw new HttpError(404, 'NOT_FOUND', 'Payment session was not found.');
    let b = await readBooking(client, s.booking_id);
    if (b.customer_id !== user.id)
      throw new HttpError(
        403,
        'FORBIDDEN',
        'You do not own this payment session.',
      );
    // Match checkout/chat's owner-first order. Never hold a session lock while
    // waiting for its owner/booking, and never hold any DB lock at the gateway.
    const owner = (
      await client.query(
        'SELECT active FROM gradstudio.users WHERE id=$1 FOR UPDATE',
        [user.id],
      )
    ).rows[0];
    if (!owner?.active)
      throw new HttpError(
        401,
        'UNAUTHORIZED',
        'Account is missing or inactive.',
      );
    await lockBooking(client, b.id);
    s = await db.byReference(client, f.vnp_TxnRef, true);
    b = await readBooking(client, s.booking_id);
    if (b.customer_id !== user.id)
      throw new HttpError(
        403,
        'FORBIDDEN',
        'You do not own this payment session.',
      );
    if (s.merchant_code !== f.vnp_TmnCode) throw merchantError();
    if (
      s.currency !== 'VND' ||
      (f.vnp_CurrCode !== undefined && f.vnp_CurrCode !== s.currency) ||
      s.order_info !== f.vnp_OrderInfo ||
      !['deposit', 'final'].includes(s.phase)
    )
      throw mismatch();
    if (s.processed_result_hash) {
      if (s.processed_result_hash !== result.hash) throw mismatch();
      return { status: s.stored_http_status, body: s.stored_callback_response };
    }
    const review =
      f.vnp_ResponseCode === '07' ||
      ['07', '04'].includes(f.vnp_TransactionStatus);
    const capture =
      f.vnp_ResponseCode === '00' &&
      f.vnp_TransactionStatus === '00' &&
      !/^0+$/.test(f.vnp_TransactionNo);
    // Serialize even the absent transaction binding; unique durable evidence is
    // the final guard, not an in-memory cache or an assumed prior SELECT.
    if (
      (capture || review) &&
      !/^0+$/.test(f.vnp_TransactionNo) &&
      (await db.transactionBinding(
        client,
        f.vnp_TmnCode,
        f.vnp_TransactionNo,
        s.id,
      ))
    )
      throw mismatch();
    s.processed_at = new Date();
    if (BigInt(f.vnp_Amount) !== BigInt(s.expected_amount) * 100n) {
      const error = fieldError(
        'PAYMENT_AMOUNT_MISMATCH',
        'Verified amount does not match this payment session.',
        'vnp_Amount',
      );
      await db.evidence(client, s, result, {
        kind: 'amount mismatch',
        reason: 'verified-amount-mismatch',
        now: s.processed_at,
      });
      const body = envelope(error);
      await db.saveResult(client, s, result, body, 400);
      // Return the error after COMMIT: throwing here would discard the explicit
      // contract exception permitting linked verified-mismatch audit evidence.
      return { status: 400, body };
    }
    if (
      !review &&
      !capture &&
      (f.vnp_TransactionStatus === '01' ||
        f.vnp_ResponseCode === '00' ||
        f.vnp_TransactionStatus === '00')
    ) {
      await db.evidence(client, s, result, {
        kind: 'incomplete',
        now: s.processed_at,
      });
      return {
        status: 409,
        body: envelope(
          new HttpError(
            409,
            'INVALID_STATE_TRANSITION',
            'Verified VNPay result is incomplete or inconsistent.',
          ),
        ),
      };
    }
    if (!review && !capture && Date.now() >= s.expires_at.getTime())
      throw new HttpError(
        409,
        'PAYMENT_WINDOW_EXPIRED',
        'Payment session has expired.',
      );
    let reason = null,
      status = 'Thất bại',
      failure = null,
      applied = false;
    if (review) {
      reason = 'provider-review-required';
      failure = 'VNPay: kết quả cần đối soát trước khi áp dụng thanh toán.';
    } else if (capture) {
      status = 'Đã thanh toán';
      if (Date.now() >= s.expires_at.getTime())
        reason = 'captured-after-expiry';
      else if (b.status === 'Đã hủy') reason = 'captured-for-cancelled-booking';
      else if (!eligible(b, s.phase)) reason = 'captured-for-ineligible-phase';
      else if (s.phase === 'deposit') {
        await lockResources(client, b);
        // Fresh statement after waiting for resource locks; a competing owner
        // may have committed a reservation since this checkout was issued.
        b = await readBooking(client, b.id);
        // Waiting for any lock also consumes real payment time.
        if (Date.now() >= s.expires_at.getTime())
          reason = 'captured-after-expiry';
        else {
          const checked = await checkSchedule(
            { pool: client, preserveBookedHours: true },
            {
              date: b.date,
              excludeBookingId: b.id,
              makeupSlot: b.makeup_enabled
                ? {
                    staffId: b.makeup_staff_id,
                    startTime: b.makeup_start.slice(0, 5),
                    endTime: b.makeup_end.slice(0, 5),
                  }
                : null,
              shootSlot: {
                staffId: b.photographer_id,
                roomId: b.room_id,
                startTime: b.shoot_start.slice(0, 5),
                endTime: b.shoot_end.slice(0, 5),
              },
            },
          );
          applied = true;
          if (!checked.hasConflict) {
            await confirmSchedule(client, b, config.appNow || new Date());
            b.status = 'Đã đặt lịch';
          }
        }
      } else applied = true;
    } else
      failure =
        f.vnp_ResponseCode === '24'
          ? 'Khách hàng đã hủy thanh toán trên VNPay.'
          : f.vnp_ResponseCode === '51'
            ? 'VNPay: tài khoản không đủ số dư.'
            : 'VNPay: thanh toán không thành công.';
    if (reason === 'captured-after-expiry') {
      status = 'Thất bại';
      failure =
        'Đã nhận sau hạn; không áp dụng vào booking, studio hoàn tiền ngoài hệ thống.';
    }
    // Processing timestamps use real time after waits; APP_NOW is business only.
    s.processed_at = new Date();
    await db.evidence(client, s, result, {
      kind: review
        ? 'provider review'
        : capture
          ? 'capture'
          : 'definitive failure',
      applied,
      reason,
      now: s.processed_at,
    });
    if (applied) {
      if (s.phase === 'deposit') b.deposit_paid = true;
      else b.remaining_paid = true;
    }
    const body = response(s, b, f, { status, reason, failure });
    await db.saveResult(client, s, result, body, 200);
    return { status: 200, body };
  });
}
