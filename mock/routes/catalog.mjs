import { readFile } from 'node:fs/promises';
import { NOT_FOUND, VALIDATION_ERROR } from '../lib/errors.mjs';
import { sendError, sendJson } from '../lib/respond.mjs';

const [services, gallery, reviews] = await Promise.all(
  ['services', 'gallery', 'reviews'].map(async (name) =>
    JSON.parse(
      await readFile(new URL(`../data/${name}.json`, import.meta.url), 'utf8'),
    ),
  ),
);
const packages = services.flatMap((service) => service.packages);

export function findPackage(packageId) {
  return packages.find(({ id }) => id === packageId);
}

const totalReviews = reviews.length;
const ratingSum = reviews.reduce((sum, review) => sum + review.rating, 0);
const averageRating = totalReviews
  ? Number((ratingSum / totalReviews).toFixed(1))
  : 0;

function filterByServiceType(items, serviceType) {
  return serviceType === null
    ? items
    : items.filter((item) => item.serviceType === serviceType);
}

function readServiceType(req, details) {
  const serviceType = req.searchParams.get('serviceType');
  if (serviceType?.length > 80) {
    details.push({
      field: 'serviceType',
      message: 'serviceType must not exceed 80 characters.',
    });
  }
  return serviceType;
}

function readLimit(req, details, defaultLimit, max) {
  const raw = req.searchParams.get('limit');
  if (raw === null) return defaultLimit;

  const limit = Number(raw);
  if (!/^\d+$/.test(raw) || limit < 1 || limit > max) {
    details.push({
      field: 'limit',
      message: `limit must be an integer between 1 and ${max}.`,
    });
  }
  return limit;
}

function listServices(req, res) {
  const details = [];
  const serviceType = readServiceType(req, details);
  if (details.length) {
    return sendError(
      res,
      req,
      VALIDATION_ERROR,
      'Invalid catalog filter.',
      details,
    );
  }

  const results = filterByServiceType(services, serviceType).map((service) => ({
    ...service,
    packages: service.packages.map(
      ({ remainingAmount, availableExtras, ...summary }) => summary,
    ),
  }));
  return sendJson(res, 200, { services: results }, req);
}

function getPackage(req, res) {
  let { packageId } = req.params;
  try {
    packageId = decodeURIComponent(packageId);
  } catch {
    return sendError(
      res,
      req,
      NOT_FOUND,
      `Package '${packageId}' was not found.`,
    );
  }
  const item = findPackage(packageId);
  if (!item) {
    return sendError(
      res,
      req,
      NOT_FOUND,
      `Package '${packageId}' was not found.`,
    );
  }
  return sendJson(res, 200, { package: item }, req);
}

function listGallery(req, res) {
  const details = [];
  const serviceType = readServiceType(req, details);
  const limit = readLimit(req, details, 12, 50);
  if (details.length) {
    return sendError(
      res,
      req,
      VALIDATION_ERROR,
      'Invalid query parameters.',
      details,
    );
  }
  const items = filterByServiceType(gallery, serviceType).slice(0, limit);
  return sendJson(res, 200, { items }, req);
}

function listReviews(req, res) {
  const details = [];
  const limit = readLimit(req, details, 6, 30);
  if (details.length) {
    return sendError(
      res,
      req,
      VALIDATION_ERROR,
      'Invalid query parameters.',
      details,
    );
  }
  return sendJson(
    res,
    200,
    { averageRating, totalReviews, reviews: reviews.slice(0, limit) },
    req,
  );
}

export default [
  { method: 'GET', path: '/api/catalog/services', handler: listServices },
  {
    method: 'GET',
    path: '/api/catalog/packages/{packageId}',
    handler: getPackage,
  },
  { method: 'GET', path: '/api/catalog/gallery', handler: listGallery },
  { method: 'GET', path: '/api/catalog/reviews', handler: listReviews },
];
