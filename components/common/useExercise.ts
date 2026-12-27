import { useCallback, useState } from 'react';
import { useInitialRequest, useRequest } from './useRequest';

export interface DraftProps {
  onDirty?: (dirty: boolean) => void;
}

export function useDraft(onDirty: DraftProps['onDirty']) {
  const [draft, setDraft] = useState('');
  const edit = useCallback((value: string) => {
    setDraft(value);
    onDirty?.(!!value.trim());
  }, [onDirty]);
  return { draft, edit };
}

export function useExercise<T>(
  generate: (options: { signal: AbortSignal }) => Promise<T>,
  onDirty: DraftProps['onDirty'],
) {
  const request = useRequest();
  const { run } = request;
  const { draft, edit } = useDraft(onDirty);
  const [task, setTask] = useState<T>();
  const [confirming, setConfirming] = useState(false);
  const [revision, setRevision] = useState(0);

  const load = useCallback(() => {
    setConfirming(false);
    run(signal => generate({ signal }), next => {
      setTask(next);
      edit('');
      setRevision(value => value + 1);
    });
  }, [generate, run, edit]);

  useInitialRequest(load);
  return {
    task, revision, request, draft, edit,
    change: () => draft.trim() ? setConfirming(true) : load(),
    confirmation: confirming ? { accept: load, cancel: () => setConfirming(false) } : null,
  };
}
