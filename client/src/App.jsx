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
import LoginPage from './pages/public/LoginPage.jsx'
import NotFoundPage from './pages/public/NotFoundPage.jsx'
import StaffHomePage from './pages/staff/StaffHomePage.jsx'
import SuperadminHomePage from './pages/superadmin/SuperadminHomePage.jsx'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/login" element={<LoginPage />} />

        <Route
          path="/customer"
          element={
            <ProtectedRoute allowedRoles={['customer']}>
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
            <ProtectedRoute allowedRoles={['admin']}>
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
            <ProtectedRoute allowedRoles={['staff']}>
              <StaffLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<StaffHomePage />} />
        </Route>

        <Route
          path="/superadmin"
          element={
            <ProtectedRoute allowedRoles={['superadmin']}>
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
