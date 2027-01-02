import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../../api/apiFetch.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { linksByRole } from '../../layouts/roleLinks.js';
import StudioBrand from '../../components/StudioBrand.jsx';
import StudioNavigation from '../../components/StudioNavigation.jsx';
import './home.css';

const shell = 'home-shell';
const grid = 'grid gap-4 md:grid-cols-2 lg:grid-cols-3 lg:gap-6';
const card = 'catalog-card';
const action =
  'inline-flex min-h-[44px] items-center justify-center rounded-lg px-4 py-2 text-center text-sm font-semibold';
const primary = `${action} home-primary`;
const secondary = `${action} home-secondary`;
const navLink =
  'inline-flex min-h-[44px] items-center font-semibold text-slate-700 hover:text-indigo-800';
const pending = new Map();

const services = {
  id: 'services',
  title: 'Dịch vụ & gói chụp',
  path: '/api/catalog/services',
  field: 'services',
  empty: 'Hiện chưa có gói dịch vụ nào.',
};
const gallery = {
  id: 'gallery',
  title: 'Ảnh mẫu',
  path: '/api/catalog/gallery',
  field: 'items',
  empty: 'Hiện chưa có ảnh mẫu nào.',
};
const reviews = {
  id: 'reviews',
  title: 'Đánh giá của khách hàng',
  path: '/api/catalog/reviews',
  field: 'reviews',
  empty: 'Hiện chưa có đánh giá nào.',
};

const currency = new Intl.NumberFormat('vi-VN', {
  style: 'currency',
  currency: 'VND',
});
const number = new Intl.NumberFormat('vi-VN');
const priceUnits = { per_person: 'người', per_booking: 'buổi' };

function PackageIcon({ kind }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {kind === 'time' ? (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </>
      ) : kind === 'photo' ? (
        <>
          <rect x="3" y="3" width="18" height="18" rx="3" />
          <circle cx="8" cy="8" r="1" />
          <path d="m3 17 6-6 4 4 3-3 5 5" />
        </>
      ) : (
        <path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5H4l-2 2v-10A8.5 8.5 0 0 1 10.5 3h2A8.5 8.5 0 0 1 21 11.5Z" />
      )}
    </svg>
  );
}

function Price({ amount, unit }) {
  return (
    <span>
      {currency.format(amount)}
      <span className="text-sm font-medium text-slate-600">
        {' '}
        / {priceUnits[unit]}
      </span>
    </span>
  );
}

function fetchCatalog(path) {
  // Share only in-flight requests, including React's Strict Mode effect replay.
  if (!pending.has(path)) {
    const request = apiFetch(path, { method: 'GET', auth: false }).finally(() =>
      pending.delete(path),
    );
    pending.set(path, request);
  }
  return pending.get(path);
}

function useCatalog(section) {
  const { path, field } = section;
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState({ status: 'loading' });

  useEffect(() => {
    let active = true;
    fetchCatalog(path)
      .then((data) => {
        if (!Array.isArray(data?.[field]))
          throw new Error('Invalid catalog response');
        if (active) setResult({ status: 'success', data });
      })
      .catch(() => {
        if (active) setResult({ status: 'error' });
      });

    return () => {
      active = false;
    };
  }, [attempt, field, path]);

  function retry() {
    setResult({ status: 'loading' });
    setAttempt((count) => count + 1);
  }

  return { ...result, retry };
}

