import { useRef, useState } from 'react'
import { apiFetch } from '../../api/apiFetch.js'
import { chatButton } from '../../chat/ChatHistory.jsx'
import AdminChatField, { FormError } from './AdminChatField.jsx'
import { formError, heading, timeRange, validDate } from './adminChatData.js'

const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/
const emptySlot = { startTime: '', endTime: '', staffId: '' }
const scheduleFields = {
  date: 'date', shootDate: 'date', note: 'note', changeReason: 'changeReason',
  shootSlot: 'shootSlot', makeupSlot: 'makeupSlot',
  'shootSlot.startTime': 'shootSlot.startTime', 'shootSlot.endTime': 'shootSlot.endTime',
  'shootSlot.staffId': 'shootSlot.staffId', 'shootSlot.roomId': 'shootSlot.roomId',
  'makeupSlot.startTime': 'makeupSlot.startTime', 'makeupSlot.endTime': 'makeupSlot.endTime',
  'makeupSlot.staffId': 'makeupSlot.staffId',
}

function slotPayload(slot) {
  const { startTime, endTime, staffId, roomId } = slot
  return { startTime, endTime, staffId, ...(roomId !== undefined && { roomId }) }
}

function validateSlot(name, slot, staff, rooms, errors) {
  const startValid = timePattern.test(slot.startTime)
  const endValid = timePattern.test(slot.endTime)
  if (!startValid) errors[`${name}.startTime`] = 'Chọn giờ bắt đầu.'
  if (!endValid) errors[`${name}.endTime`] = 'Chọn giờ kết thúc.'
  else if (startValid && slot.endTime <= slot.startTime) {
    errors[`${name}.endTime`] = 'Giờ kết thúc phải sau giờ bắt đầu.'
  }
  if (!staff.some(({ id }) => id === slot.staffId)) errors[`${name}.staffId`] = 'Chọn nhân sự.'
  if (rooms && !rooms.some(({ id }) => id === slot.roomId)) errors[`${name}.roomId`] = 'Chọn phòng chụp.'
}

function SlotFields({ name, label, slot, staff, rooms, errors, update }) {
  function field(key, text) {
    return {
      name: `${name}.${key}`, label: text, error: errors[`${name}.${key}`],
      value: slot[key], required: true, onChange: (event) => update(name, key, event.target.value),
    }
  }
  return (
    <fieldset className="m-0 min-w-0 space-y-2 rounded-lg border border-solid border-slate-200 p-3"
      aria-describedby={errors[name] ? `${name}-error` : undefined}>
      <legend className="px-1 text-sm font-semibold">{label}</legend>
      {errors[name] && <p id={`${name}-error`} role="alert" className="m-0 text-sm text-rose-800">{errors[name]}</p>}
      <div className="grid grid-cols-2 gap-2">
        <AdminChatField {...field('startTime', 'Giờ bắt đầu')} type="time" />
        <AdminChatField {...field('endTime', 'Giờ kết thúc')} type="time" />
      </div>
      <AdminChatField {...field('staffId', rooms ? 'Nhiếp ảnh gia' : 'Nhân viên trang điểm')} options={staff} />
      {rooms && <AdminChatField {...field('roomId', 'Phòng chụp')} options={rooms} />}
    </fieldset>
  )
}

