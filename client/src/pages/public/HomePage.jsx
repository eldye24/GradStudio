import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiFetch } from '../../api/apiFetch.js'
import { useAuth } from '../../context/AuthContext.jsx'
import { linksByRole } from '../../layouts/roleLinks.js'

const shell = 'mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8'
const grid = 'grid gap-4 md:grid-cols-2 lg:grid-cols-3 lg:gap-6'
const card = 'min-w-0 rounded-2xl border border-slate-200 bg-white shadow-sm'
const action = 'inline-flex min-h-[44px] items-center justify-center rounded-lg px-4 py-2 text-center text-sm font-semibold'
const primary = `${action} bg-indigo-700 text-white hover:bg-indigo-800`
const secondary = `${action} border border-indigo-200 bg-white text-indigo-800 hover:bg-indigo-50`
const navLink = 'inline-flex min-h-[44px] items-center font-semibold text-slate-700 hover:text-indigo-800'
const pending = new Map()

const services = {
  id: 'services',
  title: 'Dịch vụ & gói chụp',
  path: '/api/catalog/services',
  field: 'services',
  empty: 'Hiện chưa có gói dịch vụ nào.',
}
const gallery = {
  id: 'gallery',
  title: 'Ảnh mẫu',
  path: '/api/catalog/gallery',
  field: 'items',
  empty: 'Hiện chưa có ảnh mẫu nào.',
}
const reviews = {
  id: 'reviews',
  title: 'Đánh giá của khách hàng',
  path: '/api/catalog/reviews',
  field: 'reviews',
  empty: 'Hiện chưa có đánh giá nào.',
}

const currency = new Intl.NumberFormat('vi-VN', {
  style: 'currency',
  currency: 'VND',
})
const number = new Intl.NumberFormat('vi-VN')
const priceUnits = { per_person: 'người', per_booking: 'buổi' }

function Price({ amount, unit }) {
  return (
    <span>
      {currency.format(amount)}
      <span className="text-sm font-medium text-slate-600"> / {priceUnits[unit]}</span>
    </span>
  )
}

function fetchCatalog(path) {
  // Share only in-flight requests, including React's Strict Mode effect replay.
  if (!pending.has(path)) {
    const request = apiFetch(path, { method: 'GET', auth: false })
      .finally(() => pending.delete(path))
    pending.set(path, request)
  }
  return pending.get(path)
}

function CatalogSection({ section, children }) {
  const { id, title, path, field, empty } = section
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState({ status: 'loading' })

  useEffect(() => {
    let active = true
    fetchCatalog(path)
      .then((data) => {
        if (!Array.isArray(data?.[field])) throw new Error('Invalid catalog response')
        if (active) setResult({ status: 'success', data })
      })
      .catch(() => {
        if (active) setResult({ status: 'error' })
      })

    return () => { active = false }
  }, [attempt, field, path])

  function retry() {
    setResult({ status: 'loading' })
    setAttempt((count) => count + 1)
  }

  return (
    <section id={id} aria-labelledby={`${id}-heading`} className="scroll-mt-6 space-y-5">
      <h2 id={`${id}-heading`} className="border-b border-slate-200 pb-3 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
        {title}
      </h2>
      {result.status === 'loading' && (
        <div role="status" className={`${card} flex min-h-28 items-center gap-3 p-5 text-slate-700`}>
          <span aria-hidden="true" className="size-5 shrink-0 rounded-full border-2 border-indigo-200 border-t-indigo-700 motion-safe:animate-spin" />
          Đang tải…
        </div>
      )}
      {result.status === 'error' && (
        <div className={`${card} flex flex-wrap items-center justify-between gap-3 p-5`}>
          <p role="alert" className="text-rose-800">Không thể tải dữ liệu. Vui lòng thử lại.</p>
          <button type="button" onClick={retry} className={`${secondary} cursor-pointer`}>Thử lại</button>
        </div>
      )}
      {result.status === 'success' && (
        result.data[field].length
          ? children(result.data)
          : <p role="status" className={`${card} p-5 text-slate-700`}>{empty}</p>
      )}
    </section>
  )
}

