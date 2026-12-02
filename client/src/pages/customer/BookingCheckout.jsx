import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { apiFetch } from '../../api/apiFetch.js'
import { useAuth } from '../../context/AuthContext.jsx'
import { BookingDataError } from './CustomerBookingUi.jsx'

export default function BookingCheckout({ bookingId, phase, disabled = false, children }) {
  const { token } = useAuth()
  const navigate = useNavigate()
  const sending = useRef(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  async function startCheckout() {
    if (disabled || sending.current) return
    sending.current = true
    setPending(true)
    setError('')
    try {
      const { session } = await apiFetch('/api/payments/checkout', {
        method: 'POST',
        token,
        body: { bookingId, phase },
      })
      const checkout = new URL(session.checkoutUrl, window.location.origin)
      navigate({ pathname: '/payment/test', search: checkout.search })
    } catch (error) {
      setError(error.code === 'PENDING_PAYMENT_BLOCK'
        ? 'Booking đang có một phiên thanh toán. Hãy quay lại phiên đó hoặc thử lại sau khi phiên hết hạn.'
        : phase === 'deposit' ? 'Không thể mở phiên thanh toán cọc.' : 'Không thể mở phiên thanh toán phần còn lại.')
    } finally {
      sending.current = false
      setPending(false)
    }
  }

  return (
    <div className="grid gap-3">
      <button type="button" className="booking-button w-full" disabled={disabled || pending} onClick={startCheckout}>
        {children}
      </button>
      {pending && <p role="status">Đang mở phiên thanh toán…</p>}
      {error && !disabled && <BookingDataError message={error} onRetry={startCheckout} />}
    </div>
  )
}
