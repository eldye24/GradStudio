import { useEffect, useRef, useState } from 'react';
import { apiFetch } from '../api/apiFetch.js';
import { useAuth } from '../context/AuthContext.jsx';

const waitingPreviews = new Map();
let previewObserver;

function observePreview(element, onNearViewport) {
  previewObserver ??= new IntersectionObserver(
    (entries, observer) => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting) continue;
        const load = waitingPreviews.get(target);
        waitingPreviews.delete(target);
        observer.unobserve(target);
        load?.();
      }
    },
    { rootMargin: '300px 0px' },
  );

  waitingPreviews.set(element, onNearViewport);
  previewObserver.observe(element);
  return () => {
    waitingPreviews.delete(element);
    previewObserver.unobserve(element);
  };
}

function PreviewRequest({ path, token, alt, className }) {
  const placeholder = useRef(null);
  const [shouldLoad, setShouldLoad] = useState(
    () => typeof IntersectionObserver === 'undefined',
  );
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!token || shouldLoad) return;
    return observePreview(placeholder.current, () => setShouldLoad(true));
  }, [token, shouldLoad]);

  useEffect(() => {
    if (!token || !shouldLoad) return;
    const controller = new AbortController();
    let objectUrl;

    apiFetch(path, {
      responseType: 'preview',
      token,
      signal: controller.signal,
    })
      .then((blob) => {
        if (controller.signal.aborted) return;
        objectUrl = URL.createObjectURL(blob);
        setResult({ attempt, src: objectUrl });
      })
      .catch((error) => {
        if (!controller.signal.aborted) setResult({ attempt, error });
      });

    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [path, token, attempt, shouldLoad]);

  if (!token) return null;
  if (!shouldLoad)
    return <div ref={placeholder} className={className} aria-hidden="true" />;
  const current = result?.attempt === attempt ? result : null;

  if (current?.src) {
    return (
      <img
        className={className}
        src={current.src}
        alt={alt}
        onError={() =>
          setResult({ attempt, error: new Error('Invalid image bytes') })
        }
      />
    );
  }

  return (
    <div
      className={`${className} grid content-center justify-items-center gap-2 p-2 text-center text-sm`}
    >
      {current?.error ? (
        <>
          <p role="alert">
            {current.error.status === 403
              ? 'Bạn không có quyền xem ảnh này.'
              : current.error.status === 404
                ? 'Ảnh này không còn khả dụng.'
                : 'Không thể tải ảnh preview.'}
          </p>
          <button
            className="relative z-10 min-h-[44px] cursor-pointer border-0 bg-transparent px-3 py-2 text-sm underline"
            type="button"
            aria-label={'Thử tải lại ' + alt}
            onClick={() => setAttempt((previous) => previous + 1)}
          >
            Thử lại
          </button>
        </>
      ) : (
        <p role="status">Đang tải ảnh…</p>
      )}
    </div>
  );
}

export default function PrivatePreviewImage({ bookingId, photo, className }) {
  const { token, user } = useAuth();
  return (
    <PreviewRequest
      key={JSON.stringify([user?.id, token, bookingId, photo.id, photo.url])}
      path={photo.url}
      token={token}
      alt={'Ảnh preview ' + photo.filename}
      className={className}
    />
  );
}
