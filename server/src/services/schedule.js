import { readSchedule } from '../db/schedule.js';
import { HttpError } from '../middleware/http-error.js';

const minutes = (time) =>
  Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
const time = (value) =>
  `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`;
const object = (value) =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const validTime = (value) =>
  typeof value === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
const validId = (value) =>
  typeof value === 'string' && value.trim().length > 0 && !value.includes('\0');
const invalid = (details) =>
  new HttpError(
    400,
    'VALIDATION_ERROR',
    'Invalid schedule parameters.',
    details,
  );

export function validateDate(value) {
  if (typeof value !== 'string' || !/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(value))
    return false;
  const date = new Date(`${value}T00:00:00+07:00`);
  return (
    Number.isFinite(date.getTime()) &&
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Ho_Chi_Minh',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date) === value
  );
}

export function validateSchedule(input) {
  if (!object(input))
    throw invalid([{ field: 'body', message: 'Must be an object.' }]);
  const details = [];
  const add = (field, message) => {
    if (!details.some((d) => d.field === field))
      details.push({ field, message });
  };
  if (!validateDate(input.date))
    add('date', 'Must be a real date in YYYY-MM-DD format.');
  const result = { date: input.date, makeupSlot: null };
  for (const field of ['makeupSlot', 'shootSlot']) {
    const slot = input[field];
    if (field === 'makeupSlot' && slot == null) continue;
    if (!object(slot)) {
      add(field, 'Must be a slot object.');
      continue;
    }
    for (const key of ['startTime', 'endTime'])
      if (!validTime(slot[key]))
        add(`${field}.${key}`, 'Must be a time in HH:mm format.');
    for (const key of field === 'shootSlot'
      ? ['staffId', 'roomId']
      : ['staffId']) {
      if (!validId(slot[key]))
        add(
          `${field}.${key}`,
          'Must be a non-empty string without NUL characters.',
        );
    }
    if (
      validTime(slot.startTime) &&
      validTime(slot.endTime) &&
      slot.startTime >= slot.endTime
    )
      add(`${field}.endTime`, 'Must be after startTime.');
    result[field] = {
      startTime: slot.startTime,
      endTime: slot.endTime,
      staffId: slot.staffId,
      ...(field === 'shootSlot' ? { roomId: slot.roomId } : {}),
    };
  }
  if (
    validTime(input.makeupSlot?.endTime) &&
    validTime(input.shootSlot?.startTime) &&
    input.makeupSlot.endTime > input.shootSlot.startTime
  )
    add(
      'makeupSlot.endTime',
      'Make-up must finish on or before the shoot starts.',
    );
  if (input.excludeBookingId !== undefined) {
    if (!validId(input.excludeBookingId))
      add(
        'excludeBookingId',
        'Must be a non-empty string without NUL characters.',
      );
    result.excludeBookingId = input.excludeBookingId;
  }
  if (details.length) throw invalid(details);
  return result;
}

function context(date, snapshot) {
  if (!snapshot.settings) throw new Error('Studio settings are missing');
  const weekday = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Ho_Chi_Minh',
    weekday: 'short',
  }).format(new Date(`${date}T00:00:00+07:00`));
  const dayType = ['Sat', 'Sun'].includes(weekday) ? 'weekend' : 'weekday';
  return {
    date,
    dayType,
    studioHours: {
      openTime: snapshot.settings[`${dayType}_open`].slice(0, 5),
      closeTime: snapshot.settings[`${dayType}_close`].slice(0, 5),
    },
  };
}

function segments(input) {
  return [
    ...(input.makeupSlot
      ? [
          {
            field: 'makeupSlot',
            type: 'staff',
            id: input.makeupSlot.staffId,
            ...input.makeupSlot,
          },
        ]
      : []),
    {
      field: 'shootSlot',
      type: 'staff',
      id: input.shootSlot.staffId,
      ...input.shootSlot,
    },
    {
      field: 'shootSlot',
      type: 'room',
      id: input.shootSlot.roomId,
      ...input.shootSlot,
    },
  ];
}
const name = (resource) =>
  resource.resource_type === 'staff' ? resource.full_name : resource.room_name;
const reason = (resource, interval) =>
  `${name(resource)} bận ${interval.start_time}–${interval.end_time}`;
const overlaps = (a, b) => a.startTime < b.end_time && b.start_time < a.endTime;
const resourceFor = (segment, snapshot) =>
  snapshot.resources.find(
    (r) =>
      r.resource_type === segment.type &&
      (segment.type === 'staff' ? r.staff_user_id : r.id) === segment.id,
  );

