import { useEffect, useState } from 'react'
import { apiFetch } from '../../api/apiFetch.js'
import { useAuth } from '../../context/AuthContext.jsx'

export const awaitingDeposit = 'Chờ cọc 30%'
export const g7BookingStatuses = new Set([awaitingDeposit, 'Đã đặt lịch', 'Hoàn thành'])
export const pendingPayment = 'Chờ thanh toán'

export const bookingPath = (id) => '/my-bookings/' + encodeURIComponent(id)

const shootDateFormat = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'full', timeZone: 'UTC' })
const reminderTimeFormat = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'short',
  timeStyle: 'short',
  timeZone: 'Asia/Ho_Chi_Minh',
})

export const formatShootDate = (date) => shootDateFormat.format(new Date(date))
export const formatReminderTime = (time) => reminderTimeFormat.format(new Date(time))
export const formatAmount = (amount, currency = 'VND') =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency }).format(amount)

export function useBookingResource(path) {
  const { token } = useAuth()
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState(null)

  useEffect(() => {
    const controller = new AbortController()

    apiFetch(path, { token, signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setResult({ path, token, attempt, data })
      })
      .catch((error) => {
        if (!controller.signal.aborted) setResult({ path, token, attempt, error })
      })

    return () => controller.abort()
  }, [path, token, attempt])

  const current = result?.path === path && result.token === token && result.attempt === attempt
    ? result
    : null
  return {
    loading: current === null,
    data: current?.data,
    error: current?.error,
    retry: () => setAttempt((previous) => previous + 1),
  }
}
