// TODO: Implement handlers from 05-bookings.md.
export default [
  { method: 'POST', path: '/api/bookings' },
  { method: 'GET', path: '/api/bookings' },
  { method: 'GET', path: '/api/bookings/{bookingId}' },
  { method: 'PATCH', path: '/api/bookings/{bookingId}' },
  { method: 'POST', path: '/api/bookings/{bookingId}/cancel' },
  { method: 'PUT', path: '/api/bookings/{bookingId}/selected-photos' },
  { method: 'PATCH', path: '/api/bookings/{bookingId}/final-delivery' },
  { method: 'POST', path: '/api/bookings/{bookingId}/confirm-delivery' },
];
