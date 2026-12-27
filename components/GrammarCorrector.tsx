import { useState } from 'react';
import Card from './common/Card';
import LoadingSpinner from './common/LoadingSpinner';
import { useRequest } from './common/useRequest';
import { useDraft, type DraftProps } from './common/useExercise';
import type { GrammarCorrection } from '../types';
import { correctGrammar } from '../services/geminiService';
import { limits } from '../services/validation';

export default function GrammarCorrector({ onDirty }: DraftProps) {
  const { draft, edit } = useDraft(onDirty);
  const [correction, setCorrection] = useState<GrammarCorrection>();
  const request = useRequest();
  return (
    <div className="space-y-5">
      <h2>语法修正</h2>
      <Card>
        <label htmlFor="grammar">输入需要检查的英文文本</label>
        <textarea id="grammar" rows={6} value={draft} maxLength={limits.grammar}
          onChange={e => edit(e.target.value)} disabled={request.busy} />
        <button className="action" disabled={request.busy || !draft.trim()}
          onClick={() => request.run(signal => correctGrammar(draft, { signal }),
            result => setCorrection({ ...result, original: draft }))}>检查语法</button>
      </Card>
      <LoadingSpinner {...request} />
      {correction && (
        <div className="grid gap-4 lg:grid-cols-2 whitespace-pre-wrap" aria-live="polite">
          <Card><h3>您的原文</h3><p lang="en">{correction.original}</p></Card>
          <Card><h3>修正版本</h3><p lang="en">{correction.corrected}</p></Card>
          <Card className="lg:col-span-2"><h3>错误解析</h3><p>{correction.explanation}</p></Card>
        </div>
      )}
    </div>
  );
}
