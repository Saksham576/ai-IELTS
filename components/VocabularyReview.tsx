import { useLayoutEffect, useRef, useState } from 'react';
import Card from './common/Card';
import { getWordsDueForReview, updateReviewWord, storageMessages, type Rating } from '../services/reviewService';

export function shuffle<T>(items: T[]) {
  const deck = [...items];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j]!, deck[i]!];
  }
  return deck;
}

export default function VocabularyReview() {
  const [session] = useState(() => {
    const result = getWordsDueForReview();
    return { deck: shuffle(result.words), error: result.ok ? '' : storageMessages[result.issue] };
  });
  const [error, setError] = useState(session.error);
  const [index, setIndex] = useState(0);
  const [show, setShow] = useState(false);
  const submitted = useRef(-1);
  const card = session.deck[index];
  const actions = useRef<HTMLDivElement>(null);
  const completion = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    if (!card && index > 0) completion.current?.focus();
    else if (show || index > 0) actions.current?.querySelector('button')?.focus();
  }, [card, index, show]);

  function rate(rating: Rating) {
    if (!show || !card || submitted.current === index) return;
    submitted.current = index;
    const result = updateReviewWord(card, rating);
    if (!result.ok) {
      submitted.current = -1;
      setError(storageMessages[result.issue]);
      return;
    }
    setError('');
    setShow(false);
    setIndex(index + 1);
  }

  return (
    <div className="space-y-5 text-center">
      <h2>词汇复习</h2>
      {error && <p role="alert">{error}</p>}
      <div aria-live="polite" aria-atomic="true">
        {!card ? (
          <Card>
            {index > 0
              ? <p ref={completion} tabIndex={-1}>您已完成今天的复习任务。</p>
              : '今天没有需要复习的词汇。'}
          </Card>
        ) : (
          <Card key={card.word} className="space-y-4">
            <p>进度 {index + 1} / {session.deck.length}</p>
            <h3 className="text-3xl">{card.translation}</h3>
            {show && (
              <div>
                <h3 lang="en">{card.word}</h3>
                <p>{card.pronunciation}</p>
                <p>{card.definition}</p>
                <p className="mt-3 bg-slate-100 p-3" lang="en">{card.example}</p>
              </div>
            )}
          </Card>
        )}
      </div>
      {card && (
        <div ref={actions} className="row justify-center">
          {!show ? (
            <button className="action" onClick={() => setShow(true)}>显示答案</button>
          ) : <>
            <button className="action bg-red-700 hover:bg-red-800" onClick={() => rate('hard')}>不记得</button>
            <button className="action" onClick={() => rate('good')}>记住了</button>
            <button className="action bg-green-700 hover:bg-green-800" onClick={() => rate('easy')}>很简单</button>
          </>}
        </div>
      )}
    </div>
  );
}
