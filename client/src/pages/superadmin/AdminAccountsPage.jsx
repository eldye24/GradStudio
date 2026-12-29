import { useRef, useState } from 'react';
import { apiFetch } from '../../api/apiFetch.js';
import { useApiResource } from '../../api/useApiResource.js';
import {
  chatButton,
  chatPrimaryButton,
  chatDangerButton,
} from '../../chat/ChatHistory.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { BookingResourceState } from '../admin/AdminBookingUi.jsx';
import AdminChatField, { FormError } from '../admin/AdminChatField.jsx';
import { formError, heading, panel } from '../admin/adminChatData.js';

const accountsPath = '/api/admin/accounts';
const emptyAccount = { fullName: '', email: '', password: '' };
const errorFields = {
  fullName: 'fullName',
  email: 'email',
  password: 'password',
};

function AccountsSession() {
  const { token } = useAuth();
  const resource = useApiResource(accountsPath);
  const [createdAccounts, setCreatedAccounts] = useState([]);
  const [draft, setDraft] = useState(emptyAccount);
  const [errors, setErrors] = useState({});
  const [failure, setFailure] = useState('');
  const [success, setSuccess] = useState('');
  const [pending, setPending] = useState(false);
  const submitting = useRef(false);

  const accountsById = new Map(
    createdAccounts.map((account) => [account.id, account]),
  );
  for (const account of resource.data?.accounts ?? [])
    if (!accountsById.has(account.id)) accountsById.set(account.id, account);
  const accounts = [...accountsById.values()];

  function changeField(event) {
    const { name, value } = event.target;
    setDraft((previous) => ({ ...previous, [name]: value }));
    setErrors((previous) => ({ ...previous, [name]: undefined }));
    setFailure('');
    setSuccess('');
  }

  async function createAccount(event) {
    event.preventDefault();
    if (submitting.current) return;

    const fullName = draft.fullName.trim();
    const email = draft.email.trim();
    const { password } = draft;
    const validation = {};
    if (fullName.length < 2 || fullName.length > 80)
      validation.fullName = 'Họ và tên phải có từ 2 đến 80 ký tự.';
    if (
      email.length > 120 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      event.currentTarget.elements.namedItem('email').validity.typeMismatch
    ) {
      validation.email = 'Nhập địa chỉ email hợp lệ, tối đa 120 ký tự.';
    }
    if (password.length < 6 || new TextEncoder().encode(password).length > 72) {
      validation.password =
        'Mật khẩu phải có ít nhất 6 ký tự và tối đa 72 byte UTF-8.';
    }

    setErrors(validation);
    setFailure('');
    setSuccess('');
    if (Object.keys(validation).length) return;

    submitting.current = true;
    setPending(true);
    try {
      const { account } = await apiFetch(accountsPath, {
        method: 'POST',
        token,
        body: { fullName, email, password },
      });
      setCreatedAccounts((previous) => [account, ...previous]);
      setDraft(emptyAccount);
      setSuccess(`Đã tạo tài khoản cho ${account.fullName}.`);
    } catch (error) {
      const result = formError(error, errorFields);
      setErrors(result.errors);
      setFailure(result.failure);
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  async function toggleAccount(account) {
    if (submitting.current) return;
    submitting.current = true;
    setPending(true);
    setFailure('');
    setSuccess('');
    try {
      const { account: updated } = await apiFetch(
        `${accountsPath}/${encodeURIComponent(account.id)}/status`,
        {
          method: 'PATCH',
          token,
          body: { active: !account.active },
        },
      );
      setCreatedAccounts((previous) => [
        updated,
        ...previous.filter((a) => a.id !== updated.id),
      ]);
      setSuccess(
        `Đã ${updated.active ? 'mở khóa' : 'khóa'} ${updated.fullName}.`,
      );
    } catch (error) {
      setFailure(error.message);
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  return (
    <section className="customer-chat mx-auto max-w-5xl space-y-5 px-4 py-6 text-left text-slate-950 [color-scheme:light] sm:px-6">
      <h1 className="m-0 text-2xl font-bold">Quản lý tài khoản Admin</h1>
      <div className="grid items-start gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <form
          noValidate
          onSubmit={createAccount}
          aria-busy={pending}
          className={`${panel} space-y-3 p-4 sm:p-5`}
        >
          <h2 className={heading}>Tạo tài khoản Admin</h2>
          <fieldset
            disabled={pending}
            className="m-0 min-w-0 space-y-3 border-0 p-0"
          >
            <AdminChatField
              name="fullName"
              label="Họ và tên"
              value={draft.fullName}
              onChange={changeField}
              error={errors.fullName}
              required
              minLength={2}
              maxLength={80}
              autoComplete="section-new-admin name"
            />
            <AdminChatField
              name="email"
              label="Email"
              type="email"
              value={draft.email}
              onChange={changeField}
              error={errors.email}
              required
              maxLength={120}
              autoComplete="section-new-admin email"
            />
            <AdminChatField
              name="password"
              label="Mật khẩu"
              type="password"
              value={draft.password}
              onChange={changeField}
              error={errors.password}
              required
              minLength={6}
              autoComplete="new-password"
            />
            <button
              type="submit"
              disabled={pending}
              className={chatPrimaryButton}
            >
              {pending ? 'Đang tạo…' : 'Tạo tài khoản'}
            </button>
          </fieldset>
          <FormError>{failure}</FormError>
          {success && (
            <p role="status" className="text-sm font-semibold text-emerald-800">
              {success}
            </p>
          )}
        </form>

        <section
          className={`${panel} space-y-3 p-4 sm:p-5`}
          aria-labelledby="admin-accounts-list"
        >
          <h2 id="admin-accounts-list" className={heading}>
            Danh sách tài khoản Admin
          </h2>
          <BookingResourceState
            resource={resource}
            label="danh sách tài khoản Admin"
          />
          {accounts.length > 0 && (
            <ul className="m-0 list-none space-y-3 p-0">
              {accounts.map(({ id, fullName, email, active }) => (
                <li
                  key={id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2"
                >
                  <div className="min-w-0">
                    <p className="font-semibold">{fullName}</p>
                    <p className="text-sm text-slate-600">{email}</p>
                  </div>
                  <span
                    className={`rounded-full px-2 py-1 text-xs font-semibold ${active ? 'bg-emerald-100 text-emerald-900' : 'bg-slate-200 text-slate-700'}`}
                  >
                    {active ? 'Đang hoạt động' : 'Đã khóa'}
                  </span>
                  <button
                    type="button"
                    className={active ? chatDangerButton : chatButton}
                    disabled={pending}
                    onClick={() => toggleAccount({ id, active, fullName })}
                  >
                    {active ? 'Khóa' : 'Mở khóa'}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {!resource.loading && !resource.error && accounts.length === 0 && (
            <p>
              Hiện chỉ có tài khoản Superadmin. Chưa có tài khoản Admin nào.
            </p>
          )}
        </section>
      </div>
    </section>
  );
}

export default function AdminAccountsPage() {
  const { token } = useAuth();
  return <AccountsSession key={token} />;
}
