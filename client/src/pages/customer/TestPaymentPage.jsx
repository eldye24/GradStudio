import { useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { apiFetch } from '../../api/apiFetch.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { BookingDataError, BookingField } from './CustomerBookingUi.jsx';
import {
  bookingPath,
  formatAmount,
  galleryPath,
  pendingPayment,
  useBookingResource,
} from './customerBookingData.js';

function PaymentActions({ session }) {
  const { token } = useAuth();
  const navigate = useNavigate();
  const sending = useRef(false);
  const [pending, setPending] = useState(false);
  const [failedAttempt, setFailedAttempt] = useState(null);

  async function submitOutcome(outcome) {
    if (sending.current) return;
    sending.current = true;
    setPending(true);
    setFailedAttempt(null);

    const body = { sessionId: session.sessionId, outcome };
    if (outcome === 'failed')
      body.failureReason = 'Giao dịch thử nghiệm bị từ chối.';

    try {
      const result = await apiFetch('/api/payments/callback', {
        method: 'POST',
        token,
        body,
      });
      const returnPath = session.phase === 'final' ? galleryPath : bookingPath;
      navigate(returnPath(result.session.bookingId), {
        replace: true,
        state: {
          paymentResult: {
            bookingId: result.session.bookingId,
            bookingStatus: result.bookingStatus,
          },
        },
      });
    } catch (error) {
      const message =
        error.code === 'PAYMENT_WINDOW_EXPIRED'
          ? 'Phiên thanh toán đã hết hạn. Hãy quay về lịch chụp để tạo phiên mới.'
          : 'Không thể xác nhận kết quả thanh toán.';
      setFailedAttempt({ outcome, message });
    } finally {
      sending.current = false;
      setPending(false);
    }
  }

  return (
    <>
      {!failedAttempt && (
        <div className="flex flex-wrap gap-3">
          <button
            className="booking-button"
            type="button"
            onClick={() => submitOutcome('success')}
            disabled={pending}
          >
            Thanh toán thành công
          </button>
          <button
            className="booking-button booking-button-secondary"
            type="button"
            onClick={() => submitOutcome('failed')}
            disabled={pending}
          >
            Thanh toán thất bại
          </button>
        </div>
      )}
      {pending && <p role="status">Đang xác nhận kết quả thanh toán…</p>}
      {failedAttempt && (
        <BookingDataError
          message={failedAttempt.message}
          onRetry={() => submitOutcome(failedAttempt.outcome)}
        />
      )}
    </>
  );
}

function TestPaymentSession({ sessionId }) {
  const { data, loading, error, retry } = useBookingResource(
    '/api/payments/' + encodeURIComponent(sessionId),
  );

  if (loading) return <p role="status">Đang tải phiên thanh toán…</p>;
  if (error) {
    const message =
      error.status === 404 || error.status === 403
        ? 'Phiên thanh toán không hợp lệ hoặc bạn không có quyền truy cập.'
        : 'Không thể tải phiên thanh toán.';
    return <BookingDataError message={message} onRetry={retry} />;
  }

  const session = data?.session;
  if (!session || !['deposit', 'final'].includes(session.phase)) {
    return (
      <p role="alert">
        Phiên thanh toán không hợp lệ. Hãy mở lại từ nút thanh toán.
      </p>
    );
  }
  const isFinal = session.phase === 'final';

  return (
    <>
      <dl className="m-0 grid gap-2 rounded-xl bg-slate-50 p-4">
        <BookingField label="Mã lịch chụp">{session.bookingId}</BookingField>
        <BookingField label={isFinal ? 'Số tiền còn lại' : 'Tiền cọc'}>
          {formatAmount(session.amount, session.currency)}
        </BookingField>
        <BookingField label="Trạng thái">{session.status}</BookingField>
      </dl>
      {session.failureReason && (
        <p role="alert" className="text-rose-900">
          {session.failureReason}
        </p>
      )}
      {session.status === pendingPayment && (
        <PaymentActions session={session} />
      )}
      <Link
        className="w-fit font-semibold text-indigo-800 underline underline-offset-4"
        to={
          isFinal
            ? galleryPath(session.bookingId)
            : bookingPath(session.bookingId)
        }
      >
        {isFinal ? 'Quay về thư viện ảnh' : 'Quay về chi tiết lịch chụp'}
      </Link>
    </>
  );
}

export default function TestPaymentPage() {
  const [query] = useSearchParams();
  const sessionId = query.get('sessionId')?.trim();

  return (
    <section className="customer-bookings" aria-labelledby="test-payment-title">
      <h1 id="test-payment-title">Thanh toán thử nghiệm</h1>
      <div className="booking-card grid gap-4">
        <p className="rounded-xl bg-indigo-50 p-4 font-semibold text-indigo-900">
          Đây là trang thanh toán thử nghiệm (test gateway)
        </p>
        {sessionId ? (
          <TestPaymentSession key={sessionId} sessionId={sessionId} />
        ) : (
          <p role="alert">
            Thiếu mã phiên thanh toán. Hãy mở trang này từ nút thanh toán.
          </p>
        )}
      </div>
      <Link
        className="w-fit text-sm font-semibold text-indigo-800 underline underline-offset-4"
        to="/my-bookings"
      >
        ← Lịch chụp của tôi
      </Link>
    </section>
  );
}
