import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { apiFetch } from '../../api/apiFetch.js';
import PrivatePreviewImage from '../../components/PrivatePreviewImage.jsx';
import FinalDeliveryDownload from '../../components/FinalDeliveryDownload.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import BookingCheckout from './BookingCheckout.jsx';
import { BookingDataError, BookingStatus } from './CustomerBookingUi.jsx';
import {
  bookingPath,
  formatAmount,
  useBookingResource,
} from './customerBookingData.js';
import { canConfirmDelivery, resolveDelivery } from './delivery.js';

function Delivery({ booking, endpoint, token, onBooking }) {
  const sending = useRef(false);
  const [pending, setPending] = useState(null);
  const [error, setError] = useState('');
  const [needsRefresh, setNeedsRefresh] = useState(false);
  const completed = booking.status === 'Hoàn thành';
  const canReceive = canConfirmDelivery(booking);

  async function updateDelivery(refreshOnly = false) {
    if (sending.current || (!refreshOnly && (!canReceive || needsRefresh)))
      return;
    sending.current = true;
    setPending(refreshOnly ? 'refresh' : 'confirm');
    setError('');
    try {
      const result = await resolveDelivery(endpoint, token, { refreshOnly });
      if (result.refreshError) {
        setNeedsRefresh(true);
        if (result.refreshError.status !== 401)
          setError('Chưa tải được trạng thái nhận ảnh. Hãy thử tải lại.');
        return;
      }
      setNeedsRefresh(false);
      onBooking(result.booking);
      if (result.refreshed && canConfirmDelivery(result.booking)) {
        setError(
          'Lịch chụp chưa xác nhận nhận ảnh. Bạn có thể bấm Nhận ảnh để thử lại.',
        );
      }
    } catch (error) {
      if (error.status !== 401)
        setError(error.code ? error.message : 'Không thể xác nhận nhận ảnh.');
    } finally {
      sending.current = false;
      setPending(null);
    }
  }

  return (
    <section
      className="booking-card grid gap-3"
      aria-labelledby="gallery-delivery"
    >
      <h2 id="gallery-delivery" tabIndex={-1}>
        Ảnh đã chỉnh sửa
      </h2>
      {booking.finalArchive && booking.deliveryNote && (
        <p className="whitespace-pre-wrap">{booking.deliveryNote}</p>
      )}
      {completed && <p role="status">Đã xác nhận nhận ảnh.</p>}
      {completed && booking.finalArchive ? (
        <FinalDeliveryDownload booking={booking} />
      ) : (
        <>
          <button
            type="button"
            className="booking-button justify-self-start"
            onClick={() => updateDelivery()}
            disabled={!canReceive || Boolean(pending) || needsRefresh}
            aria-describedby={!canReceive ? 'delivery-unavailable' : undefined}
          >
            Nhận ảnh
          </button>
          {!canReceive && (
            <p id="delivery-unavailable" className="text-sm text-slate-600">
              {!booking.finalArchive
                ? 'Studio chưa tải ZIP ảnh hoàn thiện lên.'
                : booking.status !== 'Đã đặt lịch'
                  ? 'Lịch chụp chưa sẵn sàng để xác nhận nhận ảnh.'
                  : 'Hãy thanh toán phần còn lại để nhận ảnh.'}
            </p>
          )}
        </>
      )}
      {pending && (
        <p role="status">
          {pending === 'refresh'
            ? 'Đang tải trạng thái nhận ảnh…'
            : 'Đang xác nhận nhận ảnh…'}
        </p>
      )}
      {error &&
        (needsRefresh ? (
          <BookingDataError
            message={error}
            onRetry={() => updateDelivery(true)}
          />
        ) : (
          <p role="alert">{error}</p>
        ))}
    </section>
  );
}

