import { requireAuth } from '../lib/auth.mjs';
import {
  BOOKING_ALREADY_EXISTS,
  FORBIDDEN,
  INVALID_STATE_TRANSITION,
  NOT_FOUND,
  PROPOSAL_EXPIRED,
  VALIDATION_ERROR,
} from '../lib/errors.mjs';
import { isDate, isTime, readBody, readPathId } from '../lib/input.mjs';
import { sendError, sendJson } from '../lib/respond.mjs';
import {
  checkScheduleConflict,
  scheduleConflictError,
  validateSchedule,
} from '../lib/schedule.mjs';
import { bookings, conversations, messages, proposals } from '../lib/state.mjs';
import { findPackage } from './catalog.mjs';

const unanswered = 'Chưa trả lời';
const consulting = 'Đang tư vấn';
const scheduled = 'Đã chốt lịch';
const completed = 'Hoàn thành';
const statuses = [unanswered, consulting, scheduled, completed];
const inquiryFields = [
  'packageId',
  'serviceType',
  'preferredDate',
  'preferredStartTime',
  'extras',
  'soLuongNguoi',
];
const customerOnly = requireAuth(['Customer']);
const adminOnly = requireAuth(['Admin']);
const customerOrAdmin = requireAuth(['Customer', 'Admin']);

// Preserve the identifiers published in the sequential chat examples.
const exampleMessageIds = {
  conv_1023: { 'Customer:text': ['msg_1023_followup'] },
  conv_1024: {
    'Customer:booking_inquiry': ['msg_01', 'msg_02b'],
    'Admin:text': ['msg_02'],
    'Admin:schedule_proposal': ['msg_03'],
  },
};
let nextConversationNumber = 1024;
let nextMessageNumber = 4;

function now() {
  return new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
}

function statusOf(conversation) {
  if (
    conversation.bookingId &&
    bookings.some(
      (booking) =>
        booking.id === conversation.bookingId && booking.status === completed,
    )
  )
    return completed;
  return conversation.status;
}

function conversationView(conversation) {
  return { ...conversation, status: statusOf(conversation) };
}

function canAccess(user, conversation) {
  return user.role === 'Admin' || user.id === conversation.customerId;
}

function withConversation(authenticate, handler) {
  return (req, res) =>
    authenticate(req, res, () => {
      const id = readPathId(req.params.conversationId);
      const conversation = conversations.find((item) => item.id === id);
      if (!conversation)
        return sendError(
          res,
          req,
          NOT_FOUND,
          `Conversation '${id}' was not found.`,
        );
      if (!canAccess(req.user, conversation)) {
        return sendError(
          res,
          req,
          FORBIDDEN,
          'You do not own this conversation.',
        );
      }
      return handler(req, res, conversation);
    });
}

function createMessage(
  conversation,
  user,
  content,
  { type = 'text', createdAt = now(), ...fields } = {},
) {
  const exampleIds =
    exampleMessageIds[conversation.id]?.[`${user.role}:${type}`] ?? [];
  let id = exampleIds.find(
    (exampleId) => !messages.some((message) => message.id === exampleId),
  );
  while (!id) {
    const candidate = `msg_${String(nextMessageNumber++).padStart(2, '0')}`;
    if (!messages.some((message) => message.id === candidate)) id = candidate;
  }
  const message = {
    id,
    conversationId: conversation.id,
    senderId: user.id,
    senderName: user.fullName,
    senderRole: user.role,
    type,
    content,
    createdAt,
    ...fields,
  };
  messages.push(message);
  conversation.updatedAt = message.createdAt;
  return message;
}

function isMessage(value) {
  return (
    typeof value === 'string' &&
    value.trim().length >= 1 &&
    value.trim().length <= 1000
  );
}

