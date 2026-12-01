// TODO: Implement handlers from 03-chat.md.
export default [
  { method: 'POST', path: '/api/conversations' },
  { method: 'GET', path: '/api/conversations' },
  { method: 'GET', path: '/api/conversations/{conversationId}' },
  { method: 'POST', path: '/api/conversations/{conversationId}/messages' },
  { method: 'POST', path: '/api/conversations/{conversationId}/proposals' },
  { method: 'POST', path: '/api/conversations/{conversationId}/proposals/{proposalId}/respond' },
];
