import { Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'

export default function RoleLayout({ children }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  function handleLogout() {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <>
      <header>
        <p>{user.name}</p>
        <nav aria-label="Điều hướng chính">
          <ul>{children}</ul>
        </nav>
        <button type="button" onClick={handleLogout}>Đăng xuất</button>
      </header>
      <main>
        <Outlet />
      </main>
    </>
  )
}
