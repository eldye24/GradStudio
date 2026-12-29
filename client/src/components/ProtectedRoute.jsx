import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function ProtectedRoute({ children, allowedRoles }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <p role="status">Đang tải...</p>;
  }

  if (!user) {
    const { pathname, search, hash } = location;
    const message =
      pathname === '/payment/vnpay-return'
        ? 'Please sign in again to continue and verify the payment result.'
        : 'Vui lòng đăng nhập lại để tiếp tục.';
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: { pathname, search, hash }, message }}
      />
    );
  }

  if (!allowedRoles.includes(user.role.toLowerCase())) {
    return (
      <main className="access-denied">
        <h1>Bạn không có quyền truy cập trang này</h1>
        <Link to="/" className="studio-primary-link">
          Về trang chủ
        </Link>
      </main>
    );
  }

  return children;
}
