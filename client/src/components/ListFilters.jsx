import { useId } from 'react';

export default function ListFilters({
  search,
  setSearch,
  status,
  setStatus,
  date,
  setDate,
  statuses,
  count,
  total,
  children,
  compact = false,
}) {
  const dateHintId = useId();
  return (
    <div className="list-toolbar" role="search" aria-label="Lọc danh sách">
      <label>
        Tìm kiếm
        <input
          type="search"
          className="h-11"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Nhập tên hoặc mã lịch chụp…"
        />
      </label>
      <label>
        Trạng thái
        <select
          className="h-11"
          value={status}
          onChange={(event) => setStatus(event.target.value)}
        >
          <option value="">Tất cả trạng thái</option>
          {statuses.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
      </label>
      <label>
        Ngày chụp
        <input
          type="date"
          className="h-11"
          aria-describedby={dateHintId}
          value={date}
          onChange={(event) => setDate(event.target.value)}
        />
      </label>
      {children}
      <output aria-live="polite">
        {count} / {total} kết quả
      </output>
      {(search || status || date) && (
        <button
          type="button"
          className="studio-logout"
          onClick={() => {
            setSearch('');
            setStatus('');
            setDate('');
          }}
        >
          Xóa bộ lọc
        </button>
      )}
      <p
        id={dateHintId}
        className={
          compact ? 'sr-only' : 'm-0 basis-full text-xs text-slate-600'
        }
      >
        {date
          ? `Ngày đã chọn: ${date.split('-').reverse().join('/')}`
          : 'Ngày chụp: chọn ngày trên lịch của thiết bị.'}
      </p>
    </div>
  );
}
