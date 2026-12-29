import { useEffect, useState } from 'react';
import { chatButton, chatPrimaryButton } from '../../chat/ChatHistory.jsx';
import AdminChatField, { FormError, LoadState } from './AdminChatField.jsx';
import ScheduleCheckResult from './ScheduleCheckResult.jsx';
import {
  formError,
  heading,
  panel,
  useChatResource,
  validDate,
} from './adminChatData.js';
import {
  checkSchedule,
  scheduleFields,
  slotPayload,
  validateMakeupEnd,
  validateSlotTimes,
} from './scheduleCheck.js';

const patchFields = { ...scheduleFields, soLuongNguoi: 'soLuongNguoi' };

function SlotFields({ name, label, slot, staff, rooms, errors, edit }) {
  function update(key, value) {
    edit({ [name]: { ...slot, [key]: value } });
  }

  return (
    <fieldset className="m-0 min-w-0 space-y-2 rounded-lg border border-solid border-slate-200 p-3">
      <legend className="px-1 text-sm font-semibold">{label}</legend>
      <FormError>{errors[name]}</FormError>
      <div className="grid gap-2 sm:grid-cols-2">
        {[
          ['startTime', 'Giờ bắt đầu'],
          ['endTime', 'Giờ kết thúc'],
        ].map(([key, fieldLabel]) => (
          <AdminChatField
            key={key}
            name={`${name}.${key}`}
            label={fieldLabel}
            type="time"
            required
            value={slot[key]}
            error={errors[`${name}.${key}`]}
            onChange={(event) => update(key, event.target.value)}
          />
        ))}
      </div>
      <AdminChatField
        name={`${name}.staffId`}
        label={rooms ? 'Nhiếp ảnh gia' : 'Nhân viên trang điểm'}
        required
        value={slot.staffId}
        options={staff}
        error={errors[`${name}.staffId`]}
        onChange={(event) => update('staffId', event.target.value)}
      />
      {rooms && (
        <AdminChatField
          name="shootSlot.roomId"
          label="Phòng chụp"
          required
          options={rooms}
          value={slot.roomId}
          error={errors['shootSlot.roomId']}
          onChange={(event) => update('roomId', event.target.value)}
        />
      )}
    </fieldset>
  );
}

