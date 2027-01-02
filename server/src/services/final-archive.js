import multer from 'multer';
import { randomUUID } from 'node:crypto';
import { open, rm } from 'node:fs/promises';
import { transaction } from '../db/chat.js';
import { readBooking } from '../db/bookings.js';
import { lockedBooking, validateId } from './staff.js';
import { batchDirectory, privateFile } from './preview-storage.js';
import { archiveLimit, inspectArchive } from './zip-archive.js';
import { HttpError } from '../middleware/http-error.js';

const invalid = (field, message, status = 400) =>
  new HttpError(status, 'VALIDATION_ERROR', 'Invalid ZIP delivery.', [
    { field, message },
  ]);
const unavailable = () =>
  new HttpError(404, 'NOT_FOUND', 'Delivery archive is unavailable.');
const locked = () =>
  new HttpError(
    409,
    'DELIVERY_LOCKED',
    'Final payment, completed editing and an eligible booking are required.',
  );
const pathFor = (id) =>
  '/api/bookings/' + encodeURIComponent(id) + '/final-delivery/archive';
export const archiveMetadata = (row) =>
  row.final_archive_key
    ? {
        filename: row.final_archive_name,
        byteSize: Number(row.final_archive_size),
        downloadUrl: pathFor(row.id),
      }
    : undefined;

function eligible(b) {
  if (
    !['Đã đặt lịch', 'Hoàn thành'].includes(b.status) ||
    !b.remaining_paid ||
    !b.editing_done
  )
    throw locked();
}
function pathInput(req, bookingId) {
  validateId(bookingId, 'bookingId');
  if (Object.keys(req.query).length)
    throw invalid('query', 'Query parameters are not supported.');
}

export async function uploadFinalArchive(
  { pool, config },
  bookingId,
  req,
  res,
) {
  pathInput(req, bookingId);
  const initial = await readBooking(pool, bookingId);
  if (!initial) throw new HttpError(404, 'NOT_FOUND', 'Booking was not found.');
  eligible(initial);
  let batch,
    saved = false;
  try {
    batch = await batchDirectory(config);
    const parser = multer({
      storage: multer.diskStorage({
        destination: batch.path,
        filename: (_req, _file, done) => done(null, randomUUID()),
      }),
      limits: {
        fileSize: archiveLimit,
        files: 1,
        fields: 1,
        parts: 2,
        fieldSize: 2048,
        fieldNameSize: 100,
        headerPairs: 100,
      },
    }).single('archive');
    try {
      await new Promise((resolve, reject) =>
        parser(req, res, (error) => (error ? reject(error) : resolve())),
      );
    } catch (error) {
      throw invalid(
        'archive',
        error.code === 'LIMIT_FILE_SIZE'
          ? 'ZIP must not exceed 100 MiB.'
          : 'Send one ZIP file and an optional delivery note.',
        error.code === 'LIMIT_FILE_SIZE' ? 413 : 400,
      );
    }
    if (req.aborted || !req.file)
      throw invalid('archive', 'Choose a ZIP file.');
    if (Object.keys(req.body).some((key) => key !== 'deliveryNote'))
      throw invalid('archive', 'Unsupported multipart field.');
    const note = req.body.deliveryNote;
    if (
      note !== undefined &&
      (typeof note !== 'string' ||
        [...note].length > 300 ||
        note.includes(String.fromCharCode(0)))
    )
      throw invalid('deliveryNote', 'Ghi chú tối đa 300 ký tự.');
    if (
      !req.file.originalname ||
      [...req.file.originalname].length > 120 ||
      req.file.originalname.includes(String.fromCharCode(0))
    )
      throw invalid('archive', 'Invalid archive filename.');
    let info;
    const handle = await open(req.file.path, 'r');
    try {
      info = await inspectArchive(handle);
    } catch {
      throw invalid(
        'archive',
        'Chọn file ZIP hợp lệ, không mã hóa, tối đa 100 MB.',
      );
    } finally {
      await handle.close();
    }
    const result = await transaction(pool, async (client) => {
      const b = await lockedBooking(client, bookingId);
      eligible(b);
      const row = (
        await client.query(
          'UPDATE gradstudio.bookings SET final_file_url=$2,final_archive_key=$3,final_archive_name=$4,final_archive_size=$5,final_archive_sha256=$6,delivery_note=COALESCE($7,delivery_note),updated_at=$8 WHERE id=$1 RETURNING *',
          [
            bookingId,
            pathFor(bookingId),
            batch.key + '/' + req.file.filename,
            req.file.originalname,
            info.size,
            info.sha256,
            note ?? null,
            config.appNow || new Date(),
          ],
        )
      ).rows[0];
      return {
        booking: {
          id: row.id,
          bookingCode: row.id,
          status: row.status,
          finalFileUrl: row.final_file_url,
          deliveryNote: row.delivery_note,
          updatedAt: new Date(row.updated_at)
            .toISOString()
            .replace('.000Z', 'Z'),
          finalArchive: archiveMetadata(row),
        },
      };
    });
    saved = true;
    return result;
  } finally {
    if (batch && !saved) await rm(batch.path, { recursive: true, force: true });
  }
}

export async function readFinalArchive({ pool, config }, user, bookingId, req) {
  pathInput(req, bookingId);
  const b = await transaction(
    pool,
    async (client) => {
      const row = await readBooking(client, bookingId);
      if (!row) throw new HttpError(404, 'NOT_FOUND', 'Booking was not found.');
      if (user.role === 'Customer' && row.customer_id !== user.id)
        throw new HttpError(403, 'FORBIDDEN', 'You do not own this booking.');
      eligible(row);
      if (user.role === 'Customer' && row.status !== 'Hoàn thành')
        throw locked();
      if (!row.final_archive_key || row.final_file_url !== pathFor(bookingId))
        throw unavailable();
      return row;
    },
    { readOnly: true },
  );
  let handle;
  try {
    handle = await open(await privateFile(config, b.final_archive_key), 'r');
    const info = await inspectArchive(handle);
    if (
      info.size !== Number(b.final_archive_size) ||
      info.sha256 !== b.final_archive_sha256
    )
      throw unavailable();
    return {
      handle,
      size: info.size,
      filename:
        'GradStudio-' + bookingId.replace(/[^a-zA-Z0-9_-]/g, '_') + '.zip',
    };
  } catch {
    await handle?.close();
    throw unavailable();
  }
}
