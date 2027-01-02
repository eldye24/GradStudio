import { useEffect, useRef, useState } from 'react';
import { apiFetch } from '../api/apiFetch.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function FinalDeliveryDownload({
  booking,
  className = 'booking-button justify-self-start',
}) {
  const { token } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const active = useRef({ pending: false, url: null, timer: null });
  useEffect(() => {
    const state = active.current;
    return () => {
      clearTimeout(state.timer);
      if (state.url) URL.revokeObjectURL(state.url);
    };
  }, []);
  async function download() {
    const state = active.current;
    if (state.pending) return;
    state.pending = true;
    setBusy(true);
    setError('');
    try {
      const blob = await apiFetch(
        '/api/bookings/' +
          encodeURIComponent(booking.id) +
          '/final-delivery/archive',
        { token, responseType: 'archive' },
      );
      clearTimeout(state.timer);
      if (state.url) URL.revokeObjectURL(state.url);
      state.url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = state.url;
      link.download =
        'GradStudio-' + booking.id.replace(/[^a-zA-Z0-9_-]/g, '_') + '.zip';
      document.body.append(link);
      link.click();
      link.remove();
      state.timer = setTimeout(() => {
        URL.revokeObjectURL(state.url);
        state.url = null;
      }, 60000);
    } catch (error) {
      if (error.status !== 401)
        setError(
          error.status === 404
            ? 'File ZIP hiện không khả dụng. Hãy liên hệ studio hoặc thử lại.'
            : 'Chưa tải được file ZIP. Hãy thử lại.',
        );
    } finally {
      state.pending = false;
      setBusy(false);
    }
  }
  if (!booking.finalArchive)
    return (
      <a className={className} href={booking.finalFileUrl}>
        Mở file ảnh
      </a>
    );
  return (
    <div className="grid gap-2">
      <button
        type="button"
        className={className}
        disabled={busy}
        onClick={download}
      >
        {busy ? 'Đang tải ZIP…' : error ? 'Thử tải lại ZIP' : 'Tải ảnh ZIP'}
      </button>
      {busy && <p role="status">Đang chuẩn bị file tải xuống…</p>}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
