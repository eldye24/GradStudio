import { Link } from 'react-router-dom';
import StudioBrand from '../../components/StudioBrand.jsx';

export default function NotFoundPage() {
  return (
    <div className="not-found-page">
      <header className="studio-header">
        <div className="studio-header-inner">
          <StudioBrand />
        </div>
      </header>
      <main>
        <p className="studio-eyebrow">404 / Trang không tồn tại</p>
        <h1>
          Có lẽ bạn đã
          <br />
          rẽ sang một lối khác.
        </h1>
        <p>Trang bạn tìm không còn ở đây hoặc đường dẫn chưa chính xác.</p>
        <Link to="/" className="studio-primary-link">
          Về trang chủ <span aria-hidden="true">↗</span>
        </Link>
      </main>
    </div>
  );
}
