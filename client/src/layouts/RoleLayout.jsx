import { Link, NavLink, Outlet, useMatch, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'

const linksByRole = {
  customer: [
    ['/chat', 'Danh sách hội thoại'],
    ['/my-bookings', 'Lịch chụp của tôi'],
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
  const chatMatch = useMatch({ path: '/chat', caseSensitive: true, end: false })
  const role = user.role.toLowerCase()
  const bookingMatch = useMatch({ path: '/my-bookings', end: false })
  const adminBookingMatch = useMatch({ path: '/admin/bookings', end: false })
  const testPaymentMatch = useMatch('/payment/test')
  const galleryMatch = useMatch('/gallery/:bookingId')
  const staffJobsMatch = useMatch({ path: '/staff/jobs', end: false })
  const styledLayout = (['customer', 'admin'].includes(role) && Boolean(chatMatch))
    || (role === 'admin' && Boolean(adminBookingMatch))
    || (role === 'customer' && Boolean(bookingMatch || testPaymentMatch || galleryMatch))
    || (role === 'staff' && Boolean(staffJobsMatch))
    || role === 'superadmin'

  function handleLogout(event) {
    event.preventDefault()
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <>
      <header className={styledLayout ? 'chat-header' : undefined}>
        <div className={styledLayout ? 'mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-4 px-4 py-2.5 sm:px-6 lg:px-8' : undefined}>
          {styledLayout && (
            <Link to="/" className="inline-flex min-h-[44px] items-center gap-2 text-base font-bold text-slate-950 no-underline">
              <span aria-hidden="true" className="grid size-8 place-items-center rounded-lg bg-indigo-700 text-xs text-white">GS</span>
              GradStudio
            </Link>
          )}
          {!styledLayout && <p>{user.name}</p>}
          <nav aria-label="Điều hướng chính" className={styledLayout ? 'order-last w-full lg:order-0 lg:w-auto' : undefined}>
            <ul className={styledLayout ? 'm-0 flex list-none flex-wrap gap-x-1 gap-y-1 p-0' : undefined}>
              {linksByRole[role].map(([path, label]) => (
                <li key={path}>
                  <NavLink to={path} className={styledLayout
                    ? 'inline-flex min-h-[44px] items-center rounded-lg px-2 text-sm font-semibold text-slate-700 no-underline hover:bg-slate-100 aria-[current=page]:bg-indigo-50 aria-[current=page]:text-indigo-800 sm:px-3'
                    : undefined}>{label}</NavLink>
                </li>
              ))}
            </ul>
          </nav>
          <form onSubmit={handleLogout} className={styledLayout ? 'flex flex-wrap items-center gap-x-3' : undefined}>
            {styledLayout && <p className="hidden text-sm font-medium sm:block">{user.name}</p>}
            <button type="submit" className={styledLayout
              ? 'min-h-[44px] cursor-pointer rounded-lg border border-solid border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700 hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-800'
              : undefined}>Đăng xuất</button>
          </form>
        </div>
      </header>
      <main>
        <Outlet />
      </main>
    </>
  )
}
