import * as db from '../db/chat.js';
import { findPackage } from '../db/catalog.js';
import { checkSchedule, validateSchedule, validateDate } from './schedule.js';
import { HttpError } from '../middleware/http-error.js';

const statuses = ['Chưa trả lời', 'Đang tư vấn', 'Đã chốt lịch', 'Hoàn thành'];
const object = (value) =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const time = (value) =>
  typeof value === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
const iso = (value) =>
  value == null ? null : new Date(value).toISOString().replace(/\.000Z$/, 'Z');
const invalid = (message, details) =>
  new HttpError(400, 'VALIDATION_ERROR', message, details);
const missing = (message) => new HttpError(404, 'NOT_FOUND', message);
const conflict = (code, message, details = []) =>
  new HttpError(409, code, message, details);
const stamp = (config) =>
  config.appNow ? iso(config.appNow) : iso(new Date());

function bodyObject(body, message) {
  if (!object(body))
    throw invalid(message, [{ field: 'body', message: 'Must be an object.' }]);
}
function stringError(value, field, max, required = false) {
  if (value === undefined && !required) return [];
  return typeof value !== 'string' ||
    (required && !value.trim()) ||
    [...value].length > max ||
    value.includes('\0')
    ? [
        {
          field,
          message: `${field} must be ${required ? 'between 1 and' : 'at most'} ${max} characters${required ? ' and not empty' : ''}.`,
        },
      ]
    : [];
}
export function validateId(value, field) {
  if (typeof value !== 'string' || !value.trim() || value.includes('\0'))
    throw invalid('Invalid path parameters.', [
      { field, message: 'Must be a non-empty string without NUL characters.' },
    ]);
}

function conversation(row, list = false) {
  return {
    id: row.id,
    customerId: row.customer_id,
    customerName: row.customer_name,
    customerEmail: row.customer_email,
    status: row.status,
    inquiry: row.inquiry,
    ...(list ? { lastMessagePreview: row.last_message_preview ?? '' } : {}),
    bookingId: row.booking_id ?? null,
    ...(list ? {} : { createdAt: iso(row.created_at) }),
    updatedAt: iso(row.updated_at),
  };
}
function message(row) {
  return {
    id: row.id,
    conversationId: row.conversation_id,
    senderId: row.sender_id,
    senderName: row.sender_name,
    senderRole: row.sender_role,
    type: row.message_type,
    content: row.content,
    createdAt: iso(row.created_at),
    ...(row.message_type === 'booking_inquiry'
      ? { inquiry: row.inquiry_snapshot }
      : {}),
    ...(row.message_type === 'schedule_proposal'
      ? { proposalId: row.proposal_id }
      : {}),
  };
}
function proposal(row, withComment = true) {
  return {
    id: row.id,
    conversationId: row.conversation_id,
    status: row.status,
    shootDate: row.date,
    makeupSlot: row.makeup_staff_id
      ? {
          startTime: row.makeup_start.slice(0, 5),
          endTime: row.makeup_end.slice(0, 5),
          staffId: row.makeup_staff_id,
          staffName: row.makeup_name,
        }
      : null,
    shootSlot: {
      startTime: row.shoot_start.slice(0, 5),
      endTime: row.shoot_end.slice(0, 5),
      staffId: row.photographer_id,
      staffName: row.photographer_name,
      roomId: row.room_id,
      roomName: row.room_name,
    },
    note: row.note,
    changeReason: row.change_reason,
    ...(withComment ? { comment: row.comment } : {}),
    proposedBy: row.proposed_name,
    createdAt: iso(row.created_at),
    respondedAt: iso(row.responded_at),
  };
}

async function owned(client, id, user, lock = false) {
  validateId(id, 'conversationId');
  let row = await db.conversationById(client, id);
  if (!row) throw missing('Conversation was not found.');
  if (user.role === 'Customer' && row.customer_id !== user.id)
    throw new HttpError(403, 'FORBIDDEN', 'You do not own this conversation.');
  if (lock) {
    // Consistent lock order with catalogue routing: customer, then conversation.
    await client.query(
      'SELECT id FROM gradstudio.users WHERE id=$1 FOR UPDATE',
      [row.customer_id],
    );
    row = await db.conversationById(client, id, true);
  }
  return row;
}

