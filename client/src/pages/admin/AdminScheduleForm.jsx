import { useRef, useState } from 'react';
import { chatButton, chatPrimaryButton } from '../../chat/ChatHistory.jsx';
import AdminChatField, { FormError } from './AdminChatField.jsx';
import { formError, heading, validDate } from './adminChatData.js';

import ScheduleCheckResult from './ScheduleCheckResult.jsx';
import {
  checkSchedule,
  scheduleFields,
  slotPayload,
  validateMakeupEnd,
  validateSlotTimes,
} from './scheduleCheck.js';

const emptySlot = { startTime: '', endTime: '', staffId: '' };

function validateSlot(name, slot, staff, rooms, errors) {
  validateSlotTimes(name, slot, errors);
  if (!staff.some(({ id }) => id === slot.staffId))
    errors[`${name}.staffId`] = 'Chọn nhân sự.';
  if (rooms && !rooms.some(({ id }) => id === slot.roomId))
    errors[`${name}.roomId`] = 'Chọn phòng chụp.';
}

function SlotFields({ name, label, slot, staff, rooms, errors, update }) {
  function field(key, text) {
    return {
      name: `${name}.${key}`,
      label: text,
      error: errors[`${name}.${key}`],
      value: slot[key],
      required: true,
      onChange: (event) => update(name, key, event.target.value),
    };
  }
  return (
    <fieldset
      className="m-0 min-w-0 space-y-2 rounded-lg border border-solid border-slate-200 p-3"
      aria-describedby={errors[name] ? `${name}-error` : undefined}
    >
      <legend className="px-1 text-sm font-semibold">{label}</legend>
      {errors[name] && (
        <p
          id={`${name}-error`}
          role="alert"
          className="m-0 text-sm text-rose-800"
        >
          {errors[name]}
        </p>
      )}
      <div className="grid grid-cols-2 gap-2">
        <AdminChatField {...field('startTime', 'Giờ bắt đầu')} type="time" />
        <AdminChatField {...field('endTime', 'Giờ kết thúc')} type="time" />
      </div>
      <AdminChatField
        {...field('staffId', rooms ? 'Nhiếp ảnh gia' : 'Nhân viên trang điểm')}
        options={staff}
      />
      {rooms && (
        <AdminChatField {...field('roomId', 'Phòng chụp')} options={rooms} />
      )}
    </fieldset>
  );
}

