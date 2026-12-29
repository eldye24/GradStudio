import { useEffect, useState } from 'react';
import { loadChatData } from '../../chat/chatRequests.js';

export const panel =
  'min-w-0 rounded-2xl border border-solid border-slate-200 bg-white shadow-sm [overflow-wrap:anywhere]';
export const heading = 'm-0 text-lg font-semibold text-slate-950';

export function timeRange({ startTime, endTime }) {
  return `${startTime}–${endTime}`;
}

export function useChatResource(path, token) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  const sourceKey = JSON.stringify([path, token]);
  const requestKey = JSON.stringify([path, token, attempt]);

  useEffect(() => {
    if (!path) return;
    let active = true;
    loadChatData(path, token).then(
      (data) => {
        if (active) setResult({ sourceKey, requestKey, status: 'ready', data });
      },
      () => {
        if (active)
          setResult((previous) => ({
            sourceKey,
            requestKey,
            status: 'error',
            data: previous?.sourceKey === sourceKey ? previous.data : undefined,
          }));
      },
    );
    return () => {
      active = false;
    };
  }, [path, requestKey, sourceKey, token]);

  const current =
    result?.requestKey === requestKey
      ? result
      : {
          status: path ? 'loading' : 'idle',
          data: result?.sourceKey === sourceKey ? result.data : undefined,
        };
  return { ...current, retry: () => setAttempt((previous) => previous + 1) };
}

export function formError(error, fields) {
  const errors = {};
  let unknownField = false;
  for (const { field, message } of error.details ?? []) {
    const target = Object.hasOwn(fields, field) ? fields[field] : null;
    if (target) errors[target] ??= message;
    else unknownField = true;
  }
  return {
    errors,
    failure:
      !Object.keys(errors).length ||
      unknownField ||
      error.code === 'OUTSIDE_BUSINESS_HOURS'
        ? error.status
          ? error.message
          : 'Không thể kết nối. Vui lòng thử lại.'
        : '',
  };
}

export function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000'))
    return false;
  const date = new Date(`${value}T00:00:00Z`);
  return (
    Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}
