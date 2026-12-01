// TODO: Implement handlers from 06-payments.md.
export default [
  { method: 'POST', path: '/api/payments/checkout' },
  { method: 'POST', path: '/api/payments/callback' },
  { method: 'GET', path: '/api/payments/{sessionId}' },
];
