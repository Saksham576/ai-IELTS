import { useState } from 'react';
import Card from './common/Card';
import LoadingSpinner from './common/LoadingSpinner';
import ConfirmDiscard from './common/ConfirmDiscard';
import { useExercise, type DraftProps } from './common/useExercise';
import type { WritingFeedback } from '../types';
import { generateWritingTask, analyzeWriting } from '../services/geminiService';
import { limits } from '../services/validation';

export default function WritingAssistant({ onDirty }: DraftProps) {
  const { task, change, revision, request, confirmation, draft, edit } = useExercise(generateWritingTask, onDirty);
  const [report, setReport] = useState<{ result: WritingFeedback; original: string; revision: number }>();
  const { busy } = request;
  const count = draft.match(/[a-z]+(?:['’-][a-z]+)*/gi)?.length ?? 0;
  return (
    <div className="space-y-5">
      <div className="row justify-between">
        <h2>写作助手</h2>
        <button className="action" disabled={busy} onClick={change}>换个题目</button>
      </div>
      {confirmation && <ConfirmDiscard {...confirmation} />}
      <LoadingSpinner {...request} />
      {task && <>
        <Card>
          <h3>雅思写作 {task.type}</h3>
          <p lang="en" className="whitespace-pre-wrap">{task.question}</p>
          <p className="mt-2 text-slate-600">{task.questionTranslation}</p>
        </Card>
        <Card>
          <label htmlFor="essay">英文作文</label>
          <textarea id="essay" rows={12} maxLength={limits.essay} disabled={busy} value={draft}
            onChange={event => edit(event.target.value)} />
          <div className="row justify-between">
            <span>建议用时 40 分钟，至少 250 词。当前 {count} 词</span>
            <button className="action" disabled={busy || !draft.trim()}
              onClick={() => request.run(signal => analyzeWriting(task.question, draft, { signal }),
                result => setReport({ result, original: draft, revision }))}>分析我的作文</button>
          </div>
        </Card>
      </>}
      {report && report.revision === revision && <Report {...report} />}
    </div>
  );
}

function Report({ original, result }: { original: string; result: WritingFeedback }) {
  const { feedback } = result;
  return (
    <section aria-live="polite" className="space-y-4 whitespace-pre-wrap">
      <h3 className="text-2xl text-blue-700">预估分数 {result.bandScore}</h3>
      <Card><h3>被评分的原文</h3><p lang="en">{original}</p></Card>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card><h3>任务回应</h3>{feedback.taskResponse}</Card>
        <Card><h3>连贯与衔接</h3>{feedback.coherenceAndCohesion}</Card>
        <Card><h3>词汇资源</h3>{feedback.lexicalResource}</Card>
        <Card><h3>语法多样性及准确性</h3>{feedback.grammaticalRangeAndAccuracy}</Card>
      </div>
      <Card><h3>更高分范文</h3><p lang="en">{result.revisedEssay}</p></Card>
    </section>
  );
}
