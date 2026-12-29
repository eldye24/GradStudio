import {
  findServices,
  findPackage,
  findGallery,
  findReviews,
} from '../db/catalog.js';
import { HttpError } from '../middleware/http-error.js';

function packageSummary(row) {
  return {
    id: row.id,
    name: row.name,
    serviceType: row.service_type,
    durationMinutes: row.duration_minutes,
    makeupIncluded: row.makeup_included,
    editedPhotoLimit: row.edited_photo_limit,
    price: Number(row.price),
    priceUnit: row.price_unit,
    depositPercent: row.deposit_percent,
    depositAmount: Number(row.deposit_amount),
    includes: row.includes,
  };
}

export async function listServices({ pool }, { serviceType }) {
  const services = new Map();
  for (const row of await findServices(pool, serviceType)) {
    if (!services.has(row.service_id))
      services.set(row.service_id, {
        id: row.service_id,
        serviceType: row.service_type,
        description: row.description,
        startingPrice: Number(row.starting_price),
        priceUnit: row.price_unit,
        packages: [],
      });
    if (row.id !== null)
      services.get(row.service_id).packages.push(packageSummary(row));
  }
  return { services: [...services.values()] };
}

export async function getPackage({ pool }, packageId) {
  const row = await findPackage(pool, packageId);
  if (!row)
    throw new HttpError(
      404,
      'NOT_FOUND',
      `Package '${packageId}' was not found.`,
    );
  const item = packageSummary(row);
  return {
    package: {
      ...item,
      remainingAmount: item.price - item.depositAmount,
      availableExtras: row.available_extras,
    },
  };
}

export async function listGallery({ pool }, { serviceType, limit }) {
  return {
    items: (await findGallery(pool, serviceType, limit)).map((row) => ({
      id: row.id,
      title: row.title,
      serviceType: row.service_type,
      imageUrl: row.image_url,
      alt: row.alt,
      photographerName: row.photographer_name,
    })),
  };
}

export async function listReviews({ pool }, { limit }) {
  return findReviews(pool, limit);
}
