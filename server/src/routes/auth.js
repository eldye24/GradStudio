import { Router } from 'express';
import { validEmail, validPassword } from './auth-validation.js';
import { login } from '../services/auth.js';
import { authenticate } from '../middleware/auth.js';
import { HttpError } from '../middleware/http-error.js';

function loginPayload(body) {
  const details = [];
  if (!validEmail(body?.email)) {
    details.push({
      field: 'email',
      message: 'Email must be a valid email address.',
    });
  }
  if (!validPassword(body?.password)) {
    details.push({
      field: 'password',
      message:
        body?.password === undefined || body?.password === ''
          ? 'Password is required.'
          : 'Password must be a string between 6 and 72 characters.',
    });
  }
  if (details.length)
    throw new HttpError(
      400,
      'VALIDATION_ERROR',
      'Invalid login payload.',
      details,
    );
  // Ignore unknown fields, especially role/userId; never mass-assign the body.
  return { email: body.email, password: body.password };
}

export function authRouter(dependencies) {
  const router = Router();
  router.post('/login', async (req, res) =>
    res.json(await login(dependencies, loginPayload(req.body))),
  );
  router.use(authenticate(dependencies));
  router.get('/me', (req, res) => res.json({ user: req.auth.user }));
  router.post('/logout', (req, res) =>
    res.json({ loggedOut: true, redirectRoute: '/' }),
  );
  return router;
}
