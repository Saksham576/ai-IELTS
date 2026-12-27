import { z } from 'zod';

// Keep validation on the interpreter path under script-src 'self'.
z.config({ jitless: true });

export const limits = { topic: 100, grammar: 5000, question: 3000, essay: 15000 };
export const textField = (max: number) => z.string().trim().min(1).max(max);
export const wordSchema = z.strictObject({
  word: textField(100),
  translation: textField(500),
  pronunciation: textField(200),
  definition: textField(2000),
  example: textField(1000),
});
export const vocabulary = z.array(wordSchema).min(1).max(20);
export const randomTopic = z.strictObject({ topic: textField(limits.topic) });
export const grammar = z.strictObject({
  original: textField(limits.grammar),
  corrected: textField(10000),
  explanation: textField(10000),
});
export const speaking = z.strictObject({
  topic: textField(1000),
  topicTranslation: textField(1000),
  cues: z.array(textField(500)).length(3),
});
export const writing = z.strictObject({
  type: z.enum(['Task 2']),
  question: textField(limits.question),
  questionTranslation: textField(limits.question),
});
export const feedback = z.strictObject({
  bandScore: z.number().min(0).max(9).multipleOf(0.5),
  feedback: z.strictObject({
    taskResponse: textField(5000),
    coherenceAndCohesion: textField(5000),
    lexicalResource: textField(5000),
    grammaticalRangeAndAccuracy: textField(5000),
  }),
  revisedEssay: textField(20000),
});

export function parseJson(text: string): unknown {
  return JSON.parse(text, (key, value: unknown) => {
    if (['__proto__', 'prototype', 'constructor'].includes(key)) throw new SyntaxError();
    return value;
  });
}

// Gemini accepts a subset of JSON Schema. Enforce the full schema locally.
export function responseSchema(schema: z.ZodType) {
  return JSON.parse(JSON.stringify(z.toJSONSchema(schema), (key, value: unknown) =>
    ['$schema', 'minLength', 'maxLength', 'multipleOf'].includes(key) ? undefined : value));
}

export function normalizeWordKey(word: string) {
  return word.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
}

export function uniqueWords<T extends { word: string }>(words: T[]) {
  const seen = new Set<string>();
  return words.filter(({ word }) => {
    const key = normalizeWordKey(word);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
