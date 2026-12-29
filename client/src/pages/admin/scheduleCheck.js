import { apiFetch } from '../../api/apiFetch.js';

const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;
export const scheduleFields = {
  date: 'date',
  shootDate: 'date',
  note: 'note',
  changeReason: 'changeReason',
  reason: 'reason',
  shootSlot: 'shootSlot',
  makeupSlot: 'makeupSlot',
  'shootSlot.startTime': 'shootSlot.startTime',
  'shootSlot.endTime': 'shootSlot.endTime',
  'shootSlot.staffId': 'shootSlot.staffId',
  'shootSlot.roomId': 'shootSlot.roomId',
  'makeupSlot.startTime': 'makeupSlot.startTime',
  'makeupSlot.endTime': 'makeupSlot.endTime',
  'makeupSlot.staffId': 'makeupSlot.staffId',
};

export function slotPayload(slot) {
  const { startTime, endTime, staffId, roomId } = slot;
  return {
    startTime,
    endTime,
    staffId,
    ...(roomId !== undefined && { roomId }),
  };
}

export function validateSlotTimes(name, slot, errors) {
  const startValid = timePattern.test(slot.startTime);
  const endValid = timePattern.test(slot.endTime);
  if (!startValid) errors[`${name}.startTime`] = 'Chọn giờ bắt đầu.';
  if (!endValid) errors[`${name}.endTime`] = 'Chọn giờ kết thúc.';
  else if (startValid && slot.endTime <= slot.startTime) {
    errors[`${name}.endTime`] = 'Giờ kết thúc phải sau giờ bắt đầu.';
  }
}

export function validateMakeupEnd(makeupSlot, shootSlot, errors) {
  if (
    !errors['makeupSlot.endTime'] &&
    timePattern.test(shootSlot.startTime) &&
    makeupSlot.endTime > shootSlot.startTime
  ) {
    errors['makeupSlot.endTime'] =
      'Trang điểm phải kết thúc trước hoặc đúng giờ bắt đầu chụp.';
  }
}

export async function checkSchedule(body, { token, signal } = {}) {
  try {
    return await apiFetch('/api/schedule/check', {
      method: 'POST',
      token,
      signal,
      body,
    });
  } catch (error) {
    if (error.code === 'SCHEDULE_CONFLICT' && error.body?.hasConflict)
      return error.body;
    throw error;
  }
}
