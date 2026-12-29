import { readFile } from 'node:fs/promises';
import { requireAuth } from '../lib/auth.mjs';
import {
  confirmed,
  findBooking,
  isAssignedStaff,
  syncTaskLocks,
  taskAssignee,
  timestamp,
} from '../lib/booking.mjs';
import {
  FORBIDDEN,
  INVALID_STATE_TRANSITION,
  NOT_FOUND,
  TASK_LOCKED,
  VALIDATION_ERROR,
} from '../lib/errors.mjs';
import { isDate, readBody, readPathId } from '../lib/input.mjs';
import { sendError, sendJson } from '../lib/respond.mjs';
import { tasks } from '../lib/state.mjs';

const staffOnly = (handler) => (req, res) =>
  authenticate(req, res, () => handler(req, res));
const authenticate = requireAuth(['Staff']);
const taskStatuses = ['Chưa bắt đầu', 'Đang làm', 'Hoàn thành'];
const taskTypes = {
  'Trang điểm': 'makeup',
  'Chụp ảnh': 'photography',
  'Chỉnh ảnh': 'retouching',
};
const fileTypes = ['image/jpeg', 'image/png', 'image/webp'];
const maxFiles = 10;
const maxFileSize = 5 * 1024 * 1024;
const maxUploadSize = maxFiles * maxFileSize + 64 * 1024;
const previewImage = await readFile(
  new URL('../data/preview-sample.png', import.meta.url),
);

function listTasks(req, res) {
  const { searchParams, user } = req;
  const date = searchParams.get('date');
  const status = searchParams.get('status');
  const details = [];
  if (date !== null && !isDate(date))
    details.push({
      field: 'date',
      message: 'date must use YYYY-MM-DD format.',
    });
  if (status !== null && !taskStatuses.includes(status)) {
    details.push({ field: 'status', message: 'Invalid task status.' });
  }
  if (details.length)
    return sendError(
      res,
      req,
      VALIDATION_ERROR,
      'Invalid task filters.',
      details,
    );

  const results = [];
  for (const task of tasks) {
    if (
      (date !== null && task.date !== date) ||
      (status !== null && task.status !== status)
    )
      continue;
    const booking = findBooking(task.bookingId);
    if (
      !booking ||
      (task.staffId ?? taskAssignee(booking, task.taskTitle)) !== user.id
    )
      continue;
    syncTaskLocks(booking);
    const { staffId, updatedAt, ...view } = task;
    results.push({
      ...view,
      taskType: task.taskType ?? taskTypes[task.taskTitle],
    });
  }
  return sendJson(res, 200, { tasks: results }, req);
}

async function updateTask(req, res) {
  const { status } = await readBody(req);
  const id = readPathId(req.params.taskId);
  const task = tasks.find((item) => item.id === id);
  const booking = task && findBooking(task.bookingId);
  if (!booking)
    return sendError(res, req, NOT_FOUND, `Task '${id}' was not found.`);
  if ((task.staffId ?? taskAssignee(booking, task.taskTitle)) !== req.user.id) {
    return sendError(res, req, FORBIDDEN, 'You are not assigned to this task.');
  }
  if (!taskStatuses.includes(status)) {
    return sendError(res, req, VALIDATION_ERROR, 'Invalid task payload.', [
      { field: 'status', message: 'Invalid task status.' },
    ]);
  }

  syncTaskLocks(booking);
  const { bookingId, taskTitle, isLocked, lockReason, isBookingCancelled } =
    task;
  if (isLocked) {
    let message = lockReason;
    if (!isBookingCancelled && taskTitle !== 'Chỉnh ảnh') {
      message = `Không thể thay đổi trạng thái công việc Trang điểm hoặc Chụp ảnh sau khi booking ${bookingId} đã hoàn tất thanh toán 70%.`;
    } else if (!isBookingCancelled && !booking.finalFileUrl) {
      message =
        'Chỉ bắt đầu chỉnh ảnh sau khi khách lưu ảnh đã chọn và thanh toán 70% còn lại.';
    }
    return sendError(res, req, TASK_LOCKED, lockReason, [
      { field: 'status', message },
    ]);
  }
  const updatedAt = timestamp();
  Object.assign(task, { status, updatedAt });
  return sendJson(
    res,
    200,
    { task: { id, bookingId, taskTitle, status, isLocked, updatedAt } },
    req,
  );
}

