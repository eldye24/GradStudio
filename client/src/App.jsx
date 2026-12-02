import { BrowserRouter, Route, Routes } from 'react-router-dom'
import ProtectedRoute from './components/ProtectedRoute.jsx'
import AdminLayout from './layouts/AdminLayout.jsx'
import CustomerLayout from './layouts/CustomerLayout.jsx'
import StaffLayout from './layouts/StaffLayout.jsx'
import SuperadminLayout from './layouts/SuperadminLayout.jsx'
import AdminBookingsPage from './pages/admin/AdminBookingsPage.jsx'
import AdminConversationPage from './pages/admin/AdminConversationPage.jsx'
import AdminConversationsPage from './pages/admin/AdminConversationsPage.jsx'
import AdminHomePage from './pages/admin/AdminHomePage.jsx'
import CustomerBookingsPage from './pages/customer/CustomerBookingsPage.jsx'
import CustomerChatPage from './pages/customer/CustomerChatPage.jsx'
import CustomerGalleryPage from './pages/customer/CustomerGalleryPage.jsx'
import CustomerHomePage from './pages/customer/CustomerHomePage.jsx'
import HomePage from './pages/public/HomePage.jsx'
import Login from './pages/public/Login.jsx'
import NotFoundPage from './pages/public/NotFoundPage.jsx'
import StaffHomePage from './pages/staff/StaffHomePage.jsx'
import SuperadminHomePage from './pages/superadmin/SuperadminHomePage.jsx'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/login" element={<Login />} />

        <Route
          path="/customer"
          element={
            <ProtectedRoute allowedRoles={['customer', 'Customer']}>
              <CustomerLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<CustomerHomePage />} />
          <Route path="chat" element={<CustomerChatPage />} />
          <Route path="bookings" element={<CustomerBookingsPage />} />
          <Route path="bookings/:bookingId/gallery" element={<CustomerGalleryPage />} />
        </Route>

        <Route
          path="/admin"
          element={
            <ProtectedRoute allowedRoles={['admin', 'Admin']}>
              <AdminLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<AdminHomePage />} />
          <Route path="conversations" element={<AdminConversationsPage />} />
          <Route path="conversations/:conversationId" element={<AdminConversationPage />} />
          <Route path="bookings" element={<AdminBookingsPage />} />
        </Route>

        <Route
          path="/staff"
          element={
            <ProtectedRoute allowedRoles={['staff', 'Staff']}>
              <StaffLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<StaffHomePage />} />
        </Route>

        <Route
          path="/superadmin"
          element={
            <ProtectedRoute allowedRoles={['superadmin', 'Superadmin']}>
              <SuperadminLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<SuperadminHomePage />} />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  )
}
