import { Link, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'

const linksByRole = {
  customer: [
    ['/chat', 'Danh sách hội thoại'],
    ['/my-bookings', 'Lịch đặt của tôi'],
    ['/payment/test', 'Thanh toán thử'],
  ],
  admin: [
    ['/chat', 'Danh sách hội thoại'],
    ['/admin/bookings', 'Quản lý lịch đặt'],
  ],
  staff: [
    ['/staff/jobs', 'Công việc được giao'],
  ],
  superadmin: [
    ['/admin/accounts', 'Quản lý tài khoản'],
    ['/admin/settings', 'Cài đặt'],
  ],
}

export default function RoleLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  function handleLogout(event) {
    event.preventDefault()
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <>
      <header>
        <p>{user.name}</p>
        <nav aria-label="Điều hướng chính">
          <ul>
            {linksByRole[user.role.toLowerCase()].map(([path, label]) => (
              <li key={path}><Link to={path}>{label}</Link></li>
            ))}
          </ul>
        </nav>
        <form onSubmit={handleLogout}>
          <button type="submit">Đăng xuất</button>
        </form>
      </header>
      <main>
        <Outlet />
      </main>
    </>
  )
}
