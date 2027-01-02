import { useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ApiError } from '../../api/apiFetch.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { canAccessProtectedPath } from '../../protectedRoutes.js';
import StudioBrand from '../../components/StudioBrand.jsx';

const homeByRole = new Map([
  ['customer', '/my-bookings'],
  ['admin', '/admin/bookings'],
  ['staff', '/staff/jobs'],
  ['superadmin', '/admin/accounts'],
]);

const loginInput =
  'box-border min-h-[48px] w-full rounded-xl border border-solid border-slate-300 bg-white px-3 py-2 text-base text-slate-950 [font-family:inherit] aria-invalid:border-rose-600';
const errorText = 'wrap-anywhere text-sm text-rose-800';

function validate(email, password) {
  const errors = {};

  if (!email) {
    errors.email = 'Nhập email của bạn.';
  } else if (email.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = 'Nhập địa chỉ email hợp lệ, tối đa 120 ký tự.';
  }

  if (!password) {
    errors.password = 'Nhập mật khẩu của bạn.';
  } else if (password.length < 6 || password.length > 72) {
    errors.password = 'Mật khẩu phải có từ 6 đến 72 ký tự.';
  }

  return errors;
}

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const requestPending = useRef(false);

  async function handleSubmit(event) {
    event.preventDefault();
    if (requestPending.current) return;

    const trimmedEmail = email.trim();
    const errors = validate(trimmedEmail, password);
    setFieldErrors(errors);
    setError('');
    if (Object.keys(errors).length) return;

    requestPending.current = true;
    setIsSubmitting(true);
    try {
      const user = await login(trimmedEmail, password);
      const role = user.role?.toLowerCase();
      const requestedLocation = location.state?.from;
      const destination = canAccessProtectedPath(
        requestedLocation?.pathname,
        role,
      )
        ? requestedLocation
        : (homeByRole.get(role) ?? '/');
      navigate(destination, { replace: true });
    } catch (loginError) {
      setError(
        loginError instanceof Error
          ? loginError.message
          : 'Không thể đăng nhập. Vui lòng thử lại.',
      );
      if (loginError instanceof ApiError && loginError.status === 400) {
        const errors = {};
        for (const { field, message } of loginError.details) {
          if ((field === 'email' || field === 'password') && !errors[field]) {
            errors[field] = message;
          }
        }
        setFieldErrors(errors);
      }
    } finally {
      requestPending.current = false;
      setIsSubmitting(false);
    }
  }

  return (
    <div className="login-page flex min-h-svh flex-col bg-slate-50 text-left text-slate-900 [color-scheme:light]">
      <header className="border-0 border-b border-solid border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-4 px-4 py-2.5 sm:px-6 lg:px-8">
          <StudioBrand />
          <nav aria-label="Điều hướng chính">
            <Link
              to="/"
              className="inline-flex min-h-[44px] items-center rounded-lg px-2 text-sm font-semibold text-indigo-800 no-underline hover:bg-indigo-50"
            >
              Về trang chủ
            </Link>
          </nav>
        </div>
      </header>
      <main className="login-main">
        <aside className="login-intro">
          <p className="studio-eyebrow">GradStudio / Không gian của bạn</p>
          <p className="login-title">
            Chào bạn, <br />
            mình lại <em>gặp nhau.</em>
          </p>
          <p>
            Theo dõi lịch chụp, trò chuyện với studio và lưu giữ những khung
            hình bạn yêu thích.
          </p>
          <span className="login-flower" aria-hidden="true">
            ✳
          </span>
          <p className="login-caption">Một chặng đường. Ngàn điều đáng nhớ.</p>
        </aside>
        <section
          className="box-border w-full max-w-md rounded-2xl border border-solid border-slate-200 bg-white p-5 shadow-sm sm:p-8"
          aria-labelledby="login-heading"
        >
          <p className="studio-eyebrow">Chào mừng trở lại</p>
          <h1
            id="login-heading"
            className="mt-0 mb-2 text-3xl leading-tight font-bold tracking-tight text-slate-950"
          >
            Đăng nhập
          </h1>
          <p className="text-sm text-slate-600">
            Sử dụng tài khoản GradStudio của bạn.
          </p>
          <p role="status">{location.state?.message}</p>
          <form className="mt-6 grid gap-4" onSubmit={handleSubmit} noValidate>
            {error && (
              <p
                className={`${errorText} rounded-lg border border-solid border-rose-200 bg-rose-50 p-3`}
                role="alert"
              >
                {error}
              </p>
            )}
            <div className="grid gap-1.5">
              <label className="text-sm font-semibold" htmlFor="login-email">
                Email
              </label>
              <input
                className={loginInput}
                id="login-email"
                name="email"
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                aria-invalid={fieldErrors.email ? true : undefined}
                aria-describedby={
                  fieldErrors.email ? 'login-email-error' : undefined
                }
              />
              {fieldErrors.email && (
                <p id="login-email-error" className={errorText} role="alert">
                  {fieldErrors.email}
                </p>
              )}
            </div>
            <div className="grid gap-1.5">
              <label className="text-sm font-semibold" htmlFor="login-password">
                Mật khẩu
              </label>
              <div className="password-control">
                <input
                  className={loginInput}
                  id="login-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  aria-invalid={fieldErrors.password ? true : undefined}
                  aria-describedby={
                    fieldErrors.password ? 'login-password-error' : undefined
                  }
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  aria-controls="login-password"
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((value) => !value)}
                >
                  {showPassword ? 'Ẩn' : 'Hiện'}
                </button>
              </div>
              {fieldErrors.password && (
                <p id="login-password-error" className={errorText} role="alert">
                  {fieldErrors.password}
                </p>
              )}
            </div>
            <button
              className="min-h-[48px] w-full cursor-pointer rounded-xl border-0 bg-indigo-700 px-3 py-2 text-base font-semibold text-white [font-family:inherit] enabled:hover:bg-indigo-800 disabled:cursor-wait disabled:opacity-65"
              type="submit"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Đang đăng nhập…' : 'Đăng nhập'}
            </button>
          </form>
        </section>
      </main>
    </div>
  );
}
