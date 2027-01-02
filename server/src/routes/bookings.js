import { Router } from 'express';
import { authenticate, requireRoles } from '../middleware/auth.js';
import { HttpError } from '../middleware/http-error.js';
import {
  createBooking,
  bookingList,
  bookingDetail,
  selectPhotos,
  attachFinalDelivery,
  confirmDelivery,
  rescheduleBooking,
  cancelBooking,
} from '../services/bookings.js';
import { uploadPreviews, readPreview } from '../services/previews.js';
import {
  uploadFinalArchive,
  readFinalArchive,
} from '../services/final-archive.js';
import { pipeline } from 'node:stream/promises';

export function bookingsRouter(dependencies) {
  const router = Router();
  router.use(authenticate(dependencies));
  router.post(
    '/:bookingId/final-delivery/archive',
    requireRoles(['Admin']),
    async (req, res) => {
      res.json(
        await uploadFinalArchive(dependencies, req.params.bookingId, req, res),
      );
    },
  );
  router.get(
    '/:bookingId/final-delivery/archive',
    requireRoles(['Admin', 'Customer']),
    async (req, res) => {
      const { handle, size, filename } = await readFinalArchive(
        dependencies,
        req.auth.user,
        req.params.bookingId,
        req,
      );
      res.set({
        'Content-Type': 'application/zip',
        'Content-Length': String(size),
        'Content-Disposition': 'attachment; filename="' + filename + '"',
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      });
      await pipeline(handle.createReadStream({ start: 0 }), res);
    },
  );
  router.post(
    '/:bookingId/previews',
    requireRoles(['Staff']),
    async (req, res) =>
      res
        .status(201)
        .json(
          await uploadPreviews(
            dependencies,
            req.auth.user,
            req.params.bookingId,
            req,
            res,
          ),
        ),
  );
  router.get(
    '/:bookingId/previews/:photoId',
    requireRoles(['Customer', 'Admin', 'Staff']),
    async (req, res) => {
      const { bytes, mime } = await readPreview(
        dependencies,
        req.auth.user,
        req.params.bookingId,
        req.params.photoId,
      );
      res
        .set({
          'Content-Type': mime,
          'Cache-Control': 'private, no-store',
          'X-Content-Type-Options': 'nosniff',
        })
        .send(bytes);
    },
  );
  router.post('/', requireRoles(['Admin']), async (req, res) =>
    res
      .status(201)
      .json(await createBooking(dependencies, req.auth.user, req.body)),
  );
  router.get('/', requireRoles(['Customer', 'Admin']), async (req, res) =>
    res.json(
      await bookingList(
        dependencies,
        req.auth.user,
        new URLSearchParams(req.originalUrl.split('?').slice(1).join('?')),
      ),
    ),
  );
  router.put(
    '/:bookingId/selected-photos',
    requireRoles(['Customer']),
    async (req, res) => {
      res.json(
        await selectPhotos(
          dependencies,
          req.auth.user,
          req.params.bookingId,
          req.body,
        ),
      );
    },
  );
  router.patch(
    '/:bookingId/final-delivery',
    requireRoles(['Admin']),
    async (req, res) => {
      res.json(
        await attachFinalDelivery(dependencies, req.params.bookingId, req.body),
      );
    },
  );
  router.post(
    '/:bookingId/confirm-delivery',
    requireRoles(['Customer']),
    async (req, res) => {
      res.json(
        await confirmDelivery(
          dependencies,
          req.auth.user,
          req.params.bookingId,
        ),
      );
    },
  );
  router.patch('/:bookingId', requireRoles(['Admin']), async (req, res) => {
    res.json(
      await rescheduleBooking(
        dependencies,
        req.auth.user,
        req.params.bookingId,
        req.body,
      ),
    );
  });
  router.post(
    '/:bookingId/cancel',
    requireRoles(['Admin']),
    async (req, res) => {
      res.json(
        await cancelBooking(dependencies, req.params.bookingId, req.body),
      );
    },
  );
  router.get(
    '/:bookingId',
    requireRoles(['Customer', 'Admin', 'Staff']),
    async (req, res) =>
      res.json(
        await bookingDetail(dependencies, req.auth.user, req.params.bookingId),
      ),
  );
  router.use((error, req, res, next) => {
    if (!(error instanceof URIError)) return next(error);
    // Express may fail decoding either parameter before req.params is populated.
    // Inspect the raw segments independently, preserving auth-first handling.
    const parts = req.path.split('/');
    const identifiers = [['bookingId', parts[1]]];
    if (parts[2] === 'previews') identifiers.push(['photoId', parts[3]]);
    const details = [];
    for (const [field, value] of identifiers) {
      if (value === undefined) continue;
      try {
        decodeURIComponent(value);
      } catch {
        details.push({
          field,
          message: `${field} must use valid URL encoding.`,
        });
      }
    }
    next(
      details.length
        ? new HttpError(
            400,
            'VALIDATION_ERROR',
            'Invalid path parameters.',
            details,
          )
        : error,
    );
  });
  return router;
}
