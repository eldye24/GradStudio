import { apiFetch } from '../../api/apiFetch.js';

export function canConfirmDelivery(booking) {
  return (
    booking.status === 'Đã đặt lịch' &&
    booking.paymentSummary.remainingPaid &&
    Boolean(booking.finalFileUrl)
  );
}

export async function resolveDelivery(
  endpoint,
  token,
  { refreshOnly = false } = {},
) {
  if (!refreshOnly) {
    try {
      const result = await apiFetch(endpoint + '/confirm-delivery', {
        method: 'POST',
        token,
      });
      if (
        result?.booking?.status === 'Hoàn thành' &&
        result.booking.finalFileUrl
      ) {
        return { booking: result.booking, refreshed: false };
      }
    } catch (error) {
      if (error.status && error.status !== 409 && error.status < 500)
        throw error;
    }
  }

  // An earlier POST may have committed. Read persisted state before offering another POST.
  try {
    const result = await apiFetch(endpoint, { token, cache: 'no-store' });
    if (!result?.booking?.paymentSummary)
      throw new Error('Missing booking detail');
    return { booking: result.booking, refreshed: true };
  } catch (refreshError) {
    return { refreshError };
  }
}
