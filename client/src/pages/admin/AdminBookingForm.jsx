import { useRef, useState } from 'react';
import { chatPrimaryButton } from '../../chat/ChatHistory.jsx';
import AdminChatField, { FormError, LoadState } from './AdminChatField.jsx';
import { formError, heading, panel, timeRange } from './adminChatData.js';

const bookingFields = {
  conversationId: 'conversationId',
  proposalId: 'proposalId',
  packageId: 'packageId',
  soLuongNguoi: 'soLuongNguoi',
  notes: 'notes',
  shootDate: 'proposalId',
  extras: 'extras.makeup',
  'extras.makeup': 'extras.makeup',
  'extras.costume': 'extras.costume',
  staffAssignments: 'staffAssignments.retoucherStaffId',
  'staffAssignments.makeupStaffId': 'staffAssignments.makeupStaffId',
  'staffAssignments.photographerStaffId':
    'staffAssignments.photographerStaffId',
  'staffAssignments.retoucherStaffId': 'staffAssignments.retoucherStaffId',
  shootSlot: 'staffAssignments.photographerStaffId',
  makeupSlot: 'staffAssignments.makeupStaffId',
};

export default function AdminBookingForm({
  detail,
  proposal,
  booking,
  catalog,
  packages,
  packageId,
  setPackageId,
  staff,
  blockReason,
  createBooking,
}) {
  const { conversation } = detail;
  const [headcount, setHeadcount] = useState(
    conversation.inquiry?.soLuongNguoi ?? '',
  );
  const [costume, setCostume] = useState(
    conversation.inquiry?.extras.includes('costume') ?? false,
  );
  const [retoucherId, setRetoucherId] = useState(null);
  const [notes, setNotes] = useState('');
  const [feedback, setFeedback] = useState({ errors: {} });
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const selectedPackage = packages.find((item) => item.id === packageId);
  const yearbook = selectedPackage?.serviceType === 'Kỷ yếu lớp';
  const shoot = proposal?.shootSlot;
  const makeup = proposal?.makeupSlot;
  const retoucher = retoucherId ?? shoot?.staffId ?? '';
  const retouchers = staff.map(({ staffId, staffName }) => ({
    id: staffId,
    name: staffName,
  }));
  if (shoot && !retouchers.some(({ id }) => id === shoot.staffId)) {
    retouchers.push({ id: shoot.staffId, name: shoot.staffName });
  }
  const { errors, failure } = feedback;
  const disabledReason = busy ? 'Đang tạo booking…' : blockReason;

  function change(name, setter, value) {
    setter(value);
    setFeedback((previous) => ({
      errors: { ...previous.errors, [name]: undefined },
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (inFlight.current || blockReason) return;
    const errors = {};
    if (!conversation.id) errors.conversationId = 'Thiếu mã hội thoại.';
    if (!proposal?.id || !shoot?.staffId)
      errors.proposalId = 'Cập nhật hội thoại để lấy lịch khách đã đồng ý.';
    if (!selectedPackage) errors.packageId = 'Chọn gói dịch vụ.';
    if (
      yearbook &&
      (!/^\d+$/.test(String(headcount)) ||
        Number(headcount) < 1 ||
        Number(headcount) > 1000)
    ) {
      errors.soLuongNguoi = 'Nhập số nguyên từ 1 đến 1000.';
    }
    if (
      proposal &&
      !makeup &&
      (selectedPackage?.makeupIncluded ||
        conversation.inquiry?.extras.includes('makeup'))
    ) {
      errors['extras.makeup'] =
        'Gói hoặc yêu cầu có trang điểm. Hãy gửi đề xuất có khung trang điểm để khách xác nhận.';
    }
    if (!retouchers.some(({ id }) => id === retoucher))
      errors['staffAssignments.retoucherStaffId'] = 'Chọn nhân viên chỉnh ảnh.';
    if (notes.length > 500) errors.notes = 'Nhập tối đa 500 ký tự.';
    setFeedback({ errors });
    if (Object.keys(errors).length) return;

    inFlight.current = true;
    setBusy(true);
    try {
      await createBooking({
        conversationId: conversation.id,
        proposalId: proposal.id,
        packageId,
        ...(yearbook && { soLuongNguoi: Number(headcount) }),
        extras: { makeup: Boolean(makeup), costume },
        staffAssignments: {
          makeupStaffId: makeup?.staffId ?? null,
          photographerStaffId: shoot.staffId,
          retoucherStaffId: retoucher,
        },
        notes: notes.trim(),
      });
    } catch (error) {
      setFeedback(formError(error, bookingFields));
    } finally {
      setBusy(false);
      inFlight.current = false;
    }
  }

  return (
    <section
      className={`${panel} space-y-3 p-4`}
      aria-labelledby="admin-booking"
    >
      <h2 className={heading} id="admin-booking">
        Tạo booking mới
      </h2>
      {booking && (
        <p
          role="status"
          className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-950"
        >
          Booking <strong>{booking.bookingCode}</strong> · {booking.status}
          {booking.status === 'Chờ cọc 30%' && (
            <span className="block">Tiếp theo, khách hàng thanh toán cọc.</span>
          )}
        </p>
      )}
      {!booking && <LoadState resource={catalog} label="gói dịch vụ" />}
      {!booking && catalog.status === 'ready' && !packages.length && (
        <p role="status">Chưa có gói dịch vụ nào.</p>
      )}
      <form noValidate onSubmit={handleSubmit}>
        <fieldset
          disabled={busy}
          className="m-0 min-w-0 space-y-3 border-0 p-0"
        >
          <legend className="sr-only">Thông tin booking mới</legend>
          {!booking && (
            <>
              <AdminChatField
                name="conversationId"
                label="Khách hàng"
                readOnly
                value={conversation.customerName}
                error={errors.conversationId}
              />
              <AdminChatField
                name="packageId"
                label="Gói dịch vụ"
                options={packages}
                value={packageId}
                required
                error={errors.packageId}
                onChange={(event) =>
                  change('packageId', setPackageId, event.target.value)
                }
              />
              {yearbook && (
                <AdminChatField
                  name="soLuongNguoi"
                  label="Số lượng người"
                  type="number"
                  min={1}
                  max={1000}
                  required
                  value={headcount}
                  error={errors.soLuongNguoi}
                  onChange={(event) =>
                    change('soLuongNguoi', setHeadcount, event.target.value)
                  }
                />
              )}
              <AdminChatField
                name="proposalId"
                label="Lịch khách đã đồng ý"
                readOnly
                error={errors.proposalId}
                value={
                  shoot
                    ? `${proposal.shootDate.split('-').reverse().join('/')} · ${timeRange(shoot)} · ${shoot.roomName}`
                    : 'Chưa có'
                }
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <AdminChatField
                  name="staffAssignments.photographerStaffId"
                  label="Nhiếp ảnh gia"
                  readOnly
                  value={shoot?.staffName ?? '—'}
                  error={errors['staffAssignments.photographerStaffId']}
                />
                <AdminChatField
                  name="staffAssignments.makeupStaffId"
                  label="Nhân viên trang điểm"
                  readOnly
                  value={
                    makeup ? `${makeup.staffName} · ${timeRange(makeup)}` : '—'
                  }
                  error={errors['staffAssignments.makeupStaffId']}
                />
              </div>
              <FormError>{errors['extras.makeup']}</FormError>
              <AdminChatField
                name="staffAssignments.retoucherStaffId"
                label="Nhân viên chỉnh ảnh"
                options={retouchers}
                value={retoucher}
                required
                error={errors['staffAssignments.retoucherStaffId']}
                onChange={(event) =>
                  change(
                    'staffAssignments.retoucherStaffId',
                    setRetoucherId,
                    event.target.value,
                  )
                }
              />
              <label className="flex min-h-[44px] items-center gap-2 text-sm font-semibold">
                <input
                  type="checkbox"
                  name="extras.costume"
                  checked={costume}
                  aria-invalid={Boolean(errors['extras.costume'])}
                  aria-describedby={
                    errors['extras.costume']
                      ? 'booking-costume-error'
                      : undefined
                  }
                  onChange={(event) =>
                    change('extras.costume', setCostume, event.target.checked)
                  }
                />
                Thuê trang phục
              </label>
              {errors['extras.costume'] && (
                <p
                  id="booking-costume-error"
                  role="alert"
                  className="text-sm text-rose-800"
                >
                  {errors['extras.costume']}
                </p>
              )}
              <AdminChatField
                name="notes"
                label="Ghi chú nội bộ"
                value={notes}
                rows={2}
                maxLength={500}
                error={errors.notes}
                onChange={(event) =>
                  change('notes', setNotes, event.target.value)
                }
              />
            </>
          )}
          <FormError>{failure}</FormError>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              className={chatPrimaryButton}
              disabled={Boolean(disabledReason)}
              aria-describedby={
                disabledReason ? 'booking-block-reason' : undefined
              }
            >
              Tạo booking
            </button>
            {disabledReason && (
              <span role="status" id="booking-block-reason" className="text-sm">
                {disabledReason}
              </span>
            )}
          </div>
        </fieldset>
      </form>
    </section>
  );
}
