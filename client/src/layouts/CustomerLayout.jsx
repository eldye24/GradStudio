import { Link } from 'react-router-dom';
import RoleLayout from './RoleLayout.jsx';

export default function CustomerLayout() {
  return (
    <RoleLayout>
      <li>
        <Link to="/customer">Trang chủ khách hàng</Link>
      </li>
      <li>
        <Link to="/customer/chat">Trò chuyện</Link>
      </li>
      <li>
        <Link to="/customer/bookings">Lịch đặt</Link>
      </li>
    </RoleLayout>
  );
}
