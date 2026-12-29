export async function insertPreview(client, p) {
  await client.query(
    `INSERT INTO gradstudio.preview_photos
    (id,booking_id,original_filename,storage_key,mime_type,byte_size,uploaded_by,uploaded_at,display_order)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
    [
      p.id,
      p.bookingId,
      p.filename,
      p.key,
      p.mime,
      p.size,
      p.userId,
      p.now,
      p.order,
    ],
  );
}
export async function previewCount(client, id) {
  return (
    await client.query(
      'SELECT count(*)::integer AS count,COALESCE(max(display_order),0)::integer AS last FROM gradstudio.preview_photos WHERE booking_id=$1',
      [id],
    )
  ).rows[0];
}
export async function findPreview(client, bookingId, id) {
  return (
    await client.query(
      'SELECT * FROM gradstudio.preview_photos WHERE booking_id=$1 AND id=$2',
      [bookingId, id],
    )
  ).rows[0];
}
