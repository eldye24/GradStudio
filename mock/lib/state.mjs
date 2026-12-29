import { readFile } from 'node:fs/promises';

async function loadFixture(name) {
  return JSON.parse(
    await readFile(new URL(`../data/${name}.json`, import.meta.url), 'utf8'),
  );
}

// Shared in-memory state for routes that participate in the same workflow.
export const [
  conversations,
  messages,
  proposals,
  bookings,
  schedule,
  settings,
  payments,
  tasks,
  reminders,
  users,
] = await Promise.all(
  [
    'conversations',
    'messages',
    'proposals',
    'bookings',
    'schedule',
    'settings',
    'payments',
    'tasks',
    'reminders',
    'users',
  ].map(loadFixture),
);
