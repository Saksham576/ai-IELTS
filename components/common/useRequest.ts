import { useCallback, useEffect, useRef, useState } from 'react';
import { AiServiceError, safeMessage } from '../../services/geminiService';

export function useRequest() {
  const active = useRef<AbortController | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => () => active.current?.abort(), []);

  const cancel = useCallback(() => {
    active.current?.abort();
    setBusy(false);
  }, []);

  const run = useCallback(async <T,>(work: (signal: AbortSignal) => Promise<T>, commit: (value: T) => void) => {
    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setError('');
    try {
      const value = await work(controller.signal);
      if (!controller.signal.aborted) commit(value);
    } catch (err) {
      if (!controller.signal.aborted && !(err instanceof AiServiceError && err.code === 'ABORTED')) {
        setError(safeMessage(err));
      }
    } finally {
      if (active.current === controller && !controller.signal.aborted) {
        active.current = null;
        setBusy(false);
      }
    }
  }, []);

  return { busy, error, run, cancel };
}

// StrictMode cleans up the first effect before a timer can issue a paid request.
export function useInitialRequest(load: () => void) {
  useEffect(() => {
    const id = window.setTimeout(load, 0);
    return () => window.clearTimeout(id);
  }, [load]);
}
