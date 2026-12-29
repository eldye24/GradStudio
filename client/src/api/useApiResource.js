import { useEffect, useState } from 'react';
import { apiFetch } from './apiFetch.js';
import { useAuth } from '../context/AuthContext.jsx';

export function useApiResource(path) {
  const { token } = useAuth();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);

  useEffect(() => {
    const controller = new AbortController();

    apiFetch(path, { token, signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted)
          setResult({ path, token, attempt, data });
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setResult({ path, token, attempt, error });
      });

    return () => controller.abort();
  }, [path, token, attempt]);

  const current =
    result?.path === path &&
    result.token === token &&
    result.attempt === attempt
      ? result
      : null;
  return {
    loading: current === null,
    data: current?.data,
    error: current?.error,
    retry: () => setAttempt((previous) => previous + 1),
  };
}
