import { Router } from 'express';
import { authenticate, requireRoles } from '../middleware/auth.js';
import { listTasks, patchTask, invalid } from '../services/staff.js';
export function staffRouter(deps) {
  const router = Router();
  router.use(authenticate(deps), requireRoles(['Staff']));
  router.get('/tasks', async (req, res) =>
    res.json(
      await listTasks(
        deps,
        req.auth.user,
        new URLSearchParams(req.originalUrl.split('?').slice(1).join('?')),
      ),
    ),
  );
  router.patch('/tasks/:taskId', async (req, res) =>
    res.json(await patchTask(deps, req.auth.user, req.params.taskId, req.body)),
  );
  router.use((error, req, res, next) =>
    next(
      error instanceof URIError
        ? invalid('taskId', 'Must use valid URL encoding.')
        : error,
    ),
  );
  return router;
}
