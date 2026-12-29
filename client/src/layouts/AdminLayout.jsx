import { Link } from 'react-router-dom';
import RoleLayout from './RoleLayout.jsx';

export default function AdminLayout() {
  return (
    <RoleLayout>
      <li>
        <Link to="/admin">Trang chủ quản trị</Link>
      </li>
      <li>
        <Link to="/admin/conversations">Danh sách hội thoại</Link>
      </li>
      <li>
        <Link to="/admin/bookings">Lịch đặt</Link>
      </li>
    </RoleLayout>
  );
}
