import { useEffect, useState } from 'react';
import Card from './common/Card';
import LoadingSpinner from './common/LoadingSpinner';
import ConfirmDiscard from './common/ConfirmDiscard';
import { useExercise, type DraftProps } from './common/useExercise';
import { generateSpeakingTopic } from '../services/geminiService';

function Countdown() {
  const [seconds, setSeconds] = useState(180);
  const [deadline, setDeadline] = useState<number>();
  const running = deadline !== undefined && seconds > 0;
  useEffect(() => {
    if (!running || deadline === undefined) return;
    const timer = window.setInterval(() => {
      setSeconds(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
    }, 250);
    return () => window.clearInterval(timer);
  }, [running, deadline]);

  const remaining = seconds > 120 ? seconds - 120 : seconds;
  return (
    <div className="row my-4">
      <span role="status">{seconds > 120 ? '准备' : seconds ? '作答' : '练习结束'}</span>
      <span role="timer" className="text-2xl tabular-nums">{Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, '0')}</span>
      <button className="action" disabled={!seconds} onClick={() => setDeadline(running ? undefined : Date.now() + seconds * 1000)}>
        {running ? '暂停' : seconds === 180 ? '开始计时' : '继续'}
      </button>
      <button className="secondary" onClick={() => { setSeconds(180); setDeadline(undefined); }}>重置</button>
    </div>
  );
}

export default function SpeakingPractice({ onDirty }: DraftProps) {
  const { task, revision, request, draft, edit, change, confirmation } = useExercise(generateSpeakingTopic, onDirty);
  return (
    <div className="space-y-5">
      <div className="row justify-between">
        <h2>口语练习</h2>
        <button className="action" onClick={change} disabled={request.busy}>换个话题</button>
      </div>
      {confirmation && <ConfirmDiscard {...confirmation} />}
      <LoadingSpinner {...request} />
      {task && <Card>
        <h3 lang="en">{task.topic}</h3>
        <p>{task.topicTranslation}</p>
        <ul lang="en" className="my-4 list-disc pl-6">
          {task.cues.map((cue, index) => <li key={index}>{cue}</li>)}
        </ul>
        <p>Part 2 · 准备 1 分钟，作答 2 分钟。</p>
        <Countdown key={revision} />
        <label htmlFor="notes">准备笔记</label>
        <textarea id="notes" rows={4} maxLength={5000} value={draft}
          disabled={request.busy} onChange={event => edit(event.target.value)} />
      </Card>}
    </div>
  );
}
