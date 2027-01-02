import { useId } from 'react';
import { chatButton } from '../../chat/ChatHistory.jsx';

const input =
  'box-border min-h-[44px] w-full min-w-0 rounded-lg border border-solid border-slate-300 bg-white px-2 py-2 font-[inherit] text-base text-slate-950 aria-invalid:border-rose-600';

export function FormError({ children }) {
  return (
    children && (
      <p role="alert" className="m-0 text-sm text-rose-800">
        {children}
      </p>
    )
  );
}

export function LoadState({ resource, label }) {
  if (resource.status === 'loading')
    return <p role="status">Đang tải {label}…</p>;
  if (resource.status !== 'error') return null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <p role="alert">Không thể tải {label}.</p>
      <button type="button" className={chatButton} onClick={resource.retry}>
        Thử lại
      </button>
    </div>
  );
}

export default function AdminChatField({
  name,
  label,
  error,
  options,
  readOnly,
  ...props
}) {
  const id = useId();
  const hasTimeHint =
    !readOnly && (props.type === 'date' || props.type === 'time');
  const field = {
    id,
    name,
    className: input,
    'aria-invalid': Boolean(error),
    'aria-describedby':
      [error && `${id}-error`, hasTimeHint && `${id}-hint`]
        .filter(Boolean)
        .join(' ') || undefined,
    ...props,
  };
  return (
    <div className="min-w-0 space-y-1">
      <label htmlFor={id} className="block text-sm font-semibold">
        {label}
      </label>
      {readOnly ? (
        <output
          id={id}
          aria-describedby={field['aria-describedby']}
          className="block text-sm"
        >
          {props.value}
        </output>
      ) : options ? (
        <select {...field}>
          <option value="">Chọn {label.toLowerCase()}</option>
          {options.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      ) : props.rows ? (
        <textarea {...field} />
      ) : (
        <input {...field} />
      )}
      {hasTimeHint && (
        <p id={`${id}-hint`} className="text-xs text-slate-600">
          {props.type === 'date'
            ? props.value
              ? `Ngày đã chọn: ${props.value.split('-').reverse().join('/')}`
              : 'Chọn ngày trên lịch của thiết bị.'
            : props.value
              ? `Giờ Việt Nam: ${props.value} (24 giờ, UTC+7)`
              : 'Giờ Việt Nam (UTC+7), 08:00 PM = 20:00.'}
        </p>
      )}
      {error && (
        <p
          id={`${id}-error`}
          role="alert"
          className="m-0 text-sm text-rose-800"
        >
          {error}
        </p>
      )}
    </div>
  );
}
