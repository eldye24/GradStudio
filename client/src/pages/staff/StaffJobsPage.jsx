import { Link } from 'react-router-dom';
import { useApiResource } from '../../api/useApiResource.js';
import { StaffDataError, TaskSchedule } from './StaffJobsUi.jsx';
import './staffJobs.css';

export default function StaffJobsPage() {
  const { loading, error, data, retry } = useApiResource('/api/staff/tasks');
  const tasks = data?.tasks ?? [];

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
      {!loading && !error && tasks.length === 0 && (
        <p>Chưa có việc nào được giao.</p>
      )}
      {tasks.length > 0 && (
        <ul className="m-0 grid list-none gap-4 p-0 md:grid-cols-2 lg:grid-cols-3">
          {tasks.map((task) => (
            <li className="staff-card grid content-start gap-3" key={task.id}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-slate-600">
                  {task.bookingCode}
                </p>
                <p className="staff-status">{task.status}</p>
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
