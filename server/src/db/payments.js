// All request-derived values are parameters. Lock order: owner -> booking -> sessions.
export async function lockBooking(client, id) {
  return (
    await client.query(
      'SELECT id FROM gradstudio.bookings WHERE id=$1 FOR UPDATE',
      [id],
    )
  ).rows[0];
}

export async function phaseRisk(client, bookingId, phase) {
  return (
    await client.query(
      `SELECT
    EXISTS(SELECT 1 FROM gradstudio.payment_evidence WHERE booking_id=$1 AND phase=$2
      AND NOT applied_to_booking AND (evidence_kind IN ('capture','provider review') OR reconciliation_reason IS NOT NULL))
    OR EXISTS(SELECT 1 FROM gradstudio.payment_sessions WHERE booking_id=$1 AND phase=$2 AND reconciliation_required) AS blocked`,
      [bookingId, phase],
    )
  ).rows[0].blocked;
}

export async function pendingSessions(client, bookingId) {
  return (
    await client.query(
      "SELECT * FROM gradstudio.payment_sessions WHERE booking_id=$1 AND status='Chờ thanh toán' ORDER BY id FOR UPDATE",
      [bookingId],
    )
  ).rows;
}

export async function retireTimeout(client, id) {
  await client.query(
    "UPDATE gradstudio.payment_sessions SET status='Thất bại',failure_reason='timeout' WHERE id=$1 AND processed_at IS NULL AND NOT reconciliation_required",
    [id],
  );
}

export async function insertSession(client, s) {
  return (
    await client.query(
      `INSERT INTO gradstudio.payment_sessions
    (id,booking_id,phase,provider_txn_ref,merchant_code,expected_amount,currency,order_info,return_url,checkout_url,request_ip,created_at,expires_at)
    VALUES($1,$2,$3,$4,$5,$6,'VND',$7,$8,$9,$10,$11,$12) RETURNING *`,
      [
        s.id,
        s.bookingId,
        s.phase,
        s.reference,
        s.merchant,
        s.amount,
        s.orderInfo,
        s.returnUrl,
        s.checkoutUrl,
        s.ip,
        s.createdAt,
        s.expiresAt,
      ],
    )
  ).rows[0];
}

export async function readSession(client, id) {
  return (
    await client.query(
      'SELECT * FROM gradstudio.payment_sessions WHERE id=$1',
      [id],
    )
  ).rows[0];
}

export async function latestSession(client, bookingId, phase, now) {
  return (
    await client.query(
      `SELECT * FROM gradstudio.payment_sessions WHERE booking_id=$1 AND phase=$2
    ORDER BY (status='Chờ thanh toán' AND expires_at>$3) DESC,created_at DESC,id DESC LIMIT 1`,
      [bookingId, phase, now],
    )
  ).rows[0];
}

export async function hasActiveSession(client, bookingId, now) {
  return (
    await client.query(
      `SELECT EXISTS(SELECT 1 FROM gradstudio.payment_sessions
    WHERE booking_id=$1 AND status='Chờ thanh toán' AND expires_at>$2) AS active`,
      [bookingId, now],
    )
  ).rows[0].active;
}
