import { ERROR_STATUS, createError } from './errors.mjs';
import { emptyArrays } from './mode.mjs';

export function sendJson(res, status, body, req) {
  const json = JSON.stringify(
    body,
    req.mockMode === 'empty' ? emptyArrays : undefined,
  );
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(json);
  const pathname = req.pathname ?? req.url.split('?')[0];
  console.log(`${req.method} ${pathname} ${status}`);
}

export function sendError(res, req, code, message, details) {
  return sendJson(
    res,
    ERROR_STATUS[code],
    createError(code, message, details),
    req,
  );
}
