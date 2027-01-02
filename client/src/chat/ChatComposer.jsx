import { useEffect, useState } from 'react';
import { loadChatData } from './chatRequests.js';

const emptyDraft = {
  content: '',
  serviceType: '',
  packageId: '',
  preferredDate: '',
  preferredStartTime: '',
  soLuongNguoi: '',
  extras: [],
};
const extras = [
  ['makeup', 'Trang điểm'],
  ['costume', 'Thuê trang phục'],
];
const input =
  'box-border min-h-[44px] w-full min-w-0 rounded-lg border border-solid border-slate-300 bg-white px-3 py-2 text-base text-slate-950';

function validate(draft, booking, selectedPackage) {
  const errors = {};
  const content = draft.content.trim();
  if (!content || content.length > 1000)
    errors.content = 'Nhập nội dung từ 1 đến 1000 ký tự.';
  if (!booking) return errors;

  if (!draft.serviceType || draft.serviceType.length > 80)
    errors.serviceType = 'Chọn loại chụp hợp lệ.';
  if (!selectedPackage || selectedPackage.serviceType !== draft.serviceType)
    errors.packageId = 'Chọn gói phù hợp với loại chụp.';
  const date = new Date(`${draft.preferredDate}T00:00:00Z`);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(draft.preferredDate) ||
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== draft.preferredDate ||
    draft.preferredDate.startsWith('0000')
  ) {
    errors.preferredDate = 'Chọn ngày hợp lệ theo định dạng YYYY-MM-DD.';
  }
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(draft.preferredStartTime)) {
    errors.preferredStartTime =
      'Chọn giờ hợp lệ theo định dạng HH:mm (24 giờ).';
  }
  if (
    draft.serviceType === 'Kỷ yếu lớp' &&
    (!/^\d+$/.test(draft.soLuongNguoi) ||
      Number(draft.soLuongNguoi) < 1 ||
      Number(draft.soLuongNguoi) > 1000)
  ) {
    errors.soLuongNguoi = 'Nhập số nguyên từ 1 đến 1000.';
  }
  return errors;
}

function FieldError({ name, message }) {
  return (
    message && (
      <p
        id={`chat-${name}-error`}
        role="alert"
        className="text-sm text-rose-800"
      >
        {message}
      </p>
    )
  );
}

