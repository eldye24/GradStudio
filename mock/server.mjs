import { createServer } from 'node:http';
import { INTERNAL_ERROR, NOT_FOUND, createError } from './lib/errors.mjs';
import { getMockMode, shouldForceError, waitForMockMode } from './lib/mode.mjs';
import { sendError, sendJson } from './lib/respond.mjs';
import authRoutes from './routes/auth.mjs';
import catalogRoutes from './routes/catalog.mjs';
import chatRoutes from './routes/chat.mjs';
import scheduleRoutes from './routes/schedule.mjs';
import bookingRoutes from './routes/bookings.mjs';
import paymentRoutes from './routes/payments.mjs';
import reminderRoutes from './routes/reminders.mjs';
import staffRoutes from './routes/staff.mjs';
import adminRoutes from './routes/admin.mjs';

const port = Number(process.env.PORT ?? 3001);
const mockMode = getMockMode();

function notImplemented(req, res) {
  return sendJson(res, 501, createError(INTERNAL_ERROR, 'not implemented'), req);
}

const routes = [
  ...authRoutes,
  ...catalogRoutes,
  ...chatRoutes,
  ...scheduleRoutes,
  ...bookingRoutes,
  ...paymentRoutes,
  ...reminderRoutes,
  ...staffRoutes,
  ...adminRoutes,
].map(({ method, path, handler = notImplemented }) => {
  const segments = path.split('/').map((segment) => {
    const parameter = /^\{(\w+)\}$/.exec(segment);
    if (parameter) return `(?<${parameter[1]}>[^/]+)`;
    return segment.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  });

  return { method, pattern: new RegExp(`^${segments.join('/')}$`), handler };
});

const server = createServer(async (req, res) => {
  req.mockMode = mockMode;

  try {
    const url = new URL(req.url, 'http://localhost');
    req.pathname = url.pathname;
    req.searchParams = url.searchParams;

    await waitForMockMode(mockMode);
    if (shouldForceError(mockMode, req.method, req.pathname)) {
      return sendError(res, req, INTERNAL_ERROR, 'The mock server is in error mode.');
    }

    for (const { method, pattern, handler } of routes) {
      if (method !== req.method) continue;
      const match = pattern.exec(req.pathname);
      if (!match) continue;

      req.params = match.groups ?? {};
      return await handler(req, res);
    }

    return sendError(res, req, NOT_FOUND, 'Route not found.');
  } catch (error) {
    if (res.headersSent) return res.destroy(error);
    return sendError(res, req, INTERNAL_ERROR, 'An unexpected server error occurred.');
  }
});

server.listen(port, () => {
  console.log(`GradStudio mock listening on port ${server.address().port} (${mockMode} mode)`);
});