function validateInquiry(payload, details) {
  const {
    packageId,
    serviceType,
    preferredDate,
    preferredStartTime,
    extras = [],
    soLuongNguoi = null,
  } = payload;
  const pkg = findPackage(packageId);
  if (typeof packageId !== 'string' || !packageId.trim()) {
    details.push({ field: 'packageId', message: 'packageId is required.' });
  }
  if (
    typeof serviceType !== 'string' ||
    !serviceType.trim() ||
    serviceType.length > 80 ||
    (pkg && serviceType !== pkg.serviceType)
  ) {
    details.push({
      field: 'serviceType',
      message:
        'serviceType must match the selected package and be at most 80 characters.',
    });
  }
  if (!isDate(preferredDate)) {
    details.push({
      field: 'preferredDate',
      message: 'preferredDate must use YYYY-MM-DD format.',
    });
  }
  if (!isTime(preferredStartTime)) {
    details.push({
      field: 'preferredStartTime',
      message: 'preferredStartTime must use HH:mm format.',
    });
  }
  if (
    !Array.isArray(extras) ||
    new Set(extras).size !== extras.length ||
    extras.some((extra) => !['makeup', 'costume'].includes(extra))
  ) {
    details.push({
      field: 'extras',
      message: 'extras must contain only unique makeup or costume codes.',
    });
  }
  if ((pkg?.serviceType ?? serviceType) === 'Kỷ yếu lớp') {
    if (
      !Number.isInteger(soLuongNguoi) ||
      soLuongNguoi < 1 ||
      soLuongNguoi > 1000
    ) {
      details.push({
        field: 'soLuongNguoi',
        message: 'soLuongNguoi must be an integer between 1 and 1000.',
      });
    }
  } else if (soLuongNguoi !== null) {
    details.push({
      field: 'soLuongNguoi',
      message:
        'soLuongNguoi must be omitted or null for a fixed-price package.',
    });
  }
  if (!pkg || details.length) return null;
  return {
    packageId,
    packageName: pkg.name,
    serviceType,
    preferredDate,
    preferredStartTime,
    extras,
    soLuongNguoi,
  };
}

function findDestination(customerId, structured) {
  const own = conversations.filter(
    (conversation) =>
      conversation.customerId === customerId &&
      statusOf(conversation) !== completed,
  );
  const open = own.find(
    (conversation) =>
      !conversation.bookingId && conversation.status !== scheduled,
  );
  if (open || structured) return open;

  const byId = new Map(
    own.map((conversation) => [conversation.id, conversation]),
  );
  let latestMessage;
  for (const message of messages) {
    if (
      byId.has(message.conversationId) &&
      (!latestMessage || message.createdAt >= latestMessage.createdAt)
    ) {
      latestMessage = message;
    }
  }
  return latestMessage ? byId.get(latestMessage.conversationId) : own[0];
}

async function startConversation(req, res) {
  const payload = await readBody(req);
  const { initialMessage, packageId } = payload;
  const details = [];
  if (!isMessage(initialMessage)) {
    details.push({
      field: 'initialMessage',
      message: 'initialMessage must be between 1 and 1000 characters.',
    });
  }
  const structured = inquiryFields.some((field) =>
    Object.hasOwn(payload, field),
  );
  const inquiry = structured ? validateInquiry(payload, details) : null;
  if (details.length)
    return sendError(
      res,
      req,
      VALIDATION_ERROR,
      'Invalid booking inquiry payload.',
      details,
    );
  if (structured && !inquiry)
    return sendError(
      res,
      req,
      NOT_FOUND,
      `Package '${packageId}' was not found.`,
    );

  const {
    id: customerId,
    fullName: customerName,
    email: customerEmail,
  } = req.user;
  const createdAt = now();
  let conversation = findDestination(customerId, structured);
  const routedToExisting = Boolean(conversation);
  if (!conversation) {
    let id;
    do {
      id = `conv_${nextConversationNumber++}`;
    } while (conversations.some((item) => item.id === id));
    conversation = {
      id,
      customerId,
      customerName,
      customerEmail,
      status: unanswered,
      inquiry: null,
      bookingId: null,
      createdAt,
    };
    conversations.push(conversation);
  }
  if (structured) conversation.inquiry = inquiry;
  const messageFields = structured
    ? { type: 'booking_inquiry', inquiry: structuredClone(inquiry) }
    : {};
  const message = createMessage(conversation, req.user, initialMessage.trim(), {
    createdAt,
    ...messageFields,
  });
  return sendJson(
    res,
    routedToExisting ? 200 : 201,
    {
      routedToExisting,
      conversation: conversationView(conversation),
      message,
    },
    req,
  );
}

