const packageColumns = `p.id, p.name, s.service_type, p.duration_minutes, p.makeup_included,
  p.edited_photo_limit, p.price, s.price_unit, p.deposit_percent, p.includes,
  round(p.price::numeric * p.deposit_percent / 100) AS deposit_amount`;

export async function findServices(pool, serviceType) {
  return (
    await pool.query(
      `SELECT s.id AS service_id, s.description,
    s.starting_price, ${packageColumns}
    FROM gradstudio.services s LEFT JOIN gradstudio.packages p ON p.service_id=s.id
    WHERE ($1::text IS NULL OR s.service_type=$1)
    ORDER BY s.sort_order, s.id, p.sort_order, p.id`,
      [serviceType ?? null],
    )
  ).rows;
}

export async function findPackage(pool, packageId) {
  return (
    await pool.query(
      `SELECT ${packageColumns},
    (SELECT COALESCE(jsonb_agg(jsonb_build_object(
      'code', extra.value->'code', 'label', extra.value->'label',
      'requiresStaffRole', extra.value->'requiresStaffRole'
    ) ORDER BY extra.position), '[]'::jsonb)
    FROM jsonb_array_elements(p.available_extras) WITH ORDINALITY AS extra(value,position)) AS available_extras
    FROM gradstudio.packages p JOIN gradstudio.services s ON s.id=p.service_id
    WHERE p.id=$1`,
      [packageId],
    )
  ).rows[0];
}

export async function findGallery(pool, serviceType, limit) {
  return (
    await pool.query(
      `SELECT g.id, g.title, s.service_type, g.image_url, g.alt, g.photographer_name
    FROM gradstudio.gallery_items g JOIN gradstudio.services s ON s.id=g.service_id
    WHERE ($1::text IS NULL OR s.service_type=$1)
    ORDER BY g.sort_order, g.id LIMIT $2`,
      [serviceType ?? null, limit],
    )
  ).rows;
}

export async function findReviews(pool, limit) {
  // Aggregate all reviews and fetch the limited list in the same PostgreSQL snapshot.
  return (
    await pool.query(
      `SELECT
    COALESCE(round(avg(rating), 1), 0)::float8 AS "averageRating",
    count(*)::integer AS "totalReviews",
    (SELECT COALESCE(jsonb_agg(jsonb_build_object(
      'id', r.id, 'customerName', r.customer_name, 'packageName', p.name,
      'rating', r.rating, 'comment', r.comment,
      'createdAt', to_char(r.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
    ) ORDER BY r.created_at DESC, r.id DESC), '[]'::jsonb)
    FROM (SELECT id, package_id, customer_name, rating, comment, created_at
      FROM gradstudio.reviews ORDER BY created_at DESC, id DESC LIMIT $1) r
    JOIN gradstudio.packages p ON p.id=r.package_id) AS reviews
    FROM gradstudio.reviews`,
      [limit],
    )
  ).rows[0];
}
