import { Router } from 'express';
import { authenticate, requireRoles } from '../middleware/auth.js';
import { checkSchedule, getAvailability } from '../services/schedule.js';

export function scheduleRouter(dependencies) {
  const router = Router();
  router.use(authenticate(dependencies), requireRoles(['Admin']));
  router.post('/check', async (req, res) =>
    res.json(await checkSchedule(dependencies, req.body)),
  );
  router.get('/availability', async (req, res) => {
    const query = new URLSearchParams(
      req.originalUrl.split('?').slice(1).join('?'),
    );
    const dates = query.getAll('date');
    const structured = [...query.keys()].some((key) => key.startsWith('date['));
    res.json(
      await getAvailability(
        dependencies,
        dates.length === 1 && !structured ? dates[0] : undefined,
      ),
    );
  });
  return router;
}
