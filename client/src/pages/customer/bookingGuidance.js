export function bookingNextStep(booking) {
  const payment = booking.paymentSummary;
  if (booking.status === 'Hoàn thành')
    return 'Mở thư viện để xem lại ảnh đã nhận.';
  if (booking.status === 'Chờ cọc 30%') {
    return payment?.depositPaid
      ? 'Studio sẽ liên hệ để thống nhất lại lịch; khoản cọc đã được ghi nhận.'
      : 'Xem chi tiết để thanh toán cọc 30% và xác nhận lịch.';
  }
  if (payment?.remainingPaid)
    return 'Mở thư viện để theo dõi tiến trình giao ảnh.';
  if (payment?.remainingPaymentLocked === false)
    return 'Mở thư viện để thanh toán 70% còn lại.';
  return 'Mở thư viện để theo dõi ảnh và chọn ảnh khi studio đăng lên.';
}
