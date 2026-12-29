import { apiFetch } from '../api/apiFetch.js';

export const conversationsPath = '/api/conversations';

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