export default function AdminScheduleForm({
  date, setDate, availability, inquiry, needsMakeup, token, canPropose, unavailable, propose,
}) {
  const [shootSlot, setShootSlot] = useState(() => ({
    ...emptySlot, startTime: inquiry?.preferredStartTime ?? '', roomId: '',
  }))
  const [makeupSlot, setMakeupSlot] = useState(emptySlot)
  const [includeMakeup, setIncludeMakeup] = useState(false)
  const [note, setNote] = useState('')
  const [changeReason, setChangeReason] = useState('')
  const [feedback, setFeedback] = useState({ errors: {} })
  const [check, setCheck] = useState(null)
  const [busy, setBusy] = useState(null)
  const inFlight = useRef(false)
  const withMakeup = needsMakeup || includeMakeup
  const staff = availability.data?.staff ?? []
  const photographers = staff.filter(({ specialty }) => specialty === 'Photographer')
    .map(({ staffId, staffName }) => ({ id: staffId, name: staffName }))
  const artists = staff.filter(({ specialty }) => specialty === 'Make-up')
    .map(({ staffId, staffName }) => ({ id: staffId, name: staffName }))
  const rooms = (availability.data?.rooms ?? []).map(({ roomId, roomName }) => ({ id: roomId, name: roomName }))
  const slots = {
    shootSlot: slotPayload(shootSlot),
    makeupSlot: withMakeup ? slotPayload(makeupSlot) : null,
  }
  const checkKey = JSON.stringify({ date, ...slots })
  const result = check?.key === checkKey ? check.data : null
  const { errors, failure } = feedback

  function clearErrors(...names) {
    setFeedback((previous) => ({
      errors: { ...previous.errors, ...Object.fromEntries(names.map((name) => [name, undefined])) },
    }))
  }

  function updateSlot(name, field, value) {
    const update = name === 'shootSlot' ? setShootSlot : setMakeupSlot
    update((previous) => ({ ...previous, [field]: value }))
    clearErrors(name, `${name}.${field}`)
  }

  function selectSuggestion(suggestion) {
    setDate(suggestion.date)
    setShootSlot(slotPayload(suggestion.shootSlot))
    setMakeupSlot(suggestion.makeupSlot ? slotPayload(suggestion.makeupSlot) : emptySlot)
    setIncludeMakeup(Boolean(suggestion.makeupSlot))
    setChangeReason((previous) => previous || result.conflicts.map(({ reason }) => reason).join('; ').slice(0, 300))
    setFeedback({ errors: {} })
  }

  async function handleSubmit(event) {
    event.preventDefault()
    const isProposal = event.nativeEvent.submitter?.value === 'proposal'
    if (inFlight.current || unavailable || (isProposal && !canPropose)) return

    const errors = {}
    if (!validDate(date)) errors.date = 'Chọn ngày hợp lệ.'
    validateSlot('shootSlot', shootSlot, photographers, rooms, errors)
    if (withMakeup) {
      validateSlot('makeupSlot', makeupSlot, artists, null, errors)
      if (!errors['makeupSlot.endTime'] && timePattern.test(shootSlot.startTime) && makeupSlot.endTime > shootSlot.startTime) {
        errors['makeupSlot.endTime'] = 'Trang điểm phải kết thúc trước hoặc đúng giờ bắt đầu chụp.'
      }
    }
    if (isProposal && note.length > 300) errors.note = 'Nhập tối đa 300 ký tự.'
    if (isProposal && changeReason.length > 300) errors.changeReason = 'Nhập tối đa 300 ký tự.'
    setFeedback({ errors })
    if (Object.keys(errors).length) return

    inFlight.current = true
    setBusy(isProposal ? 'proposal' : 'check')
    if (!isProposal) setCheck(null)
    try {
      if (!isProposal || !result || result.hasConflict) {
        const data = await apiFetch('/api/schedule/check', { method: 'POST', token, body: { date, ...slots } })
        setCheck({ key: checkKey, data })
        if (!isProposal || data.hasConflict) return
      }
      if (await propose({ shootDate: date, ...slots, note: note.trim(), changeReason: changeReason.trim() })) {
        setNote('')
        setChangeReason('')
      }
    } catch (error) {
      setFeedback(formError(error, scheduleFields))
      if (error.code === 'SCHEDULE_CONFLICT') setCheck(null)
    } finally {
      inFlight.current = false
      setBusy(null)
    }
  }

  return (
    <section className="space-y-3 border-0 border-t border-solid border-slate-200 p-4" aria-labelledby="admin-clash-check">
      <h2 id="admin-clash-check" className={heading}>Kiểm tra trùng lịch</h2>
      <form noValidate onSubmit={handleSubmit}>
        <fieldset disabled={Boolean(busy) || unavailable} className="m-0 min-w-0 space-y-3 border-0 p-0">
          <legend className="sr-only">Khung giờ kiểm tra và đề xuất</legend>
          <AdminChatField name="date" label="Ngày chụp" type="date" required value={date}
            error={errors.date} onChange={(event) => { setDate(event.target.value); clearErrors('date') }} />
          <SlotFields name="shootSlot" label="Chụp ảnh" slot={shootSlot} staff={photographers} rooms={rooms}
            errors={errors} update={updateSlot} />
          <label className="flex min-h-[44px] items-center gap-2 text-sm font-semibold">
            <input type="checkbox" checked={withMakeup} disabled={needsMakeup}
              onChange={(event) => { setIncludeMakeup(event.target.checked); setFeedback({ errors: {} }) }} />
            Có trang điểm
          </label>
          {withMakeup && <SlotFields name="makeupSlot" label="Trang điểm" slot={makeupSlot} staff={artists}
            errors={errors} update={updateSlot} />}
          <button type="submit" value="check" className={chatButton}>{busy === 'check' ? 'Đang kiểm tra…' : 'Kiểm tra trùng lịch'}</button>
          {result && (
            <div aria-live="polite" className="space-y-2 rounded-xl bg-slate-50 p-3 text-sm">
              <p className="m-0 font-semibold">{result.hasConflict ? 'Có trùng lịch' : 'Không trùng lịch'} · {timeRange(shootSlot)}</p>
              {result.hasConflict && <ul className="m-0 pl-5">
                {result.conflicts.map(({ resourceId, conflictStart, conflictEnd, reason }, index) => (
                  <li key={`${resourceId}-${conflictStart}-${conflictEnd}-${index}`}>{reason}</li>
                ))}
              </ul>}
              {result.suggestedSlots.length > 0 && (
                <>
                  <p className="m-0 font-semibold">Giờ trống gợi ý</p>
                  <ul className="m-0 list-none space-y-2 p-0">
                    {result.suggestedSlots.map((suggestion) => (
                      <li key={`${suggestion.date}-${suggestion.shootSlot.startTime}`}>
                        <button type="button" className={`${chatButton} text-left [overflow-wrap:anywhere]`}
                          onClick={() => selectSuggestion(suggestion)}>
                          {suggestion.date.split('-').reverse().join('/')} · Chụp {timeRange(suggestion.shootSlot)} · {suggestion.shootSlot.staffName} · {suggestion.shootSlot.roomName}
                          {suggestion.makeupSlot && <span className="block">Trang điểm {timeRange(suggestion.makeupSlot)} · {suggestion.makeupSlot.staffName}</span>}
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          )}
          {canPropose && (
            <>
              <AdminChatField name="changeReason" label="Lý do đổi lịch" value={changeReason} maxLength={300}
                error={errors.changeReason} onChange={(event) => { setChangeReason(event.target.value); clearErrors('changeReason') }} />
              <AdminChatField name="note" label="Ghi chú gửi khách" value={note} rows={2} maxLength={300}
                error={errors.note} onChange={(event) => { setNote(event.target.value); clearErrors('note') }} />
              <button type="submit" value="proposal" className={chatButton}>
                {busy === 'proposal' ? 'Đang gửi đề xuất…' : 'Gửi đề xuất giờ'}
              </button>
            </>
          )}
          <FormError>{failure}</FormError>
        </fieldset>
      </form>
    </section>
  )
}
