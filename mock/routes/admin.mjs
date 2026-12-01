// TODO: Implement handlers from 09-admin.md.
export default [
  { method: 'GET', path: '/api/admin/accounts' },
  { method: 'POST', path: '/api/admin/accounts' },
  { method: 'PATCH', path: '/api/admin/accounts/{accountId}/status' },
  { method: 'GET', path: '/api/admin/settings' },
  { method: 'PUT', path: '/api/admin/settings' },
];
