import { HttpError } from './http-error.js';

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  if (error instanceof HttpError) {
    return res.status(error.status).json({
      error: {
        code: error.code,
        message: error.message,
        details: error.details,
      },
    });
  }
  if (error.code === '55P03') {
    return res
      .set('Retry-After', '2')
      .status(503)
      .json({
        error: {
          code: 'RESOURCE_BUSY',
          message: 'Hệ thống đang xử lý lịch hẹn. Vui lòng thử lại sau 2 giây.',
          details: [],
        },
      });
  }
  if (error.type === 'entity.parse.failed') {
    if (/^\/api\/auth(?:\/|$)/i.test(req.path)) {
      return res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Malformed JSON body.',
          details: [
            { field: 'body', message: 'Request body must be valid JSON.' },
          ],
        },
      });
    }
    return res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid JSON body.',
        details: [{ field: 'body', message: 'Must contain valid JSON.' }],
      },
    });
  }
  if (error.type === 'entity.too.large') {
    return res.status(413).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'JSON body exceeds the 100 KiB limit.',
        details: [{ field: 'body', message: 'Must not exceed 102400 bytes.' }],
      },
    });
  }
  // Do not serialize arbitrary error messages, parser input, SQL, or stack traces.
  res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'An unexpected error occurred.',
      details: [],
    },
  });
}
