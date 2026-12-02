import { useRef, useState } from 'react'
import { chatButton } from '../../chat/ChatHistory.jsx'
import AdminChatField, { FormError } from './AdminChatField.jsx'
import { formError, heading, panel } from './adminChatData.js'

function validDeliveryUrl(value) {
  const local = value.startsWith('/assets/deliveries/')
  const absolute = /^https?:\/\/([^/?#]+)([^?#]*)/i.exec(value)
  if ((!local && !absolute) || value.length > 500 || /[\s\\]/u.test(value)) return false

  try {
    const rawPath = local ? value.split(/[?#]/, 1)[0] : absolute[2]
    const path = decodeURIComponent(rawPath)
    if (path.includes('\\') || path.split('/').some((part) => part === '.' || part === '..')) return false
    const url = new URL(value, window.location.origin)
    return local ? url.pathname !== '/assets/deliveries/' : !absolute[1].includes('@')
  } catch {
    return false
  }
}

export function FinalDelivery({ booking, busy, onSave }) {
  const [url, setUrl] = useState(booking.finalFileUrl ?? '')
  const [feedback, setFeedback] = useState({ errors: {} })
  const canAttach = booking.status === 'Đã đặt lịch' && booking.paymentSummary.remainingPaid

  async function submit(event) {
    event.preventDefault()
    if (busy || !canAttach) return
    const finalFileUrl = url.trim()
    if (!validDeliveryUrl(finalFileUrl)) {
      setFeedback({ errors: { finalFileUrl: 'Nhập URL HTTP(S) hợp lệ hoặc đường dẫn file dưới /assets/deliveries/.' } })
      return
    }

    setFeedback({ errors: {} })
    try {
      const saved = await onSave({ finalFileUrl })
      if (saved) setUrl(saved.finalFileUrl)
    } catch (error) {
      setFeedback(formError(error, { finalFileUrl: 'finalFileUrl' }))
    }
  }

  return (
    <section className={`${panel} space-y-3 p-4`}>
      <h2 className={heading}>File ảnh cuối</h2>
      {booking.finalFileUrl ? (
        <a className="block text-indigo-800" href={booking.finalFileUrl}>{booking.finalFileUrl}</a>
      ) : <p className="m-0 text-sm text-slate-600">Chưa có link file ảnh cuối.</p>}
      {canAttach ? (
        <form noValidate onSubmit={submit}>
          <fieldset disabled={busy} className="m-0 min-w-0 space-y-2 border-0 p-0">
            <AdminChatField name="finalFileUrl" label="URL file ảnh cuối" type="url" required maxLength={500}
              value={url} error={feedback.errors.finalFileUrl} onChange={(event) => {
                setUrl(event.target.value)
                setFeedback({ errors: {} })
              }} />
            <FormError>{feedback.failure}</FormError>
            <button type="submit" className={chatButton}>Lưu link file cuối</button>
          </fieldset>
        </form>
      ) : booking.status === 'Đã đặt lịch' && (
        <p className="m-0 text-sm text-slate-600">Khách cần thanh toán đủ trước khi thêm link file cuối.</p>
      )}
    </section>
  )
}

export function CancelBooking({ busy, onCancel }) {
  const dialog = useRef(null)
  const [reason, setReason] = useState('')
  const [feedback, setFeedback] = useState({ errors: {} })

  async function submit(event) {
    event.preventDefault()
    if (busy) return
    const cancelReason = reason.trim()
    if (cancelReason.length < 3 || cancelReason.length > 300) {
      setFeedback({ errors: { cancelReason: 'Nhập lý do hủy từ 3 đến 300 ký tự.' } })
      return
    }
    setFeedback({ errors: {} })
    try {
      if (await onCancel({ cancelReason })) dialog.current?.close()
    } catch (error) {
      setFeedback(formError(error, { cancelReason: 'cancelReason' }))
    }
  }

  return (
    <>
      <button type="button" className={chatButton} disabled={busy} onClick={() => dialog.current.showModal()}>
        Hủy booking
      </button>
      <dialog ref={dialog} aria-labelledby="cancel-booking-title"
        className={`${panel} box-border w-[min(28rem,calc(100%-2rem))] p-5 text-left text-slate-950 [color-scheme:light] backdrop:bg-slate-950/45`}
        onCancel={(event) => { if (busy) event.preventDefault() }}>
        <h2 id="cancel-booking-title" className={heading}>Bạn chắc chắn muốn hủy booking?</h2>
        <form noValidate onSubmit={submit}>
          <fieldset disabled={busy} className="m-0 mt-3 min-w-0 space-y-3 border-0 p-0">
            <AdminChatField name="cancelReason" label="Lý do hủy" rows={3} required minLength={3} maxLength={300}
              value={reason} error={feedback.errors.cancelReason} onChange={(event) => {
                setReason(event.target.value)
                setFeedback({ errors: {} })
              }} />
            <FormError>{feedback.failure}</FormError>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={chatButton} onClick={() => dialog.current.close()}>Giữ booking</button>
              <button type="submit" className="min-h-[44px] cursor-pointer rounded-lg border-0 bg-rose-700 px-3 py-2 text-sm font-semibold text-white">
                Xác nhận hủy
              </button>
            </div>
          </fieldset>
          {busy && <p role="status" className="mb-0 text-sm">Đang hủy booking…</p>}
        </form>
      </dialog>
    </>
  )
}