function conflictsFor(input, snapshot) {
  const conflicts = [];
  const seen = new Set();
  for (const segment of segments(input)) {
    const resource = resourceFor(segment, snapshot);
    for (const interval of snapshot.intervals.filter(
      (i) => i.resource_id === resource.id && overlaps(segment, i),
    )) {
      const key = `${resource.id}\0${interval.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      conflicts.push({
        resourceType: segment.type,
        resourceId: segment.id,
        resourceName: name(resource),
        conflictStart: interval.start_time,
        conflictEnd: interval.end_time,
        reason: reason(resource, interval),
      });
    }
  }
  return conflicts;
}

function assertResources(input, snapshot) {
  if (!snapshot.excluded_exists)
    throw new HttpError(404, 'NOT_FOUND', 'Excluded booking was not found.');
  for (const segment of segments(input)) {
    const resource = resourceFor(segment, snapshot);
    if (!resource)
      throw new HttpError(
        404,
        'NOT_FOUND',
        `Referenced ${segment.type} was not found.`,
      );
  }
}

function assertHours(input, meta) {
  const { openTime, closeTime } = meta.studioHours;
  const slots = ['makeupSlot', 'shootSlot'].filter(
    (field) =>
      input[field] &&
      (input[field].startTime < openTime || input[field].endTime > closeTime),
  );
  if (!slots.length) return;
  const weekend = meta.dayType === 'weekend';
  const slot = input[slots[0]];
  throw new HttpError(
    400,
    'OUTSIDE_BUSINESS_HOURS',
    `Khung giờ yêu cầu (${slot.startTime}–${slot.endTime}) nằm ngoài giờ mở cửa ${weekend ? 'cuối tuần' : 'ngày thường'} của studio (${openTime}–${closeTime}).`,
    slots.map((field) => ({
      field,
      message: `Giờ mở cửa ${weekend ? 'T7–CN' : 'T2–T6'} là ${openTime}–${closeTime}.`,
    })),
  );
}

function suggestions(input, snapshot, meta) {
  const first = input.makeupSlot || input.shootSlot;
  const origin = minutes(first.startTime);
  const open = minutes(meta.studioHours.openTime),
    close = minutes(meta.studioHours.closeTime);
  const lastOffset = minutes(input.shootSlot.endTime) - origin;
  const starts = new Set();
  // Hourly choices are readable; event boundaries also find narrow free windows.
  for (let start = open; start + lastOffset <= close; start += 60)
    starts.add(start);
  starts.add(origin);
  for (const segment of segments(input)) {
    const offset = minutes(segment.startTime) - origin;
    const resource = resourceFor(segment, snapshot);
    for (const interval of snapshot.intervals.filter(
      (i) => i.resource_id === resource.id,
    ))
      starts.add(minutes(interval.end_time) - offset);
  }
  const results = [];
  for (const start of [...starts].sort((a, b) => a - b)) {
    if (start < open || start + lastOffset > close) continue;
    const shifted = { date: input.date, makeupSlot: null };
    for (const field of ['makeupSlot', 'shootSlot'])
      if (input[field]) {
        const slot = input[field];
        const staff = snapshot.resources.find(
          (r) => r.staff_user_id === slot.staffId,
        );
        shifted[field] = {
          ...slot,
          startTime: time(minutes(slot.startTime) + start - origin),
          endTime: time(minutes(slot.endTime) + start - origin),
          staffName: staff.full_name,
        };
        if (field === 'shootSlot')
          Object.assign(shifted[field], {
            roomName: snapshot.resources.find((r) => r.id === slot.roomId)
              .room_name,
          });
      }
    if (!conflictsFor(shifted, snapshot).length) results.push(shifted);
    if (results.length === 3) break;
  }
  return results;
}

export async function checkSchedule(
  { pool, preserveBookedHours = false },
  body,
) {
  const input = validateSchedule(body);
  const snapshot = await readSchedule(pool, input.date, input.excludeBookingId);
  assertResources(input, snapshot);
  const meta = context(input.date, snapshot);
  // Existing booking plans retain their approved hours when settings change
  // (09). Only settlement supplies this internal option; HTTP candidate checks
  // and creation/rescheduling continue enforcing current opening hours.
  if (!preserveBookedHours) assertHours(input, meta);
  const conflicts = conflictsFor(input, snapshot);
  return {
    ...meta,
    hasConflict: conflicts.length > 0,
    conflicts,
    suggestedSlots: conflicts.length ? suggestions(input, snapshot, meta) : [],
  };
}

function freeSlots(intervals, hours) {
  const open = minutes(hours.openTime),
    close = minutes(hours.closeTime);
  let cursor = open;
  const result = [];
  for (const interval of intervals) {
    const start = Math.max(open, minutes(interval.start_time)),
      end = Math.min(close, minutes(interval.end_time));
    if (end <= open || start >= close) continue;
    if (start > cursor)
      result.push({ startTime: time(cursor), endTime: time(start) });
    cursor = Math.max(cursor, end);
  }
  if (cursor < close)
    result.push({ startTime: time(cursor), endTime: time(close) });
  return result;
}

export async function getAvailability({ pool }, date) {
  if (!validateDate(date))
    throw invalid([
      {
        field: 'date',
        message: 'Must be a real scalar date in YYYY-MM-DD format.',
      },
    ]);
  const snapshot = await readSchedule(pool, date);
  const meta = context(date, snapshot);
  const timeline = (resource) => {
    const intervals = snapshot.intervals.filter(
      (i) => i.resource_id === resource.id,
    );
    return {
      busySlots: intervals.map((i) => ({
        startTime: i.start_time,
        endTime: i.end_time,
        reason: reason(resource, i),
      })),
      freeSlots: freeSlots(intervals, meta.studioHours),
    };
  };
  return {
    ...meta,
    staff: snapshot.resources
      .filter((r) => r.resource_type === 'staff')
      .map((r) => ({
        staffId: r.staff_user_id,
        staffName: r.full_name,
        specialty: r.staff_specialties.includes('photography')
          ? 'Photographer'
          : r.staff_specialties.includes('makeup')
            ? 'Make-up'
            : 'Retoucher',
        ...timeline(r),
      })),
    rooms: snapshot.resources
      .filter((r) => r.resource_type === 'room')
      .map((r) => ({ roomId: r.id, roomName: r.room_name, ...timeline(r) })),
  };
}
