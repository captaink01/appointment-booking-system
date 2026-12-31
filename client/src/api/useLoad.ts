import { useEffect, useEffectEvent, useState } from 'react';
import { message } from '../lib';
// A late response for a previous selection must never replace the current data.
export function useLoad<T>(key: string, query: () => Promise<T>) {
  const [attempt, retry] = useState(0);
  const request = useEffectEvent(query);
  const id = attempt + ':' + key;
  const [result, set] = useState<{ id: string; data?: T; error?: string }>();
  useEffect(() => {
    let active = true;
    request()
      .then((data) => {
        if (active) set({ id, data });
      })
      .catch((err) => {
        if (active) set({ id, error: message(err) });
      });
    return () => {
      active = false;
    };
  }, [id]);
  return {
    data: result?.id === id ? result.data : undefined,
    error: result?.id === id ? result.error : undefined,
    reload: () => retry((n) => n + 1),
  };
}