async function inquiryInput(client, body, details = []) {
  const fields = [
    'packageId',
    'serviceType',
    'preferredDate',
    'preferredStartTime',
    'extras',
    'soLuongNguoi',
  ];
  if (!fields.some((field) => Object.hasOwn(body, field))) {
    if (details.length)
      throw invalid('Invalid booking inquiry payload.', details);
    return undefined;
  }
  if (
    typeof body.packageId !== 'string' ||
    !body.packageId.trim() ||
    body.packageId.includes('\0')
  )
    details.push({
      field: 'packageId',
      message: 'packageId must be a non-empty string.',
    });
  details.push(...stringError(body.serviceType, 'serviceType', 80, true));
  if (!validateDate(body.preferredDate))
    details.push({
      field: 'preferredDate',
      message: 'preferredDate must use YYYY-MM-DD format.',
    });
  if (!time(body.preferredStartTime))
    details.push({
      field: 'preferredStartTime',
      message: 'preferredStartTime must use HH:mm format.',
    });
  const extras = body.extras === undefined ? [] : body.extras;
  if (
    !Array.isArray(extras) ||
    extras.some((e) => !['makeup', 'costume'].includes(e)) ||
    new Set(extras).size !== extras.length
  )
    details.push({
      field: 'extras',
      message: 'extras must contain unique makeup/costume codes.',
    });
  if (body.serviceType === 'Kỷ yếu lớp') {
    if (
      !Number.isInteger(body.soLuongNguoi) ||
      body.soLuongNguoi < 1 ||
      body.soLuongNguoi > 1000
    )
      details.push({
        field: 'soLuongNguoi',
        message: 'soLuongNguoi must be an integer from 1 to 1000.',
      });
  } else if (body.soLuongNguoi != null)
    details.push({
      field: 'soLuongNguoi',
      message: 'Omit or pass null for a fixed-price package.',
    });
  if (details.length)
    throw invalid('Invalid booking inquiry payload.', details);
  const pkg = await findPackage(client, body.packageId);
  if (!pkg) throw missing('Package was not found.');
  if (pkg.service_type !== body.serviceType)
    throw invalid('Invalid booking inquiry payload.', [
      {
        field: 'serviceType',
        message: 'serviceType must match the selected package.',
      },
    ]);
  return {
    packageId: pkg.id,
    packageName: pkg.name,
    serviceType: pkg.service_type,
    preferredDate: body.preferredDate,
    preferredStartTime: body.preferredStartTime,
    extras,
    soLuongNguoi: body.soLuongNguoi ?? null,
  };
}

export async function startConversation({ pool, config }, user, body) {
  bodyObject(body, 'Invalid booking inquiry payload.');
  const errors = stringError(body.initialMessage, 'initialMessage', 1000, true);
  return db.transaction(pool, async (client) => {
    const inquiry = await inquiryInput(client, body, errors);
    let id = await db.routeConversation(client, user.id, inquiry !== undefined);
    const now = stamp(config);
    const existing = Boolean(id);
    if (!id)
      id = await db.insertConversation(client, user.id, inquiry ?? null, now);
    const row = await db.conversationById(client, id, true);
    await db.updateConversation(client, id, row.status, now, inquiry);
    const m = await db.insertMessage(
      client,
      id,
      user,
      inquiry ? 'booking_inquiry' : 'text',
      body.initialMessage.trim(),
      now,
      { inquiry: inquiry ?? null },
    );
    return {
      status: existing ? 200 : 201,
      body: {
        routedToExisting: existing,
        conversation: conversation(await db.conversationById(client, id)),
        message: message(m),
      },
    };
  });
}

export async function conversations({ pool }, user, status, malformed = false) {
  if (malformed || (status !== undefined && !statuses.includes(status)))
    throw invalid('Invalid conversation status filter.', [
      {
        field: 'status',
        message:
          'status must be one of: Chưa trả lời, Đang tư vấn, Đã chốt lịch, Hoàn thành.',
      },
    ]);
  return {
    conversations: (await db.listConversations(pool, user, status)).map((row) =>
      conversation(row, true),
    ),
  };
}

export async function conversationDetail({ pool }, user, id) {
  return db.transaction(
    pool,
    async (client) => {
      const row = await owned(client, id, user);
      const proposals = (await db.readProposals(client, id)).map((p) =>
        proposal(p),
      );
      const canCreateBooking =
        !row.booking_id && proposals.some((p) => p.status === 'accepted');
      return {
        conversation: conversation(row),
        messages: (await db.readMessages(client, id)).map(message),
        proposals,
        canCreateBooking,
        bookingCreationBlockReason: row.booking_id
          ? 'Hội thoại đã có booking.'
          : canCreateBooking
            ? null
            : 'Khách chưa đồng ý với lịch được đề xuất.',
      };
    },
    { readOnly: true },
  );
}

export async function sendMessage({ pool, config }, user, id, body) {
  bodyObject(body, 'Invalid message payload.');
  const errors = stringError(body.content, 'content', 1000, true);
  if (errors.length) throw invalid('Invalid message payload.', errors);
  return db.transaction(pool, async (client) => {
    const row = await owned(client, id, user, true);
    const status =
      row.status === 'Chưa trả lời' && user.role === 'Admin'
        ? 'Đang tư vấn'
        : row.status;
    const now = stamp(config);
    const m = await db.insertMessage(
      client,
      id,
      user,
      'text',
      body.content.trim(),
      now,
    );
    await db.updateConversation(client, id, status, now);
    return { message: message(m), conversationStatus: status };
  });
}

