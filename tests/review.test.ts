import { expect, it, vi } from 'vitest';
import {
  addDays, addWordsToReview, getAllReviewWords, getWordsDueForReview, REVIEW_KEY,
  schedule, today, updateReviewWord,
} from '../services/reviewService';
import { old, word } from './fixtures';

const card = { ...word, nextReviewDate: old.nextReviewDate, repetitions: 0, intervalDays: 1, easeFactor: 2.5, lapses: 0 };
const store = (data: unknown) => localStorage.setItem(REVIEW_KEY, JSON.stringify(data));

it.each([['Asia/Shanghai', '2026-03-08'], ['America/New_York', '2026-03-07'], ['Pacific/Auckland', '2026-03-08']])('uses local dates and calendar arithmetic in %s', (zone, date) => {
    vi.stubEnv('TZ', zone);
    expect(today(new Date('2026-03-07T16:30Z'))).toBe(date);
    expect(addDays('2026-03-07', 2)).toEqual('2026-03-09');
    expect(addDays('2026-10-31', 2)).toEqual('2026-11-02');
    expect(addDays('2024-02-28', 1)).toEqual('2024-02-29');
    expect(addDays('2025-12-31', 1)).toEqual('2026-01-01');
    expect(() => addDays('2025-02-29', 1)).toThrow();
    expect(() => addDays('2025-02-28', NaN)).toThrow();
  });

it('advances SM-2 at 1, 6, then previous interval times EF and resets after a lapse', () => {
  const first = schedule(card, 'easy', '2026-12-31');
  expect(first).toMatchObject({ repetitions: 1, intervalDays: 1, easeFactor: 2.6, nextReviewDate: '2027-01-01' });
  const second = schedule(first, 'good');
  expect(second).toMatchObject({ repetitions: 2, intervalDays: 6, easeFactor: 2.6 });
  const third = schedule(second, 'easy');
  expect(third).toMatchObject({ repetitions: 3, intervalDays: 16, easeFactor: 2.7 });
  let missed = schedule(third, 'hard');
  expect(missed).toMatchObject({ repetitions: 0, lapses: 1, intervalDays: 1, easeFactor: 2.16 });
  for (let i = 0; i < 6; i++) missed = schedule(missed, 'hard');
  expect(missed.easeFactor).toBe(1.3);
  expect(schedule(missed, 'good').repetitions).toBe(1);
});

it('deduplicates within and across batches, strips untrusted fields and starts tomorrow', () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 31, 23, 59));
  const dirty = { ...word, word: '  River  ', extra: 'private', constructor: 'drop', level: 20 };
  expect(addWordsToReview([dirty, word, { ...word, word: 'ＲＩＶＥＲ' }]).ok).toBe(true);
  expect(addWordsToReview([{ ...word, word: 'river' }]).words).toEqual([{ ...card, nextReviewDate: '2027-01-01' }]);
  expect(addWordsToReview([{ ...word, word: '' }])).toMatchObject({ issue: 'invalid' });
  expect(getWordsDueForReview().words).toEqual([]);
  vi.advanceTimersByTime(60000);
  const due = getWordsDueForReview().words[0]!;
  expect(updateReviewWord(due, 'good').words[0]?.nextReviewDate).toBe('2027-01-02');
  expect(updateReviewWord(due, 'easy')).toMatchObject({ issue: 'stale' });
  expect(getWordsDueForReview().words).toEqual([]);
});

it('migrates legacy arrays and v1 envelopes preserving dates and cleaning keys', () => {
  const words = [{ ...old, level: 3, extra: 4, prototype: 'drop' }, old];
  for (const data of [words, { words, schemaVersion: 1 }]) {
    store(data);
    const migrated = [{ ...card, intervalDays: 14, repetitions: 3 }];
    expect(getAllReviewWords()).toEqual({ ok: true, words: migrated });
    expect(JSON.parse(localStorage.getItem(REVIEW_KEY)!)).toEqual({ schemaVersion: 2, words: migrated });
  }
  store({ schemaVersion: 2, words: [card, card] });
  expect(getAllReviewWords().words).toEqual([card]);
});

it.each(['', '{', '123', '{}', '[null]', '[{}]', '[{"word":1}]', '{"schemaVersion":3,"words":[]}',
  JSON.stringify([{ ...old, level: -1 }]), JSON.stringify([{ ...old, nextReviewDate: '2026-02-30' }]),
  ...[{ repetitions: 1.5 }, { easeFactor: 1 }, { lapses: -1 }, { intervalDays: '2' }, { translation: null }]
    .map(patch => JSON.stringify({ schemaVersion: 2, words: [{ ...card, ...patch }] })),
])('protects invalid storage against destructive writes (%#)', raw => {
  localStorage.setItem(REVIEW_KEY, raw);
  expect(getAllReviewWords()).toMatchObject({ ok: false, issue: 'corrupt' });
  expect(addWordsToReview([word]).ok).toBe(false);
  expect(updateReviewWord(card, 'good').ok).toBe(false);
  expect(localStorage.getItem(REVIEW_KEY)).toBe(raw);
});

it('reports partially damaged storage while retaining usable records', () => {
  store([null, old]);
  expect(getWordsDueForReview()).toEqual({ ok: false, issue: 'corrupt', words: [card] });
});

it('reports denied reads, failed migrations, quota and unavailable storage', () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementationOnce(() => { throw new Error(); });
  expect(getAllReviewWords()).toMatchObject({ issue: 'unavailable' });
  store([old]);
  vi.spyOn(Storage.prototype, 'setItem')
    .mockImplementationOnce(() => { throw new DOMException('', 'QuotaExceededError'); })
    .mockImplementationOnce(() => { throw new Error(); });
  expect(getAllReviewWords()).toEqual({ ok: false, issue: 'quota', words: [card] });
  expect(getAllReviewWords()).toMatchObject({ issue: 'unavailable' });
  expect(getAllReviewWords().ok).toBe(true);
});