export default function ChatComposer({
  send,
  busy,
  unavailable,
  allowInquiry = true,
  initialInquiry = null,
}) {
  const [booking, setBooking] = useState(Boolean(initialInquiry));
  const [draft, setDraft] = useState(() => ({
    ...emptyDraft,
    ...initialInquiry,
  }));
  const [errors, setErrors] = useState({});
  const [failure, setFailure] = useState('');
  const [catalog, setCatalog] = useState({ status: 'loading', services: [] });

  useEffect(() => {
    if (!booking || catalog.status !== 'loading') return;
    let active = true;
    loadChatData('/api/catalog/services')
      .then((data) => {
        if (!Array.isArray(data?.services))
          throw new Error('Invalid catalog response');
        if (active) setCatalog({ status: 'ready', services: data.services });
      })
      .catch(() => {
        if (active) setCatalog({ status: 'error', services: [] });
      });
    return () => {
      active = false;
    };
  }, [booking, catalog]);

  const packages =
    catalog.services.find((item) => item.serviceType === draft.serviceType)
      ?.packages ?? [];
  const selectedPackage = packages.find((item) => item.id === draft.packageId);

  function update(name, value) {
    setDraft((previous) => ({
      ...previous,
      [name]: value,
      ...(name === 'serviceType' ? { packageId: '', soLuongNguoi: '' } : {}),
    }));
    setErrors((previous) => ({
      ...previous,
      [name]: undefined,
      ...(name === 'serviceType'
        ? { packageId: undefined, soLuongNguoi: undefined }
        : {}),
    }));
  }

  function fieldProps(name) {
    return {
      id: `chat-${name}`,
      name,
      className: input,
      value: draft[name],
      onChange: (event) => update(name, event.target.value),
      'aria-invalid': Boolean(errors[name]),
      'aria-describedby': errors[name] ? `chat-${name}-error` : undefined,
    };
  }

  function changeMode(next) {
    setBooking(next);
    setErrors({});
    setFailure('');
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (busy || unavailable) return;
    const nextErrors = validate(draft, booking, selectedPackage);
    setErrors(nextErrors);
    setFailure('');
    if (Object.keys(nextErrors).length) return;

    const content = draft.content.trim();
    const inquiry = booking
      ? {
          packageId: draft.packageId,
          serviceType: draft.serviceType,
          preferredDate: draft.preferredDate,
          preferredStartTime: draft.preferredStartTime,
          extras: draft.extras,
          ...(draft.serviceType === 'Kỷ yếu lớp'
            ? { soLuongNguoi: Number(draft.soLuongNguoi) }
            : {}),
        }
      : null;
    try {
      const sent = await send(content, inquiry);
      if (sent)
        setDraft(
          booking ? emptyDraft : (previous) => ({ ...previous, content: '' }),
        );
    } catch (error) {
      const fieldErrors = {};
      if (error.status === 400) {
        const fields = booking ? Object.keys(emptyDraft) : ['content'];
        for (const detail of error.details) {
          const field =
            detail.field === 'initialMessage' ? 'content' : detail.field;
          if (fields.includes(field) && !fieldErrors[field])
            fieldErrors[field] = detail.message;
        }
      }
      setErrors(fieldErrors);
      if (!Object.keys(fieldErrors).length) {
        setFailure(
          error.status ? error.message : 'Không thể gửi. Vui lòng thử lại.',
        );
      }
    }
  }

  const action =
    'min-h-[44px] cursor-pointer rounded-lg border border-solid border-indigo-200 px-3 py-2 text-sm font-semibold disabled:cursor-default disabled:opacity-60';

  return (
    <section
      aria-labelledby="chat-composer-heading"
      className="space-y-3 border-0 border-t border-solid border-slate-200 p-4 sm:p-5"
    >
      <h2
        id="chat-composer-heading"
        className="m-0 text-lg font-semibold text-slate-950"
      >
        Soạn tin
      </h2>
      {allowInquiry && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            aria-pressed={!booking}
            disabled={busy}
            onClick={() => changeMode(false)}
            className={`${action} ${!booking ? 'bg-indigo-100 text-indigo-950' : 'bg-white text-indigo-800'}`}
          >
            Tin nhắn
          </button>
          <button
            type="button"
            aria-pressed={booking}
            disabled={busy}
            onClick={() => changeMode(true)}
            className={`${action} ${booking ? 'bg-indigo-100 text-indigo-950' : 'bg-white text-indigo-800'}`}
          >
            Yêu cầu đặt lịch
          </button>
        </div>
      )}
      {booking && (
        <p className="text-sm text-slate-600">
          Chọn ngày theo lịch trên thiết bị. Giờ hẹn là giờ Việt Nam (UTC+7);
          08:00 PM tương ứng 20:00. Studio sẽ tư vấn và xác nhận lịch với bạn.
        </p>
      )}
      <form noValidate onSubmit={handleSubmit}>
        <fieldset
          disabled={busy}
          className="m-0 min-w-0 space-y-4 border-0 p-0"
        >
          <legend className="sr-only">
            {booking ? 'Thông tin yêu cầu đặt lịch' : 'Thông tin tin nhắn'}
          </legend>
          {booking && (
            <>
              {catalog.status === 'loading' && (
                <p role="status">Đang tải gói chụp…</p>
              )}
              {catalog.status === 'error' && (
                <div className="flex flex-wrap items-center gap-2">
                  <p role="alert" className="text-rose-800">
                    Không thể tải gói chụp.
                  </p>
                  <button
                    type="button"
                    className={action}
                    onClick={() =>
                      setCatalog({ status: 'loading', services: [] })
                    }
                  >
                    Thử lại
                  </button>
                </div>
              )}
              {catalog.status === 'ready' && !catalog.services.length && (
                <p role="status">Hiện chưa có gói chụp nào.</p>
              )}
              {catalog.status === 'ready' &&
                initialInquiry &&
                draft.packageId === initialInquiry.packageId &&
                !selectedPackage && (
                  <p role="status" className="text-sm text-amber-900">
                    Gói từ liên kết không còn trong danh sách. Vui lòng chọn lại
                    loại chụp và gói đang có.
                  </p>
                )}
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="min-w-0">
                  <label
                    htmlFor="chat-serviceType"
                    className="block text-sm font-semibold"
                  >
                    Loại chụp
                  </label>
                  <select {...fieldProps('serviceType')} required>
                    <option value="">Chọn loại chụp</option>
                    {catalog.services.map((item) => (
                      <option key={item.id} value={item.serviceType}>
                        {item.serviceType}
                      </option>
                    ))}
                  </select>
                  <FieldError name="serviceType" message={errors.serviceType} />
                </div>
                <div className="min-w-0">
                  <label
                    htmlFor="chat-packageId"
                    className="block text-sm font-semibold"
                  >
                    Gói chụp
                  </label>
                  <select {...fieldProps('packageId')} required>
                    <option value="">Chọn gói chụp</option>
                    {packages.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                  <FieldError name="packageId" message={errors.packageId} />
                </div>
                <div className="min-w-0">
                  <label
                    htmlFor="chat-preferredDate"
                    className="block text-sm font-semibold"
                  >
                    Ngày mong muốn
                  </label>
                  <input
                    {...fieldProps('preferredDate')}
                    type="date"
                    required
                  />
                  <FieldError
                    name="preferredDate"
                    message={errors.preferredDate}
                  />
                  {draft.preferredDate && (
                    <p className="text-xs text-slate-600">
                      Ngày đã chọn:{' '}
                      {draft.preferredDate.split('-').reverse().join('/')}
                    </p>
                  )}
                </div>
                <div className="min-w-0">
                  <label
                    htmlFor="chat-preferredStartTime"
                    className="block text-sm font-semibold"
                  >
                    Giờ bắt đầu mong muốn
                  </label>
                  <input
                    {...fieldProps('preferredStartTime')}
                    type="time"
                    required
                  />
                  <FieldError
                    name="preferredStartTime"
                    message={errors.preferredStartTime}
                  />
                  {draft.preferredStartTime && (
                    <p className="text-xs text-slate-600">
                      Giờ Việt Nam: {draft.preferredStartTime} (24 giờ)
                    </p>
                  )}
                </div>
                {draft.serviceType === 'Kỷ yếu lớp' && (
                  <div className="min-w-0">
                    <label
                      htmlFor="chat-soLuongNguoi"
                      className="block text-sm font-semibold"
                    >
                      Số lượng người
                    </label>
                    <input
                      {...fieldProps('soLuongNguoi')}
                      type="number"
                      min="1"
                      max="1000"
                      step="1"
                      required
                    />
                    <FieldError
                      name="soLuongNguoi"
                      message={errors.soLuongNguoi}
                    />
                  </div>
                )}
              </div>
              <fieldset className="m-0 min-w-0 border-0 p-0">
                <legend className="text-sm font-semibold">
                  Dịch vụ thêm (tùy chọn)
                </legend>
                <div className="flex flex-wrap gap-x-4">
                  {extras.map(([code, label]) => (
                    <label
                      key={code}
                      htmlFor={`chat-extra-${code}`}
                      className="inline-flex min-h-[44px] items-center gap-2 text-sm"
                    >
                      <input
                        id={`chat-extra-${code}`}
                        type="checkbox"
                        name="extras"
                        value={code}
                        checked={draft.extras.includes(code)}
                        aria-invalid={Boolean(errors.extras)}
                        aria-describedby={
                          errors.extras ? 'chat-extras-error' : undefined
                        }
                        onChange={(event) =>
                          update(
                            'extras',
                            event.target.checked
                              ? [...draft.extras, code]
                              : draft.extras.filter((extra) => extra !== code),
                          )
                        }
                      />
                      {label}
                    </label>
                  ))}
                </div>
                <FieldError name="extras" message={errors.extras} />
              </fieldset>
            </>
          )}
          <div>
            <label
              htmlFor="chat-content"
              className="block text-sm font-semibold"
            >
              Nội dung tin nhắn
            </label>
            <textarea
              {...fieldProps('content')}
              maxLength={1000}
              required
              rows={3}
            />
            <FieldError name="content" message={errors.content} />
          </div>
          {failure && (
            <p role="alert" className="text-sm text-rose-800">
              {failure}
            </p>
          )}
          <button
            type="submit"
            disabled={
              busy || unavailable || (booking && catalog.status === 'loading')
            }
            className={`${action} bg-indigo-700 text-white enabled:hover:bg-indigo-800`}
          >
            {busy
              ? 'Đang gửi…'
              : booking
                ? 'Gửi yêu cầu đặt lịch'
                : 'Gửi tin nhắn'}
          </button>
        </fieldset>
      </form>
    </section>
  );
}
