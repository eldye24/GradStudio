import { Link } from 'react-router-dom';
import RoleLayout from './RoleLayout.jsx';

export default function StaffLayout() {
  return (
    <RoleLayout>
      <li>
        <Link to="/staff">Công việc được giao</Link>
      </li>
    </RoleLayout>
  );
}
