import {
  NOT_FOUND,
  OUTSIDE_BUSINESS_HOURS,
  SCHEDULE_CONFLICT,
  VALIDATION_ERROR,
} from './errors.mjs';
import { isDate, isObject, isTime } from './input.mjs';
import { bookings, schedule, settings } from './state.mjs';

const staffDirectory = new Map();
const roomDirectory = new Map();
for (const { staff, rooms } of schedule) {
  for (const { busySlots, ...resource } of staff)
    staffDirectory.set(resource.staffId, resource);
  for (const { busySlots, ...resource } of rooms)
    roomDirectory.set(resource.roomId, resource);
}

export function getStudioDay(date) {
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
  const weekend = weekday === 0 || weekday === 6;
  return {
    date,
    dayType: weekend ? 'weekend' : 'weekday',
    studioHours: weekend ? settings.weekendHours : settings.weekdayHours,
  };
}

function slotDetails(slot, field, needsRoom) {
  if (!isObject(slot))
    return [{ field, message: `${field} must be an object.` }];

  const details = [];
  for (const key of ['startTime', 'endTime']) {
    if (!isTime(slot[key])) {
      details.push({
        field: `${field}.${key}`,
        message: `${key} must use HH:mm format.`,
      });
    }
  }
  for (const key of needsRoom ? ['staffId', 'roomId'] : ['staffId']) {
    if (typeof slot[key] !== 'string' || !slot[key].trim()) {
      details.push({
        field: `${field}.${key}`,
        message: `${key} is required.`,
      });
    }
  }
  if (
    isTime(slot.startTime) &&
    isTime(slot.endTime) &&
    slot.endTime <= slot.startTime
  ) {
    details.push({
      field: `${field}.endTime`,
      message: 'endTime must be after startTime.',
    });
  }
  return details;
}

function makeSlot({ startTime, endTime }, { staffId, staffName }, room) {
  return { startTime, endTime, staffId, staffName, ...room };
}

export function validateSchedule(
  payload,
  { dateField = 'date', details = [] } = {},
) {
  const { makeupSlot, shootSlot, excludeBookingId } = payload;
  const date = payload[dateField];
  if (!isDate(date)) {
    details.push({
      field: dateField,
      message: `${dateField} must use YYYY-MM-DD format.`,
    });
  }
  if (makeupSlot != null)
    details.push(...slotDetails(makeupSlot, 'makeupSlot', false));
  details.push(...slotDetails(shootSlot, 'shootSlot', true));
  if (
    isTime(makeupSlot?.endTime) &&
    isTime(shootSlot?.startTime) &&
    makeupSlot.endTime > shootSlot.startTime &&
    !details.some(({ field }) => field === 'makeupSlot.endTime')
  ) {
    details.push({
      field: 'makeupSlot.endTime',
      message: 'Make-up must finish on or before the shoot starts.',
    });
  }
  if (
    excludeBookingId !== undefined &&
    (typeof excludeBookingId !== 'string' || !excludeBookingId.trim())
  ) {
    details.push({
      field: 'excludeBookingId',
      message: 'excludeBookingId must be a booking code.',
    });
  }
  if (details.length)
    return {
      error: {
        code: VALIDATION_ERROR,
        message: 'Invalid schedule payload.',
        details,
      },
    };

  const day = getStudioDay(date);
  const { openTime, closeTime } = day.studioHours;
  const hoursDetails = [];
  let hoursMessage;
  for (const [field, slot] of Object.entries({ makeupSlot, shootSlot })) {
    if (!slot || (slot.startTime >= openTime && slot.endTime <= closeTime))
      continue;
    const weekend = day.dayType === 'weekend';
    hoursMessage ??= `Khung giờ yêu cầu (${slot.startTime}–${slot.endTime}) nằm ngoài giờ mở cửa ${weekend ? 'cuối tuần' : 'ngày thường'} của studio (${openTime}–${closeTime}).`;
    hoursDetails.push({
      field,
      message: `Giờ mở cửa ${weekend ? 'T7–CN' : 'T2–T6'} là ${openTime}–${closeTime}.`,
    });
  }
  if (hoursDetails.length) {
    return {
      error: {
        code: OUTSIDE_BUSINESS_HOURS,
        message: hoursMessage,
        details: hoursDetails,
      },
    };
  }

  const makeupArtist = staffDirectory.get(makeupSlot?.staffId);
  const photographer = staffDirectory.get(shootSlot.staffId);
  const room = roomDirectory.get(shootSlot.roomId);
  if (makeupSlot && makeupArtist?.specialty !== 'Make-up') {
    return {
      error: {
        code: NOT_FOUND,
        message: `Make-up artist '${makeupSlot.staffId}' was not found.`,
      },
    };
  }
  if (photographer?.specialty !== 'Photographer') {
    return {
      error: {
        code: NOT_FOUND,
        message: `Photographer '${shootSlot.staffId}' was not found.`,
      },
    };
  }
  if (!room)
    return {
      error: {
        code: NOT_FOUND,
        message: `Room '${shootSlot.roomId}' was not found.`,
      },
    };
  if (
    excludeBookingId &&
    !bookings.some(
      ({ id, bookingCode }) =>
        id === excludeBookingId || bookingCode === excludeBookingId,
    )
  ) {
    return {
      error: {
        code: NOT_FOUND,
        message: `Booking '${excludeBookingId}' was not found.`,
      },
    };
  }

  return {
    day,
    slots: {
      makeupSlot: makeupSlot ? makeSlot(makeupSlot, makeupArtist) : null,
      shootSlot: makeSlot(shootSlot, photographer, room),
    },
  };
}

