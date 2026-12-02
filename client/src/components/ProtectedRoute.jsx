import { Link, Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'

const rolesWithHome = ['customer', 'admin', 'staff', 'superadmin']

export default function ProtectedRoute({ children, allowedRoles }) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return <p role="status">Đang tải...</p>
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    const homePath = rolesWithHome.includes(user.role) ? `/${user.role}` : '/'

    return (
      <main>
        <h1>Bạn không có quyền truy cập trang này</h1>
        <Link to={homePath}>Về trang chủ</Link>
      </main>
    )
  }

  return children
}
