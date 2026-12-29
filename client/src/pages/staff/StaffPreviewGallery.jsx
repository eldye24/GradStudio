import { useRef, useState } from 'react';
import { apiFetch, previewImageTypes } from '../../api/apiFetch.js';
import { useApiResource } from '../../api/useApiResource.js';
import PrivatePreviewImage from '../../components/PrivatePreviewImage.jsx';
import { StaffDataError } from './StaffJobsUi.jsx';

const maxPhotoCount = 10;
const maxPhotoSize = 5 * 1024 * 1024;
const galleryForbidden =
  'Bạn không có quyền truy cập gallery của lịch chụp này.';

function validatePhotos(files) {
  if (files.length < 1 || files.length > maxPhotoCount)
    return 'Chọn từ 1 đến 10 ảnh.';

  for (const [index, file] of Array.from(files).entries()) {
    const label = 'Ảnh ' + (index + 1);
    if (!previewImageTypes.includes(file.type))
      return label + ' phải là ảnh JPEG, PNG hoặc WebP.';
    if (file.size < 1 || file.size > maxPhotoSize)
      return label + ' phải có dung lượng từ 1 byte đến 5 MiB.';
    if (!file.name.trim() || file.name.length > 120)
      return label + ' phải có tên từ 1 đến 120 ký tự.';
  }
  return '';
}

function PreviewUpload({ bookingId, token, onUploaded, onAccessLost }) {
  const input = useRef(null);
  const submitting = useRef(false);
  const [pending, setPending] = useState(false);
  const [fieldError, setFieldError] = useState('');
  const [requestError, setRequestError] = useState('');
  const [addedCount, setAddedCount] = useState(0);

  async function upload(event) {
    event?.preventDefault();
    if (submitting.current) return;
    const files = input.current.files;
    const validationError = validatePhotos(files);
    setFieldError(validationError);
    setRequestError('');
    setAddedCount(0);
    if (validationError) return;

    const body = new FormData();
    for (const file of files) body.append('photos', file);
    submitting.current = true;
    setPending(true);

    try {
      const result = await apiFetch(
        '/api/bookings/' + encodeURIComponent(bookingId) + '/previews',
        {
          method: 'POST',
          token,
          body,
        },
      );
      onUploaded(result.previewPhotos);
      setAddedCount(result.addedCount);
      if (input.current) input.current.value = '';
    } catch (failure) {
      if (failure.status === 403 || failure.status === 404) {
        onAccessLost();
      } else if (failure.status === 400 || failure.status === 413) {
        const detail = failure.details?.find(({ field }) =>
          /^photos(?:\[\d+\])?$/.test(field),
        );
        setFieldError(detail?.message ?? failure.message);
      } else {
        setRequestError(
          failure.status === 409
            ? failure.message
            : 'Không thể tải ảnh preview lên.',
        );
      }
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  return (
    <form className="grid gap-3" onSubmit={upload}>
      <label htmlFor="staff-preview-files" className="font-semibold">
        Thêm ảnh preview
      </label>
      <p id="staff-preview-help" className="text-sm text-slate-600">
        Chọn 1–10 ảnh JPEG, PNG hoặc WebP. Mỗi ảnh từ 1 byte đến 5 MiB, tên tệp
        tối đa 120 ký tự.
      </p>
      <input
        ref={input}
        id="staff-preview-files"
        className="staff-input"
        type="file"
        accept={previewImageTypes.join(',')}
        multiple
        aria-describedby={
          fieldError
            ? 'staff-preview-help staff-preview-error'
            : 'staff-preview-help'
        }
        aria-invalid={Boolean(fieldError)}
        disabled={pending}
        onChange={(event) => {
          setFieldError(validatePhotos(event.target.files));
          setRequestError('');
          setAddedCount(0);
        }}
      />
      {fieldError && (
        <p id="staff-preview-error" className="text-rose-800" role="alert">
          {fieldError}
        </p>
      )}
      <button
        className="staff-button justify-self-start"
        type="submit"
        disabled={pending}
      >
        {pending ? 'Đang tải ảnh lên…' : 'Tải ảnh lên'}
      </button>
      {requestError && (
        <StaffDataError message={requestError} onRetry={upload} />
      )}
      {addedCount > 0 && <p role="status">Đã thêm {addedCount} ảnh preview.</p>}
    </form>
  );
}

function BookingPreviews({ booking, token, onAccessLost }) {
  const [photos, setPhotos] = useState(booking.previewPhotos);

  return (
    <>
      {photos.length === 0 && <p>Chưa có ảnh preview.</p>}
      {photos.length > 0 && (
        <ul className="m-0 grid list-none gap-3 p-0 sm:grid-cols-2 lg:grid-cols-4">
          {photos.map((photo) => (
            <li key={photo.id}>
              <figure className="m-0">
                <PrivatePreviewImage
                  className="staff-preview-image"
                  bookingId={booking.id}
                  photo={photo}
                />
                <figcaption className="mt-1 text-sm text-slate-700">
                  {photo.filename}
                </figcaption>
              </figure>
            </li>
          ))}
        </ul>
      )}
      {booking.status === 'Đã đặt lịch' ? (
        <PreviewUpload
          bookingId={booking.id}
          token={token}
          onUploaded={(added) =>
            setPhotos((previous) =>
              Array.from(
                new Map(
                  [...previous, ...added].map((photo) => [photo.id, photo]),
                ).values(),
              ),
            )
          }
          onAccessLost={onAccessLost}
        />
      ) : (
        <p>
          Lịch chụp ở trạng thái “{booking.status}” hiện không nhận thêm ảnh
          preview.
        </p>
      )}
    </>
  );
}

export default function StaffPreviewGallery({ bookingId, token }) {
  const { loading, error, data, retry } = useApiResource(
    '/api/bookings/' + encodeURIComponent(bookingId),
  );
  const [accessLost, setAccessLost] = useState(false);
  const booking = data?.booking;

  function refreshGallery() {
    setAccessLost(false);
    retry();
  }

  return (
    <section
      className="staff-card grid gap-4"
      aria-labelledby="staff-preview-title"
    >
      <h2 id="staff-preview-title">Ảnh preview</h2>
      {loading && <p role="status">Đang tải gallery…</p>}
      {(error || accessLost) && (
        <StaffDataError
          message={
            error?.status === 403 || accessLost
              ? galleryForbidden
              : 'Không thể tải gallery.'
          }
          onRetry={refreshGallery}
        />
      )}
      {!loading && !error && !booking && <p>Chưa có thông tin lịch chụp.</p>}
      {booking && !accessLost && (
        <BookingPreviews
          booking={booking}
          token={token}
          onAccessLost={() => setAccessLost(true)}
        />
      )}
    </section>
  );
}
