import { Router } from 'express';
import { HttpError } from '../middleware/http-error.js';
import {
  listServices,
  getPackage,
  listGallery,
  listReviews,
} from '../services/catalog.js';

const invalidPackage = () =>
  new HttpError(400, 'VALIDATION_ERROR', 'Invalid package identifier.', [
    {
      field: 'packageId',
      message: 'packageId must be a non-empty string with valid URL encoding.',
    },
  ]);

function queryParameters(
  req,
  { serviceFilter = false, maxLimit, defaultLimit } = {},
) {
  // Read the original scalar keys to reject repeats and bracket object/array syntax
  // regardless of the application's Express query-parser configuration.
  const query = new URLSearchParams(
    req.originalUrl.split('?').slice(1).join('?'),
  );
  const details = [];
  const scalar = (field) => {
    const values = query.getAll(field);
    const structured = [...query.keys()].some((key) =>
      key.startsWith(`${field}[`),
    );
    return { value: values[0], valid: !structured && values.length <= 1 };
  };
  const filters = {};
  if (serviceFilter) {
    const { value, valid } = scalar('serviceType');
    if (
      !valid ||
      (value !== undefined && (value.length > 80 || value.includes('\0')))
    )
      details.push({
        field: 'serviceType',
        message:
          'serviceType must be a valid scalar string and must not exceed 80 characters.',
      });
    filters.serviceType = value;
  }
  if (maxLimit !== undefined) {
    const { value, valid } = scalar('limit');
    if (
      !valid ||
      (value !== undefined &&
        (!/^\d+$/.test(value) || Number(value) < 1 || Number(value) > maxLimit))
    ) {
      details.push({
        field: 'limit',
        message: `limit must be an integer between 1 and ${maxLimit}.`,
      });
    }
    filters.limit = value === undefined ? defaultLimit : Number(value);
  }
  if (details.length)
    throw new HttpError(
      400,
      'VALIDATION_ERROR',
      maxLimit === undefined
        ? 'Invalid catalog filter.'
        : 'Invalid query parameters.',
      details,
    );
  return filters;
}

export function catalogRouter(dependencies) {
  const router = Router();
  router.get('/services', async (req, res) =>
    res.json(
      await listServices(
        dependencies,
        queryParameters(req, { serviceFilter: true }),
      ),
    ),
  );
  router.get('/packages/:packageId', async (req, res) => {
    if (
      typeof req.params.packageId !== 'string' ||
      !req.params.packageId.trim() ||
      req.params.packageId.includes('\0')
    )
      throw invalidPackage();
    res.json(await getPackage(dependencies, req.params.packageId));
  });
  router.get('/gallery', async (req, res) =>
    res.json(
      await listGallery(
        dependencies,
        queryParameters(req, {
          serviceFilter: true,
          maxLimit: 50,
          defaultLimit: 12,
        }),
      ),
    ),
  );
  router.get('/reviews', async (req, res) =>
    res.json(
      await listReviews(
        dependencies,
        queryParameters(req, { maxLimit: 30, defaultLimit: 6 }),
      ),
    ),
  );
  // Express decodes path parameters before invoking the route. Convert its URIError
  // to a field error and delegate serialization to the existing application handler.
  router.use((error, req, res, next) => {
    next(
      error instanceof URIError && req.path.startsWith('/packages/')
        ? invalidPackage()
        : error,
    );
  });
  return router;
}
