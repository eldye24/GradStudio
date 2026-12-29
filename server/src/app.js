import { adminRouter } from './routes/admin.js';
import express from 'express';
import { errorHandler } from './middleware/error-handler.js';
import { notFound } from './middleware/not-found.js';
import { authRouter } from './routes/auth.js';
import { catalogRouter } from './routes/catalog.js';
import { scheduleRouter } from './routes/schedule.js';
import { chatRouter } from './routes/chat.js';
import { bookingsRouter } from './routes/bookings.js';
import { paymentsRouter } from './routes/payments.js';
import { staffRouter } from './routes/staff.js';
import { remindersRouter } from './routes/reminders.js';

export function createApp({ apiRouter = express.Router(), pool, config } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));
  if (pool && config)
    app.use('/api/reminders', remindersRouter({ pool, config }));
  if (pool && config) app.use('/api/staff', staffRouter({ pool, config }));
  if (pool && config) app.use('/api/auth', authRouter({ pool, config }));
  if (pool) app.use('/api/catalog', catalogRouter({ pool }));
  if (pool && config)
    app.use('/api/schedule', scheduleRouter({ pool, config }));
  if (pool && config)
    app.use('/api/conversations', chatRouter({ pool, config }));
  if (pool && config)
    app.use('/api/bookings', bookingsRouter({ pool, config }));
  if (pool && config)
    app.use('/api/payments', paymentsRouter({ pool, config }));
  if (pool && config) app.use('/api/admin', adminRouter({ pool, config }));
  app.use('/api', apiRouter);
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
