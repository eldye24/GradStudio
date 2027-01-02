// Request values are always PostgreSQL parameters. Identifier lists below are source literals.
const projection = `SELECT b.*,to_char(b.shoot_date,'YYYY-MM-DD') AS date,
  c.customer_id,u.full_name AS customer_name,u.email AS customer_email,
  makeup.full_name AS makeup_name,photographer.full_name AS photographer_name,
  retoucher.full_name AS retoucher_name,r.room_name,
  EXISTS(SELECT 1 FROM gradstudio.payment_evidence e WHERE e.booking_id=b.id AND e.phase='deposit' AND e.applied_to_booking) AS deposit_paid,
  EXISTS(SELECT 1 FROM gradstudio.payment_evidence e WHERE e.booking_id=b.id AND e.phase='final' AND e.applied_to_booking) AS remaining_paid,
  EXISTS(SELECT 1 FROM gradstudio.staff_tasks t WHERE t.booking_id=b.id AND t.task_type='photography' AND t.status='Hoàn thành') AS photography_done,
  EXISTS(SELECT 1 FROM gradstudio.staff_tasks t WHERE t.booking_id=b.id AND t.task_type='photography' AND t.status<>'Chưa bắt đầu') AS photography_started,
  EXISTS(SELECT 1 FROM gradstudio.staff_tasks t WHERE t.booking_id=b.id AND t.task_type='editing' AND t.status='Hoàn thành') AS editing_done,
  (SELECT s.failure_reason FROM gradstudio.payment_sessions s WHERE s.booking_id=b.id AND s.processed_at IS NOT NULL ORDER BY s.processed_at DESC,s.created_at DESC,s.id DESC LIMIT 1) AS last_payment_error,
  COALESCE((SELECT jsonb_agg(jsonb_build_object('id',p.id,'filename',p.original_filename) ORDER BY p.display_order,p.id) FROM gradstudio.preview_photos p WHERE p.booking_id=b.id),'[]'::jsonb) AS previews,
  COALESCE((SELECT jsonb_agg(s.photo_id ORDER BY s.position) FROM gradstudio.photo_selections s WHERE s.booking_id=b.id),'[]'::jsonb) AS selected_ids
  FROM gradstudio.bookings b JOIN gradstudio.conversations c ON c.id=b.conversation_id
  JOIN gradstudio.users u ON u.id=c.customer_id
  LEFT JOIN gradstudio.users makeup ON makeup.id=b.makeup_staff_id
  JOIN gradstudio.users photographer ON photographer.id=b.photographer_id
  JOIN gradstudio.users retoucher ON retoucher.id=b.retoucher_id
  JOIN gradstudio.resources r ON r.id=b.room_id`;

export async function readBooking(client, id) {
  return (await client.query(`${projection} WHERE b.id=$1`, [id])).rows[0];
}
export async function readBookings(client, user, status) {
  return (
    await client.query(
      `${projection} WHERE ($1::text IS NULL OR c.customer_id=$1)
    AND ($2::text IS NULL OR b.status=$2) ORDER BY b.created_at DESC,b.id DESC`,
      [user.role === 'Customer' ? user.id : null, status ?? null],
    )
  ).rows;
}
export async function reconciliation(client, id) {
  return (
    await client.query(
      `SELECT id,session_id,phase,evidence_kind,actual_wire_amount::text,
    applied_to_booking,applied_amount,reconciliation_reason,recorded_at
    FROM gradstudio.payment_evidence WHERE booking_id=$1 AND reconciliation_reason IS NOT NULL
    ORDER BY recorded_at,id`,
      [id],
    )
  ).rows;
}
export async function allocateBookingId(client) {
  // Transactional counter, including rollback and skipping historical seeded IDs.
  for (;;) {
    const row = (
      await client.query(`UPDATE gradstudio.id_counters SET next_value=next_value+1
      WHERE namespace='booking' RETURNING next_value-1 AS value`)
    ).rows[0];
    if (!row) throw new Error('Booking counter is missing');
    const id = 'GS-' + row.value;
    if (
      !(
        await client.query('SELECT 1 FROM gradstudio.bookings WHERE id=$1', [
          id,
        ])
      ).rowCount
    )
      return id;
  }
}
export async function insertBooking(client, id, c, p, pkg, input, money, now) {
  const original = c.inquiry
    ? {
        date: c.inquiry.preferredDate,
        startTime: c.inquiry.preferredStartTime,
        changeReason: p.change_reason ?? null,
      }
    : null;
  await client.query(
    `INSERT INTO gradstudio.bookings
    (id,conversation_id,proposal_id,package_id,package_name,service_type,price_unit,unit_price,
     duration_minutes,edited_photo_limit,deposit_percent,so_luong_nguoi,total_amount,deposit_amount,remaining_amount,
     makeup_enabled,costume_enabled,shoot_date,shoot_start,shoot_end,photographer_id,room_id,retoucher_id,
     makeup_staff_id,makeup_start,makeup_end,notes,original_request,created_at,updated_at)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,30,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$28)`,
    [
      id,
      c.id,
      p.id,
      pkg.id,
      pkg.name,
      pkg.service_type,
      pkg.price_unit,
      pkg.price,
      pkg.duration_minutes,
      pkg.edited_photo_limit,
      input.soLuongNguoi ?? null,
      money.total.toString(),
      money.deposit.toString(),
      money.remaining.toString(),
      input.extras.makeup,
      input.extras.costume,
      p.date,
      p.shoot_start,
      p.shoot_end,
      p.photographer_id,
      p.room_id,
      input.staffAssignments.retoucherStaffId,
      p.makeup_staff_id,
      p.makeup_start,
      p.makeup_end,
      input.notes ?? null,
      original,
      now,
    ],
  );
}

