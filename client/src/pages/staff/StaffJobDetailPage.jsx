import { useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiFetch } from '../../api/apiFetch.js';
import { useApiResource } from '../../api/useApiResource.js';
import { useAuth } from '../../context/AuthContext.jsx';
import StaffPreviewGallery from './StaffPreviewGallery.jsx';
import { StaffDataError, TaskSchedule } from './StaffJobsUi.jsx';
import './staffJobs.css';

const taskStatuses = ['Chưa bắt đầu', 'Đang làm', 'Hoàn thành'];
const forbiddenMessage = 'Bạn không có quyền xem hoặc cập nhật công việc này.';

function StaffJob({ initialTask, token, onAccessLost, onRefresh }) {
  const [task, setTask] = useState(initialTask);
  const [status, setStatus] = useState(initialTask.status);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(null);
  const [saved, setSaved] = useState(false);
  const submitting = useRef(false);
  const isLocked = task.isLocked || task.isBookingCancelled;

  async function saveStatus(event) {
    event?.preventDefault();
    if (submitting.current || isLocked || status === task.status) return;
    submitting.current = true;
    setPending(true);
    setError(null);
    setSaved(false);

    try {
      const { task: updated } = await apiFetch(
        '/api/staff/tasks/' + encodeURIComponent(task.id),
        {
          method: 'PATCH',
          token,
          body: { status },
        },
      );
      setTask((previous) => ({ ...previous, ...updated }));
      setStatus(updated.status);
      setSaved(true);
    } catch (failure) {
      if (failure.status === 403 || failure.status === 404) {
        onAccessLost();
      } else if (failure.code === 'TASK_LOCKED') {
        setTask((previous) => ({
          ...previous,
          isLocked: true,
          lockReason: failure.message,
        }));
        setError({ message: failure.message, retry: onRefresh });
      } else {
        setError({
          message:
            failure.details?.find((detail) => detail.field === 'status')
              ?.message ??
            (failure.status === 409
              ? failure.message
              : 'Không thể cập nhật trạng thái công việc.'),
          retry: saveStatus,
        });
      }
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1>{task.taskTitle}</h1>
        <p className="staff-status studio-status" data-status={task.status}>
          {task.status}
        </p>
      </div>
      <div className="grid items-start gap-4 md:grid-cols-2">
        <section
          className="staff-card grid gap-3"
          aria-labelledby="task-info-title"
        >
          <h2 id="task-info-title">Thông tin công việc</h2>
          <p className="font-semibold">
            {task.bookingCode} · {task.customerName}
          </p>
          <p>
            {task.packageName} · {task.serviceType}
          </p>
          {task.taskDescription && <p>{task.taskDescription}</p>}
          <TaskSchedule task={task} />
          {task.statusNote && (
            <p className="text-amber-900">{task.statusNote}</p>
          )}
        </section>
        <section
          className="staff-card grid gap-3"
          aria-labelledby="task-status-title"
        >
          <h2 id="task-status-title">Cập nhật tiến độ</h2>
          <form className="grid gap-2" onSubmit={saveStatus}>
            <label htmlFor="staff-task-status" className="font-semibold">
              Trạng thái công việc
            </label>
            <select
              id="staff-task-status"
              className="staff-input"
              value={status}
              disabled={pending || isLocked}
              onChange={(event) => {
                setStatus(event.target.value);
                setError(null);
                setSaved(false);
              }}
            >
              {taskStatuses.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
            <button
              className="staff-button justify-self-start"
              type="submit"
              disabled={pending || isLocked || status === task.status}
            >
              {pending ? 'Đang lưu…' : 'Lưu trạng thái'}
            </button>
          </form>
          {isLocked && !error && (
            <p className="text-amber-900">
              {task.lockReason || 'Công việc đã bị khóa.'}
            </p>
          )}
          {error && (
            <StaffDataError message={error.message} onRetry={error.retry} />
          )}
          {saved && <p role="status">Đã cập nhật trạng thái công việc.</p>}
        </section>
      </div>
      <StaffPreviewGallery bookingId={task.bookingId} token={token} />
    </>
  );
}

function StaffJobDetail({ id, token }) {
  const { loading, error, data, retry } = useApiResource('/api/staff/tasks');
  const [accessLost, setAccessLost] = useState(false);
  const task = data?.tasks?.find((item) => item.id === id);

  function refreshAssignment() {
    setAccessLost(false);
    retry();
  }

  return (
    <section className="staff-jobs" aria-label="Chi tiết công việc">
      <Link className="staff-link w-fit" to="/staff/jobs">
        ← Công việc được giao
      </Link>
      {(!task || accessLost) && <h1>Chi tiết công việc</h1>}
      {loading && <p role="status">Đang tải công việc…</p>}
      {error && (
        <StaffDataError
          message={
            error.status === 403 ? forbiddenMessage : 'Không thể tải công việc.'
          }
          onRetry={retry}
        />
      )}
      {!loading &&
        !error &&
        (!task || accessLost) &&
        (!accessLost && data?.tasks?.length === 0 ? (
          <p role="status">Chưa có việc nào được giao.</p>
        ) : (
          <StaffDataError
            message={forbiddenMessage}
            onRetry={refreshAssignment}
          />
        ))}
      {task && !accessLost && (
        <StaffJob
          initialTask={task}
          token={token}
          onAccessLost={() => setAccessLost(true)}
          onRefresh={refreshAssignment}
        />
      )}
    </section>
  );
}

export default function StaffJobDetailPage() {
  const { id } = useParams();
  const { token } = useAuth();
  return (
    <StaffJobDetail key={JSON.stringify([token, id])} id={id} token={token} />
  );
}