function CatalogSection({ section, resource, children }) {
  const { id, title, field, empty } = section;
  const result = resource;

  return (
    <section
      id={id}
      aria-labelledby={`${id}-heading`}
      className="catalog-section scroll-mt-6 space-y-5"
    >
      <div className="section-heading">
        <div>
          <p className="eyebrow">
            {id === 'services'
              ? '01 / Chọn trải nghiệm'
              : id === 'gallery'
                ? '02 / Góc cảm hứng'
                : '03 / Lời kể sau buổi chụp'}
          </p>
          <h2 id={`${id}-heading`}>{title}</h2>
        </div>
        <p className="section-note">
          {id === 'services'
            ? 'Một dấu mốc. Một bộ ảnh của riêng bạn.'
            : id === 'gallery'
              ? 'Từ khoảnh khắc nhỏ đến kỷ niệm lớn.'
              : 'Những trải nghiệm được chia sẻ.'}
        </p>
      </div>
      {result.status === 'loading' && (
        <div
          role="status"
          className={`${card} flex min-h-28 items-center gap-3 p-5 text-slate-700`}
        >
          <span
            aria-hidden="true"
            className="size-5 shrink-0 rounded-full border-2 border-indigo-200 border-t-indigo-700 motion-safe:animate-spin"
          />
          Đang tải…
        </div>
      )}
      {result.status === 'error' && (
        <div
          className={`${card} flex flex-wrap items-center justify-between gap-3 p-5`}
        >
          <p role="alert" className="text-rose-800">
            Không thể tải dữ liệu. Vui lòng thử lại.
          </p>
          <button
            type="button"
            onClick={result.retry}
            className={`${secondary} cursor-pointer`}
          >
            Thử lại
          </button>
        </div>
      )}
      {result.status === 'success' &&
        (result.data[field].length ? (
          children(result.data)
        ) : (
          <p role="status" className={`${card} p-5 text-slate-700`}>
            {empty}
          </p>
        ))}
    </section>
  );
}

function PackageExtras({ id }) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState({ status: 'loading' });

  useEffect(() => {
    let active = true;
    fetchCatalog(`/api/catalog/packages/${encodeURIComponent(id)}`)
      .then((data) => {
        if (!Array.isArray(data?.package?.availableExtras))
          throw new Error('Invalid package response');
        if (active)
          setResult({
            status: 'success',
            extras: data.package.availableExtras,
          });
      })
      .catch(() => {
        if (active) setResult({ status: 'error' });
      });
    return () => {
      active = false;
    };
  }, [id, attempt]);

  return (
    <div className="package-extras">
      {result.status === 'loading' && (
        <p role="status">Đang tải dịch vụ thêm…</p>
      )}
      {result.status === 'error' && (
        <>
          <p role="alert">Chưa tải được dịch vụ thêm.</p>
          <button
            type="button"
            className="extras-retry"
            onClick={() => {
              setResult({ status: 'loading' });
              setAttempt((value) => value + 1);
            }}
          >
            Thử lại
          </button>
        </>
      )}
      {result.status === 'success' && (
        <p>
          {result.extras.length
            ? `Dịch vụ thêm: ${result.extras.map((extra) => extra.label).join(' · ')}`
            : 'Gói này chưa có dịch vụ thêm.'}
        </p>
      )}
    </div>
  );
}