export default function AdminRescheduleForm({
  booking,
  token,
  busy,
  onSave,
  onClose,
}) {
  const [draft, setDraft] = useState(booking.schedule);
  const [count, setCount] = useState(String(booking.soLuongNguoi ?? ''));
  const [reason, setReason] = useState('');
  const [revision, setRevision] = useState(0);
  const [check, setCheck] = useState(null);
  const [feedback, setFeedback] = useState({ errors: {} });
  const { shootDate, shootSlot, makeupSlot } = draft;
  const dateValid = validDate(shootDate);
  const availability = useChatResource(
    dateValid
      ? `/api/schedule/availability?date=${encodeURIComponent(shootDate)}`
      : null,
    token,
  );
  const staff = availability.data?.staff ?? [];
  const staffOptions = (specialty) =>
    staff
      .filter((person) => person.specialty === specialty)
      .map(({ staffId, staffName }) => ({ id: staffId, name: staffName }));
  const photographers = staffOptions('Photographer');
  const artists = staffOptions('Make-up');
  const rooms = (availability.data?.rooms ?? []).map(
    ({ roomId, roomName }) => ({ id: roomId, name: roomName }),
  );
  const canEditCount =
    booking.serviceType === 'Kỷ yếu lớp' &&
    booking.status === 'Chờ cọc 30%' &&
    !booking.paymentSummary.depositPaid;
  const countChanged = canEditCount && count !== String(booking.soLuongNguoi);
  const payload = {
    shootDate,
    shootSlot: slotPayload(shootSlot),
    makeupSlot: makeupSlot ? slotPayload(makeupSlot) : null,
    ...(countChanged && { soLuongNguoi: Number(count) }),
    ...(reason.trim() && { reason: reason.trim() }),
  };
  const original = booking.schedule;
  const changed =
    countChanged ||
    shootDate !== original.shootDate ||
    [shootSlot, makeupSlot].some((slot, index) => {
      const previous = index === 0 ? original.shootSlot : original.makeupSlot;
      return ['startTime', 'endTime', 'staffId', 'roomId'].some(
        (key) => slot?.[key] !== previous?.[key],
      );
    });

  const validation = {};
  if (!dateValid) validation.date = 'Chọn ngày hợp lệ.';
  validateSlotTimes('shootSlot', shootSlot, validation);
  if (makeupSlot) {
    validateSlotTimes('makeupSlot', makeupSlot, validation);
    validateMakeupEnd(makeupSlot, shootSlot, validation);
  }
  if (availability.status === 'ready') {
    if (!photographers.some(({ id }) => id === shootSlot.staffId))
      validation['shootSlot.staffId'] = 'Chọn nhiếp ảnh gia.';
    if (!rooms.some(({ id }) => id === shootSlot.roomId))
      validation['shootSlot.roomId'] = 'Chọn phòng chụp.';
    if (makeupSlot && !artists.some(({ id }) => id === makeupSlot.staffId))
      validation['makeupSlot.staffId'] = 'Chọn nhân viên trang điểm.';
  }
  const checkBody =
    changed &&
    availability.status === 'ready' &&
    !Object.keys(validation).length
      ? JSON.stringify({
          date: shootDate,
          shootSlot: payload.shootSlot,
          makeupSlot: payload.makeupSlot,
          excludeBookingId: booking.id,
        })
      : null;
  const currentCheck =
    checkBody && check?.body === checkBody && check.revision === revision
      ? check
      : null;
  const result = currentCheck?.result;
  const countError =
    canEditCount &&
    (!/^\d+$/.test(count) || Number(count) < 1 || Number(count) > 1000)
      ? 'Nhập số nguyên từ 1 đến 1000.'
      : '';
  const errors = {
    ...validation,
    ...currentCheck?.feedback?.errors,
    ...feedback.errors,
  };
  const canSave = result?.hasConflict === false && !countError;

  useEffect(() => {
    if (!checkBody) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const result = await checkSchedule(JSON.parse(checkBody), {
          token,
          signal: controller.signal,
        });
        if (!controller.signal.aborted)
          setCheck({ body: checkBody, revision, result });
      } catch (error) {
        if (!controller.signal.aborted) {
          setCheck({
            body: checkBody,
            revision,
            feedback: formError(error, scheduleFields),
          });
        }
      }
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [checkBody, revision, token]);

  function edit(values) {
    setDraft((previous) => ({ ...previous, ...values }));
    setFeedback({ errors: {} });
    setRevision((previous) => previous + 1);
  }

  function selectSuggestion(suggestion) {
    edit({
      shootDate: suggestion.date,
      shootSlot: suggestion.shootSlot,
      makeupSlot: suggestion.makeupSlot,
    });
  }

  async function submit(event) {
    event.preventDefault();
    if (busy || !canSave) return;
    setFeedback({ errors: {} });
    try {
      await onSave(payload);
    } catch (error) {
      if (
        error.code === 'SCHEDULE_CONFLICT' &&
        Array.isArray(error.details?.[0]?.suggestedSlots)
      ) {
        setCheck({
          body: checkBody,
          revision,
          result: {
            hasConflict: true,
            conflicts: error.details.map(({ field, message }) => ({
              resourceId: field,
              reason: message,
            })),
            suggestedSlots: error.details[0].suggestedSlots,
          },
        });
      } else {
        setFeedback(formError(error, patchFields));
      }
    }
  }

  return (
    <section className={`${panel} space-y-3 p-4`}>
      <h2 className={heading}>Đổi lịch chụp</h2>
      <form noValidate onSubmit={submit}>
        <fieldset
          disabled={busy}
          className="m-0 min-w-0 space-y-3 border-0 p-0"
        >
          <AdminChatField
            name="shootDate"
            label="Ngày chụp"
            type="date"
            required
            value={shootDate}
            error={errors.date}
            onChange={(event) => edit({ shootDate: event.target.value })}
          />
          <LoadState resource={availability} label="nhân sự và phòng chụp" />
          <SlotFields
            name="shootSlot"
            label="Chụp ảnh"
            slot={shootSlot}
            staff={photographers}
            rooms={rooms}
            errors={errors}
            edit={edit}
          />
          {makeupSlot && (
            <SlotFields
              name="makeupSlot"
              label="Trang điểm"
              slot={makeupSlot}
              staff={artists}
              errors={errors}
              edit={edit}
            />
          )}
          {canEditCount && (
            <AdminChatField
              name="soLuongNguoi"
              label="Số người"
              type="number"
              min={1}
              max={1000}
              step={1}
              value={count}
              error={countError || errors.soLuongNguoi}
              onChange={(event) => {
                setCount(event.target.value);
                setFeedback({ errors: {} });
              }}
            />
          )}
          <AdminChatField
            name="reason"
            label="Lý do thay đổi (tùy chọn)"
            rows={2}
            maxLength={300}
            value={reason}
            error={errors.reason}
            onChange={(event) => {
              setReason(event.target.value);
              setFeedback({ errors: {} });
            }}
          />
          {checkBody && !currentCheck && (
            <p role="status" className="m-0 text-sm">
              Đang kiểm tra trùng lịch…
            </p>
          )}
          {currentCheck?.feedback && (
            <div className="flex flex-wrap items-center gap-2">
              <FormError>{currentCheck.feedback.failure}</FormError>
              <button
                type="button"
                className={chatButton}
                onClick={() => setRevision((previous) => previous + 1)}
              >
                Thử lại
              </button>
            </div>
          )}
          {result && (
            <ScheduleCheckResult
              result={result}
              shootSlot={shootSlot}
              onSelectSuggestion={selectSuggestion}
            />
          )}
          {result?.hasConflict && (
            <button
              type="button"
              className={chatButton}
              onClick={() => setRevision((previous) => previous + 1)}
            >
              Kiểm tra lại
            </button>
          )}
          <FormError>{feedback.failure}</FormError>
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              className={chatPrimaryButton}
              disabled={!canSave}
            >
              Lưu thay đổi
            </button>
            <button type="button" className={chatButton} onClick={onClose}>
              Đóng form
            </button>
          </div>
        </fieldset>
      </form>
    </section>
  );
}
