import { Router } from 'express';
import { authenticate, requireRoles } from '../middleware/auth.js';
import { HttpError } from '../middleware/http-error.js';
import {
  createCheckout,
  sessionDetail,
  pendingPayment,
} from '../services/payments.js';
import { settleReturn } from '../services/payment-settlement.js';

export function paymentsRouter(dependencies) {
  const router = Router();
  router.use(authenticate(dependencies));
  const noQuery = (req, res, next) => {
    if (
      req.originalUrl.includes('?') &&
      req.originalUrl.split('?').slice(1).join('?')
    )
      throw new HttpError(
        400,
        'VALIDATION_ERROR',
        'Payment endpoints accept no query parameters.',
        [{ field: 'query', message: 'Omit query parameters.' }],
      );
    next();
  };
  router.post(
    '/checkout',
    requireRoles(['Customer']),
    noQuery,
    async (req, res) => {
      // The app uses Express's default trust proxy=false. Only socket IP is trusted;
      // no X-Forwarded-For value supplied by the caller enters the signed URL.
      let ip = req.socket.remoteAddress;
      if (ip?.startsWith('::ffff:')) ip = ip.slice(7);
      if (ip === '::1') ip = '127.0.0.1';
      res
        .status(201)
        .json(await createCheckout(dependencies, req.auth.user, req.body, ip));
    },
  );
  router.post(
    '/callback',
    requireRoles(['Customer']),
    noQuery,
    async (req, res) => {
      const result = await settleReturn(dependencies, req.auth.user, req.body);
      res.status(result.status).json(result.body);
    },
  );
  router.get(
    '/pending/:bookingId/:phase',
    requireRoles(['Customer']),
    noQuery,
    async (req, res) => {
      res.set('Cache-Control', 'private, no-store');
      res.json(
        await pendingPayment(
          dependencies,
          req.auth.user,
          req.params.bookingId,
          req.params.phase,
        ),
      );
    },
  );
  router.get(
    '/:sessionId',
    requireRoles(['Customer', 'Admin']),
    noQuery,
    async (req, res) =>
      res.json(
        await sessionDetail(dependencies, req.auth.user, req.params.sessionId),
      ),
  );
  router.use((error, req, res, next) =>
    next(
      error instanceof URIError
        ? new HttpError(400, 'VALIDATION_ERROR', 'Invalid path parameters.', [
            {
              field: 'sessionId',
              message: 'sessionId must use valid URL encoding.',
            },
          ])
        : error,
    ),
  );
  return router;
}
