import { useEffect, useState } from 'react'
import { chatButton } from '../../chat/ChatHistory.jsx'
import AdminChatField, { FormError } from './AdminChatField.jsx'
import ScheduleCheckResult from './ScheduleCheckResult.jsx'
import { formError, heading, panel, validDate } from './adminChatData.js'
import { checkSchedule, scheduleFields, slotPayload, validateMakeupEnd, validateSlotTimes } from './scheduleCheck.js'

function SlotTimes({ name, label, slot, errors, edit }) {
  return (
    <fieldset className="m-0 min-w-0 space-y-2 rounded-lg border border-solid border-slate-200 p-3">
      <legend className="px-1 text-sm font-semibold">{label}</legend>
      <FormError>{errors[name]}</FormError>
      <div className="grid gap-2 sm:grid-cols-2">
        {[['startTime', 'Giờ bắt đầu'], ['endTime', 'Giờ kết thúc']].map(([key, fieldLabel]) => (
          <AdminChatField key={key} name={`${name}.${key}`} label={fieldLabel} type="time" required
            value={slot[key]} error={errors[`${name}.${key}`]}
            onChange={(event) => edit({ [name]: { ...slot, [key]: event.target.value } })} />
        ))}
      </div>
      <AdminChatField name={`${name}.staffId`} label="Nhân sự" readOnly value={slot.staffName ?? slot.staffId}
        error={errors[`${name}.staffId`]} />
      {name === 'shootSlot' && <AdminChatField name="shootSlot.roomId" label="Phòng chụp" readOnly
        value={slot.roomName ?? slot.roomId} error={errors['shootSlot.roomId']} />}
    </fieldset>
  )
}

export default function AdminRescheduleForm({ booking, token, busy, onSave, onClose }) {
  const [draft, setDraft] = useState(booking.schedule)
  const [revision, setRevision] = useState(0)
  const [check, setCheck] = useState(null)
  const [feedback, setFeedback] = useState({ errors: {} })
  const { shootDate, shootSlot, makeupSlot } = draft
  const payload = {
    shootDate,
    shootSlot: slotPayload(shootSlot),
    makeupSlot: makeupSlot ? slotPayload(makeupSlot) : null,
  }
  const original = booking.schedule
  const changed = shootDate !== original.shootDate || [shootSlot, makeupSlot].some((slot, index) => {
    const previous = index === 0 ? original.shootSlot : original.makeupSlot
    return slot?.startTime !== previous?.startTime || slot?.endTime !== previous?.endTime
  })

  const validation = {}
  if (!validDate(shootDate)) validation.date = 'Chọn ngày hợp lệ.'
  validateSlotTimes('shootSlot', shootSlot, validation)
  if (makeupSlot) {
    validateSlotTimes('makeupSlot', makeupSlot, validation)
    validateMakeupEnd(makeupSlot, shootSlot, validation)
  }
  const checkBody = changed && !Object.keys(validation).length
    ? JSON.stringify({
      date: shootDate, shootSlot: payload.shootSlot, makeupSlot: payload.makeupSlot,
      excludeBookingId: booking.id,
    })
    : null
  const currentCheck = checkBody && check?.body === checkBody && check.revision === revision ? check : null
  const result = currentCheck?.result
  const errors = { ...validation, ...currentCheck?.feedback?.errors, ...feedback.errors }
  const canSave = result?.hasConflict === false

  useEffect(() => {
    if (!checkBody) return
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      try {
        const result = await checkSchedule(JSON.parse(checkBody), { token, signal: controller.signal })
        if (!controller.signal.aborted) setCheck({ body: checkBody, revision, result })
      } catch (error) {
        if (!controller.signal.aborted) {
          setCheck({ body: checkBody, revision, feedback: formError(error, scheduleFields) })
        }
      }
    }, 300)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [checkBody, revision, token])

  function edit(values) {
    setDraft((previous) => ({ ...previous, ...values }))
    setFeedback({ errors: {} })
    setRevision((previous) => previous + 1)
  }

  async function submit(event) {
    event.preventDefault()
    if (busy || !canSave) return
    setFeedback({ errors: {} })
    try {
      await onSave(payload)
    } catch (error) {
      setFeedback(formError(error, scheduleFields))
      if (error.code === 'SCHEDULE_CONFLICT') setRevision((previous) => previous + 1)
    }
  }

  return (
    <section className={`${panel} space-y-3 p-4`}>
      <h2 className={heading}>Đổi lịch chụp</h2>
      <form noValidate onSubmit={submit}>
        <fieldset disabled={busy} className="m-0 min-w-0 space-y-3 border-0 p-0">
          <AdminChatField name="shootDate" label="Ngày chụp" type="date" required value={shootDate}
            error={errors.date} onChange={(event) => edit({ shootDate: event.target.value })} />
          <SlotTimes name="shootSlot" label="Chụp ảnh" slot={shootSlot} errors={errors} edit={edit} />
          {makeupSlot && <SlotTimes name="makeupSlot" label="Trang điểm" slot={makeupSlot} errors={errors} edit={edit} />}
          {!changed && <p className="m-0 text-sm text-slate-600">Chọn ngày hoặc giờ mới để kiểm tra trùng lịch.</p>}
          {checkBody && !currentCheck && <p role="status" className="m-0 text-sm">Đang kiểm tra trùng lịch…</p>}
          {currentCheck?.feedback && (
            <div className="flex flex-wrap items-center gap-2">
              <FormError>{currentCheck.feedback.failure}</FormError>
              <button type="button" className={chatButton} onClick={() => setRevision((previous) => previous + 1)}>
                Thử lại
              </button>
            </div>
          )}
          {result && <ScheduleCheckResult result={result} shootSlot={shootSlot}
            onSelectSuggestion={(suggestion) => edit({
              shootDate: suggestion.date, shootSlot: suggestion.shootSlot, makeupSlot: suggestion.makeupSlot,
            })} />}
          <FormError>{feedback.failure}</FormError>
          <div className="flex flex-wrap gap-2">
            <button type="submit" className={chatButton} disabled={!canSave}>Xác nhận đổi giờ</button>
            <button type="button" className={chatButton} onClick={onClose}>Đóng form</button>
          </div>
        </fieldset>
      </form>
    </section>
  )
}
