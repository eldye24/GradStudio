import { apiFetch } from '../api/apiFetch.js';

// VNPay wire units are 1/100 VND; keep bigint precision for reconciliation.
export function formatWireAmount(value) {
  if (typeof value !== 'string' || !/^\d+$/.test(value))
    return 'Không xác định';
  const amount = BigInt(value);
  const fraction = amount % 100n;
  return (
    new Intl.NumberFormat('vi-VN').format(amount / 100n) +
    (fraction ? ',' + String(fraction).padStart(2, '0') : '') +
    ' ₫'
  );
}

export function checkoutUrl(value) {
  const url = new URL(value);
  if (
    url.protocol !== 'https:' ||
    url.hostname !== 'sandbox.vnpayment.vn' ||
    url.port ||
    url.username ||
    url.password ||
    url.hash ||
    url.pathname !== '/paymentv2/vpcpay.html'
  )
    throw new Error('URL thanh toán VNPay Sandbox không hợp lệ.');
  return value;
}

// Only in-flight work is shared. Reloads/retries reverify with the server's durable idempotency.
const pending = new Map();
export function verifyPaymentReturn(raw, token, request = apiFetch) {
  if (!raw) return Promise.reject(new Error('Thiếu query trả về từ VNPay.'));
  const key = JSON.stringify([token, raw]);
  if (!pending.has(key)) {
    const work = request('/api/payments/callback', {
      method: 'POST',
      token,
      body: { vnpayReturnQuery: raw },
    });
    pending.set(key, work);
    work
      .finally(() => {
        if (pending.get(key) === work) pending.delete(key);
      })
      .catch(() => {});
  }
  return pending.get(key);
}
export function paymentError(error) {
  const text = error.code ? `${error.code}: ${error.message}` : error.message;
  if (
    !error.status ||
    error.status >= 500 ||
    error.code === 'INVALID_STATE_TRANSITION' ||
    error.code === 'PAYMENT_REFERENCE_MISMATCH'
  )
    return `Chưa xác minh được kết quả thanh toán. ${text || ''} Có thể thử xác minh lại; không thể kết luận tiền chưa bị thu.`;
  return `Không thể xác nhận thanh toán: ${text}`;
}
export function paymentView(result) {
  const s = result.session;
  if (s.reconciliationRequired)
    return 'Giao dịch cần studio đối soát; chưa áp dụng vào số tiền đã thanh toán của booking. Vui lòng liên hệ studio.';
  if (s.status === 'Thất bại')
    return `Thanh toán thất bại/hủy đã được xác minh. ${s.failureReason || ''}`;
  if (s.status !== 'Đã thanh toán')
    return 'Chưa xác minh được kết quả thanh toán.';
  if (result.depositHeldReason)
    return 'Đã nhận cọc. Booking vẫn Chờ cọc 30%; studio sẽ liên hệ đổi giờ. Không thanh toán cọc lại.';
  return s.phase === 'final'
    ? 'Đã thanh toán 70% còn lại. Bước Nhận ảnh vẫn thực hiện riêng.'
    : 'Đã nhận cọc. Đã đặt lịch.';
}

export async function startPayment(
  bookingId,
  phase,
  token,
  request = apiFetch,
) {
  const { session } = await request('/api/payments/checkout', {
    method: 'POST',
    token,
    body: { bookingId, phase },
  });
  return checkoutUrl(session.checkoutUrl);
}

// Each mounted checkout owns its in-flight lock; navigation always re-reads durable state.
export function createPaymentCheckout({
  bookingId,
  phase,
  token,
  request = apiFetch,
  navigate = (url) => window.location.assign(url),
  onChange = () => {},
}) {
  const endpoint =
    '/api/payments/pending/' +
    encodeURIComponent(bookingId) +
    '/' +
    encodeURIComponent(phase);
  let state = { busy: false, data: null, error: '' };
  let disposed = false;
  const update = (patch) => {
    state = { ...state, ...patch };
    if (!disposed) onChange(state);
  };
  const read = async () => {
    const data = await request(endpoint, { token });
    update({ data });
    return data;
  };
  async function run(action) {
    if (state.busy || disposed) return;
    update({ busy: true, error: '' });
    try {
      await action();
    } catch (error) {
      if (error.status !== 401)
        update({
          error:
            'Chưa tải được thông tin thanh toán. Vui lòng thử lại trước khi thanh toán.',
        });
    } finally {
      update({ busy: false });
    }
  }
  return {
    get state() {
      return state;
    },
    load: () => run(read),
    start: () =>
      run(async () => {
        const latest = await read();
        if (disposed) return;
        if (latest.session?.checkoutUrl) {
          navigate(checkoutUrl(latest.session.checkoutUrl));
        } else if (latest.canCheckout) {
          try {
            const url = await startPayment(bookingId, phase, token, request);
            if (!disposed) navigate(url);
          } catch (error) {
            if (
              [
                'PENDING_PAYMENT_BLOCK',
                'DUPLICATE_PAYMENT',
                'INVALID_STATE_TRANSITION',
                'PAYMENT_RECONCILIATION_REQUIRED',
              ].includes(error.code)
            )
              await read();
            else throw error;
          }
        }
      }),
    dispose: () => {
      disposed = true;
    },
  };
}
