import { BrowserRouter, Route, Routes } from 'react-router-dom'
import ProtectedRoute from './components/ProtectedRoute.jsx'
import RoleLayout from './layouts/RoleLayout.jsx'
import RoutePlaceholder from './pages/RoutePlaceholder.jsx'
import AdminConversationsPage from './pages/admin/AdminConversationsPage.jsx'
import AdminBookingsPage from './pages/admin/AdminBookingsPage.jsx'
import AdminBookingDetailPage from './pages/admin/AdminBookingDetailPage.jsx'
import CustomerChatPage from './pages/customer/CustomerChatPage.jsx'
import CustomerBookingsPage from './pages/customer/CustomerBookingsPage.jsx'
import CustomerBookingDetailPage from './pages/customer/CustomerBookingDetailPage.jsx'
import CustomerGalleryPage from './pages/customer/CustomerGalleryPage.jsx'
import TestPaymentPage from './pages/customer/TestPaymentPage.jsx'
import HomePage from './pages/public/HomePage.jsx'
import Login from './pages/public/Login.jsx'
import NotFoundPage from './pages/public/NotFoundPage.jsx'
import StaffJobsPage from './pages/staff/StaffJobsPage.jsx'
import StaffJobDetailPage from './pages/staff/StaffJobDetailPage.jsx'
import AdminAccountsPage from './pages/superadmin/AdminAccountsPage.jsx'
import AdminSettingsPage from './pages/superadmin/AdminSettingsPage.jsx'
import { useAuth } from './context/AuthContext.jsx'

function ChatRoute() {
  const { user } = useAuth()
  return user.role.toLowerCase() === 'customer'
    ? <CustomerChatPage />
    : <AdminConversationsPage />
}

const protectedGroups = [
  {
    roles: ['customer', 'admin'],
    paths: ['/chat'],
  },
  {
    roles: ['customer'],
    paths: ['/my-bookings', '/my-bookings/:id', '/payment/test', '/gallery/:bookingId'],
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
]

const pagesByPath = {
  '/chat': ChatRoute,
  '/chat/:conversationId': AdminConversationsPage,
  '/admin/bookings': AdminBookingsPage,
  '/admin/bookings/:id': AdminBookingDetailPage,
  '/admin/accounts': AdminAccountsPage,
  '/admin/settings': AdminSettingsPage,
  '/my-bookings': CustomerBookingsPage,
  '/my-bookings/:id': CustomerBookingDetailPage,
  '/payment/test': TestPaymentPage,
  '/gallery/:bookingId': CustomerGalleryPage,
  '/staff/jobs': StaffJobsPage,
  '/staff/jobs/:id': StaffJobDetailPage,
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route caseSensitive path="/login" element={<Login />} />

        {protectedGroups.map(({ roles, paths }) => (
          <Route
            key={roles.join(',')}
            element={
              <ProtectedRoute allowedRoles={roles}>
                <RoleLayout />
              </ProtectedRoute>
            }
          >
            {paths.map((path) => {
              const Page = pagesByPath[path]

              return (
                <Route
                  key={path}
                  caseSensitive
                  path={path}
                  element={Page ? <Page /> : <RoutePlaceholder path={path} roles={roles} />}
                />
              )
            })}
          </Route>
        ))}

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  )
}
