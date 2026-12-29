import { requireAuth } from '../lib/auth.mjs';
import {
  activePayment,
  awaitingDeposit,
  confirmBookingSchedule,
  confirmed,
  depositHeld,
  findBooking,
  isPaymentExpired,
  paymentFailed,
  paymentPaid,
  paymentPending,
  paymentSummary,
  sendPendingPaymentBlock,
  syncTaskLocks,
  timestamp,
} from '../lib/booking.mjs';
import {
  DUPLICATE_PAYMENT,
  FORBIDDEN,
  INVALID_STATE_TRANSITION,
  NOT_FOUND,
  PAYMENT_WINDOW_EXPIRED,
  VALIDATION_ERROR,
} from '../lib/errors.mjs';
import { readBody, readPathId } from '../lib/input.mjs';
import { sendError, sendJson } from '../lib/respond.mjs';
import { checkScheduleConflict } from '../lib/schedule.mjs';
import { payments } from '../lib/state.mjs';

const customerOnly = requireAuth(['Customer']);
const customerOrAdmin = requireAuth(['Customer', 'Admin']);
const timeoutMinutes = 15;
const timeoutReason = 'Phiên thanh toán đã hết thời hạn 15 phút.';
const callbackResults = new Map();

function paymentEligibility(res, req, booking, phase) {
  const deposit = phase === 'deposit';
  const summary = paymentSummary(booking);
  if (deposit ? summary.depositPaid : summary.remainingPaid) {
    sendError(
      res,
      req,
      DUPLICATE_PAYMENT,
      'This payment phase has already been paid for ' +
        booking.bookingCode +
        '.',
      [
        {
          field: 'phase',
          message: "Phase '" + phase + "' is already completed.",
        },
      ],
    );
    return false;
  }
  const eligible = deposit
    ? booking.status === awaitingDeposit
    : booking.status === confirmed &&
      summary.depositPaid &&
      !summary.remainingPaymentLocked;
  if (!eligible) {
    sendError(
      res,
      req,
      INVALID_STATE_TRANSITION,
      'Booking is not eligible for this payment phase.',
    );
  }
  return eligible;
}

function nextSessionId(booking, phase) {
  const prefix =
    'pay_sess_' +
    booking.bookingCode.slice(3) +
    '_' +
    (phase === 'deposit' ? 'dep' : 'final');
  if (
    booking.bookingCode === 'GS-1024' &&
    phase === 'deposit' &&
    !payments.some(({ sessionId }) => sessionId === prefix + '_fail')
  )
    return prefix + '_fail';
  if (!payments.some(({ sessionId }) => sessionId === prefix)) return prefix;
  let number = 2;
  while (payments.some(({ sessionId }) => sessionId === prefix + '_' + number))
    number++;
  return prefix + '_' + number;
}

async function checkout(req, res) {
  const { bookingId, phase, returnUrl } = await readBody(req);
  const details = [];
  const validBookingId =
    typeof bookingId === 'string' && /^GS-\d+$/.test(bookingId);
  const resultPath = validBookingId
    ? '/booking/' + bookingId + '/payment-result'
    : null;
  if (!validBookingId)
    details.push({
      field: 'bookingId',
      message: 'bookingId must be a booking code.',
    });
  if (!['deposit', 'final'].includes(phase)) {
    details.push({
      field: 'phase',
      message: "phase must be 'deposit' or 'final'.",
    });
  }
  if (
    returnUrl !== undefined &&
    (resultPath === null || returnUrl !== resultPath)
  ) {
    details.push({
      field: 'returnUrl',
      message: 'returnUrl must match the payment result path for this booking.',
    });
  }
  if (details.length)
    return sendError(
      res,
      req,
      VALIDATION_ERROR,
      'Invalid checkout payload.',
      details,
    );
  const booking = findBooking(bookingId);
  if (!booking)
    return sendError(
      res,
      req,
      NOT_FOUND,
      "Booking '" + bookingId + "' was not found.",
    );
  if (booking.customerId !== req.user.id)
    return sendError(res, req, FORBIDDEN, 'You do not own this booking.');

  const now = Date.now();
  const pending = activePayment(booking, now);
  if (pending) return sendPendingPaymentBlock(res, req, pending);
  if (!paymentEligibility(res, req, booking, phase)) return;

  const { depositAmount, remainingAmount } = booking.paymentSummary;
  const sessionId = nextSessionId(booking, phase);
  const session = {
    sessionId,
    bookingId: booking.id,
    phase,
    amount: phase === 'deposit' ? depositAmount : remainingAmount,
    currency: 'VND',
    status: paymentPending,
    timeoutMinutes,
    checkoutUrl: '/payment/gateway?sessionId=' + sessionId,
    returnUrl: resultPath,
    createdAt: timestamp(now),
    expiresAt: timestamp(now + timeoutMinutes * 60 * 1000),
  };
  payments.push({ ...session, failureReason: null, processedAt: null });
  return sendJson(res, 201, { session }, req);
}

