import { useRef, useState } from 'react';
import {
  chatButton,
  chatPrimaryButton,
  chatDangerButton,
} from '../../chat/ChatHistory.jsx';
import AdminChatField, { FormError } from './AdminChatField.jsx';
import { formError, heading, panel } from './adminChatData.js';
import FinalDeliveryDownload from '../../components/FinalDeliveryDownload.jsx';

export function FinalDelivery({ booking, busy, onSave, onUpload }) {
  const [url, setUrl] = useState(
    booking.finalArchive ? '' : (booking.finalFileUrl ?? ''),
  );
  const [mode, setMode] = useState('archive');
  const [file, setFile] = useState(null);
  const fileInput = useRef(null);
  const sending = useRef(false);
  const [note, setNote] = useState(booking.deliveryNote ?? '');
  const [feedback, setFeedback] = useState({ errors: {} });
  const paid = booking.paymentSummary.remainingPaid;
  const canAttach =
    booking.status === 'Đã đặt lịch' &&
    paid &&
    booking.editingCompleted === true;
  const canUpload =
    ['Đã đặt lịch', 'Hoàn thành'].includes(booking.status) &&
    paid &&
    booking.editingCompleted === true;

  async function submit(event) {
    event.preventDefault();
    if (
      busy ||
      sending.current ||
      !(mode === 'archive' ? canUpload : canAttach)
    )
      return;
    if (mode === 'archive' && (!file || file.size > 104857600)) {
      setFeedback({
        errors: {
          archive: !file
            ? 'Chọn file ZIP ảnh hoàn thiện.'
            : 'File ZIP tối đa 100 MB.',
        },
      });
      return;
    }
    sending.current = true;
    setFeedback({ errors: {} });
    try {
      let saved;
      if (mode === 'archive') {
        const body = new FormData();
        body.append('archive', file);
        body.append('deliveryNote', note);
        saved = await onUpload(body);
      } else
        saved = await onSave({ finalFileUrl: url.trim(), deliveryNote: note });
      if (saved) {
        setUrl(saved.finalArchive ? '' : saved.finalFileUrl);
        setNote(saved.deliveryNote ?? '');
        if (saved.finalArchive) {
          setFile(null);
          if (fileInput.current) fileInput.current.value = '';
        }
      }
    } catch (error) {
      setFeedback(
        formError(error, {
          finalFileUrl: 'finalFileUrl',
          deliveryNote: 'deliveryNote',
          archive: 'archive',
        }),
      );
    } finally {
      sending.current = false;
    }
  }

  return (
    <section className={`${panel} space-y-3 p-4`}>
      <h2 className={heading}>File ảnh cuối</h2>
      {booking.finalFileUrl ? (
        <>
          {booking.finalArchive && (
            <p className="break-all text-sm">
              {booking.finalArchive.filename} ·{' '}
              {(booking.finalArchive.byteSize / 1024 / 1024).toFixed(1)} MB
            </p>
          )}
          <FinalDeliveryDownload booking={booking} className={chatButton} />
          {booking.deliveryNote && (
            <p className="m-0 whitespace-pre-wrap text-sm">
              {booking.deliveryNote}
            </p>
          )}
        </>
      ) : (
        <p className="m-0 text-sm text-slate-600">
          Chưa có file ảnh hoàn thiện.
        </p>
      )}
      {canUpload ? (
        <form noValidate onSubmit={submit}>
          <fieldset
            disabled={busy}
            className="m-0 min-w-0 space-y-2 border-0 p-0"
          >
            {canAttach && (
              <div className="flex flex-wrap gap-4 text-sm">
                <label>
                  <input
                    type="radio"
                    name="deliveryMode"
                    value="archive"
                    checked={mode === 'archive'}
                    onChange={() => {
                      setMode('archive');
                      setFeedback({ errors: {} });
                    }}
                  />{' '}
                  Tải file ZIP lên
                </label>
                <label>
                  <input
                    type="radio"
                    name="deliveryMode"
                    value="link"
                    checked={mode === 'link'}
                    onChange={() => {
                      setMode('link');
                      setFeedback({ errors: {} });
                    }}
                  />{' '}
                  Dùng đường link
                </label>
              </div>
            )}
            {mode === 'archive' ? (
              <div className="grid gap-2 text-sm">
                <label htmlFor="final-archive">File ZIP ảnh hoàn thiện</label>
                <input
                  ref={fileInput}
                  id="final-archive"
                  name="archive"
                  type="file"
                  accept=".zip,application/zip"
                  aria-invalid={Boolean(feedback.errors.archive)}
                  aria-describedby="final-archive-help"
                  onChange={(event) => {
                    setFile(event.target.files[0] ?? null);
                    setFeedback({ errors: {} });
                  }}
                />
                <p id="final-archive-help">
                  Tối đa 100 MB. Khách có thể tải ZIP sau khi xác nhận nhận ảnh.
                  Dùng ZIP thông thường, không đặt mật khẩu.
                </p>
                {feedback.errors.archive && (
                  <p role="alert" className="text-rose-800">
                    {feedback.errors.archive}
                  </p>
                )}
              </div>
            ) : (
              <AdminChatField
                name="finalFileUrl"
                label="URL file ảnh cuối"
                inputMode="url"
                required
                value={url}
                error={feedback.errors.finalFileUrl}
                onChange={(event) => {
                  setUrl(event.target.value);
                  setFeedback({ errors: {} });
                }}
              />
            )}
            <AdminChatField
              name="deliveryNote"
              label="Ghi chú giao ảnh (tùy chọn)"
              rows={3}
              value={note}
              error={feedback.errors.deliveryNote}
              onChange={(event) => {
                setNote(event.target.value);
                setFeedback({ errors: {} });
              }}
            />
            <FormError>{feedback.failure}</FormError>
            <button type="submit" className={chatPrimaryButton}>
              {busy
                ? 'Đang lưu…'
                : mode === 'archive'
                  ? 'Tải ZIP và bàn giao'
                  : 'Lưu link file cuối'}
            </button>
          </fieldset>
        </form>
      ) : (
        booking.status === 'Đã đặt lịch' && (
          <p className="m-0 text-sm text-slate-600">
            {paid
              ? 'Công việc Chỉnh ảnh cần Hoàn thành trước khi bàn giao ảnh.'
              : 'Khách cần thanh toán đủ trước khi bàn giao ảnh.'}
          </p>
        )
      )}
    </section>
  );
}

