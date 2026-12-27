import { useEffect, useState } from 'react';
import Card from './common/Card';
import LoadingSpinner from './common/LoadingSpinner';
import { useRequest } from './common/useRequest';
import type { DraftProps } from './common/useExercise';
import type { VocabularyWord } from '../types';
import { generateVocabulary, generateRandomIeltsTopic } from '../services/geminiService';
import { addWordsToReview, storageMessages } from '../services/reviewService';
import { createSpeaker } from '../services/speechService';
import { limits, normalizeWordKey, uniqueWords } from '../services/validation';

export default function VocabularyBuilder({ onDirty }: DraftProps) {
  const [topic, setTopic] = useState('');
  const [activeTopic, setActiveTopic] = useState('');
  const [words, setWords] = useState<VocabularyWord[]>([]);
  const [added, setAdded] = useState(false);
  const [error, setError] = useState('');
  const [speaker] = useState(() => createSpeaker(() => setError('朗读失败，请检查设备语音设置。')));
  useEffect(() => speaker.cancel, [speaker]);
  const request = useRequest();

  function generate(mode: 'new' | 'random' | 'more') {
    setError('');
    speaker.cancel();
    const previous = mode === 'more' ? words : [];
    request.run(async signal => {
      const subject = mode === 'random' ? await generateRandomIeltsTopic({ signal })
        : mode === 'more' ? activeTopic : topic.trim();
      const batch = await generateVocabulary(subject, previous.map(w => w.word), { signal });
      return { subject, batch };
    }, ({ subject, batch }) => {
      if (mode === 'random') setTopic(subject);
      setActiveTopic(subject);
      setWords(uniqueWords([...previous, ...batch]));
      setAdded(false);
      onDirty?.(true);
    });
  }

  function add() {
    const result = addWordsToReview(words);
    setError(result.ok ? '' : storageMessages[result.issue]);
    setAdded(result.ok);
    if (result.ok) onDirty?.(false);
  }

  return (
    <div className="space-y-5">
      <h2>词汇构建</h2>
      <form className="row" onSubmit={event => {
        event.preventDefault();
        if (!request.busy) generate('new');
      }}>
        <input className="flex-1 basis-48" required aria-label="词汇主题" maxLength={limits.topic}
          value={topic} onChange={e => setTopic(e.target.value)} placeholder="例如：环境、科技、健康" disabled={request.busy} />
        <button className="action" disabled={request.busy || !topic.trim()}>生成</button>
        <button type="button" className="secondary" onClick={() => generate('random')} disabled={request.busy}>随机主题</button>
      </form>
      <LoadingSpinner {...request} />
      {error && <p role="alert">{error}</p>}
      {words.length > 0 && <>
        <div className="row justify-between">
          <p role="status">{activeTopic} · {words.length} 个词汇</p>
          <button className="action" disabled={added || request.busy} onClick={add}>
            {added ? '已添加' : '添加到复习计划'}
          </button>
        </div>
        {!speaker.supported && <p>当前浏览器不支持朗读。</p>}
        {words.map(word => (
          <Card key={normalizeWordKey(word.word)}>
            <div className="row">
              <h3 lang="en">{word.word}</h3>
              <span>{word.translation}</span>
              <button className="secondary ml-auto" disabled={!speaker.supported}
                onClick={() => { setError(''); speaker.speak(word.word, word.translation); }}
                aria-label={`收听 ${word.word} 的发音`}>朗读</button>
            </div>
            <p className="italic text-slate-600">{word.pronunciation}</p>
            <p className="my-2">{word.definition}</p>
            <p className="rounded bg-slate-100 p-3" lang="en">{word.example}</p>
          </Card>
        ))}
        <button className="action" disabled={request.busy} onClick={() => generate('more')}>加载更多</button>
      </>}
    </div>
  );
}
