import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiFetch } from '../api/apiFetch.js'
import { useAuth } from '../context/AuthContext.jsx'

export default function BookingRequired({ children }) {
  const { token } = useAuth()
  return <BookingCheck key={token} token={token}>{children}</BookingCheck>
}

function BookingCheck({ children, token }) {
  const [status, setStatus] = useState('loading')

  useEffect(() => {
    const controller = new AbortController()

    async function checkBookings() {
      try {
        const { bookings } = await apiFetch('/api/bookings', {
          token,
          signal: controller.signal,
        })

        if (!controller.signal.aborted) {
          setStatus(bookings.length > 0 ? 'allowed' : 'empty')
        }
      } catch {
        if (!controller.signal.aborted) setStatus('error')
      }
    }

    void checkBookings()
    return () => controller.abort()
  }, [token])

  if (status === 'loading') return <p role="status">Đang kiểm tra lịch đặt…</p>
  if (status === 'allowed') return children

  return (
    <>
      <h1>{status === 'empty' ? 'Bạn cần có booking để vào trang thanh toán' : 'Không thể kiểm tra lịch đặt'}</h1>
      <Link to="/my-bookings">Về lịch đặt của tôi</Link>
    </>
  )
}