function ServiceCards({ items }) {
  return (
    <div className={grid}>
      {items.map((service, index) => (
        <article key={service.id} className={`${card} service-card p-5 sm:p-6`}>
          <span className="service-index">
            / {String(index + 1).padStart(2, '0')}
          </span>
          <h3 className="text-xl font-bold text-slate-950">
            {service.serviceType}
          </h3>
          <p className="service-description mt-2 text-sm leading-relaxed text-slate-600">
            {service.description}
          </p>
          {service.packages.length ? (
            <ul className="mt-4 grid gap-3">
              {service.packages.map((item) => (
                <li key={item.id} className="rounded-lg bg-slate-50 p-4">
                  <h4 className="font-semibold text-slate-950">{item.name}</h4>
                  <p className="package-price">
                    <Price amount={item.price} unit={item.priceUnit} />
                  </p>
                  <dl className="package-specs">
                    <div>
                      <dt>
                        <PackageIcon kind="time" />
                        Thời lượng
                      </dt>
                      <dd>{number.format(item.durationMinutes)} phút</dd>
                    </div>
                    <div>
                      <dt>
                        <PackageIcon kind="photo" />
                        Ảnh chỉnh sửa
                      </dt>
                      <dd>{number.format(item.editedPhotoLimit)} ảnh</dd>
                    </div>
                    <div>
                      <dt>Cọc xác nhận</dt>
                      <dd>{item.depositPercent}%</dd>
                    </div>
                    <div>
                      <dt>Trang điểm</dt>
                      <dd>
                        {item.makeupIncluded
                          ? 'Đã bao gồm'
                          : 'Có thể chọn thêm'}
                      </dd>
                    </div>
                  </dl>
                  <div className="package-details">
                    <PackageExtras id={item.id} />
                    {item.includes.length > 0 && (
                      <ul className="package-includes">
                        {item.includes.map((feature) => (
                          <li key={feature}>{feature}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <Link
                    to={`/chat?${new URLSearchParams({ serviceType: service.serviceType, packageId: item.id })}`}
                    className="service-cta"
                  >
                    <span className="service-cta-label">
                      <PackageIcon kind="chat" />
                      Tư vấn gói này
                    </span>
                    <span className="sr-only">{item.name}</span>
                    <span className="service-cta-arrow" aria-hidden="true">
                      ↗
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-4 space-y-2">
              <p className="package-price">
                Từ{' '}
                <Price
                  amount={service.startingPrice}
                  unit={service.priceUnit}
                />
              </p>
              <p className="text-sm text-slate-600">{services.empty}</p>
            </div>
          )}
          {!service.packages.length && (
            <Link
              to={`/chat?${new URLSearchParams({ serviceType: service.serviceType, ...(service.packages[0] ? { packageId: service.packages[0].id } : {}) })}`}
              className="service-cta"
            >
              Tư vấn gói chụp <span aria-hidden="true">→</span>
            </Link>
          )}
        </article>
      ))}
    </div>
  );
}

function GalleryCards({ items }) {
  return (
    <div className={grid}>
      {items.map((item) => (
        <figure
          key={item.id}
          className={`${card} gallery-card overflow-hidden`}
        >
          <img
            src={item.imageUrl}
            alt={item.alt}
            className="block aspect-[8/5] w-full max-w-full bg-indigo-100 object-cover"
            loading="lazy"
          />
          <figcaption className="p-4 font-semibold text-slate-950">
            {item.title}
          </figcaption>
        </figure>
      ))}
    </div>
  );
}

function ReviewCards({ data }) {
  const [expanded, setExpanded] = useState(false);
  const visibleReviews = expanded ? data.reviews : data.reviews.slice(0, 3);

  return (
    <>
      <p className="flex flex-wrap items-center gap-x-2 text-sm text-slate-600">
        <span className="font-bold text-indigo-800">
          <span aria-hidden="true">★ </span>
          {number.format(data.averageRating)}
        </span>
        <span>({number.format(data.totalReviews)} đánh giá)</span>
      </p>
      <div id="review-list" className={grid}>
        {visibleReviews.map((review) => (
          <figure
            key={review.id}
            className={`${card} review-card flex flex-col gap-4 p-5 sm:p-6`}
          >
            <p className="text-sm font-bold text-indigo-800">
              <span aria-hidden="true">★ </span>
              {number.format(review.rating)}
            </p>
            <blockquote className="grow text-slate-800">
              {review.comment}
            </blockquote>
            <figcaption className="flex items-start gap-3">
              <span
                aria-hidden="true"
                className="grid size-10 shrink-0 place-items-center rounded-full bg-indigo-100 font-bold text-indigo-800"
              >
                {review.customerName
                  .trim()
                  .charAt(0)
                  .toLocaleUpperCase('vi-VN')}
              </span>
              <div className="min-w-0">
                <p className="font-semibold text-slate-950">
                  {review.customerName}
                </p>
                <p className="text-sm text-slate-600">{review.packageName}</p>
              </div>
            </figcaption>
          </figure>
        ))}
      </div>
      {data.reviews.length > 3 && (
        <button
          type="button"
          className={`${secondary} reviews-toggle`}
          aria-expanded={expanded}
          aria-controls="review-list"
          onClick={() => setExpanded((value) => !value)}
        >
          {expanded
            ? 'Thu gọn đánh giá'
            : `Xem thêm ${number.format(data.reviews.length - 3)} đánh giá`}
          <span aria-hidden="true">{expanded ? '−' : '+'}</span>
        </button>
      )}
    </>
  );
}

function HeroPortfolio({ items }) {
  const [selected, setSelected] = useState(null);
  const [failed, setFailed] = useState(null);
  const images = items.slice(0, 3);
  const featured = images.find((item) => item.id === selected) ?? images[0];
  return (
    <figure className="hero-art">
      <div className="art-topline">
        <span>THE GRADUATION EDIT</span>
        <span>VOL. 01</span>
      </div>
      {featured && failed !== featured.imageUrl ? (
        <img
          src={featured.imageUrl}
          alt={featured.alt}
          width="800"
          height="500"
          fetchPriority="high"
          onError={() => setFailed(featured.imageUrl)}
        />
      ) : (
        <div
          className="hero-art-placeholder"
          aria-label="Góc cảm hứng GradStudio"
        >
          ✳
        </div>
      )}
      {images.length > 1 && (
        <div
          className="hero-portfolio-controls"
          role="group"
          aria-label="Bộ ảnh chủ đạo"
        >
          {images.map((item, index) => (
            <button
              type="button"
              key={item.id}
              aria-label={'Xem ảnh chủ đạo ' + (index + 1)}
              aria-pressed={featured?.id === item.id}
              onClick={() => setSelected(item.id)}
            >
              <span aria-hidden="true">
                {String(index + 1).padStart(2, '0')}
              </span>
              <span>{item.title}</span>
            </button>
          ))}
        </div>
      )}
      <figcaption>
        <span>Một khởi đầu mới.</span>
        <span className="art-caption">{featured?.title ?? 'Góc cảm hứng'}</span>
      </figcaption>
    </figure>
  );
}

function PolicyFaq() {
  return (
    <section
      id="faq"
      className="catalog-section home-faq"
      aria-labelledby="faq-heading"
    >
      <div className="section-heading">
        <div>
          <p className="eyebrow">TRƯỚC BUỔI HẸN</p>
          <h2 id="faq-heading">Một vài điều bạn muốn biết</h2>
        </div>
        <p className="section-note">
          Từ khoản cọc đầu tiên đến lúc nhận bộ ảnh.
        </p>
      </div>
      <details>
        <summary>Cần cọc bao nhiêu để xác nhận lịch?</summary>
        <p>
          Cọc 30% sau khi bạn đồng ý lịch đề xuất và studio tạo lịch đặt. Studio
          xác minh thanh toán và kiểm tra lại khung giờ trước khi xác nhận. Nếu
          khung giờ không còn trống, khoản cọc được ghi nhận để studio trao đổi
          lịch mới với bạn.
        </p>
      </details>
      <details>
        <summary>Mình có thể đổi lịch chụp không?</summary>
        <p>
          Liên hệ studio qua hội thoại để kiểm tra khung giờ còn trống. Studio
          chỉ đổi lịch khi công việc chụp chưa bắt đầu, chưa hoàn thành và không
          có giao dịch thanh toán đang chờ còn hạn. Lịch đã hủy hoặc hoàn thành
          không thể đổi.
        </p>
      </details>
      <details>
        <summary>Khi nào mình được chọn và nhận ảnh?</summary>
        <p>
          Sau khi studio xác nhận chụp xong và đăng ảnh xem trước, bạn chọn và
          lưu từ 1 ảnh đến giới hạn của gói. Khi đủ điều kiện, thanh toán 70%
          còn lại. Studio giao link sau khi chỉnh ảnh hoàn tất và đã thanh toán
          đủ; bạn mở thư viện, bấm Nhận ảnh để xác nhận và mở file ảnh.
        </p>
      </details>
      <Link to="/chat" className={secondary}>
        Trao đổi thêm với studio →
      </Link>
    </section>
  );
}

export default function HomePage() {
  const { user, loading, logout } = useAuth();
  const accountLinks = linksByRole[user?.role.toLowerCase()] ?? [];
  const serviceResource = useCatalog(services);
  const galleryResource = useCatalog(gallery);
  const reviewResource = useCatalog(reviews);
  const home = useRef(null);

  useEffect(() => {
    if (
      !('IntersectionObserver' in window) ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('motion-revealed');
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.08 },
    );
    const sections = home.current.querySelectorAll('.catalog-section');
    sections.forEach((section) => observer.observe(section));
    return () => {
      observer.disconnect();
      sections.forEach((section) =>
        section.classList.remove('motion-revealed'),
      );
    };
  }, []);

  return (
    <div
      ref={home}
      className="catalog-home flex min-h-svh flex-col bg-slate-50 text-left leading-normal text-slate-900"
    >
      <header className="home-header">
        <div
          className={`${shell} flex flex-wrap items-center justify-between gap-x-6 py-2 sm:py-4`}
        >
          <StudioBrand />
          <StudioNavigation>
            <nav
              aria-label="Điều hướng chính"
              className="flex flex-wrap items-center gap-x-4 text-sm sm:gap-x-6"
            >
              <a href="#services" className={navLink}>
                Dịch vụ
              </a>
              <a href="#gallery" className={navLink}>
                Ảnh mẫu
              </a>
              <a href="#reviews" className={navLink}>
                Đánh giá
              </a>
              <a href="#faq" className={navLink}>
                Hỏi đáp
              </a>
              {accountLinks.map(([path, label]) => (
                <Link key={path} to={path} className={navLink}>
                  {label}
                </Link>
              ))}
              {user && (
                <div className="flex flex-wrap items-center gap-x-3">
                  <span className="font-medium text-slate-600">
                    {user.name}
                  </span>
                  <button
                    type="button"
                    onClick={logout}
                    className={`${secondary} cursor-pointer`}
                  >
                    Đăng xuất
                  </button>
                </div>
              )}
              {!loading && !user && (
                <Link to="/login" className={navLink}>
                  Đăng nhập
                </Link>
              )}
            </nav>
          </StudioNavigation>
        </div>
      </header>

      <main className={`${shell} home-main grow`}>
        <section aria-labelledby="home-heading" className="home-hero">
          <div className="hero-copy">
            <p className="eyebrow">
              <span aria-hidden="true" className="small-star">
                ✳
              </span>{' '}
              GradStudio / Lưu giữ thanh xuân
            </p>
            <h1 id="home-heading">
              Một chặng đường.
              <br />
              Ngàn điều <em>đáng nhớ.</em>
            </h1>
            <p className="hero-description">
              Chụp ảnh tốt nghiệp, kỷ yếu và chân dung. Cùng bạn kể lại câu
              chuyện của mình qua những khung hình tự nhiên.
            </p>
            <div className="hero-actions">
              <a href="#services" className={primary}>
                Khám phá gói chụp <span aria-hidden="true">↗</span>
              </a>
              <Link to="/chat" className={secondary}>
                Trò chuyện với studio <span aria-hidden="true">→</span>
              </Link>
            </div>
            <p className="hero-footnote">
              Tốt nghiệp cá nhân <span>·</span> Kỷ yếu lớp <span>·</span> Chân
              dung / CV
            </p>
          </div>
          <HeroPortfolio items={galleryResource.data?.items ?? []} />
        </section>

        <CatalogSection section={services} resource={serviceResource}>
          {(data) => <ServiceCards items={data.services} />}
        </CatalogSection>
        <section className="catalog-section" aria-labelledby="process-heading">
          <div className="section-heading">
            <h2 id="process-heading">Từ buổi hẹn đến bộ ảnh của bạn</h2>
          </div>
          <ol className="grid list-decimal gap-4 ps-5 sm:grid-cols-2 lg:grid-cols-3">
            <li>
              <strong>Tư vấn & chốt lịch</strong>
              <p>Chọn gói, gửi yêu cầu và đồng ý với lịch studio đề xuất.</p>
            </li>
            <li>
              <strong>Cọc & chụp ảnh</strong>
              <p>
                Thanh toán cọc 30% để xác nhận lịch, rồi đến buổi chụp đã hẹn.
              </p>
            </li>
            <li>
              <strong>Chọn & nhận ảnh</strong>
              <p>
                Lưu ảnh đã chọn, thanh toán 70% còn lại và nhận ảnh sau khi
                studio hoàn tất chỉnh sửa.
              </p>
            </li>
          </ol>
        </section>
        <CatalogSection section={gallery} resource={galleryResource}>
          {(data) => <GalleryCards items={data.items} />}
        </CatalogSection>
        <CatalogSection section={reviews} resource={reviewResource}>
          {(data) => <ReviewCards data={data} />}
        </CatalogSection>
        <PolicyFaq />
      </main>

      <footer className="home-footer">
        <div className={`${shell} py-6`}>
          <p className="footer-brand">
            GradStudio<span aria-hidden="true">✳</span>
          </p>
          <p>Lưu giữ hôm nay, để mai còn nhớ.</p>
          <a href="#services">Khám phá dịch vụ ↗</a>
        </div>
      </footer>
    </div>
  );
}
