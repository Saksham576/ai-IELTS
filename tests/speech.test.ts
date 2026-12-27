import { expect, it, vi } from 'vitest';
import { createSpeaker } from '../services/speechService';

export function speechEngine() {
  const engine = { speak: vi.fn<(part: SpeechSynthesisUtterance) => void>(), cancel: vi.fn(), paused: true, resume: vi.fn() };
  vi.stubGlobal('speechSynthesis', engine);
  vi.stubGlobal('SpeechSynthesisUtterance', class { constructor(public text: string) {} });
  return engine;
}

it('cancels and invalidates old callbacks before playing English and Chinese', () => {
  const engine = speechEngine();
  const fail = vi.fn();
  const player = createSpeaker(fail);
  player.speak('first', '一');
  const first = engine.speak.mock.calls[0]![0];
  const late = first.onend!.bind(first);
  const error = first.onerror!.bind(first);
  player.speak('second', '二');
  expect(first.onend).toBeNull();
  expect(engine.cancel).toHaveBeenCalledOnce();
  late({} as SpeechSynthesisEvent);
  error({} as SpeechSynthesisErrorEvent);
  expect(fail).not.toHaveBeenCalled();
  expect(engine.speak).toHaveBeenCalledTimes(2);
  const second = engine.speak.mock.calls[1]![0];
  expect(second.lang).toBe('en-US');
  second.onend!({} as SpeechSynthesisEvent);
  const chinese = engine.speak.mock.calls[2]![0];
  expect(chinese).toMatchObject({ lang: 'zh-CN', text: '二' });
  chinese.onend!({} as SpeechSynthesisEvent);
  expect(engine.resume).toHaveBeenCalled();
});

it('reports unavailable APIs, engine errors and exceptions', () => {
  const fail = vi.fn();
  createSpeaker(fail).speak('a', '一');
  const engine = speechEngine();
  const player = createSpeaker(fail);
  player.speak('a', '一');
  engine.speak.mock.calls[0]![0].onerror!({} as SpeechSynthesisErrorEvent);
  engine.speak.mockImplementationOnce(() => { throw new Error(); });
  engine.cancel.mockImplementationOnce(() => { throw new Error(); });
  player.speak('a', '一');
  expect(fail).toHaveBeenCalledTimes(3);
});