function withSession(req, res, sessionId, handler) {
  const session = payments.find((item) => item.sessionId === sessionId);
  const booking = session && findBooking(session.bookingId);
  if (!booking)
    return sendError(
      res,
      req,
      NOT_FOUND,
      "Payment session '" + sessionId + "' was not found.",
    );
  if (req.user.role !== 'Admin' && booking.customerId !== req.user.id) {
    return sendError(
      res,
      req,
      FORBIDDEN,
      'You do not own this payment session.',
    );
  }
  return handler(session, booking);
}

function sessionResult(session) {
  const {
    sessionId,
    bookingId,
    phase,
    amount,
    status,
    failureReason,
    processedAt,
  } = session;
  return {
    sessionId,
    bookingId,
    phase,
    amount,
    status,
    failureReason,
    processedAt,
  };
}

function bookingResult(booking) {
  return {
    bookingStatus: booking.status,
    depositHeldReason: booking.paymentSummary.depositHeldReason,
  };
}

function callbackResult(session, booking) {
  return {
    session: sessionResult(session),
    ...bookingResult(booking),
    redirectUrl: session.returnUrl + '?sessionId=' + session.sessionId,
  };
}

async function callback(req, res) {
  const { sessionId, outcome, failureReason } = await readBody(req);
  const details = [];
  if (typeof sessionId !== 'string' || !sessionId.trim()) {
    details.push({ field: 'sessionId', message: 'sessionId is required.' });
  }
  if (!['success', 'failed'].includes(outcome)) {
    details.push({
      field: 'outcome',
      message: "outcome must be 'success' or 'failed'.",
    });
  }
  const reason = typeof failureReason === 'string' ? failureReason.trim() : '';
  if (outcome === 'failed' && (reason.length < 3 || reason.length > 250)) {
    details.push({
      field: 'failureReason',
      message: 'failureReason must be between 3 and 250 characters.',
    });
  }
  if (details.length)
    return sendError(
      res,
      req,
      VALIDATION_ERROR,
      'Invalid payment callback.',
      details,
    );

  return withSession(req, res, sessionId, (session, booking) => {
    const now = Date.now();
    const status = outcome === 'success' ? paymentPaid : paymentFailed;
    if (isPaymentExpired(session, now)) {
      return sendError(
        res,
        req,
        PAYMENT_WINDOW_EXPIRED,
        "Payment session '" +
          sessionId +
          "' expired at " +
          session.expiresAt +
          '. Please create a new payment session.',
        [
          {
            field: 'sessionId',
            message: 'Session exceeded its 15-minute payment window.',
          },
        ],
      );
    }
    if (session.status !== paymentPending) {
      if (session.status !== status) {
        return sendError(
          res,
          req,
          INVALID_STATE_TRANSITION,
          'Cannot change the outcome of a processed payment.',
        );
      }
      return sendJson(
        res,
        200,
        callbackResults.get(sessionId) ?? callbackResult(session, booking),
        req,
      );
    }
    if (!paymentEligibility(res, req, booking, session.phase)) return;

    const summary = booking.paymentSummary;
    if (outcome === 'failed') {
      summary.lastPaymentError = reason;
    } else {
      summary.lastPaymentError = null;
      if (session.phase === 'deposit') {
        summary.depositPaid = true;
        const conflicts = checkScheduleConflict(
          booking.schedule.shootDate,
          booking.schedule,
          booking.id,
        );
        if (conflicts.conflicts.length) summary.depositHeldReason = depositHeld;
        else confirmBookingSchedule(booking);
      } else {
        summary.remainingPaid = true;
        syncTaskLocks(booking);
      }
    }
    const processedAt = timestamp(now);
    booking.updatedAt = processedAt;
    Object.assign(session, {
      status,
      failureReason: outcome === 'failed' ? reason : null,
      processedAt,
    });
    const result = callbackResult(session, booking);
    callbackResults.set(sessionId, result);
    return sendJson(res, 200, result, req);
  });
}

function getSession(req, res) {
  return withSession(
    req,
    res,
    readPathId(req.params.sessionId),
    (session, booking) => {
      const view = {
        ...sessionResult(session),
        currency: session.currency,
        expiresAt: session.expiresAt,
      };
      if (isPaymentExpired(session))
        Object.assign(view, {
          status: paymentFailed,
          failureReason: timeoutReason,
        });
      return sendJson(
        res,
        200,
        { session: view, ...bookingResult(booking) },
        req,
      );
    },
  );
}

export default [
  {
    method: 'POST',
    path: '/api/payments/checkout',
    handler: (req, res) => customerOnly(req, res, () => checkout(req, res)),
  },
  {
    method: 'POST',
    path: '/api/payments/callback',
    handler: (req, res) => customerOnly(req, res, () => callback(req, res)),
  },
  {
    method: 'GET',
    path: '/api/payments/{sessionId}',
    handler: (req, res) =>
      customerOrAdmin(req, res, () => getSession(req, res)),
  },
];
