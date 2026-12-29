import { useEffect, useRef, useState } from 'react';
import { createPaymentCheckout } from '../../payments/vnpay.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { BookingDataError } from './CustomerBookingUi.jsx';

export default function BookingCheckout({
  bookingId,
  phase,
  disabled = false,
  children,
}) {
  const { token } = useAuth();
  return (
    <Checkout
      key={JSON.stringify([bookingId, phase, token])}
      bookingId={bookingId}
      phase={phase}
      token={token}
      disabled={disabled}
    >
      {children}
    </Checkout>
  );
}

function Checkout({ bookingId, phase, token, disabled, children }) {
  const controller = useRef(null);
  const [state, setState] = useState({ busy: true, data: null, error: '' });
  useEffect(() => {
    const checkout = createPaymentCheckout({
      bookingId,
      phase,
      token,
      onChange: setState,
    });
    controller.current = checkout;
    void checkout.load();
    const refresh = () => {
      void checkout.load();
    };
    window.addEventListener('focus', refresh);
    window.addEventListener('pageshow', refresh);
    return () => {
      checkout.dispose();
      window.removeEventListener('focus', refresh);
      window.removeEventListener('pageshow', refresh);
    };
  }, [bookingId, phase, token]);

  const session = state.data?.session;
  useEffect(() => {
    if (session?.status !== 'Chờ thanh toán' || !session.expiresAt) return;
    const delay = Date.parse(session.expiresAt) - Date.now();
    if (delay <= 0) return;
    const timer = window.setTimeout(() => {
      void controller.current?.load();
    }, delay + 50);
    return () => window.clearTimeout(timer);
  }, [session]);

  const continuing = Boolean(session?.checkoutUrl);
  const canAct = continuing || state.data?.canCheckout;
  const reason = session?.resumeUnavailableReason;
  const message = state.data?.depositHeldReason
    ? 'Studio đã nhận và bảo lưu tiền cọc. Vui lòng liên hệ studio để sắp xếp lịch; không thanh toán cọc lại.'
    : reason === 'expired'
      ? 'Giao dịch trước đã hết hạn. Bạn có thể tạo giao dịch mới nếu lịch chụp vẫn đủ điều kiện.'
      : reason === 'checkout-unavailable'
        ? 'Chưa thể mở lại giao dịch cũ. Vui lòng liên hệ studio hoặc chờ đến thời điểm hết hạn bên dưới.'
        : reason === 'reconciliation-required'
          ? 'Giao dịch cần studio đối soát. Vui lòng liên hệ studio trước khi thanh toán tiếp.'
          : reason === 'processed'
            ? session.status === 'Đã thanh toán'
              ? 'Đã ghi nhận thanh toán.'
              : 'Giao dịch trước đã kết thúc. Bạn có thể thử lại nếu đủ điều kiện.'
            : state.data && !canAct
              ? 'Lịch chụp hiện chưa đủ điều kiện thanh toán đợt này. Vui lòng tải lại thông tin lịch chụp.'
              : '';

  return (
    <div className="grid gap-3">
      <button
        type="button"
        className="booking-button w-full"
        disabled={disabled || state.busy || Boolean(state.error) || !canAct}
        onClick={() => {
          void controller.current?.start();
        }}
      >
        {continuing ? 'Tiếp tục thanh toán' : children}
      </button>
      {session?.expiresAt && session.status === 'Chờ thanh toán' && (
        <p>
          Hạn thanh toán:{' '}
          {new Intl.DateTimeFormat('vi-VN', {
            dateStyle: 'short',
            timeStyle: 'medium',
            timeZone: 'Asia/Ho_Chi_Minh',
          }).format(new Date(session.expiresAt))}{' '}
          (giờ Việt Nam).
        </p>
      )}
      {message && <p role="status">{message}</p>}
      {state.busy && <p role="status">Đang tải thông tin thanh toán…</p>}
      {state.error && !state.busy && (
        <BookingDataError
          message={state.error}
          onRetry={() => {
            void controller.current?.load();
          }}
        />
      )}
    </div>
  );
}