function GalleryContent({ initialBooking, endpoint, token }) {
  const { hash } = useLocation();
  useEffect(() => {
    if (
      !['#gallery-previews', '#gallery-payment', '#gallery-delivery'].includes(
        hash,
      )
    )
      return;
    const target = document.getElementById(hash.slice(1));
    target?.scrollIntoView({ block: 'start' });
    target?.focus({ preventScroll: true });
  }, [hash]);
  const [booking, setBooking] = useState(initialBooking);
  const [draft, setDraft] = useState(initialBooking.selectedPhotoIds);
  const saving = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [lockedSelectionSync, setLockedSelectionSync] = useState(null);
  const {
    editedPhotoLimit,
    previewPhotos,
    selectedPhotoIds,
    paymentSummary: payment,
  } = booking;
  const atLimit = draft.length >= editedPhotoLimit;
  const PhotoCaption = lockedSelectionSync ? 'span' : 'label';
  const selectionLockReason = payment.remainingPaid
    ? 'Lựa chọn ảnh đã khóa sau khi thanh toán phần còn lại.'
    : booking.status !== 'Đã đặt lịch'
      ? 'Chỉ có thể chọn ảnh khi lịch chụp đã được xác nhận.'
      : booking.photographyCompleted === true
        ? null
        : 'Sau buổi chụp, studio sẽ đăng ảnh để bạn lựa chọn.';
  const editable = selectionLockReason === null;
  const changed =
    draft.length !== selectedPhotoIds.length ||
    draft.some((id, index) => id !== selectedPhotoIds[index]);
  const canSave =
    editable && changed && draft.length > 0 && draft.length <= editedPhotoLimit;

  function togglePhoto(id) {
    if (!editable || saving.current) return;
    setError('');
    setDraft((current) => {
      if (current.includes(id))
        return current.filter((selectedId) => selectedId !== id);
      return current.length < editedPhotoLimit ? [...current, id] : current;
    });
  }

  async function refreshLockedSelection() {
    setLockedSelectionSync('loading');
    try {
      const { booking: latest } = await apiFetch(endpoint, { token });
      setBooking(latest);
      setDraft(latest.selectedPhotoIds);
      setLockedSelectionSync(null);
    } catch (error) {
      if (error.status !== 401) setLockedSelectionSync('failed');
    }
  }

  async function saveSelection() {
    if (!canSave || saving.current) return;
    saving.current = true;
    setPending(true);
    setError('');
    try {
      const saved = await apiFetch(endpoint + '/selected-photos', {
        method: 'PUT',
        token,
        body: { selectedPhotoIds: draft },
      });
      setBooking((current) => ({
        ...current,
        selectedPhotoIds: saved.selectedPhotoIds,
        editedPhotoLimit: saved.editedPhotoLimit,
        updatedAt: saved.updatedAt,
        paymentSummary: {
          ...current.paymentSummary,
          remainingPaymentLocked: saved.remainingPaymentLocked,
          remainingPaymentLockReason: saved.remainingPaymentLockReason,
        },
      }));
      setDraft(saved.selectedPhotoIds);
    } catch (error) {
      if (error.status !== 401)
        setError(error.code ? error.message : 'Không thể lưu ảnh đã chọn.');
      if (error.code === 'PHOTO_SELECTION_LOCKED') {
        setBooking((current) => ({
          ...current,
          paymentSummary: { ...current.paymentSummary, remainingPaid: true },
        }));
        await refreshLockedSelection();
      }
    } finally {
      saving.current = false;
      setPending(false);
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="font-semibold">
          {booking.bookingCode} · {booking.packageName}
        </p>
        <BookingStatus status={booking.status} />
      </div>
      <section
        className="booking-card grid gap-4"
        aria-labelledby="gallery-previews"
      >
        <h2 id="gallery-previews" tabIndex={-1}>
          Chọn ảnh để chỉnh sửa
        </h2>
        {selectionLockReason && <p>{selectionLockReason}</p>}
        {lockedSelectionSync === 'loading' && (
          <p role="status">Đang tải lựa chọn đã khóa…</p>
        )}
        {lockedSelectionSync === 'failed' && (
          <BookingDataError
            message="Chưa đồng bộ được lựa chọn đã khóa. Hãy thử tải lại để xem ảnh đã lưu."
            onRetry={refreshLockedSelection}
          />
        )}
        {previewPhotos.length === 0 ? (
          <p>Studio chưa thêm ảnh preview</p>
        ) : (
          <>
            {!lockedSelectionSync && (
              <p
                id="gallery-limit"
                role="status"
                className="font-semibold text-indigo-900"
              >
                {atLimit ? 'đã chọn đủ' : 'Đã chọn'} {draft.length}/
                {editedPhotoLimit} ảnh
              </p>
            )}
            <ul className="m-0 grid list-none gap-3 p-0 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              {previewPhotos.map((photo) => {
                const checked = draft.includes(photo.id);
                return (
                  <li key={photo.id} className="min-w-0">
                    <div className="relative grid h-full overflow-hidden rounded-xl border border-solid border-slate-200 bg-slate-50 has-checked:border-indigo-600 has-checked:bg-indigo-50">
                      <PrivatePreviewImage
                        className="aspect-[4/3] w-full object-contain bg-slate-100"
                        bookingId={booking.id}
                        photo={photo}
                      />
                      <PhotoCaption className="flex min-h-11 items-center gap-2 px-3 py-2 text-sm after:absolute after:inset-0">
                        {!lockedSelectionSync && (
                          <input
                            type="checkbox"
                            className="size-5 shrink-0 accent-indigo-700"
                            checked={checked}
                            onChange={() => togglePhoto(photo.id)}
                            disabled={
                              !editable || pending || (!checked && atLimit)
                            }
                            aria-describedby={
                              !checked && atLimit ? 'gallery-limit' : undefined
                            }
                          />
                        )}
                        {photo.filename}
                      </PhotoCaption>
                    </div>
                  </li>
                );
              })}
            </ul>
            {editable && (
              <button
                type="button"
                className="booking-button justify-self-start"
                disabled={!canSave || pending}
                onClick={saveSelection}
              >
                Xác nhận chọn ảnh
              </button>
            )}
            {pending && !lockedSelectionSync && (
              <p role="status">Đang lưu ảnh đã chọn…</p>
            )}
            {error &&
              (canSave ? (
                <BookingDataError message={error} onRetry={saveSelection} />
              ) : (
                <p role="alert">{error}</p>
              ))}
            {!lockedSelectionSync &&
              !changed &&
              selectedPhotoIds.length > 0 && (
                <p role="status">
                  Đã lưu {selectedPhotoIds.length} ảnh để chỉnh sửa.
                </p>
              )}
          </>
        )}
      </section>
      <section
        className="booking-card grid gap-3"
        aria-labelledby="gallery-payment"
      >
        <h2 id="gallery-payment" tabIndex={-1}>
          Thanh toán phần còn lại
        </h2>
        {payment.lastPaymentError && !payment.remainingPaid && (
          <p role="alert" className="text-rose-900">
            Thanh toán thất bại. {payment.lastPaymentError}
          </p>
        )}
        {payment.remainingPaid ? (
          <p role="status">Đã thanh toán phần còn lại.</p>
        ) : selectedPhotoIds.length === 0 ? (
          <p>Hãy xác nhận ảnh đã chọn để tiếp tục thanh toán.</p>
        ) : (
          <>
            <p className="font-semibold">
              {formatAmount(payment.remainingAmount)}
            </p>
            <BookingCheckout
              bookingId={booking.id}
              phase="final"
              disabled={
                !editable ||
                !payment.depositPaid ||
                payment.remainingPaymentLocked ||
                changed ||
                pending
              }
            >
              Thanh toán 70% còn lại
            </BookingCheckout>
            {payment.remainingPaymentLockReason && (
              <p>{payment.remainingPaymentLockReason}</p>
            )}
            {editable && changed && (
              <p>
                Hãy xác nhận lựa chọn mới hoặc khôi phục lựa chọn đã lưu để tiếp
                tục thanh toán.
              </p>
            )}
          </>
        )}
      </section>
      <Delivery
        booking={booking}
        endpoint={endpoint}
        token={token}
        onBooking={(latest) => {
          setBooking((current) => ({
            ...current,
            ...(latest.paymentSummary ? { finalArchive: undefined } : {}),
            ...latest,
          }));
          if (latest.selectedPhotoIds) setDraft(latest.selectedPhotoIds);
        }}
      />
    </>
  );
}

