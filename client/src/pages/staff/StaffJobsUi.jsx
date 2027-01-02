const dateFormat = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'full',
  timeZone: 'UTC',
});

function TaskField({ label, children }) {
  return (
    <div className="flex flex-wrap justify-between gap-x-3 gap-y-1">
      <dt className="text-slate-600">{label}</dt>
      <dd className="m-0 font-medium">{children}</dd>
    </div>
  );
}

export function TaskSchedule({ task }) {
  const { date, startTime, endTime, location } = task;
  const editing = task.taskType === 'editing' || task.taskTitle === 'Chỉnh ảnh';
  const time = [startTime, endTime].filter(Boolean).join(' – ');

  return (
    <dl className="m-0 grid gap-2 text-sm">
      <TaskField label="Ngày">
        {date ? (
          <time dateTime={date}>{dateFormat.format(new Date(date))}</time>
        ) : (
          'Chưa có ngày'
        )}
      </TaskField>
      <TaskField label="Giờ">
        {time || (editing ? 'Không áp dụng' : 'Chưa có giờ')}
      </TaskField>
      <TaskField label="Địa điểm">
        {location || (editing ? 'Không áp dụng' : 'Chưa có địa điểm')}
      </TaskField>
    </dl>
  );
}

export function StaffDataError({ message, onRetry }) {
  return (
    <div className="staff-error">
      <p role="alert">{message}</p>
      {onRetry && (
        <button type="button" className="staff-button mt-2" onClick={onRetry}>
          Thử lại
        </button>
      )}
    </div>
  );
}