function dailyReservations(date, excludeBookingId) {
  const staff = new Map([...staffDirectory.keys()].map((id) => [id, []]));
  const rooms = new Map([...roomDirectory.keys()].map((id) => [id, []]));
  for (const entry of schedule) {
    if (entry.date !== date) continue;
    for (const { staffId, busySlots } of entry.staff)
      staff.get(staffId).push(...busySlots);
    for (const { roomId, busySlots } of entry.rooms)
      rooms.get(roomId).push(...busySlots);
  }

  for (const booking of bookings) {
    if (
      (excludeBookingId &&
        (booking.id === excludeBookingId ||
          booking.bookingCode === excludeBookingId)) ||
      !['Đã đặt lịch', 'Hoàn thành'].includes(booking.status) ||
      booking.schedule?.shootDate !== date
    )
      continue;
    const { makeupSlot, shootSlot } = booking.schedule;
    for (const slot of [makeupSlot, shootSlot]) {
      if (!slot) continue;
      const { staffId, roomId, startTime, endTime } = slot;
      const staffName = staffDirectory.get(staffId)?.staffName;
      const roomName = roomDirectory.get(roomId)?.roomName;
      const window = `${startTime}–${endTime}`;
      staff
        .get(staffId)
        ?.push({ startTime, endTime, reason: `${staffName} bận ${window}` });
      rooms
        .get(roomId)
        ?.push({ startTime, endTime, reason: `${roomName} bận ${window}` });
    }
  }

  for (const busySlots of [...staff.values(), ...rooms.values()]) {
    busySlots.sort((a, b) => a.startTime.localeCompare(b.startTime));
  }
  return { staff, rooms };
}

function findConflicts({ makeupSlot, shootSlot }, { staff, rooms }) {
  const conflicts = [];
  const details = [];
  for (const [field, slot] of Object.entries({ makeupSlot, shootSlot })) {
    if (!slot) continue;
    const resources = [
      [
        'staff',
        slot.staffId,
        staffDirectory.get(slot.staffId)?.staffName,
        staff.get(slot.staffId),
      ],
      [
        'room',
        slot.roomId,
        roomDirectory.get(slot.roomId)?.roomName,
        rooms.get(slot.roomId),
      ],
    ];
    for (const [
      resourceType,
      resourceId,
      resourceName,
      busySlots,
    ] of resources) {
      for (const { startTime, endTime, reason } of busySlots ?? []) {
        if (slot.startTime < endTime && startTime < slot.endTime) {
          conflicts.push({
            resourceType,
            resourceId,
            resourceName,
            conflictStart: startTime,
            conflictEnd: endTime,
            reason,
          });
          details.push({ field, message: reason });
        }
      }
    }
  }
  return { conflicts, details };
}

// Pass validated slots. Exclude the booking itself when checking a reschedule.
export function checkScheduleConflict(date, slots, excludeBookingId) {
  return findConflicts(slots, dailyReservations(date, excludeBookingId));
}

export function scheduleConflictError({ details }) {
  return { code: SCHEDULE_CONFLICT, message: details[0].message, details };
}

function toMinutes(time) {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

function toTime(minutes) {
  return [Math.floor(minutes / 60), minutes % 60]
    .map((part) => String(part).padStart(2, '0'))
    .join(':');
}

function shiftSlot(slot, offset) {
  if (!slot) return null;
  return {
    ...slot,
    startTime: toTime(toMinutes(slot.startTime) + offset),
    endTime: toTime(toMinutes(slot.endTime) + offset),
  };
}

export function suggestSlots(
  { date, studioHours },
  { makeupSlot, shootSlot },
  excludeBookingId,
) {
  const start = toMinutes((makeupSlot ?? shootSlot).startTime);
  const earliestOffset = toMinutes(studioHours.openTime) - start;
  const latestOffset =
    toMinutes(studioHours.closeTime) - toMinutes(shootSlot.endTime);
  const reservations = dailyReservations(date, excludeBookingId);
  const suggestions = [];

  // Find the earliest feasible plan, then space suggestions an hour apart.
  let offset = earliestOffset;
  while (offset <= latestOffset && suggestions.length < 3) {
    const slots = {
      makeupSlot: shiftSlot(makeupSlot, offset),
      shootSlot: shiftSlot(shootSlot, offset),
    };
    if (findConflicts(slots, reservations).conflicts.length) {
      offset++;
    } else {
      suggestions.push({ date, ...slots });
      offset += 60;
    }
  }
  return suggestions;
}

function freeSlots(busySlots, { openTime, closeTime }) {
  let cursor = openTime;
  const slots = [];
  for (const slot of busySlots) {
    if (slot.endTime <= cursor) continue;
    const endTime = slot.startTime < closeTime ? slot.startTime : closeTime;
    if (cursor < endTime) slots.push({ startTime: cursor, endTime });
    if (slot.endTime > cursor) cursor = slot.endTime;
    if (cursor >= closeTime) break;
  }
  if (cursor < closeTime) slots.push({ startTime: cursor, endTime: closeTime });
  return slots;
}

export function getAvailability(date) {
  const day = getStudioDay(date);
  const { staff, rooms } = dailyReservations(date);
  return {
    ...day,
    staff: [...staffDirectory.values()].map((resource) => {
      const busySlots = staff.get(resource.staffId);
      return {
        ...resource,
        busySlots,
        freeSlots: freeSlots(busySlots, day.studioHours),
      };
    }),
    rooms: [...roomDirectory.values()].map((resource) => {
      const busySlots = rooms.get(resource.roomId);
      return {
        ...resource,
        busySlots,
        freeSlots: freeSlots(busySlots, day.studioHours),
      };
    }),
  };
}
