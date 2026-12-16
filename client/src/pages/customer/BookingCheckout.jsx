import { useRef, useState } from 'react'
import { startPayment } from '../../payments/vnpay.js'
import { useAuth } from '../../context/AuthContext.jsx'
import { BookingDataError } from './CustomerBookingUi.jsx'

export default function BookingCheckout({ bookingId, phase, disabled = false, children }) {
  const { token } = useAuth()
  const sending = useRef(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  async function startCheckout() {
    if (disabled || sending.current) return
    sending.current = true
    setPending(true)
    setError('')
    try {
      window.location.assign(await startPayment(bookingId, phase, token))
    } catch (error) {
      setError(error.code === 'PENDING_PAYMENT_BLOCK'
        ? `${error.code}: ${error.message} Không thể khôi phục URL qua API hiện tại. Nếu trang VNPay vẫn mở, tiếp tục ở đó; nếu đã đóng, chờ hết hạn rồi thử lại. Đóng trang không có nghĩa giao dịch thất bại.`
        : `${error.code ? error.code + ': ' : ''}${error.message || 'Không thể mở phiên thanh toán.'}`)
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