function proposalInput(body) {
  bodyObject(body, 'Invalid schedule proposal payload.');
  const details = [
    ...stringError(body.note, 'note', 300),
    ...stringError(body.changeReason, 'changeReason', 300),
  ];
  let input;
  try {
    input = validateSchedule({
      date: body.shootDate,
      makeupSlot: body.makeupSlot,
      shootSlot: body.shootSlot,
    });
  } catch (error) {
    if (!(error instanceof HttpError)) throw error;
    details.push(
      ...error.details.map((d) => ({
        ...d,
        field: d.field === 'date' ? 'shootDate' : d.field,
      })),
    );
  }
  if (details.length)
    throw invalid('Invalid schedule proposal payload.', details);
  return { ...input, note: body.note, changeReason: body.changeReason };
}
function cardContent(p) {
  const day = new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    weekday: 'long',
  }).format(new Date(`${p.shootDate}T00:00:00+07:00`));
  const title = day.charAt(0).toUpperCase() + day.slice(1);
  const makeup = p.makeupSlot
    ? `Make-up ${p.makeupSlot.startTime}–${p.makeupSlot.endTime} (${p.makeupSlot.staffName}), `
    : '';
  return `Đề xuất lịch: ${title} ${p.shootDate.split('-').reverse().join('/')} — ${makeup}Chụp ${p.shootSlot.startTime}–${p.shootSlot.endTime} (${p.shootSlot.staffName}, ${p.shootSlot.roomName}).`;
}

export async function sendProposal({ pool, config }, user, id, body) {
  const input = proposalInput(body);
  return db.transaction(pool, async (client) => {
    const row = await owned(client, id, user, true);
    if (row.booking_id)
      throw conflict('BOOKING_ALREADY_EXISTS', 'Hội thoại đã có booking.');
    if (
      row.status === 'Đã chốt lịch' &&
      (await db.hasOtherOpenConversation(client, row.customer_id, id))
    ) {
      throw conflict(
        'INVALID_STATE_TRANSITION',
        'Khách đang có hội thoại khác đang mở nên chưa thể thay đề xuất trong hội thoại này.',
      );
    }
    const checked = await checkSchedule({ pool: client }, input);
    if (checked.hasConflict) {
      const details = checked.conflicts.flatMap((c) =>
        ['makeupSlot', 'shootSlot']
          .filter((field) => {
            const slot = input[field];
            return (
              slot &&
              (c.resourceType === 'room'
                ? slot.roomId === c.resourceId
                : slot.staffId === c.resourceId) &&
              slot.startTime < c.conflictEnd &&
              c.conflictStart < slot.endTime
            );
          })
          .map((field) => ({ field, message: c.reason })),
      );
      throw conflict(
        'SCHEDULE_CONFLICT',
        checked.conflicts.map((c) => c.reason).join('; '),
        details,
      );
    }
    const now = stamp(config);
    const created = await db.insertProposal(client, id, user, input, now);
    await db.updateConversation(client, id, 'Đang tư vấn', now);
    const p = proposal(
      (await db.readProposals(client, id)).find((p) => p.id === created.id),
      false,
    );
    const m = await db.insertMessage(
      client,
      id,
      user,
      'schedule_proposal',
      cardContent(p),
      now,
      { proposalId: p.id },
    );
    return {
      proposal: p,
      supersededProposalIds: created.superseded,
      conversationStatus: 'Đang tư vấn',
      message: message(m),
    };
  });
}

export async function respond({ pool, config }, user, id, proposalId, body) {
  validateId(proposalId, 'proposalId');
  bodyObject(body, 'Invalid proposal response.');
  const details = stringError(body.comment, 'comment', 300);
  if (!['accepted', 'rejected'].includes(body.decision))
    details.unshift({
      field: 'decision',
      message: "decision must be 'accepted' or 'rejected'.",
    });
  if (details.length) throw invalid('Invalid proposal response.', details);
  return db.transaction(pool, async (client) => {
    const row = await owned(client, id, user, true);
    const p = (await db.readProposals(client, id)).find(
      (p) => p.id === proposalId,
    );
    if (!p) throw missing('Proposal was not found.');
    if (p.status === 'expired')
      throw conflict(
        'PROPOSAL_EXPIRED',
        'This schedule proposal is no longer valid because a newer proposal was sent.',
        [
          {
            field: 'proposalId',
            message: `Proposal '${proposalId}' has expired.`,
          },
        ],
      );
    if (
      p.status !== 'pending' ||
      row.booking_id ||
      row.status !== 'Đang tư vấn'
    )
      throw conflict(
        'INVALID_STATE_TRANSITION',
        'This proposal can no longer be responded to.',
      );
    const now = stamp(config);
    await db.respondProposal(
      client,
      proposalId,
      body.decision,
      body.comment,
      now,
    );
    const accepted = body.decision === 'accepted';
    const status = accepted ? 'Đã chốt lịch' : 'Đang tư vấn';
    await db.updateConversation(client, id, status, now);
    return {
      proposal: {
        id: proposalId,
        conversationId: id,
        status: body.decision,
        respondedAt: now,
      },
      conversationStatus: status,
      canCreateBooking: accepted,
    };
  });
}
