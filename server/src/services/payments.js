import { randomBytes, randomUUID } from 'node:crypto';
import { HttpError } from '../middleware/http-error.js';
import { transaction } from '../db/chat.js';
import { readBooking } from '../db/bookings.js';
import * as db from '../db/payments.js';
import { gatewayConfig, checkoutUrl } from './vnpay.js';

const iso=date=>new Date(date).toISOString().replace('.000Z','Z');
const validId=value=>typeof value==='string' && Boolean(value.trim()) && !value.includes('\0');
const invalid=details=>new HttpError(400,'VALIDATION_ERROR','Invalid payment parameters.',details);
const field=(name,message)=>({field:name,message});
const conflict=(code,message)=>new HttpError(409,code,message);
const missing=()=>new HttpError(404,'NOT_FOUND','Payment session or booking was not found.');
export function validateId(id) {
  if(!validId(id)) throw invalid([field('sessionId','Must be a non-empty string without NUL characters.')]);
}

function inputBody(body) {
  if(body===null || typeof body!=='object' || Array.isArray(body)) throw invalid([field('body','Must be an object.')]);
  const errors=[];
  if(!validId(body.bookingId)) errors.push(field('bookingId','Must be a non-empty string without NUL characters.'));
  if(!['deposit','final'].includes(body.phase)) errors.push(field('phase','Must be deposit or final.'));
  const returnUrl=validId(body.bookingId)?'/booking/'+encodeURIComponent(body.bookingId)+'/payment-result':null;
  if(body.returnUrl!==undefined && (typeof body.returnUrl!=='string' || body.returnUrl!==returnUrl)) errors.push(field('returnUrl','Must be the local payment result path for this booking.'));
  if(errors.length) throw invalid(errors);
  // Explicit allowlist: monetary, identity, status and gateway overrides are ignored.
  return {bookingId:body.bookingId,phase:body.phase,returnUrl};
}

function eligible(booking,phase) {
  if(phase==='deposit'?booking.deposit_paid:booking.remaining_paid) throw conflict('DUPLICATE_PAYMENT','This payment phase has already been paid.');
  if(phase==='deposit') {
    if(booking.status!=='Chờ cọc 30%') throw conflict('INVALID_STATE_TRANSITION','Booking is not awaiting a deposit.');
  } else {
    if(booking.status!=='Đã đặt lịch' || !booking.deposit_paid) throw conflict('INVALID_STATE_TRANSITION','Final payment requires a confirmed booking and paid deposit.');
    if(!booking.photography_done) throw conflict('INVALID_STATE_TRANSITION','Complete photography before paying the remaining 70%.');
    if(!booking.selected_ids.length) throw conflict('INVALID_STATE_TRANSITION','Choose photos before paying the remaining 70%.');
    if(booking.selected_ids.length>booking.edited_photo_limit || !booking.selected_ids.every(id=>booking.previews.some(photo=>photo.id===id))) {
      throw conflict('INVALID_STATE_TRANSITION','Saved photo selection is invalid.');
    }
  }
}

function provider(row) {
  return {provider:row.provider,providerTxnRef:row.provider_txn_ref,providerTransactionNo:row.provider_transaction_no,
    providerResponseCode:row.provider_response_code,providerTransactionStatus:row.provider_transaction_status,
    reconciliationRequired:row.reconciliation_required,reconciliationReason:row.reconciliation_reason};
}
function basic(row) {
  return {sessionId:row.id,bookingId:row.booking_id,phase:row.phase,amount:Number(row.expected_amount),currency:row.currency,status:row.status};
}

export async function createCheckout({pool,config},user,body,ip) {
  const input=inputBody(body);
  return transaction(pool,async client=>{
    // Follow the existing chat/booking owner-first order. Never take a session lock
    // before its booking; a future callback must use this same order.
    const initial=await readBooking(client,input.bookingId);
    if(!initial) throw missing();
    if(initial.customer_id!==user.id) throw new HttpError(403,'FORBIDDEN','You do not own this booking.');
    const account=(await client.query('SELECT id,active FROM gradstudio.users WHERE id=$1 FOR UPDATE',[user.id])).rows[0];
    if(!account?.active) throw new HttpError(401,'UNAUTHORIZED','Account is missing or inactive.');
    if(!await db.lockBooking(client,input.bookingId)) throw missing();
    // READ COMMITTED re-read after waiting: paid evidence/tasks/selection may have changed.
    const booking=await readBooking(client,input.bookingId);
    if(booking.customer_id!==user.id) throw new HttpError(403,'FORBIDDEN','You do not own this booking.');
    if(await db.phaseRisk(client,booking.id,input.phase)) throw conflict('PAYMENT_RECONCILIATION_REQUIRED','This payment phase requires offline reconciliation before another charge.');
    const pending=await db.pendingSessions(client,booking.id);
    const now=Date.now();
    for(const old of pending) {
      if(now<old.expires_at.getTime()) throw conflict('PENDING_PAYMENT_BLOCK','Payment is pending until '+iso(old.expires_at)+'.');
      if(old.processed_at || old.reconciliation_required) throw conflict('PAYMENT_RECONCILIATION_REQUIRED','The existing payment requires reconciliation.');
    }
    eligible(booking,input.phase);
    const gateway=gatewayConfig(config);
    const createdAt=new Date(Math.floor(now/1000)*1000), expiresAt=new Date(createdAt.getTime()+900000);
    const session={id:'pay_'+randomUUID(),bookingId:booking.id,phase:input.phase,reference:randomBytes(16).toString('hex'),
      merchant:gateway.tmnCode,amount:input.phase==='deposit'?booking.deposit_amount:booking.remaining_amount,
      orderInfo:'GradStudio '+booking.id.replace(/[^A-Za-z0-9]/g,'')+' '+input.phase,
      returnUrl:input.returnUrl,ip,createdAt,expiresAt};
    // Validate and sign before writes. Any later insert failure rolls retirement back too.
    session.checkoutUrl=checkoutUrl(gateway,session);
    for(const old of pending) await db.retireTimeout(client,old.id);
    const row=await db.insertSession(client,session);
    return {session:{...basic(row),timeoutMinutes:15,checkoutUrl:row.checkout_url,returnUrl:row.return_url,
      createdAt:iso(row.created_at),expiresAt:iso(row.expires_at),...provider(row)}};
  });
}

export async function sessionDetail({pool},user,id) {
  validateId(id);
  return transaction(pool,async client=>{
    const row=await db.readSession(client,id);
    if(!row) throw missing();
    const booking=await readBooking(client,row.booking_id);
    if(user.role!=='Admin' && booking.customer_id!==user.id) throw new HttpError(403,'FORBIDDEN','You do not own this payment session.');
    // Derived timeout only: preserve processed/reconciliation results, no provider invention.
    const expired=row.status==='Chờ thanh toán' && !row.processed_at && !row.reconciliation_required && Date.now()>=row.expires_at.getTime();
    return {session:{...basic(row),status:expired?'Thất bại':row.status,expiresAt:iso(row.expires_at),...provider(row),
      failureReason:expired?'timeout':row.failure_reason,processedAt:row.processed_at?iso(row.processed_at):null},
      bookingStatus:booking.status,depositHeldReason:booking.status==='Chờ cọc 30%' && booking.deposit_paid?'schedule-taken-by-other-booking':null};
  },{readOnly:true});
}
