const statusStyles = {
  'Chờ cọc 30%': 'bg-amber-100 text-amber-900',
  'Đã đặt lịch': 'bg-indigo-100 text-indigo-900',
  'Hoàn thành': 'bg-emerald-100 text-emerald-900',
};

export function BookingStatus({ status }) {
  return (
    <span
      data-status={status}
      className={
        'studio-status inline-flex w-fit rounded-full px-3 py-1 text-sm font-bold ' +
        (statusStyles[status] ?? 'bg-slate-100 text-slate-700')
      }
    >
      {status}
    </span>
  );
}

export function BookingDataError({ message, onRetry }) {
  return (
    <div className="rounded-xl bg-rose-50 p-4 text-rose-900">
      <p role="alert">{message}</p>
      <button
        type="button"
        className="booking-button booking-button-secondary mt-3"
        onClick={onRetry}
      >
        Thử lại
      </button>
    </div>
  );
}

export function BookingField({ label, children }) {
  return (
    <div className="flex flex-wrap justify-between gap-x-4 gap-y-1">
      <dt className="text-slate-600">{label}</dt>
      <dd className="m-0 font-semibold text-slate-950">{children}</dd>
    </div>
  );
}
