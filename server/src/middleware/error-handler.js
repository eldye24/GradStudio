export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ error: {
      code: 'VALIDATION_ERROR',
      message: 'Invalid JSON body.',
      details: [{ field: 'body', message: 'Must contain valid JSON.' }],
    } });
  }
  if (error.type === 'entity.too.large') {
    return res.status(413).json({ error: {
      code: 'VALIDATION_ERROR',
      message: 'JSON body exceeds the 100 KiB limit.',
      details: [{ field: 'body', message: 'Must not exceed 102400 bytes.' }],
    } });
  }
  // Do not serialize arbitrary error messages, parser input, SQL, or stack traces.
  res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.', details: [] } });
}
