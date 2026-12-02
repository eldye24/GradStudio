import { useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { apiFetch } from '../../api/apiFetch.js'
import { useAuth } from '../../context/AuthContext.jsx'
import { BookingDataError, BookingField, BookingStatus } from './CustomerBookingUi.jsx'
import {
  awaitingDeposit, formatAmount, formatReminderTime, formatShootDate, useBookingResource,
} from './customerBookingData.js'

const reminderChannels = { account: 'Trong tài khoản', email: 'Email' }

function BookingReminders({ bookingId }) {
  const query = new URLSearchParams({ bookingId })
  const { data, loading, error, retry } = useBookingResource('/api/reminders?' + query)

  return (
    <section className="booking-card grid gap-4" aria-labelledby="booking-reminders">
      <h2 id="booking-reminders">Nhắc lịch</h2>
      {loading && <p role="status">Đang tải nhắc lịch…</p>}
      {error && <BookingDataError message="Không thể tải nhắc lịch." onRetry={retry} />}
      {data?.reminders.length === 0 && <p>Chưa có nhắc lịch nào.</p>}
      {data?.reminders.length > 0 && (
        <ul className="m-0 grid list-none gap-3 p-0">
          {data.reminders.map((reminder) => (
            <li key={reminder.id} className="rounded-xl bg-slate-50 p-4">
              <dl className="m-0 grid gap-2">
                <BookingField label="Dự kiến gửi">
                  <time dateTime={reminder.scheduledSendAt}>{formatReminderTime(reminder.scheduledSendAt)}</time>
                </BookingField>
                {reminder.sentAt && (
                  <BookingField label="Đã gửi lúc">
                    <time dateTime={reminder.sentAt}>{formatReminderTime(reminder.sentAt)}</time>
                  </BookingField>
                )}
                <BookingField label="Kênh gửi">
                  {reminder.channels.map((channel) => reminderChannels[channel] ?? channel).join(' · ')}
                </BookingField>
                <BookingField label="Trạng thái email">{reminder.emailStatus}</BookingField>
              </dl>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function DepositCheckout({ booking }) {
  const { token } = useAuth()
  const navigate = useNavigate()
  const sending = useRef(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const { depositPercent } = booking.paymentSummary

  async function startCheckout() {
    if (sending.current) return
    sending.current = true
    setPending(true)
    setError('')
    try {
      const { session } = await apiFetch('/api/payments/checkout', {
        method: 'POST',
        token,
        body: { bookingId: booking.id, phase: 'deposit' },
      })
      const checkout = new URL(session.checkoutUrl, window.location.origin)
      navigate({ pathname: '/payment/test', search: checkout.search })
    } catch (error) {
      const message = error.code === 'PENDING_PAYMENT_BLOCK'
        ? 'Booking đang có một phiên thanh toán. Hãy quay lại phiên đó hoặc thử lại sau khi phiên hết hạn.'
        : 'Không thể mở phiên thanh toán cọc.'
      setError(message)
    } finally {
      sending.current = false
      setPending(false)
    }
  }

  return (
    <div className="grid gap-3">
      <button type="button" className="booking-button w-full" aria-busy={pending} onClick={startCheckout}>
        Thanh toán cọc {depositPercent}%
      </button>
      {pending && <p role="status">Đang mở phiên thanh toán…</p>}
      {error && <BookingDataError message={error} onRetry={startCheckout} />}
    </div>
  )
}

function BookingDetails({ booking }) {
  const { schedule, paymentSummary: payment } = booking
  const slots = [
    { label: 'Trang điểm', slot: schedule.makeupSlot },
    { label: 'Chụp ảnh', slot: schedule.shootSlot },
  ]

  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-[3fr_2fr]">
      <section className="booking-card grid content-start gap-4" aria-labelledby="booking-schedule">
        <h2 id="booking-schedule">Lịch đã thống nhất</h2>
        <p className="font-semibold text-indigo-800">
          <time dateTime={schedule.shootDate}>{formatShootDate(schedule.shootDate)}</time>
        </p>
        <ol className="m-0 grid list-none gap-3 p-0">
          {slots.filter(({ slot }) => slot).map(({ label, slot }) => (
            <li className="rounded-lg border-0 border-l-4 border-solid border-indigo-400 bg-indigo-50 p-3" key={label}>
              <p className="font-semibold">{label}</p>
              <p>{slot.startTime}–{slot.endTime}</p>
              <p className="text-slate-600">{[slot.staffName, slot.roomName].filter(Boolean).join(' · ')}</p>
            </li>
          ))}
        </ol>
      </section>
      <section className="booking-card grid content-start gap-4" aria-labelledby="booking-info">
        <h2 id="booking-info">Thông tin đặt lịch</h2>
        <dl className="m-0 grid gap-3">
          <BookingField label="Gói">{booking.packageName}</BookingField>
          <BookingField label="Loại chụp">{booking.serviceType}</BookingField>
          <BookingField label="Giá gói">{formatAmount(payment.totalAmount)}</BookingField>
          <BookingField label={`Cọc ${payment.depositPercent}%`}>{formatAmount(payment.depositAmount)}</BookingField>
          <BookingField label={`Còn lại ${100 - payment.depositPercent}%`}>{formatAmount(payment.remainingAmount)}</BookingField>
        </dl>
        {payment.lastPaymentError && (
          <p role="alert" className="rounded-xl bg-rose-50 p-3 text-rose-900">
            Thanh toán thất bại. {payment.lastPaymentError}
          </p>
        )}
        {payment.depositHeldReason && (
          <p role="status" className="rounded-xl bg-amber-50 p-3 text-amber-900">
            Studio đã nhận tiền cọc. Khung giờ đã được đặt, studio sẽ sắp xếp lịch mới.
          </p>
        )}
        {booking.status === awaitingDeposit && !payment.depositPaid && <DepositCheckout booking={booking} />}
      </section>
    </div>
  )
}

export default function CustomerBookingDetailPage() {
  const { id } = useParams()
  const { token } = useAuth()
  return <BookingDetail key={JSON.stringify([token, id])} id={id} />
}

function BookingDetail({ id }) {
  const { state } = useLocation()
  const { data, loading, error, retry } = useBookingResource('/api/bookings/' + encodeURIComponent(id))
  const booking = data?.booking
  const status = booking?.status ?? (loading && state?.paymentResult?.bookingId === id
    ? state.paymentResult.bookingStatus
    : null)

  return (
    <section className="customer-bookings" aria-labelledby="booking-title">
      <Link className="w-fit text-sm font-semibold text-indigo-800 underline underline-offset-4" to="/my-bookings">
        ← Lịch chụp của tôi
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 id="booking-title">Chi tiết lịch chụp{booking && ' · ' + booking.bookingCode}</h1>
        {status && <BookingStatus status={status} />}
      </div>
      {loading && <p role="status">Đang tải chi tiết lịch chụp…</p>}
      {error && <BookingDataError message={error.status === 404 ? 'Không tìm thấy lịch chụp.' :
        error.status === 403 ? 'Bạn không có quyền xem lịch chụp này.' : 'Không thể tải chi tiết lịch chụp.'}
        onRetry={retry} />}
      {!loading && !error && !booking && <p>Chưa có thông tin lịch chụp.</p>}
      {booking && (
        <>
          <BookingDetails booking={booking} />
          <BookingReminders bookingId={booking.id} />
        </>
      )}
    </section>
  )
}
