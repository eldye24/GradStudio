import { Link } from 'react-router-dom';

export default function StudioBrand() {
  return (
    <Link to="/" className="studio-brand" aria-label="GradStudio — Trang chủ">
      <span aria-hidden="true" className="studio-mark">
        GS
      </span>
      <span>GradStudio</span>
    </Link>
  );
}
