import { randomUUID } from 'node:crypto';

export async function byReference(client,reference,lock=false) {
  return (await client.query('SELECT * FROM gradstudio.payment_sessions WHERE provider_txn_ref=$1'+(lock?' FOR UPDATE':''),[reference])).rows[0];
}

export async function transactionBinding(client,merchant,number,sessionId) {
  // Durable evidence has a unique merchant/transaction index. The advisory lock
  // serializes the absent-row case too, before either transaction can insert it.
  await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['vnpay:'+merchant+':'+number]);
  return (await client.query(`SELECT 1 FROM gradstudio.payment_evidence WHERE merchant_code=$1 AND provider_transaction_no=$2
    AND source='verified_return' AND evidence_kind IN ('capture','provider review') AND session_id<>$3`,[merchant,number,sessionId])).rowCount>0;
}

export async function evidence(client,s,result,{kind,applied=false,reason=null,now}) {
  const f=result.fields;
  await client.query(`INSERT INTO gradstudio.payment_evidence
    (id,session_id,booking_id,phase,source,evidence_kind,canonical_result_hash,verified_fields,actual_wire_amount,
     merchant_code,provider_transaction_no,response_code,transaction_status,provider_pay_date,applied_to_booking,applied_amount,reconciliation_reason,recorded_at)
    VALUES($1,$2,$3,$4,'verified_return',$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
    ON CONFLICT (session_id,canonical_result_hash) DO NOTHING`,
  ['ev_'+randomUUID(),s.id,s.booking_id,s.phase,kind,result.hash,f,f.vnp_Amount,f.vnp_TmnCode,f.vnp_TransactionNo,f.vnp_ResponseCode,f.vnp_TransactionStatus,f.vnp_PayDate||null,applied,applied?s.expected_amount:null,reason,now]);
}

export async function saveResult(client,s,result,response,status) {
  const f=result.fields, row=response.session;
  await client.query(`UPDATE gradstudio.payment_sessions SET status=$2,failure_reason=$3,reconciliation_required=$4,reconciliation_reason=$5,
    provider_transaction_no=$6,provider_response_code=$7,provider_transaction_status=$8,processed_result_hash=$9,
    stored_callback_response=$10,stored_http_status=$11,processed_at=$12 WHERE id=$1`,
  [s.id,row?.status??'Thất bại',row?.failureReason??null,row?row.reconciliationRequired:true,row?row.reconciliationReason:'verified-amount-mismatch',
    f.vnp_TransactionNo,f.vnp_ResponseCode,f.vnp_TransactionStatus,result.hash,response,status,s.processed_at]);
}

export async function lockResources(client,b) {
  await client.query(`SELECT id FROM gradstudio.resources WHERE id=$1 OR staff_user_id=ANY($2::text[]) ORDER BY id FOR UPDATE`,
    [b.room_id,[b.makeup_staff_id,b.photographer_id].filter(Boolean)]);
}

// Caller holds owner/booking/session/resource locks and has just checked availability.
export async function confirmDeposit(client,b,now) {
  await client.query("UPDATE gradstudio.bookings SET status='Đã đặt lịch',updated_at=$2 WHERE id=$1",[b.id,now]);
  const resources=(await client.query('SELECT id,staff_user_id FROM gradstudio.resources WHERE staff_user_id=ANY($1::text[])',[[b.makeup_staff_id,b.photographer_id].filter(Boolean)])).rows;
  const resourceFor=id=>resources.find(r=>r.staff_user_id===id).id;
  for(const [resource,segment,start,end] of [
    ...(b.makeup_enabled?[[resourceFor(b.makeup_staff_id),'makeup',b.makeup_start,b.makeup_end]]:[]),
    [resourceFor(b.photographer_id),'shoot',b.shoot_start,b.shoot_end],[b.room_id,'shoot',b.shoot_start,b.shoot_end]]) {
    await client.query(`INSERT INTO gradstudio.resource_intervals(id,resource_id,booking_id,interval_kind,segment,busy_date,start_time,end_time,reason)
      VALUES($1,$2,$3,'booking',$4,$5,$6,$7,$8)`,['slot_'+randomUUID(),resource,b.id,segment,b.date,start,end,b.package_name]);
  }
  for(const [type,assignee,start,end,location,description] of [
    ...(b.makeup_enabled?[['makeup',b.makeup_staff_id,b.makeup_start,b.makeup_end,b.room_name,'Trang điểm']]:[]),
    ['photography',b.photographer_id,b.shoot_start,b.shoot_end,b.room_name,'Chụp ảnh'],['editing',b.retoucher_id,null,null,null,'Chỉnh ảnh']]) {
    await client.query(`INSERT INTO gradstudio.staff_tasks(id,booking_id,assignee_id,task_type,description,task_date,start_time,end_time,location,created_at,updated_at)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$10)`,['task_'+randomUUID(),b.id,assignee,type,description,b.date,start,end,location,now]);
  }
  const settings=(await client.query('SELECT reminder_hours_before FROM gradstudio.studio_settings WHERE id=1')).rows[0];
  const anchor=(b.makeup_enabled?b.makeup_start:b.shoot_start).slice(0,5), hours=settings.reminder_hours_before;
  const scheduled=new Date(Date.parse(b.date+'T'+anchor+':00+07:00')-hours*3600000);
  const date=b.date.split('-').reverse().join('/');
  const staffNames=[...(b.makeup_enabled?[b.makeup_name]:[]),b.photographer_name];
  const subject=`[GradStudio] Nhắc lịch chụp ${b.id} ngày ${date} lúc ${anchor}`;
  const content=`Nhắc lịch hẹn mã ${b.id} vào ngày ${date} bắt đầu lúc ${anchor} (${b.makeup_enabled?'Make-up: '+b.makeup_name+', ':''}Chụp: ${b.photographer_name} tại ${b.room_name}).`;
  await client.query(`INSERT INTO gradstudio.reminders(id,booking_id,occurrence_no,recipient_email,package_name,shoot_date,anchor_time,staff_names,room_name,reminder_hours_before,scheduled_send_at,subject,content,created_at)
    VALUES($1,$2,1,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
  ['rem_'+randomUUID(),b.id,b.customer_email,b.package_name,b.date,anchor,staffNames,b.room_name,hours,scheduled,subject,content,now]);
}
