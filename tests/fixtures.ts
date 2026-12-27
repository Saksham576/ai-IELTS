import { vi } from 'vitest';

export const word = { word: 'River', pronunciation: 'IPA', definition: 'flowing water', translation: '河流', example: 'A long river.' };
export const old = { ...word, nextReviewDate: '2020-01-01', level: 0 };
export const task = { question: 'Is travel helpful?', questionTranslation: '旅行有用吗？', type: 'Task 2' };
export const topic = { topic: 'A trip', topicTranslation: '旅行', cues: ['where', 'why', 'when'] };
export const report = {
  bandScore: 6.5,
  feedback: { taskResponse: '回应', coherenceAndCohesion: '连贯', lexicalResource: '词汇', grammaticalRangeAndAccuracy: '语法' },
  revisedEssay: 'Better essay',
};
export const grammar = { original: 'hallucination', corrected: 'He runs.', explanation: '第三人称' };

export function response(text: unknown, finishReason = 'STOP') {
  return Response.json({ candidates: [{ finishReason, content: { parts: [{ text }] } }] });
}

export function reply(data: unknown) {
  vi.mocked(fetch).mockResolvedValueOnce(response(JSON.stringify(data)));
}
