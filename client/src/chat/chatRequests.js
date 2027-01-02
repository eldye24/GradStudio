import { apiFetch } from '../api/apiFetch.js';

export const conversationsPath = '/api/conversations';

export function inquiryFromSearch(search) {
  const params = new URLSearchParams(search);
  const serviceType = params.get('serviceType')?.trim();
  const packageId = params.get('packageId')?.trim();
  return serviceType &&
    serviceType.length <= 80 &&
    packageId &&
    packageId.length <= 120
    ? { serviceType, packageId }
    : null;
}

export function filterConversations(items, search, status) {
  const query = search.trim().toLocaleLowerCase('vi-VN');
  return items.filter(
    (item) =>
      (!status || item.status === status) &&
      [
        item.customerName,
        item.bookingId,
        item.id,
        item.inquiry?.packageName,
      ].some((value) => value?.toLocaleLowerCase('vi-VN').includes(query)),
  );
}

const pending = new Map();

export function loadChatData(path, token) {
  const key = JSON.stringify([path, token]);
  if (!pending.has(key)) {
    const request = apiFetch(path, { token, auth: Boolean(token) }).finally(
      () => pending.delete(key),
    );
    pending.set(key, request);
  }
  return pending.get(key);
}

export function conversationPath(id) {
  return `${conversationsPath}/${encodeURIComponent(id)}`;
}

export function sendChatMessage({ conversationId, content, inquiry, token }) {
  const startsConversation = inquiry || !conversationId;
  return apiFetch(
    startsConversation
      ? conversationsPath
      : `${conversationPath(conversationId)}/messages`,
    {
      method: 'POST',
      token,
      body: startsConversation
        ? { ...inquiry, initialMessage: content }
        : { content },
    },
  );
}

export function appendMessage(messages, message) {
  return [...messages.filter((item) => item.id !== message.id), message];
}

export function latestFirst(conversations) {
  return conversations.toSorted(
    (first, second) =>
      Date.parse(second.updatedAt) - Date.parse(first.updatedAt),
  );
}

export function conversationAfterMessage(conversation, data) {
  return (
    data.conversation ?? {
      ...conversation,
      status: data.conversationStatus,
      updatedAt: data.message.createdAt,
    }
  );
}