function ServiceCards({ items }) {
  return (
    <div className={grid}>
      {items.map((service) => (
        <article key={service.id} className={`${card} border-t-4 border-t-indigo-500 p-5 sm:p-6`}>
          <h3 className="text-xl font-bold text-slate-950">{service.serviceType}</h3>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">{service.description}</p>
          <p className="mt-4 text-sm font-semibold text-indigo-800">
            Từ <Price amount={service.startingPrice} unit={service.priceUnit} />
          </p>
          {service.packages.length ? (
            <ul className="mt-4 grid gap-3">
              {service.packages.map((item) => (
                <li key={item.id} className="rounded-lg bg-slate-50 p-4">
                  <h4 className="font-semibold text-slate-950">{item.name}</h4>
                  <p className="mt-1 font-bold text-indigo-800"><Price amount={item.price} unit={item.priceUnit} /></p>
                  {item.includes.length > 0 && (
                    <ul className="mt-2 list-disc space-y-1 ps-4 text-sm leading-relaxed text-slate-700">
                      {item.includes.map((feature) => <li key={feature}>{feature}</li>)}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          ) : <p className="mt-4 text-sm text-slate-600">{services.empty}</p>}
        </article>
      ))}
    </div>
  )
}

function GalleryCards({ items }) {
  return (
    <div className={grid}>
      {items.map((item) => (
        <figure key={item.id} className={`${card} overflow-hidden`}>
          <img
            src={item.imageUrl}
            alt={item.alt}
            className="block aspect-[8/5] w-full max-w-full bg-indigo-100 object-cover"
            loading="lazy"
          />
          <figcaption className="p-4 font-semibold text-slate-950">{item.title}</figcaption>
        </figure>
      ))}
    </div>
  )
}

function ReviewCards({ data }) {
  return (
    <>
      <p className="flex flex-wrap items-center gap-x-2 text-sm text-slate-600">
        <span className="font-bold text-indigo-800"><span aria-hidden="true">★ </span>{number.format(data.averageRating)}</span>
        <span>({number.format(data.totalReviews)} đánh giá)</span>
      </p>
      <div className={grid}>
        {data.reviews.map((review) => (
          <figure key={review.id} className={`${card} flex flex-col gap-4 p-5 sm:p-6`}>
            <p className="text-sm font-bold text-indigo-800"><span aria-hidden="true">★ </span>{number.format(review.rating)}</p>
            <blockquote className="grow text-slate-800">{review.comment}</blockquote>
            <figcaption className="flex items-start gap-3">
              <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-indigo-100 font-bold text-indigo-800">
                {review.customerName.trim().charAt(0).toLocaleUpperCase('vi-VN')}
              </span>
              <div className="min-w-0">
                <p className="font-semibold text-slate-950">{review.customerName}</p>
                <p className="text-sm text-slate-600">{review.packageName}</p>
              </div>
            </figcaption>
          </figure>
        ))}
      </div>
    </>
  )
}

export default function HomePage() {
  const { user, loading, logout } = useAuth()
  const accountLinks = linksByRole[user?.role.toLowerCase()] ?? []

  return (
    <div className="catalog-home flex min-h-svh flex-col bg-slate-50 text-left leading-normal text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className={`${shell} flex flex-wrap items-center justify-between gap-x-6 py-2 sm:py-4`}>
          <Link to="/" className="inline-flex min-h-[44px] items-center gap-2 text-lg font-bold text-slate-950" aria-current="page">
            <span aria-hidden="true" className="grid size-9 place-items-center rounded-lg bg-indigo-700 text-sm text-white">GS</span>
            GradStudio
          </Link>
          <nav aria-label="Điều hướng chính" className="flex flex-wrap items-center gap-x-4 text-sm sm:gap-x-6">
            <a href="#services" className={navLink}>Dịch vụ</a>
            <a href="#gallery" className={navLink}>Ảnh mẫu</a>
            <a href="#reviews" className={navLink}>Đánh giá</a>
            {accountLinks.map(([path, label]) => (
              <Link key={path} to={path} className={navLink}>{label}</Link>
            ))}
            {user && (
              <div className="flex flex-wrap items-center gap-x-3">
                <span className="font-medium text-slate-600">{user.name}</span>
                <button type="button" onClick={logout} className={`${secondary} cursor-pointer`}>Đăng xuất</button>
              </div>
            )}
            {!loading && !user && <Link to="/login" className={navLink}>Đăng nhập</Link>}
          </nav>
        </div>
      </header>

      <main className={`${shell} grow space-y-10 py-6 sm:space-y-14 sm:py-10`}>
        <section aria-labelledby="home-heading" className="relative isolate overflow-hidden rounded-2xl border border-indigo-100 bg-indigo-50 px-5 py-8 sm:px-10 sm:py-12">
          <div aria-hidden="true" className="pointer-events-none absolute -top-24 -right-28 -z-10 size-72 rounded-full border-32 border-indigo-100 sm:-top-40 sm:size-112" />
          <h1 id="home-heading" className="max-w-2xl text-3xl leading-tight font-extrabold tracking-tight text-indigo-950 sm:text-5xl">
            Dịch vụ chụp ảnh GradStudio
          </h1>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <a href="#services" className={primary}>Xem gói chụp</a>
            <Link to="/chat" className={secondary}>Chat với studio</Link>
          </div>
        </section>

        <CatalogSection section={services}>{(data) => <ServiceCards items={data.services} />}</CatalogSection>
        <CatalogSection section={gallery}>{(data) => <GalleryCards items={data.items} />}</CatalogSection>
        <CatalogSection section={reviews}>{(data) => <ReviewCards data={data} />}</CatalogSection>
      </main>

      <footer className="bg-slate-900 text-white">
        <div className={`${shell} flex flex-wrap items-start justify-between gap-5 py-6`}>
          <p className="text-lg font-bold">GradStudio</p>
          <div>
            <button
              type="button"
              disabled
              aria-describedby="directions-note"
              className={`${action} cursor-not-allowed border border-slate-500 bg-slate-800 text-slate-200`}
            >
              Xem đường đi
            </button>
            <p id="directions-note" className="mt-2 text-sm text-slate-300">Chưa có trang chỉ đường.</p>
          </div>
        </div>
      </footer>
    </div>
  )
}
