import { apiFetch } from '../api/apiFetch.js'

// VNPay wire units are 1/100 VND; keep bigint precision for reconciliation.
export function formatWireAmount(value) {
  if (typeof value !== 'string' || !/^\d+$/.test(value)) return 'Không xác định'
  const amount = BigInt(value)
  const fraction = amount % 100n
  return new Intl.NumberFormat('vi-VN').format(amount / 100n)
    + (fraction ? ',' + String(fraction).padStart(2, '0') : '') + ' ₫'
}

export function checkoutUrl(value) {
  const url = new URL(value)
  if (url.protocol !== 'https:' || url.hostname !== 'sandbox.vnpayment.vn' || url.port || url.username || url.password || url.hash || url.pathname !== '/paymentv2/vpcpay.html') throw new Error('URL thanh toán VNPay Sandbox không hợp lệ.')
  return value
}

// Only in-flight work is shared. Reloads/retries reverify with the server's durable idempotency.
const pending = new Map()
export function verifyPaymentReturn(raw, token, request = apiFetch) {
  if (!raw) return Promise.reject(new Error('Thiếu query trả về từ VNPay.'))
  const key = JSON.stringify([token, raw])
  if (!pending.has(key)) {
    const work = request('/api/payments/callback', { method: 'POST', token, body: { vnpayReturnQuery: raw } })
    pending.set(key, work)
    work.finally(() => { if (pending.get(key) === work) pending.delete(key) }).catch(() => {})
  }
  return pending.get(key)
}
export function paymentError(error) {
  const text = error.code ? `${error.code}: ${error.message}` : error.message
  if (!error.status || error.status >= 500 || error.code === 'INVALID_STATE_TRANSITION' || error.code === 'PAYMENT_REFERENCE_MISMATCH') return `Chưa xác minh được kết quả thanh toán. ${text || ''} Có thể thử xác minh lại; không thể kết luận tiền chưa bị thu.`
  return `Không thể xác nhận thanh toán: ${text}`
}
export function paymentView(result) {
  const s = result.session
  if (s.reconciliationRequired) return 'Giao dịch cần studio đối soát; chưa áp dụng vào số tiền đã thanh toán của booking. Vui lòng liên hệ studio.'
  if (s.status === 'Thất bại') return `Thanh toán thất bại/hủy đã được xác minh. ${s.failureReason || ''}`
  if (s.status !== 'Đã thanh toán') return 'Chưa xác minh được kết quả thanh toán.'
  if (result.depositHeldReason) return 'Đã nhận cọc. Booking vẫn Chờ cọc 30%; studio sẽ liên hệ đổi giờ. Không thanh toán cọc lại.'
  return s.phase === 'final' ? 'Đã thanh toán 70% còn lại. Bước Nhận ảnh vẫn thực hiện riêng.' : 'Đã nhận cọc. Đã đặt lịch.'
}

export async function startPayment(bookingId, phase, token, request = apiFetch) {
  const { session } = await request('/api/payments/checkout', { method: 'POST', token, body: { bookingId, phase } })
  return checkoutUrl(session.checkoutUrl)
}
