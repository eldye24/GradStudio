import { randomUUID } from 'node:crypto';

export async function byReference(client, reference, lock = false) {
  return (
    await client.query(
      'SELECT * FROM gradstudio.payment_sessions WHERE provider_txn_ref=$1' +
        (lock ? ' FOR UPDATE' : ''),
      [reference],
    )
  ).rows[0];
}

export async function transactionBinding(client, merchant, number, sessionId) {
  // Durable evidence has a unique merchant/transaction index. The advisory lock
  // serializes the absent-row case too, before either transaction can insert it.
  await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [
    'vnpay:' + merchant + ':' + number,
  ]);
  return (
    (
      await client.query(
        `SELECT 1 FROM gradstudio.payment_evidence WHERE merchant_code=$1 AND provider_transaction_no=$2
    AND source='verified_return' AND evidence_kind IN ('capture','provider review') AND session_id<>$3`,
        [merchant, number, sessionId],
      )
    ).rowCount > 0
  );
}

export async function evidence(
  client,
  s,
  result,
  { kind, applied = false, reason = null, now },
) {
  const f = result.fields;
  await client.query(
    `INSERT INTO gradstudio.payment_evidence
    (id,session_id,booking_id,phase,source,evidence_kind,canonical_result_hash,verified_fields,actual_wire_amount,
     merchant_code,provider_transaction_no,response_code,transaction_status,provider_pay_date,applied_to_booking,applied_amount,reconciliation_reason,recorded_at)
    VALUES($1,$2,$3,$4,'verified_return',$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
    ON CONFLICT (session_id,canonical_result_hash) DO NOTHING`,
    [
      'ev_' + randomUUID(),
      s.id,
      s.booking_id,
      s.phase,
      kind,
      result.hash,
      f,
      f.vnp_Amount,
      f.vnp_TmnCode,
      f.vnp_TransactionNo,
      f.vnp_ResponseCode,
      f.vnp_TransactionStatus,
      f.vnp_PayDate || null,
      applied,
      applied ? s.expected_amount : null,
      reason,
      now,
    ],
  );
}

export async function saveResult(client, s, result, response, status) {
  const f = result.fields,
    row = response.session;
  await client.query(
    `UPDATE gradstudio.payment_sessions SET status=$2,failure_reason=$3,reconciliation_required=$4,reconciliation_reason=$5,
    provider_transaction_no=$6,provider_response_code=$7,provider_transaction_status=$8,processed_result_hash=$9,
    stored_callback_response=$10,stored_http_status=$11,processed_at=$12 WHERE id=$1`,
    [
      s.id,
      row?.status ?? 'Thất bại',
      row?.failureReason ?? null,
      row ? row.reconciliationRequired : true,
      row ? row.reconciliationReason : 'verified-amount-mismatch',
      f.vnp_TransactionNo,
      f.vnp_ResponseCode,
      f.vnp_TransactionStatus,
      result.hash,
      response,
      status,
      s.processed_at,
    ],
  );
}
