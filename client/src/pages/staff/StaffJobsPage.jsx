import { Link } from 'react-router-dom';
import { useState } from 'react';
import ListFilters from '../../components/ListFilters.jsx';
import { useApiResource } from '../../api/useApiResource.js';
import { StaffDataError, TaskSchedule } from './StaffJobsUi.jsx';
import './staffJobs.css';

export default function StaffJobsPage() {
  const { loading, error, data, retry } = useApiResource('/api/staff/tasks');
  const tasks = data?.tasks ?? [];
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [date, setDate] = useState('');
  const priority = { 'Đang làm': 0, 'Chưa bắt đầu': 1, 'Hoàn thành': 2 };
  const visible = tasks
    .filter(
      (task) =>
        (!status || task.status === status) &&
        (!date || task.date === date) &&
        [task.bookingCode, task.taskTitle].some((value) =>
          value
            ?.toLocaleLowerCase('vi-VN')
            .includes(search.trim().toLocaleLowerCase('vi-VN')),
        ),
    )
    .toSorted(
      (first, second) =>
        (priority[first.status] ?? 3) - (priority[second.status] ?? 3),
    );

  return (
    <section className="staff-jobs" aria-labelledby="staff-jobs-title">
      <h1 id="staff-jobs-title">Công việc được giao</h1>
      {loading && <p role="status">Đang tải công việc…</p>}
      {error && (
        <StaffDataError
          message={
            error.status === 403
              ? 'Bạn không có quyền xem danh sách công việc.'
              : 'Không thể tải công việc.'
          }
          onRetry={retry}
        />
      )}
      {!loading && !error && tasks.length > 0 && (
        <ListFilters
          search={search}
          setSearch={setSearch}
          status={status}
          setStatus={setStatus}
          date={date}
          setDate={setDate}
          statuses={[...new Set(tasks.map((item) => item.status))]}
          count={visible.length}
          total={tasks.length}
        />
      )}
      {!loading && !error && tasks.length > 0 && visible.length === 0 && (
        <p className="list-empty" role="status">
          Không có công việc phù hợp. Hãy thử đổi hoặc xóa bộ lọc.
        </p>
      )}
      {!loading && !error && tasks.length === 0 && (
        <p>Chưa có việc nào được giao.</p>
      )}
      {tasks.length > 0 && (
        <ul className="m-0 grid list-none gap-4 p-0 md:grid-cols-2 lg:grid-cols-3">
          {visible.map((task) => (
            <li className="staff-card grid content-start gap-3" key={task.id}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-slate-600">
                  {task.bookingCode}
                </p>
                <p
                  className="staff-status studio-status"
                  data-status={task.status}
                >
                  {task.status}
                </p>
              </div>
              <h2>
                <Link
                  className="staff-link"
                  to={'/staff/jobs/' + encodeURIComponent(task.id)}
                >
                  {task.taskTitle}
                </Link>
              </h2>
              <TaskSchedule task={task} />
              {task.isLocked && task.lockReason && (
                <p className="text-sm text-amber-900">{task.lockReason}</p>
              )}
              {task.statusNote && (
                <p className="text-sm text-amber-900">{task.statusNote}</p>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
