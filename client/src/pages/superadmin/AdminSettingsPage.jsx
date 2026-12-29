import { useRef, useState } from 'react';
import { apiFetch } from '../../api/apiFetch.js';
import { useApiResource } from '../../api/useApiResource.js';
import { chatPrimaryButton } from '../../chat/ChatHistory.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { BookingResourceState } from '../admin/AdminBookingUi.jsx';
import AdminChatField, { FormError } from '../admin/AdminChatField.jsx';
import { formError, heading, panel } from '../admin/adminChatData.js';

const settingsPath = '/api/admin/settings';
const hourGroups = [
  { name: 'weekdayHours', label: 'Ngày thường (Thứ 2 – Thứ 6)' },
  { name: 'weekendHours', label: 'Cuối tuần (Thứ 7 – Chủ nhật)' },
];
const timeFormat = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const errorFields = {
  weekdayHours: 'weekdayHours',
  'weekdayHours.openTime': 'weekdayHours.openTime',
  'weekdayHours.closeTime': 'weekdayHours.closeTime',
  weekendHours: 'weekendHours',
  'weekendHours.openTime': 'weekendHours.openTime',
  'weekendHours.closeTime': 'weekendHours.closeTime',
  reminderHoursBefore: 'reminderHoursBefore',
};

function settingsDraft(settings) {
  return {
    'weekdayHours.openTime': settings?.weekdayHours?.openTime ?? '',
    'weekdayHours.closeTime': settings?.weekdayHours?.closeTime ?? '',
    'weekendHours.openTime': settings?.weekendHours?.openTime ?? '',
    'weekendHours.closeTime': settings?.weekendHours?.closeTime ?? '',
    reminderHoursBefore: String(settings?.reminderHoursBefore ?? ''),
  };
}

function SettingsForm({ initialSettings, token }) {
  const [draft, setDraft] = useState(() => settingsDraft(initialSettings));
  const [empty, setEmpty] = useState(!initialSettings);
  const [errors, setErrors] = useState({});
  const [failure, setFailure] = useState('');
  const [success, setSuccess] = useState(false);
  const [pending, setPending] = useState(false);
  const submitting = useRef(false);

  function changeField(event) {
    const { name, value } = event.target;
    setDraft((previous) => ({ ...previous, [name]: value }));
    setErrors((previous) => {
      const group = name.split('.')[0];
      const next = { ...previous, [name]: undefined, [group]: undefined };
      if (name.endsWith('.openTime')) next[`${group}.closeTime`] = undefined;
      return next;
    });
    setFailure('');
    setSuccess(false);
  }

  async function saveSettings(event) {
    event.preventDefault();
    if (submitting.current) return;

    const validation = {};
    const reminderHoursBefore = Number(draft.reminderHoursBefore);
    const body = { reminderHoursBefore };
    for (const { name } of hourGroups) {
      const openField = `${name}.openTime`;
      const closeField = `${name}.closeTime`;
      const openTime = draft[openField];
      const closeTime = draft[closeField];
      if (!timeFormat.test(openTime))
        validation[openField] = 'Nhập giờ mở cửa hợp lệ.';
      if (!timeFormat.test(closeTime))
        validation[closeField] = 'Nhập giờ đóng cửa hợp lệ.';
      else if (!validation[openField] && closeTime <= openTime) {
        validation[closeField] = 'Giờ đóng cửa phải sau giờ mở cửa.';
      }
      body[name] = { openTime, closeTime };
    }
    if (
      !Number.isInteger(reminderHoursBefore) ||
      reminderHoursBefore < 1 ||
      reminderHoursBefore > 168
    ) {
      validation.reminderHoursBefore = 'Nhập số nguyên từ 1 đến 168 giờ.';
    }

    setErrors(validation);
    setFailure('');
    setSuccess(false);
    if (Object.keys(validation).length) return;

    submitting.current = true;
    setPending(true);
    try {
      const { settings } = await apiFetch(settingsPath, {
        method: 'PUT',
        token,
        body,
      });
      setDraft(settingsDraft(settings));
      setEmpty(false);
      setSuccess(true);
    } catch (error) {
      const result = formError(error, errorFields);
      setErrors(result.errors);
      setFailure(result.failure);
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  return (
    <form
      noValidate
      onSubmit={saveSettings}
      aria-busy={pending}
      className="space-y-5"
    >
      {empty && <p>Chưa có cài đặt hệ thống.</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        {hourGroups.map(({ name, label }) => (
          <fieldset
            key={name}
            disabled={pending}
            className="m-0 min-w-0 space-y-2 rounded-lg border border-solid border-slate-200 px-3 pb-3"
          >
            <legend className="px-1 text-sm font-semibold">{label}</legend>
            <AdminChatField
              name={`${name}.openTime`}
              label="Giờ mở cửa"
              type="time"
              required
              value={draft[`${name}.openTime`]}
              error={errors[`${name}.openTime`]}
              onChange={changeField}
            />
            <AdminChatField
              name={`${name}.closeTime`}
              label="Giờ đóng cửa"
              type="time"
              required
              value={draft[`${name}.closeTime`]}
              error={errors[`${name}.closeTime`]}
              onChange={changeField}
            />
            <FormError>{errors[name]}</FormError>
          </fieldset>
        ))}
      </div>
      <div className="sm:max-w-sm">
        <AdminChatField
          name="reminderHoursBefore"
          label="Gửi nhắc lịch trước buổi chụp (giờ)"
          type="number"
          required
          min={1}
          max={168}
          step={1}
          disabled={pending}
          value={draft.reminderHoursBefore}
          error={errors.reminderHoursBefore}
          onChange={changeField}
        />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className={chatPrimaryButton}>
          {pending ? 'Đang lưu…' : 'Lưu cài đặt'}
        </button>
        {success && (
          <p role="status" className="text-sm font-semibold text-emerald-800">
            Đã lưu cài đặt hệ thống.
          </p>
        )}
      </div>
      <FormError>{failure}</FormError>
    </form>
  );
}

export default function AdminSettingsPage() {
  const { token } = useAuth();
  const resource = useApiResource(settingsPath);

  return (
    <section className="customer-chat settings-page mx-auto max-w-3xl space-y-5 px-4 py-6 text-left text-slate-950 [color-scheme:light] sm:px-6">
      <h1 className="m-0 text-2xl font-bold">Cài đặt hệ thống</h1>
      <div className={`${panel} space-y-4 p-4 sm:p-5`}>
        <h2 className={heading}>Giờ mở cửa và nhắc lịch</h2>
        <BookingResourceState resource={resource} label="cài đặt hệ thống" />
        {!resource.loading && !resource.error && (
          <SettingsForm
            key={token}
            initialSettings={resource.data?.settings}
            token={token}
          />
        )}
      </div>
    </section>
  );
}
