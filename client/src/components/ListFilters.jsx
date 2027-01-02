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
}) {
  return (
    <div className="list-toolbar" role="search" aria-label="Lọc danh sách">
      <label>
        Tìm kiếm
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Nhập tên hoặc mã lịch chụp…"
        />
      </label>
      <label>
        Trạng thái
        <select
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
          value={date}
          onChange={(event) => setDate(event.target.value)}
        />
        <span className="text-xs text-slate-600">
          {date
            ? `Ngày đã chọn: ${date.split('-').reverse().join('/')}`
            : 'Chọn ngày trên lịch của thiết bị.'}
        </span>
      </label>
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
    </div>
  );
}