function listConversations(req, res) {
  const filter = req.searchParams.get('status');
  if (filter !== null && !statuses.includes(filter)) {
    return sendError(
      res,
      req,
      VALIDATION_ERROR,
      'Invalid conversation status filter.',
      [
        {
          field: 'status',
          message: `status must be one of: ${statuses.join(', ')}.`,
        },
      ],
    );
  }
  const items = conversations
    .filter((conversation) => canAccess(req.user, conversation))
    .map(conversationView)
    .filter(({ status }) => filter === null || status === filter)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .map(({ createdAt, ...conversation }) => ({
      ...conversation,
      lastMessagePreview:
        messages.findLast(
          (message) => message.conversationId === conversation.id,
        )?.content ?? null,
    }));
  return sendJson(res, 200, { conversations: items }, req);
}

function getConversation(req, res, conversation) {
  const history = messages
    .filter((message) => message.conversationId === conversation.id)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const threadProposals = proposals.filter(
    (proposal) => proposal.conversationId === conversation.id,
  );
  const canCreateBooking =
    !conversation.bookingId && threadProposals.at(-1)?.status === 'accepted';
  let bookingCreationBlockReason = null;
  if (conversation.bookingId)
    bookingCreationBlockReason = 'Hội thoại đã có booking.';
  else if (!canCreateBooking)
    bookingCreationBlockReason = 'Khách chưa đồng ý với lịch được đề xuất.';

  return sendJson(
    res,
    200,
    {
      conversation: conversationView(conversation),
      messages: history,
      proposals: threadProposals.map((proposal) => ({
        comment: null,
        ...proposal,
      })),
      canCreateBooking,
      bookingCreationBlockReason,
    },
    req,
  );
}

async function postMessage(req, res, conversation) {
  const { content } = await readBody(req);
  if (!isMessage(content)) {
    return sendError(res, req, VALIDATION_ERROR, 'Invalid message payload.', [
      {
        field: 'content',
        message: 'content must be between 1 and 1000 characters.',
      },
    ]);
  }
  if (req.user.role === 'Admin' && conversation.status === unanswered)
    conversation.status = consulting;
  const message = createMessage(conversation, req.user, content.trim());
  return sendJson(
    res,
    201,
    { message, conversationStatus: statusOf(conversation) },
    req,
  );
}

function validateNotes(payload, fields) {
  return fields.flatMap((field) => {
    const value = payload[field];
    if (
      value === undefined ||
      (typeof value === 'string' && value.length <= 300)
    )
      return [];
    return [
      {
        field,
        message: `${field} must be a string of at most 300 characters.`,
      },
    ];
  });
}

function proposalMessage({ shootDate, makeupSlot, shootSlot }) {
  const date = new Date(`${shootDate}T00:00:00Z`);
  const weekdays = [
    'Chủ Nhật',
    'Thứ Hai',
    'Thứ Ba',
    'Thứ Tư',
    'Thứ Năm',
    'Thứ Sáu',
    'Thứ Bảy',
  ];
  const displayDate = shootDate.split('-').reverse().join('/');
  const makeup = makeupSlot
    ? `Make-up ${makeupSlot.startTime}–${makeupSlot.endTime} (${makeupSlot.staffName}), `
    : '';
  const shoot = `Chụp ${shootSlot.startTime}–${shootSlot.endTime} (${shootSlot.staffName}, ${shootSlot.roomName}).`;
  return `Đề xuất lịch: ${weekdays[date.getUTCDay()]} ${displayDate} — ${makeup}${shoot}`;
}

