import { Link } from 'react-router-dom'

export default function HomePage() {
  return (
    <main className="px-4">
      <h1>Trang chủ GradStudio</h1>
      <Link
        to="/login"
        className="inline-flex min-h-[44px] items-center rounded-md border border-solid border-(--accent) bg-(--accent-bg) px-4 font-semibold text-(color:--text-h)"
      >
        Đăng nhập
      </Link>
    </main>
  )
}
