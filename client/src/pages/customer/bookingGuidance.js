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

const milestones = [
  ['schedule', 'Chốt lịch'],
  ['deposit', 'Cọc'],
  ['shoot', 'Chụp'],
  ['selection', 'Chọn ảnh'],
  ['payment', 'Thanh toán'],
  ['delivery', 'Nhận ảnh'],
];

export function bookingJourney(booking) {
  const payment = booking.paymentSummary ?? {};
  let step = 1;
  let id, title, description, action;
  if (booking.status === 'Đã hủy') {
    step = -1;
    id = 'cancelled';
    title = 'Lịch chụp đã hủy';
    description =
      'Trao đổi với studio nếu bạn cần hỗ trợ về lịch hoặc khoản thanh toán đã ghi nhận.';
    action = { type: 'chat', label: 'Liên hệ studio' };
  } else if (booking.status === 'Hoàn thành') {
    step = 6;
    id = 'complete';
    title = 'Bộ ảnh của bạn đã hoàn tất';
    description = 'Bạn đã xác nhận nhận ảnh. Mở thư viện để xem lại bộ ảnh.';
    action = {
      type: 'gallery',
      label: 'Xem ảnh đã nhận',
      hash: '#gallery-delivery',
    };
  } else if (booking.status === 'Chờ cọc 30%') {
    id = payment.depositPaid ? 'held' : 'deposit';
    title = payment.depositPaid
      ? 'Studio cần thống nhất lại lịch'
      : 'Xác nhận lịch bằng khoản cọc';
    description = payment.depositPaid
      ? 'Khoản cọc đã được ghi nhận. Liên hệ studio để chọn khung giờ còn trống.'
      : 'Thanh toán cọc 30% để studio kiểm tra lại và xác nhận lịch chụp.';
    action = payment.depositPaid
      ? { type: 'chat', label: 'Trao đổi lịch mới' }
      : { type: 'deposit', label: 'Thanh toán cọc 30%' };
  } else if (payment.remainingPaid) {
    step = 5;
    id = booking.finalArchive
      ? 'receive'
      : booking.editingCompleted
        ? 'delivery-pending'
        : 'editing';
    title = booking.finalArchive
      ? 'Ảnh đã sẵn sàng để nhận'
      : booking.editingCompleted
        ? 'Chờ studio giao bộ ảnh'
        : 'Studio đang hoàn thiện bộ ảnh';
    description = booking.finalArchive
      ? 'Mở thư viện và xác nhận nhận ảnh để hoàn tất lịch chụp.'
      : 'Bạn đã thanh toán đủ. Theo dõi thư viện để nhận ảnh khi studio tải ZIP ảnh hoàn thiện lên.';
    action = {
      type: 'gallery',
      label: booking.finalArchive ? 'Nhận ảnh' : 'Theo dõi giao ảnh',
      hash: '#gallery-delivery',
    };
  } else if (booking.photographyCompleted !== true) {
    step = 2;
    id = 'shoot';
    title = 'Chuẩn bị cho buổi chụp';
    description =
      'Xem lịch và nhân sự bên dưới. Studio sẽ cập nhật khi buổi chụp hoàn thành.';
    action = { type: 'schedule', label: 'Xem lịch chụp' };
  } else if (!booking.selectedPhotoIds?.length) {
    step = 3;
    const hasPreviews = booking.previewPhotos?.length > 0;
    id = hasPreviews ? 'select' : 'previews';
    title = hasPreviews
      ? 'Đến bước chọn ảnh rồi'
      : 'Chờ studio đăng ảnh xem trước';
    description = hasPreviews
      ? 'Chọn và lưu những ảnh bạn muốn studio chỉnh sửa.'
      : 'Buổi chụp đã hoàn thành. Ảnh xem trước sẽ xuất hiện trong thư viện.';
    action = {
      type: 'gallery',
      label: hasPreviews ? 'Chọn ảnh' : 'Xem thư viện ảnh',
      hash: '#gallery-previews',
    };
  } else {
    step = 4;
    const unlocked = payment.remainingPaymentLocked === false;
    id = unlocked ? 'final-payment' : 'payment-locked';
    title = unlocked
      ? 'Hoàn tất thanh toán phần còn lại'
      : 'Chờ cập nhật điều kiện thanh toán';
    description = unlocked
      ? 'Ảnh bạn chọn đã được lưu. Thanh toán 70% còn lại trong thư viện.'
      : (payment.remainingPaymentLockReason ??
        'Studio đang kiểm tra điều kiện thanh toán. Bạn có thể xem lại ảnh đã lưu.');
    action = {
      type: 'gallery',
      label: unlocked ? 'Thanh toán 70% còn lại' : 'Xem ảnh đã chọn',
      hash: '#gallery-payment',
    };
  }
  return {
    id,
    title,
    description,
    action,
    steps: milestones.map(([key, label], index) => ({
      id: key,
      label,
      state:
        id === 'held'
          ? key === 'deposit'
            ? 'done'
            : key === 'schedule'
              ? 'current'
              : 'upcoming'
          : step < 0
            ? 'upcoming'
            : index < step
              ? 'done'
              : index === step
                ? 'current'
                : 'upcoming',
    })),
  };
}

export function adminBookingAction(booking) {
  const journey = bookingJourney(booking);
  if (journey.id === 'held')
    return {
      type: 'manage',
      label: 'Thống nhất và đổi lịch',
      description: journey.description,
    };
  if (journey.id === 'delivery-pending')
    return {
      type: 'delivery',
      label: 'Thêm link giao ảnh',
      description:
        'Đã thanh toán đủ và chỉnh ảnh hoàn thành. Thêm link để khách nhận bộ ảnh.',
    };
  if (journey.id === 'receive')
    return {
      type: 'conversation',
      label: 'Nhắc khách nhận ảnh',
      description:
        'Link giao ảnh đã lưu. Khách cần xác nhận nhận ảnh trong thư viện.',
    };
  const followUp = {
    deposit: [
      'Nhắc khách thanh toán cọc',
      'Lịch đang chờ cọc 30%. Trao đổi với khách để hoàn tất bước xác nhận.',
    ],
    shoot: [
      'Trao đổi trước buổi chụp',
      'Lịch đã xác nhận. Kiểm tra nhân sự và trao đổi thông tin chuẩn bị với khách.',
    ],
    previews: [
      'Theo dõi ảnh xem trước',
      'Buổi chụp đã hoàn thành. Ảnh xem trước chưa được đăng để khách lựa chọn.',
    ],
    select: [
      'Nhắc khách chọn ảnh',
      'Ảnh xem trước đã có. Khách cần chọn và lưu ảnh muốn chỉnh sửa trong thư viện.',
    ],
    'final-payment': [
      'Nhắc thanh toán phần còn lại',
      'Khách đã lưu ảnh được chọn và đủ điều kiện thanh toán phần 70% còn lại.',
    ],
    editing: [
      'Theo dõi tiến trình chỉnh ảnh',
      'Khách đã thanh toán đủ. Công việc chỉnh ảnh cần hoàn thành trước khi giao link.',
    ],
    complete: [
      'Xem lại hội thoại',
      'Khách đã xác nhận nhận ảnh; lịch chụp đã hoàn thành.',
    ],
  }[journey.id];
  if (followUp)
    return {
      type: 'conversation',
      label: followUp[0],
      description: followUp[1],
    };
  return {
    type: 'conversation',
    label: 'Mở hội thoại với khách',
    description: journey.description,
  };
}
