import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'
import { verifyPaymentReturn, paymentError, paymentView } from '../../payments/vnpay.js'
import { bookingPath, galleryPath, formatAmount } from './customerBookingData.js'

export default function VnpayReturnPage() {
  const { token } = useAuth()
  const [raw] = useState(() => window.location.search.slice(1))
  const [attempt, setAttempt] = useState(0)
  const [state, setState] = useState({ pending: true })
  useEffect(() => {
    let active = true
    verifyPaymentReturn(raw, token).then(result => {
      if (active) setState({ result })
    }, error => {
      if (active) setState({ error })
    })
    return () => { active = false }
  }, [raw, token, attempt])
  const result = state.result
  const session = result?.session
  return <section className="customer-bookings">
    <h1>Kết quả VNPay</h1>
    <div className="booking-card grid gap-4">
      {state.pending && <p role="status">Đang xác minh thanh toán với server…</p>}
      {state.error && <><p role="alert">{paymentError(state.error)}</p>
        <button className="booking-button" onClick={() => { setState({ pending: true }); setAttempt(n => n + 1) }}>Thử xác minh lại</button></>}
      {session && <>
        <p role="status">{paymentView(result)}</p>
        <p>Booking: {session.bookingId} · {result.bookingStatus}</p>
        <p>Số tiền phiên: {formatAmount(session.amount)}</p>
        <Link to={session.phase === 'final' ? galleryPath(session.bookingId) : bookingPath(session.bookingId)}>Tải thông tin {session.phase === 'final' ? 'booking và thư viện ảnh' : 'booking'} mới nhất</Link>
      </>}
      <Link to="/my-bookings">Kết thúc và về lịch chụp</Link>
    </div>
  </section>
}
