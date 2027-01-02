import './bookingWorkspace.css';
import { useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiFetch } from '../../api/apiFetch.js';
import { useApiResource } from '../../api/useApiResource.js';
import { chatButton } from '../../chat/ChatHistory.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { BookingField } from '../customer/CustomerBookingUi.jsx';
import {
  formatAmount,
  formatShootDate,
} from '../customer/customerBookingData.js';
import { CancelBooking, FinalDelivery } from './AdminBookingActions.jsx';
import { BookingResourceState, BookingStatuses } from './AdminBookingUi.jsx';
import AdminRescheduleForm from './AdminRescheduleForm.jsx';
import { heading, panel, timeRange } from './adminChatData.js';
import { formatWireAmount } from '../../payments/vnpay.js';
import BookingProgress from '../../components/BookingProgress.jsx';
import PrivatePreviewImage from '../../components/PrivatePreviewImage.jsx';
import { adminBookingAction } from '../customer/bookingGuidance.js';

function BookingDetail({ initialBooking, path }) {
  const { token } = useAuth();
  const [booking, setBooking] = useState(initialBooking);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const inFlight = useRef(false);
  const { paymentSummary, schedule } = booking;
  const canManage =
    booking.status === 'Chờ cọc 30%' || booking.status === 'Đã đặt lịch';
  const nextAction = adminBookingAction(booking);
  const conversationUrl = booking.conversationId
    ? '/chat/' + encodeURIComponent(booking.conversationId)
    : '/chat';

  async function mutate({ suffix = '', method, body, success }) {
    if (inFlight.current) return null;
    inFlight.current = true;
    setBusy(true);
    setNotice('');
    try {
      const { booking: updated } = await apiFetch(path + suffix, {
        token,
        method,
        body,
      });
      setBooking((previous) => ({
        ...previous,
        ...(Object.hasOwn(updated, 'finalFileUrl')
          ? { finalArchive: undefined }
          : {}),
        ...updated,
        schedule: { ...previous.schedule, ...updated.schedule },
        paymentSummary: {
          ...previous.paymentSummary,
          ...updated.paymentSummary,
        },
      }));
      setNotice(success);
      return updated;
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return (
    <>
      <header className="space-y-2">
        <h1 className="m-0 text-2xl font-bold">
          Booking {booking.bookingCode}
        </h1>
      </header>
      <div
        role="status"
        aria-live="polite"
        className={
          notice || busy
            ? 'rounded-lg bg-indigo-50 px-3 py-2 text-sm text-indigo-900'
            : 'sr-only'
        }
      >
        {busy ? 'Đang lưu thay đổi…' : notice}
      </div>
      <div className="booking-detail-layout">
        <div className="booking-detail-main">
          <div className="grid gap-3 sm:grid-cols-2">
            <section className={`${panel} p-4`}>
              <h2 className={heading}>Khách hàng và gói chụp</h2>
              <dl className="mb-0 space-y-2 text-sm">
                <BookingField label="Khách hàng">
                  {booking.customerName}
                </BookingField>
                <BookingField label="Email">
                  {booking.customerEmail}
                </BookingField>
                <BookingField label="Gói chụp">
                  {booking.packageName}
                </BookingField>
                <BookingField label="Dịch vụ">
                  {booking.serviceType}
                </BookingField>
                {booking.soLuongNguoi != null && (
                  <BookingField label="Số người">
                    {booking.soLuongNguoi}
                  </BookingField>
                )}
              </dl>
            </section>
            <section className={`${panel} p-4`}>
              <h2 className={heading}>Lịch chụp</h2>
              <dl className="mb-0 space-y-2 text-sm">
                <BookingField label="Ngày chụp">
                  <time dateTime={schedule.shootDate}>
                    {formatShootDate(schedule.shootDate)}
                  </time>
                </BookingField>
                <BookingField label="Giờ chụp">
                  {timeRange(schedule.shootSlot)}
                </BookingField>
                <BookingField label="Nhiếp ảnh gia">
                  {schedule.shootSlot.staffName}
                </BookingField>
                <BookingField label="Phòng chụp">
                  {schedule.shootSlot.roomName}
                </BookingField>
                <BookingField label="Chỉnh ảnh">
                  {schedule.retoucherStaffName ?? 'Chưa có thông tin'}
                </BookingField>
                {schedule.makeupSlot && (
                  <BookingField label="Trang điểm">
                    {timeRange(schedule.makeupSlot)} ·{' '}
                    {schedule.makeupSlot.staffName}
                  </BookingField>
                )}
              </dl>
            </section>
          </div>
          <section className={`${panel} space-y-4 p-4`}>
            <h2 className={heading}>Tiến trình thực hiện</h2>
            <BookingProgress booking={booking} />
            <p className="text-sm text-slate-600">
              Chụp ảnh:{' '}
              {booking.photographyCompleted ? 'Hoàn thành' : 'Chưa hoàn thành'}{' '}
              · Chỉnh ảnh:{' '}
              {booking.editingCompleted ? 'Hoàn thành' : 'Chưa hoàn thành'}
            </p>
          </section>
          {canManage && editing && (
            <AdminRescheduleForm
              booking={booking}
              token={token}
              busy={busy}
              onClose={() => setEditing(false)}
              onSave={async (body) => {
                if (
                  await mutate({
                    method: 'PATCH',
                    body,
                    success: 'Đã cập nhật booking.',
                  })
                )
                  setEditing(false);
              }}
            />
          )}
          <section className={`${panel} space-y-3 p-4`}>
            <h2 className={heading}>Ảnh xem trước và lựa chọn của khách</h2>
            <p className="text-sm text-slate-600">
              {booking.previewPhotos?.length ?? 0} ảnh xem trước ·{' '}
              {booking.selectedPhotoIds?.length ?? 0} /{' '}
              {booking.editedPhotoLimit} ảnh đã chọn
            </p>
            {booking.previewPhotos?.length ? (
              <ul className="booking-admin-previews">
                {booking.previewPhotos.map((photo) => (
                  <li key={photo.id}>
                    <PrivatePreviewImage
                      bookingId={booking.id}
                      photo={photo}
                      className="booking-admin-preview"
                    />
                    <span>{photo.filename}</span>
                    {booking.selectedPhotoIds?.includes(photo.id) && (
                      <strong>Khách đã chọn</strong>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-600">
                Studio chưa đăng ảnh xem trước.
              </p>
            )}
          </section>
          <div id="booking-final-delivery" tabIndex={-1}>
            <FinalDelivery
              booking={booking}
              busy={busy}
              onSave={(body) =>
                mutate({
                  suffix: '/final-delivery',
                  method: 'PATCH',
                  body,
                  success: 'Đã lưu link file cuối.',
                })
              }
              onUpload={(body) =>
                mutate({
                  suffix: '/final-delivery/archive',
                  method: 'POST',
                  body,
                  success: 'Đã tải ZIP ảnh hoàn thiện lên.',
                })
              }
            />
          </div>
        </div>
        <aside
          className="booking-detail-sidebar"
          aria-label="Thanh toán và quản lý lịch"
        >
          <section className="booking-action-summary">
            <p className="studio-eyebrow">TRẠNG THÁI HIỆN TẠI</p>
            <BookingStatuses booking={booking} />
            <h2>Thao tác tiếp theo</h2>
            <p>{nextAction.description}</p>
            {nextAction.type === 'manage' ? (
              <button
                type="button"
                className="booking-button"
                disabled={busy}
                onClick={() => setEditing(true)}
              >
                {nextAction.label}
              </button>
            ) : nextAction.type === 'delivery' ? (
              <a className="booking-button" href="#booking-final-delivery">
                {nextAction.label}
              </a>
            ) : (
              <Link className="booking-button" to={conversationUrl}>
                {nextAction.label}
              </Link>
            )}
          </section>
          <section className={`${panel} p-4`}>
            <h2 className={heading}>Thanh toán</h2>
            <dl className="mb-0 space-y-2 text-sm">
              <BookingField label="Tổng giá">
                {formatAmount(paymentSummary.totalAmount)}
              </BookingField>
              <BookingField
                label={`Tiền cọc (${paymentSummary.depositPercent}%)`}
              >
                {formatAmount(paymentSummary.depositAmount)}
              </BookingField>
              <BookingField label="Phần thanh toán sau cọc">
                {formatAmount(paymentSummary.remainingAmount)}
              </BookingField>
            </dl>
            {paymentSummary.depositHeldReason && (
              <p className="mb-0 text-sm">{paymentSummary.depositHeldReason}</p>
            )}
            {(booking.paymentReconciliation ?? []).filter(
              (entry) => entry.reason === 'captured-after-expiry',
            ).length > 0 && (
              <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-950">
                <h3 className="m-0 text-base font-semibold">
                  Khoản nhận sau hạn
                </h3>
                <ul className="mb-0 space-y-2 pl-5">
                  {booking.paymentReconciliation
                    .filter((entry) => entry.reason === 'captured-after-expiry')
                    .map((entry) => (
                      <li key={entry.evidenceId}>
                        Đã nhận sau hạn:{' '}
                        {formatWireAmount(entry.actualWireAmount)} — hoàn tiền
                        ngoài hệ thống. Đợt:{' '}
                        {entry.phase === 'deposit'
                          ? 'cọc 30%'
                          : 'thanh toán 70%'}
                        .
                      </li>
                    ))}
                </ul>
                <p className="mb-0 text-sm">
                  Các khoản này không tính vào tiền cọc hoặc phần 70% đã thanh
                  toán của booking.
                </p>
              </div>
            )}
          </section>
          <section className="booking-management-panel">
            <h2>Quản lý lịch</h2>
            {canManage && (
              <div className="booking-management-actions flex flex-wrap gap-2">
                {!editing && booking.photographyCompleted !== true && (
                  <button
                    type="button"
                    className={chatButton}
                    disabled={busy}
                    onClick={() => setEditing(true)}
                  >
                    Đổi lịch
                  </button>
                )}
                <CancelBooking
                  busy={busy}
                  onCancel={(body) =>
                    mutate({
                      suffix: '/cancel',
                      method: 'POST',
                      body,
                      success: 'Đã hủy booking.',
                    })
                  }
                />
              </div>
            )}
            {!canManage && <p>Lịch hiện không cho phép đổi hoặc hủy.</p>}
            {canManage && booking.photographyCompleted === true && (
              <p>Buổi chụp đã hoàn thành, không thể đổi lịch.</p>
            )}
            <Link className="booking-view-link" to={conversationUrl}>
              Trao đổi với khách ↗
            </Link>
          </section>
        </aside>
      </div>
    </>
  );
}

export default function AdminBookingDetailPage() {
  const { id } = useParams();
  const path = `/api/bookings/${encodeURIComponent(id)}`;
  const resource = useApiResource(path);
  const booking = resource.data?.booking;

  return (
    <section className="admin-bookings mx-auto space-y-4 px-4 py-6 text-left text-slate-950 [color-scheme:light] sm:px-6">
      <Link
        className="inline-flex min-h-[44px] items-center text-sm font-semibold text-indigo-800"
        to="/admin/bookings"
      >
        ← Danh sách booking
      </Link>
      {!booking && <h1 className="m-0 text-2xl font-bold">Chi tiết booking</h1>}
      <BookingResourceState resource={resource} label="chi tiết booking" />
      {!resource.loading &&
        !resource.error &&
        (booking ? (
          <BookingDetail key={path} initialBooking={booking} path={path} />
        ) : (
          <p className={`${panel} p-4`}>Chưa có dữ liệu booking.</p>
        ))}
    </section>
  );
}