async function readPhotos(req) {
  const contentType = req.headers['content-type'] ?? '';
  if (!/^multipart\/form-data\s*;/i.test(contentType)) return [];

  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size <= maxUploadSize) chunks.push(chunk);
  }
  if (size > maxUploadSize) return [];

  try {
    const form = await new Response(Buffer.concat(chunks, size), {
      headers: { 'Content-Type': contentType },
    }).formData();
    return form.getAll('photos');
  } catch {
    return [];
  }
}

async function uploadPreviews(req, res) {
  const id = readPathId(req.params.bookingId);
  const booking = findBooking(id);
  if (!booking)
    return sendError(res, req, NOT_FOUND, `Booking '${id}' was not found.`);
  if (!isAssignedStaff(booking, req.user.id)) {
    return sendError(
      res,
      req,
      FORBIDDEN,
      'You are not assigned to this booking.',
    );
  }

  const photos = await readPhotos(req);
  if (!isAssignedStaff(booking, req.user.id)) {
    return sendError(
      res,
      req,
      FORBIDDEN,
      'You are not assigned to this booking.',
    );
  }
  if (booking.status !== confirmed) {
    return sendError(
      res,
      req,
      INVALID_STATE_TRANSITION,
      'Only confirmed bookings can receive preview photos.',
    );
  }

  const details = [];
  if (photos.length < 1 || photos.length > maxFiles) {
    details.push({ field: 'photos', message: 'Tải lên từ 1 đến 10 ảnh.' });
  } else {
    for (const [index, photo] of photos.entries()) {
      if (
        !(photo instanceof File) ||
        !fileTypes.includes(photo.type) ||
        photo.size < 1 ||
        photo.size > maxFileSize ||
        !photo.name.trim() ||
        photo.name.length > 120
      ) {
        details.push({
          field: `photos[${index}]`,
          message:
            'Chọn ảnh JPEG, PNG hoặc WebP tối đa 5 MiB, tên từ 1 đến 120 ký tự.',
        });
      }
    }
  }
  if (details.length)
    return sendError(
      res,
      req,
      VALIDATION_ERROR,
      'Invalid preview upload payload.',
      details,
    );

  const { bookingCode, previewPhotos: gallery } = booking;
  const uploadedAt = timestamp();
  const previewPhotos = photos.map(({ name: filename }, index) => {
    const number = String(gallery.length + index + 1).padStart(2, '0');
    return {
      id: `prv_${bookingCode.slice(3)}_${number}`,
      filename,
      url: `/assets/previews/${bookingCode.toLowerCase()}/${number}.png`,
      uploadedBy: req.user.fullName,
      uploadedAt,
    };
  });
  gallery.push(...previewPhotos);
  booking.updatedAt = uploadedAt;
  return sendJson(
    res,
    201,
    {
      bookingId: booking.id,
      addedCount: previewPhotos.length,
      totalPreviewCount: gallery.length,
      previewPhotos,
    },
    req,
  );
}

function servePreview(req, res) {
  const booking = findBooking(req.params.bookingCode.toUpperCase());
  if (!booking?.previewPhotos.some(({ url }) => url === req.pathname)) {
    return sendError(res, req, NOT_FOUND, 'Preview image was not found.');
  }
  res.writeHead(200, {
    'Content-Type': 'image/png',
    'Content-Length': previewImage.length,
  });
  return res.end(previewImage);
}

export default [
  { method: 'GET', path: '/api/staff/tasks', handler: staffOnly(listTasks) },
  {
    method: 'PATCH',
    path: '/api/staff/tasks/{taskId}',
    handler: staffOnly(updateTask),
  },
  {
    method: 'POST',
    path: '/api/bookings/{bookingId}/previews',
    handler: staffOnly(uploadPreviews),
  },
  {
    method: 'GET',
    path: '/assets/previews/{bookingCode}/{filename}',
    handler: servePreview,
  },
];