export async function replaceSelection(client, bookingId, photoIds, now) {
  await client.query(
    'DELETE FROM gradstudio.photo_selections WHERE booking_id=$1',
    [bookingId],
  );
  await client.query(
    'INSERT INTO gradstudio.photo_selections (booking_id,photo_id,position)\n' +
      'SELECT $1, photo_id, position FROM unnest($2::text[]) WITH ORDINALITY AS selection(photo_id,position)',
    [bookingId, photoIds],
  );
  await client.query(
    'UPDATE gradstudio.bookings SET updated_at=$2 WHERE id=$1',
    [bookingId, now],
  );
}

export async function saveFinalDelivery(client, id, url, note, now) {
  return (
    await client.query(
      `UPDATE gradstudio.bookings
    SET final_file_url=$2,delivery_note=COALESCE($3,delivery_note),updated_at=$4,
    final_archive_key=NULL,final_archive_name=NULL,final_archive_size=NULL,final_archive_sha256=NULL
    WHERE id=$1 RETURNING id,status,final_file_url,delivery_note,updated_at`,
      [id, url, note ?? null, now],
    )
  ).rows[0];
}

export async function completeBooking(client, id, now) {
  return (
    await client.query(
      `UPDATE gradstudio.bookings
    SET status='Hoàn thành',completed_at=$2,updated_at=$2
    WHERE id=$1 RETURNING id,status,final_file_url,completed_at`,
      [id, now],
    )
  ).rows[0];
}

export async function saveSchedule(client, id, input, money, now) {
  const { date, makeupSlot, shootSlot, soLuongNguoi, reason } = input;
  await client.query(
    `UPDATE gradstudio.bookings SET shoot_date=$2,shoot_start=$3,shoot_end=$4,
    photographer_id=$5,room_id=$6,makeup_staff_id=$7,makeup_start=$8,makeup_end=$9,
    so_luong_nguoi=COALESCE($10,so_luong_nguoi),total_amount=COALESCE($11,total_amount),
    deposit_amount=COALESCE($12,deposit_amount),remaining_amount=COALESCE($13,remaining_amount),
    last_reschedule_reason=COALESCE($14,last_reschedule_reason),updated_at=$15 WHERE id=$1`,
    [
      id,
      date,
      shootSlot.startTime,
      shootSlot.endTime,
      shootSlot.staffId,
      shootSlot.roomId,
      makeupSlot?.staffId,
      makeupSlot?.startTime,
      makeupSlot?.endTime,
      soLuongNguoi,
      money?.total,
      money?.deposit,
      money?.remaining,
      reason,
      now,
    ],
  );
}

export async function saveCancellation(client, id, reason, now) {
  const {
    rows: [row],
  } = await client.query(
    `UPDATE gradstudio.bookings b SET status='Đã hủy',cancel_reason=$2,updated_at=$3
    FROM gradstudio.conversations c WHERE b.id=$1 AND c.id=b.conversation_id
    RETURNING b.id,b.status,b.cancel_reason,b.updated_at,c.status AS conversation_status`,
    [id, reason, now],
  );
  return row;
}
