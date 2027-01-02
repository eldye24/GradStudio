import { startTransition } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import StudioBrand from '../components/StudioBrand.jsx';
import StudioNavigation from '../components/StudioNavigation.jsx';
import { linksByRole } from './roleLinks.js';

const roleNames = {
  customer: 'Không gian của bạn',
  admin: 'Quản lý studio',
  staff: 'Không gian làm việc',
  superadmin: 'Quản trị hệ thống',
};

export default function RoleLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const role = user.role.toLowerCase();

  function handleLogout(event) {
    event.preventDefault();
    startTransition(() => {
      logout();
      navigate('/', { replace: true });
    });
  }

  return (
    <div className="studio-workspace">
      <header className="chat-header studio-header">
        <div className="studio-header-inner">
          <StudioBrand />
          <StudioNavigation>
            <nav aria-label="Điều hướng chính">
              <ul>
                {linksByRole[role].map(([path, label]) => (
                  <li key={path}>
                    <NavLink to={path}>{label}</NavLink>
                  </li>
                ))}
              </ul>
            </nav>
            <form onSubmit={handleLogout} className="studio-account">
              <span>{user.name}</span>
              <button type="submit" className="studio-logout">
                Đăng xuất
              </button>
            </form>
          </StudioNavigation>
        </div>
      </header>
      <main className="workspace-main">
        <div className="workspace-label">
          GradStudio <span aria-hidden="true">/</span> {roleNames[role]}
        </div>
        <Outlet />
      </main>
      <footer className="workspace-footer">
        <span>GradStudio</span>
        <span>Lưu giữ hôm nay, để mai còn nhớ.</span>
      </footer>
    </div>
  );
}