export default function AdminScheduleForm({
  date,
  setDate,
  availability,
  inquiry,
  needsMakeup,
  token,
  canPropose,
  unavailable,
  propose,
}) {
  const [shootSlot, setShootSlot] = useState(() => ({
    ...emptySlot,
    startTime: inquiry?.preferredStartTime ?? '',
    roomId: '',
  }));
  const [makeupSlot, setMakeupSlot] = useState(emptySlot);
  const [includeMakeup, setIncludeMakeup] = useState(false);
  const [note, setNote] = useState('');
  const [changeReason, setChangeReason] = useState('');
  const [feedback, setFeedback] = useState({ errors: {} });
  const [check, setCheck] = useState(null);
  const [busy, setBusy] = useState(null);
  const inFlight = useRef(false);
  const withMakeup = needsMakeup || includeMakeup;
  const staff = availability.data?.staff ?? [];
  const photographers = staff
    .filter(({ specialty }) => specialty === 'Photographer')
    .map(({ staffId, staffName }) => ({ id: staffId, name: staffName }));
  const artists = staff
    .filter(({ specialty }) => specialty === 'Make-up')
    .map(({ staffId, staffName }) => ({ id: staffId, name: staffName }));
  const rooms = (availability.data?.rooms ?? []).map(
    ({ roomId, roomName }) => ({ id: roomId, name: roomName }),
  );
  const slots = {
    shootSlot: slotPayload(shootSlot),
    makeupSlot: withMakeup ? slotPayload(makeupSlot) : null,
  };
  const checkKey = JSON.stringify({ date, ...slots });
  const result = check?.key === checkKey ? check.data : null;
  const { errors, failure } = feedback;

  function clearErrors(...names) {
    setFeedback((previous) => ({
      errors: {
        ...previous.errors,
        ...Object.fromEntries(names.map((name) => [name, undefined])),
      },
    }));
  }

  function updateSlot(name, field, value) {
    const update = name === 'shootSlot' ? setShootSlot : setMakeupSlot;
    update((previous) => ({ ...previous, [field]: value }));
    clearErrors(name, `${name}.${field}`);
  }

  function selectSuggestion(suggestion) {
    setDate(suggestion.date);
    setShootSlot(slotPayload(suggestion.shootSlot));
    setMakeupSlot(
      suggestion.makeupSlot ? slotPayload(suggestion.makeupSlot) : emptySlot,
    );
    setIncludeMakeup(Boolean(suggestion.makeupSlot));
    setChangeReason(
      (previous) =>
        previous ||
        result.conflicts
          .map(({ reason }) => reason)
          .join('; ')
          .slice(0, 300),
    );
    setFeedback({ errors: {} });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const isProposal = event.nativeEvent.submitter?.value === 'proposal';
    if (inFlight.current || unavailable || (isProposal && !canPropose)) return;

    const errors = {};
    if (!validDate(date)) errors.date = 'Chọn ngày hợp lệ.';
    validateSlot('shootSlot', shootSlot, photographers, rooms, errors);
    if (withMakeup) {
      validateSlot('makeupSlot', makeupSlot, artists, null, errors);
      validateMakeupEnd(makeupSlot, shootSlot, errors);
    }
    if (isProposal && note.length > 300) errors.note = 'Nhập tối đa 300 ký tự.';
    if (isProposal && changeReason.length > 300)
      errors.changeReason = 'Nhập tối đa 300 ký tự.';
    setFeedback({ errors });
    if (Object.keys(errors).length) return;

    inFlight.current = true;
    setBusy(isProposal ? 'proposal' : 'check');
    if (!isProposal) setCheck(null);
    try {
      if (!isProposal || !result || result.hasConflict) {
        const data = await checkSchedule({ date, ...slots }, { token });
        setCheck({ key: checkKey, data });
        if (!isProposal || data.hasConflict) return;
      }
      if (
        await propose({
          shootDate: date,
          ...slots,
          note: note.trim(),
          changeReason: changeReason.trim(),
        })
      ) {
        setNote('');
        setChangeReason('');
      }
    } catch (error) {
      setFeedback(formError(error, scheduleFields));
      if (error.code === 'SCHEDULE_CONFLICT') setCheck(null);
    } finally {
      inFlight.current = false;
      setBusy(null);
    }
  }

  return (
    <section className="space-y-3 p-4" aria-labelledby="admin-clash-check">
      <h2 id="admin-clash-check" className={heading}>
        Kiểm tra trùng lịch
      </h2>
      <form noValidate onSubmit={handleSubmit}>
        <fieldset
          disabled={Boolean(busy) || unavailable}
          className="m-0 min-w-0 space-y-3 border-0 p-0"
        >
          <legend className="sr-only">Khung giờ kiểm tra và đề xuất</legend>
          <AdminChatField
            name="date"
            label="Ngày chụp"
            type="date"
            required
            value={date}
            error={errors.date}
            onChange={(event) => {
              setDate(event.target.value);
              clearErrors('date');
            }}
          />
          <SlotFields
            name="shootSlot"
            label="Chụp ảnh"
            slot={shootSlot}
            staff={photographers}
            rooms={rooms}
            errors={errors}
            update={updateSlot}
          />
          <label className="flex min-h-[44px] items-center gap-2 text-sm font-semibold">
            <input
              type="checkbox"
              checked={withMakeup}
              disabled={needsMakeup}
              onChange={(event) => {
                setIncludeMakeup(event.target.checked);
                setFeedback({ errors: {} });
              }}
            />
            Có trang điểm
          </label>
          {withMakeup && (
            <SlotFields
              name="makeupSlot"
              label="Trang điểm"
              slot={makeupSlot}
              staff={artists}
              errors={errors}
              update={updateSlot}
            />
          )}
          <button type="submit" value="check" className={chatButton}>
            {busy === 'check' ? 'Đang kiểm tra…' : 'Kiểm tra trùng lịch'}
          </button>
          {result && (
            <ScheduleCheckResult
              result={result}
              shootSlot={shootSlot}
              onSelectSuggestion={selectSuggestion}
            />
          )}
          {canPropose && (
            <>
              <AdminChatField
                name="changeReason"
                label="Lý do đổi lịch"
                value={changeReason}
                maxLength={300}
                error={errors.changeReason}
                onChange={(event) => {
                  setChangeReason(event.target.value);
                  clearErrors('changeReason');
                }}
              />
              <AdminChatField
                name="note"
                label="Ghi chú gửi khách"
                value={note}
                rows={2}
                maxLength={300}
                error={errors.note}
                onChange={(event) => {
                  setNote(event.target.value);
                  clearErrors('note');
                }}
              />
              <button
                type="submit"
                value="proposal"
                className={chatPrimaryButton}
              >
                {busy === 'proposal' ? 'Đang gửi đề xuất…' : 'Gửi đề xuất giờ'}
              </button>
            </>
          )}
          <FormError>{failure}</FormError>
        </fieldset>
      </form>
    </section>
  );
}
