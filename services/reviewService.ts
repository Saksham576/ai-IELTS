import { z } from 'zod';
import type { VocabularyWord, ReviewWord } from '../types';
import { normalizeWordKey, uniqueWords, wordSchema } from './validation';

export const REVIEW_KEY = 'ielts-copilot-review-words';
const oldIntervals = [1, 3, 7, 14, 30, 90, 180];
const maxInterval = 36500;

function formatDate(date: Date) {
  return [String(date.getFullYear()).padStart(4, '0'), String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0')].join('-');
}

export function today(now = new Date()) {
  return formatDate(now);
}

// Construct local noon from components and advance calendar days, never elapsed milliseconds.
export function addDays(value: string, days: number) {
  if (!z.iso.date().safeParse(value).success || !Number.isSafeInteger(days)) throw new RangeError();
  const date = new Date(2000, 0, 1, 12);
  date.setFullYear(Number(value.slice(0, 4)), Number(value.slice(5, 7)) - 1, Number(value.slice(8)));
  date.setDate(date.getDate() + days);
  return z.iso.date().parse(formatDate(date));
}

const base = z.object({ ...wordSchema.shape, nextReviewDate: z.iso.date() });
const legacy = base.extend({ level: z.int().min(0).max(oldIntervals.length - 1) });
const counter = z.int().min(0).max(100000);
const stored = base.extend({
  repetitions: counter, lapses: counter, intervalDays: z.int().min(1).max(maxInterval),
  easeFactor: z.number().min(1.3).max(100),
});
const envelope = z.object({ schemaVersion: z.union([z.literal(1), z.literal(2)]), words: z.array(z.unknown()) });

function migrate(value: unknown): ReviewWord | undefined {
  const result = legacy.safeParse(value);
  if (!result.success) return;
  const { level, ...word } = result.data;
  return { ...word, repetitions: level, intervalDays: oldIntervals[level]!, easeFactor: 2.5, lapses: 0 };
}

export const storageMessages = {
  quota: '浏览器存储空间不足，未能保存进度。请释放空间后重试。',
  unavailable: '无法访问本地存储，请检查浏览器权限。',
  corrupt: '复习数据损坏或版本不兼容。已保留原数据，请备份并修复后重试。',
  stale: '词条已在其他页面更改，请重新打开复习。',
  invalid: '词汇信息不完整，未添加到计划。',
};
export type StorageIssue = keyof typeof storageMessages;
type Result = { ok: true; words: ReviewWord[] } | { ok: false; issue: StorageIssue; words: ReviewWord[] };

function save(words: ReviewWord[]): Result {
  try {
    localStorage.setItem(REVIEW_KEY, JSON.stringify({ schemaVersion: 2, words }));
    return { ok: true, words };
  } catch (error) {
    const quota = error instanceof DOMException && error.name === 'QuotaExceededError';
    return { ok: false, issue: quota ? 'quota' : 'unavailable', words };
  }
}

export function getAllReviewWords(): Result {
  let raw: string | null;
  try {
    raw = localStorage.getItem(REVIEW_KEY);
  } catch {
    return { ok: false, issue: 'unavailable', words: [] };
  }
  if (raw === null) return { ok: true, words: [] };
  try {
    const value: unknown = JSON.parse(raw);
    const source = Array.isArray(value) ? { schemaVersion: 1, words: value } : envelope.parse(value);
    const entries: ReviewWord[] = [];
    for (const entry of source.words) {
      const word = source.schemaVersion === 1 ? migrate(entry) : stored.safeParse(entry).data;
      if (word) entries.push(word);
    }
    const words = uniqueWords(entries);
    if (entries.length !== source.words.length) return { ok: false, issue: 'corrupt', words };
    return source.schemaVersion === 1 || words.length !== entries.length ? save(words) : { ok: true, words };
  } catch {
    return { ok: false, issue: 'corrupt', words: [] };
  }
}

export function getWordsDueForReview(): Result {
  const result = getAllReviewWords();
  const day = today();
  return { ...result, words: result.words.filter(w => w.nextReviewDate <= day) };
}

export function addWordsToReview(batch: VocabularyWord[]): Result {
  const state = getAllReviewWords();
  if (!state.ok) return state;
  const nextReviewDate = addDays(today(), 1);
  const additions = [];
  const fields = z.object(wordSchema.shape);
  for (const item of batch) {
    const parsed = fields.safeParse(item);
    if (!parsed.success) return { ok: false, issue: 'invalid', words: state.words };
    additions.push({ ...parsed.data, repetitions: 0, intervalDays: 1, easeFactor: 2.5, lapses: 0, nextReviewDate });
  }
  const words = uniqueWords([...state.words, ...additions]);
  return words.length === state.words.length ? state : save(words);
}

const quality = { hard: 1, good: 4, easy: 5 };
export type Rating = keyof typeof quality;

export function schedule(word: ReviewWord, rating: Rating, day = today()): ReviewWord {
  const q = quality[rating];
  const missed = q < 3;
  const repetitions = missed ? 0 : Math.min(word.repetitions + 1, 100000);
  const intervalDays = repetitions <= 1 ? 1 : repetitions === 2 ? 6
    : Math.min(maxInterval, Math.round(word.intervalDays * word.easeFactor));
  const difference = 5 - q;
  const factor = word.easeFactor + 0.1 - difference * (0.08 + difference * 0.02);
  return {
    ...word, repetitions, intervalDays,
    easeFactor: Math.min(100, Math.max(1.3, Number(factor.toFixed(2)))),
    lapses: Math.min(100000, word.lapses + Number(missed)),
    nextReviewDate: addDays(day, intervalDays),
  };
}

export function updateReviewWord(card: ReviewWord, rating: Rating): Result {
  const state = getAllReviewWords();
  if (!state.ok) return state;
  const key = normalizeWordKey(card.word);
  const current = state.words.find(w => normalizeWordKey(w.word) === key);
  if (!current || current.nextReviewDate !== card.nextReviewDate || current.nextReviewDate > today()) {
    return { ok: false, issue: 'stale', words: state.words };
  }
  return save(state.words.map(w => w === current ? schedule(w, rating) : w));
}