export function CancelBooking({ busy, onCancel }) {
  const dialog = useRef(null);
  const [reason, setReason] = useState('');
  const [feedback, setFeedback] = useState({ errors: {} });

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const cancelReason = reason.trim();
    if (cancelReason.length < 3 || cancelReason.length > 300) {
      setFeedback({
        errors: { cancelReason: 'Nhập lý do hủy từ 3 đến 300 ký tự.' },
      });
      return;
    }
    setFeedback({ errors: {} });
    try {
      if (await onCancel({ cancelReason })) dialog.current?.close();
    } catch (error) {
      setFeedback(formError(error, { cancelReason: 'cancelReason' }));
    }
  }

  return (
    <>
      <button
        type="button"
        className={chatDangerButton}
        disabled={busy}
        onClick={() => dialog.current.showModal()}
      >
        Hủy booking
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="cancel-booking-title"
        className={`${panel} box-border w-[min(28rem,calc(100%-2rem))] p-5 text-left text-slate-950 [color-scheme:light] backdrop:bg-slate-950/45`}
        onCancel={(event) => {
          if (busy) event.preventDefault();
        }}
      >
        <h2 id="cancel-booking-title" className={heading}>
          Bạn chắc chắn muốn hủy booking?
        </h2>
        <form noValidate onSubmit={submit}>
          <fieldset
            disabled={busy}
            className="m-0 mt-3 min-w-0 space-y-3 border-0 p-0"
          >
            <AdminChatField
              name="cancelReason"
              label="Lý do hủy"
              rows={3}
              required
              minLength={3}
              maxLength={300}
              value={reason}
              error={feedback.errors.cancelReason}
              onChange={(event) => {
                setReason(event.target.value);
                setFeedback({ errors: {} });
              }}
            />
            <FormError>{feedback.failure}</FormError>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className={chatButton}
                onClick={() => dialog.current.close()}
              >
                Giữ booking
              </button>
              <button
                type="submit"
                className="min-h-[44px] cursor-pointer rounded-lg border-0 bg-rose-700 px-3 py-2 text-sm font-semibold text-white"
              >
                Xác nhận hủy
              </button>
            </div>
          </fieldset>
          {busy && (
            <p role="status" className="mb-0 text-sm">
              Đang hủy booking…
            </p>
          )}
        </form>
      </dialog>
    </>
  );
}