async function postProposal(req, res, conversation) {
  const payload = await readBody(req);
  if (conversation.bookingId) {
    return sendError(
      res,
      req,
      BOOKING_ALREADY_EXISTS,
      'Hội thoại đã có booking.',
    );
  }
  const {
    shootDate,
    makeupSlot,
    shootSlot,
    changeReason = null,
    note = null,
  } = payload;
  const details = validateNotes(payload, ['note', 'changeReason']);
  const { slots, error } = validateSchedule(
    { shootDate, makeupSlot, shootSlot },
    { dateField: 'shootDate', details },
  );
  if (error)
    return sendError(res, req, error.code, error.message, error.details);
  const result = checkScheduleConflict(shootDate, slots);
  if (result.conflicts.length) {
    const conflict = scheduleConflictError(result);
    return sendError(
      res,
      req,
      conflict.code,
      conflict.message,
      conflict.details,
    );
  }

  const previous = proposals.filter(
    (proposal) => proposal.conversationId === conversation.id,
  );
  const superseded = previous.filter(
    ({ status }) => status === 'pending' || status === 'accepted',
  );
  const prefix = `prop_${conversation.id.slice('conv_'.length)}_`;
  let number = previous.length + 1;
  while (previous.some(({ id }) => id === `${prefix}${number}`)) number++;
  const proposal = {
    id: `${prefix}${number}`,
    conversationId: conversation.id,
    status: 'pending',
    shootDate,
    ...slots,
    changeReason,
    note,
    proposedBy: req.user.fullName,
    createdAt: now(),
    respondedAt: null,
  };
  for (const item of superseded) item.status = 'expired';
  proposals.push(proposal);
  conversation.status = consulting;
  const message = createMessage(
    conversation,
    req.user,
    proposalMessage(proposal),
    {
      type: 'schedule_proposal',
      proposalId: proposal.id,
      createdAt: proposal.createdAt,
    },
  );
  return sendJson(
    res,
    201,
    {
      proposal,
      supersededProposalIds: superseded.map(({ id }) => id),
      conversationStatus: conversation.status,
      message,
    },
    req,
  );
}

async function respondToProposal(req, res, conversation) {
  const payload = await readBody(req);
  const id = readPathId(req.params.proposalId);
  const proposal = proposals.find(
    (item) => item.conversationId === conversation.id && item.id === id,
  );
  if (!proposal)
    return sendError(res, req, NOT_FOUND, `Proposal '${id}' was not found.`);
  const { decision, comment = null } = payload;
  const details = validateNotes(payload, ['comment']);
  if (!['accepted', 'rejected'].includes(decision)) {
    details.push({
      field: 'decision',
      message: "decision must be 'accepted' or 'rejected'.",
    });
  }
  if (details.length)
    return sendError(
      res,
      req,
      VALIDATION_ERROR,
      'Invalid proposal response.',
      details,
    );
  const latest = proposals.findLast(
    (item) => item.conversationId === conversation.id,
  );
  if (proposal.status === 'expired' || proposal !== latest) {
    return sendError(
      res,
      req,
      PROPOSAL_EXPIRED,
      'This schedule proposal is no longer valid because a newer proposal was sent.',
      [{ field: 'proposalId', message: `Proposal '${id}' has expired.` }],
    );
  }
  if (proposal.status !== 'pending') {
    return sendError(
      res,
      req,
      INVALID_STATE_TRANSITION,
      'This schedule proposal has already been answered.',
    );
  }

  const respondedAt = now();
  const accepted = decision === 'accepted';
  Object.assign(proposal, { status: decision, respondedAt, comment });
  conversation.status = accepted ? scheduled : consulting;
  conversation.updatedAt = respondedAt;
  return sendJson(
    res,
    200,
    {
      proposal: {
        id,
        conversationId: conversation.id,
        status: decision,
        respondedAt,
      },
      conversationStatus: conversation.status,
      canCreateBooking: accepted && !conversation.bookingId,
    },
    req,
  );
}

const conversationPath = '/api/conversations/{conversationId}';
export default [
  {
    method: 'POST',
    path: '/api/conversations',
    handler: (req, res) =>
      customerOnly(req, res, () => startConversation(req, res)),
  },
  {
    method: 'GET',
    path: '/api/conversations',
    handler: (req, res) =>
      customerOrAdmin(req, res, () => listConversations(req, res)),
  },
  {
    method: 'GET',
    path: conversationPath,
    handler: withConversation(customerOrAdmin, getConversation),
  },
  {
    method: 'POST',
    path: `${conversationPath}/messages`,
    handler: withConversation(customerOrAdmin, postMessage),
  },
  {
    method: 'POST',
    path: `${conversationPath}/proposals`,
    handler: withConversation(adminOnly, postProposal),
  },
  {
    method: 'POST',
    path: `${conversationPath}/proposals/{proposalId}/respond`,
    handler: withConversation(customerOnly, respondToProposal),
  },
];
