import { useEffect, useId, useRef } from 'react';

export default function ConfirmDiscard({ accept, cancel, subject = '草稿' }: {
  accept: () => void; cancel: () => void; subject?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={ref} onCancel={cancel} aria-labelledby={titleId}>
      <h3 id={titleId}>继续将丢弃未保存的{subject}，确定吗？</h3>
      <div className="row mt-4">
        <button className="secondary" onClick={cancel}>保留{subject}</button>
        <button className="action" onClick={accept}>确认丢弃</button>
      </div>
    </dialog>
  );
}
