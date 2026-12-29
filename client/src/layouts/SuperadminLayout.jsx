import { Link } from 'react-router-dom';
import RoleLayout from './RoleLayout.jsx';

export default function SuperadminLayout() {
  return (
    <RoleLayout>
      <li>
        <Link to="/superadmin">Quản lý quản trị viên và cài đặt</Link>
      </li>
    </RoleLayout>
  );
}
