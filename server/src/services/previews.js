import multer from 'multer';
import { randomUUID } from 'node:crypto';
import { rm, readFile } from 'node:fs/promises';
import { transaction } from '../db/chat.js';
import { readBooking } from '../db/bookings.js';
import { HttpError } from '../middleware/http-error.js';
import { validateId, lockedBooking } from './staff.js';
import {
  batchDirectory,
  fileType,
  privateFile,
  detectImage,
} from './preview-storage.js';
import { insertPreview, previewCount, findPreview } from '../db/previews.js';

const forbidden = () =>
  new HttpError(403, 'FORBIDDEN', 'You are not assigned to this booking.');
export function authorizePreview(user, b) {
  if (user.role === 'Customer' && user.id !== b.customer_id)
    throw new HttpError(403, 'FORBIDDEN', 'You do not own this booking.');
  if (
    user.role === 'Staff' &&
    ![b.makeup_staff_id, b.photographer_id, b.retoucher_id].includes(user.id)
  )
    throw forbidden();
}
const uploadState = (b) => {
  if (b.status !== 'Đã đặt lịch')
    throw new HttpError(
      409,
      'INVALID_STATE_TRANSITION',
      'Only confirmed bookings accept preview uploads.',
    );
};
const invalid = (field, message, status = 400) =>
  new HttpError(status, 'VALIDATION_ERROR', 'Invalid preview upload payload.', [
    { field, message },
  ]);
export async function uploadPreviews(
  { pool, config },
  user,
  bookingId,
  req,
  res,
) {
  validateId(bookingId, 'bookingId');
  // Permission/state checks precede both multipart parsing and storage allocation.
  const initial = await readBooking(pool, bookingId);
  if (!initial) throw new HttpError(404, 'NOT_FOUND', 'Booking was not found.');
  authorizePreview(user, initial);
  uploadState(initial);
  let batch,
    success = false;
  try {
    // Receiving and validating client-controlled bytes must not hold a DB client
    // or row locks: a slow upload must not delay real-time payment settlement.
    batch = await batchDirectory(config);
    const parser = multer({
      storage: multer.diskStorage({
        destination: batch.path,
        filename: (req, file, done) => done(null, randomUUID()),
      }),
      limits: {
        fileSize: 5242880,
        files: 10,
        fields: 0,
        parts: 10,
        fieldNameSize: 100,
        headerPairs: 100,
      },
    }).array('photos', 10);
    try {
      await new Promise((resolve, reject) =>
        parser(req, res, (error) => (error ? reject(error) : resolve())),
      );
    } catch (error) {
      if (error.code === 'LIMIT_FILE_SIZE')
        throw invalid(
          'photos',
          'Each preview must be at most 5,242,880 bytes.',
          413,
        );
      throw invalid(
        'photos',
        'Send 1–10 files in photos using valid multipart/form-data.',
      );
    }
    if (!req.files?.length)
      throw invalid('photos', 'Send 1–10 files in photos.');
    const validated = [];
    for (const [i, f] of req.files.entries()) {
      const field = `photos[${i}]`;
      if (
        !f.size ||
        [...f.originalname].length < 1 ||
        [...f.originalname].length > 120 ||
        f.originalname.includes('\0')
      )
        throw invalid(
          field,
          'File must be non-empty with a filename of 1–120 characters.',
        );
      const mime = await fileType(f.path);
      if (!mime) throw invalid(field, 'File bytes must be JPEG, PNG or WebP.');
      validated.push({ file: f, mime });
    }
    const result = await transaction(pool, async (client) => {
      const b = await lockedBooking(client, bookingId);
      authorizePreview(user, b);
      uploadState(b);
      const { count, last } = await previewCount(client, bookingId),
        photos = [];
      const now = new Date(config.appNow || Date.now())
        .toISOString()
        .replace('.000Z', 'Z');
      for (const [i, { file: f, mime }] of validated.entries()) {
        const id = 'prv_' + randomUUID();
        await insertPreview(client, {
          id,
          bookingId,
          filename: f.originalname,
          key: batch.key + '/' + f.filename,
          mime,
          size: f.size,
          userId: user.id,
          now,
          order: last + i + 1,
        });
        photos.push({
          id,
          filename: f.originalname,
          url: `/api/bookings/${encodeURIComponent(bookingId)}/previews/${id}`,
          uploadedBy: user.fullName,
          uploadedAt: now,
        });
      }
      return {
        bookingId,
        addedCount: photos.length,
        totalPreviewCount: count + photos.length,
        previewPhotos: photos,
      };
    });
    success = true;
    return result;
  } finally {
    if (batch && !success)
      await rm(batch.path, { recursive: true, force: true });
  }
}

export async function readPreview({ pool, config }, user, bookingId, photoId) {
  validateId(bookingId, 'bookingId');
  validateId(photoId, 'photoId');
  const photo = await transaction(
    pool,
    async (client) => {
      const b = await readBooking(client, bookingId);
      if (!b) throw new HttpError(404, 'NOT_FOUND', 'Booking was not found.');
      authorizePreview(user, b);
      const p = await findPreview(client, bookingId, photoId);
      if (!p) throw new HttpError(404, 'NOT_FOUND', 'Preview was not found.');
      return p;
    },
    { readOnly: true },
  );
  try {
    const bytes = await readFile(await privateFile(config, photo.storage_key));
    const mime = detectImage(bytes);
    if (bytes.length !== photo.byte_size || mime !== photo.mime_type)
      throw new Error('Invalid image file');
    return { bytes, mime };
  } catch {
    throw new HttpError(404, 'NOT_FOUND', 'Preview file is unavailable.');
  }
}
