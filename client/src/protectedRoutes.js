import { matchRoutes } from 'react-router-dom';

export const protectedGroups = [
  {
    roles: ['customer', 'admin'],
    paths: ['/chat'],
  },
  {
    roles: ['customer'],
    paths: [
      '/my-bookings',
      '/my-bookings/:id',
      '/payment/vnpay-return',
      '/gallery/:bookingId',
    ],
  },
  {
    roles: ['admin'],
    paths: ['/chat/:conversationId', '/admin/bookings', '/admin/bookings/:id'],
  },
  {
    roles: ['staff'],
    paths: ['/staff/jobs', '/staff/jobs/:id'],
  },
  {
    roles: ['superadmin'],
    paths: ['/admin/accounts', '/admin/settings'],
  },
];

const protectedRoutes = protectedGroups.flatMap(({ roles, paths }) =>
  paths.map((path) => ({ path, caseSensitive: true, handle: { roles } })),
);

export function canAccessProtectedPath(pathname, role) {
  if (typeof pathname !== 'string') return false;

  const match = matchRoutes(protectedRoutes, { pathname })?.[0];
  return match?.route.handle.roles.includes(role) ?? false;
}
