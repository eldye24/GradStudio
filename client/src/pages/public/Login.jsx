import { useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ApiError } from '../../api/apiFetch.js'
import { useAuth } from '../../context/AuthContext.jsx'

const homeByRole = new Map([
  ['customer', '/my-bookings'],
  ['admin', '/admin/bookings'],
  ['staff', '/staff/jobs'],
  ['superadmin', '/admin/accounts'],
])

function validate(email, password) {
  const errors = {}

  if (!email) {
    errors.email = 'Nhập email của bạn.'
  } else if (email.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = 'Nhập địa chỉ email hợp lệ, tối đa 120 ký tự.'
  }

  if (!password) {
    errors.password = 'Nhập mật khẩu của bạn.'
  } else if (password.length < 6 || password.length > 72) {
    errors.password = 'Mật khẩu phải có từ 6 đến 72 ký tự.'
  }

  return errors
}

export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const requestPending = useRef(false)

  async function handleSubmit(event) {
    event.preventDefault()
    if (requestPending.current) return

    const trimmedEmail = email.trim()
    const errors = validate(trimmedEmail, password)
    setFieldErrors(errors)
    setError('')
    if (Object.keys(errors).length) return

    requestPending.current = true
    setIsSubmitting(true)
    try {
      const user = await login(trimmedEmail, password)
      const destination = location.state?.from ?? homeByRole.get(user.role?.toLowerCase()) ?? '/'
      navigate(destination, { replace: true })
    } catch (loginError) {
      setError(loginError instanceof Error ? loginError.message : 'Không thể đăng nhập. Vui lòng thử lại.')
      if (loginError instanceof ApiError && loginError.status === 400) {
        const errors = {}
        for (const { field, message } of loginError.details) {
          if ((field === 'email' || field === 'password') && !errors[field]) {
            errors[field] = message
          }
        }
        setFieldErrors(errors)
      }
    } finally {
      requestPending.current = false
      setIsSubmitting(false)
    }
  }

  return (
    <main className="mx-auto box-border w-full max-w-md px-4 py-[clamp(1rem,5vw,3rem)]">
      <h1>/login — public</h1>
      <form className="grid gap-4 text-left" onSubmit={handleSubmit} noValidate>
        {error && <p className="wrap-anywhere text-[color:light-dark(#a22333,#ffa1ac)]" role="alert">{error}</p>}
        <div className="grid gap-1.5">
          <label className="font-semibold text-(color:--text-h)" htmlFor="login-email">Email</label>
          <input
            className="box-border min-h-[44px] w-full rounded-md border border-solid border-(--text) px-3 py-2 [font:inherit]"
            id="login-email"
            name="email"
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            aria-invalid={fieldErrors.email ? true : undefined}
            aria-describedby={fieldErrors.email ? 'login-email-error' : undefined}
          />
          {fieldErrors.email && <p id="login-email-error" className="wrap-anywhere text-[color:light-dark(#a22333,#ffa1ac)]" role="alert">{fieldErrors.email}</p>}
        </div>
        <div className="grid gap-1.5">
          <label className="font-semibold text-(color:--text-h)" htmlFor="login-password">Mật khẩu</label>
          <input
            className="box-border min-h-[44px] w-full rounded-md border border-solid border-(--text) px-3 py-2 [font:inherit]"
            id="login-password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            aria-invalid={fieldErrors.password ? true : undefined}
            aria-describedby={fieldErrors.password ? 'login-password-error' : undefined}
          />
          {fieldErrors.password && <p id="login-password-error" className="wrap-anywhere text-[color:light-dark(#a22333,#ffa1ac)]" role="alert">{fieldErrors.password}</p>}
        </div>
        <button className="box-border min-h-[44px] w-full cursor-pointer rounded-md border border-solid border-(--accent) bg-(--accent-bg) px-3 py-2 font-semibold text-(color:--text-h) [font-family:inherit] [font-size:inherit] [line-height:inherit] disabled:cursor-wait disabled:opacity-65" type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Đang đăng nhập…' : 'Đăng nhập'}
        </button>
      </form>
    </main>
  )
}