export default function CustomerGalleryPage() {
  const { bookingId } = useParams();
  const { token } = useAuth();
  const endpoint = '/api/bookings/' + encodeURIComponent(bookingId);
  const { data, error, loading, retry } = useBookingResource(endpoint);
  const booking = data?.booking;

  return (
    <section className="customer-bookings" aria-labelledby="gallery-title">
      <Link
        className="w-fit text-sm font-semibold text-indigo-800 underline underline-offset-4"
        to={bookingPath(bookingId)}
      >
        ← Chi tiết lịch chụp
      </Link>
      <h1 id="gallery-title">Thư viện ảnh</h1>
      {loading && (
        <p role="status">Đang tải thư viện ảnh và thông tin giao ảnh…</p>
      )}
      {error && (
        <BookingDataError
          message={
            error.status === 404
              ? 'Không tìm thấy lịch chụp.'
              : error.status === 403
                ? 'Bạn không có quyền xem thư viện ảnh này.'
                : 'Không thể tải thư viện ảnh.'
          }
          onRetry={retry}
        />
      )}
      {!loading && !error && !booking && <p>Chưa có thông tin lịch chụp.</p>}
      {booking && (
        <GalleryContent
          key={bookingId}
          initialBooking={booking}
          endpoint={endpoint}
          token={token}
        />
      )}
    </section>
  );
}
