import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import VocabularyBuilder from '../components/VocabularyBuilder';
import VocabularyReview, { shuffle } from '../components/VocabularyReview';
import { getAllReviewWords, REVIEW_KEY } from '../services/reviewService';
import { setSessionKey } from '../services/geminiService';
import { old, reply, response, word } from './fixtures';

const other = { ...word, word: 'Forest', translation: '森林', example: 'A forest' };
const button = (name: string) => screen.getByRole('button', { name });
function quota() {
  return vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => {
    throw new DOMException('', 'QuotaExceededError');
  });
}

it('submits via Enter, deduplicates both batches and loads more for the original active topic', async () => {
  const user = userEvent.setup();
  setSessionKey('test');
  reply([word, { ...word, word: ' river ' }]);
  render(<VocabularyBuilder />);
  const input = screen.getByRole('textbox');
  await user.type(input, 'Nature{Enter}');
  expect(await screen.findByText('Nature · 1 个词汇')).toBeVisible();
  expect(button('收听 River 的发音')).toBeDisabled();
  await user.clear(input);
  await user.type(input, 'Technology');
  reply([other, word]);
  await user.click(button('加载更多'));
  expect(await screen.findByText('Nature · 2 个词汇')).toBeVisible();
  const payload = JSON.parse(String(vi.mocked(fetch).mock.calls[1]?.[1]?.body));
  expect(JSON.parse(payload.contents[0].parts[0].text)).toEqual({ topic: 'Nature', existingWords: ['River'] });
  quota();
  await user.click(button('添加到复习计划'));
  expect(screen.getByRole('alert')).toHaveTextContent('空间不足');
  await user.click(button('添加到复习计划'));
  expect(button('已添加')).toBeDisabled();
  expect(getAllReviewWords().words).toHaveLength(2);
});

it('locks controls, aborts a slow batch and ignores its late resolution after a new generation', async () => {
  setSessionKey('test');
  reply([word]);
  render(<VocabularyBuilder />);
  const input = screen.getByRole('textbox');
  fireEvent.change(input, { target: { value: 'Water' } });
  fireEvent.click(button('生成'));
  await screen.findByText('River');
  let finish!: (response: Response) => void;
  vi.mocked(fetch).mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
  fireEvent.click(button('加载更多'));
  expect(input).toBeDisabled();
  expect(button('生成')).toBeDisabled();
  expect(button('随机主题')).toBeDisabled();
  fireEvent.click(button('取消请求'));
  expect(vi.mocked(fetch).mock.calls[1]?.[1]?.signal?.aborted).toBe(true);
  reply({ topic: 'Trees' });
  reply([other]);
  fireEvent.click(button('随机主题'));
  expect(await screen.findByText('Forest')).toBeVisible();
  expect(input).toHaveValue('Trees');
  await act(async () => finish(response(JSON.stringify([word]))));
  expect(screen.queryByText('River')).toBeNull();
  expect(screen.queryByRole('alert')).toBeNull();
});

it('displays speech errors and stops active speech on unmount', async () => {
  setSessionKey('test');
  const engine = { speak: vi.fn(), cancel: vi.fn() };
  vi.stubGlobal('speechSynthesis', engine);
  vi.stubGlobal('SpeechSynthesisUtterance', class {});
  reply([word]);
  const { unmount } = render(<VocabularyBuilder />);
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'water' } });
  fireEvent.click(button('生成'));
  const speak = await screen.findByRole('button', { name: /收听/ });
  fireEvent.click(speak);
  act(() => engine.speak.mock.calls[0]![0].onerror());
  expect(screen.getByRole('alert')).toHaveTextContent('朗读失败');
  fireEvent.click(speak);
  unmount();
  expect(engine.cancel).toHaveBeenCalledTimes(2);
});

it('uses Fisher-Yates including the self-swap and preserves the input', () => {
  vi.spyOn(Math, 'random').mockReturnValueOnce(0).mockReturnValueOnce(0.99);
  const input = [1, 2, 3];
  expect(shuffle(input)).toEqual([3, 2, 1]);
  expect(input).toEqual([1, 2, 3]);
});

it('never mounts the next answer prematurely, prevents double grading and keeps failed cards for retry', async () => {
  localStorage.setItem(REVIEW_KEY, JSON.stringify([old, { ...old, ...other }]));
  vi.spyOn(Math, 'random').mockReturnValue(0.99);
  const user = userEvent.setup();
  render(<VocabularyReview />);
  expect(screen.getByText('河流')).toBeVisible();
  expect(screen.queryByText('River')).toBeNull();
  button('显示答案').focus();
  await user.keyboard(' ');
  expect(screen.getByText('River')).toBeVisible();
  expect(button('不记得')).toHaveFocus();
  expect(button('不记得')).toHaveClass('bg-red-700', 'hover:bg-red-800');
  expect(button('很简单')).toHaveClass('bg-green-700', 'hover:bg-green-800');
  const save = quota();
  fireEvent.click(button('记住了'));
  expect(screen.getByRole('alert')).toHaveTextContent('空间不足');
  expect(screen.getByText('River')).toBeVisible();
  const good = button('记住了');
  act(() => { good.click(); good.click(); });
  expect(save).toHaveBeenCalledTimes(2);
  expect(screen.getByText('森林')).toBeVisible();
  expect(button('显示答案')).toHaveFocus();
  expect(screen.queryByText('River')).toBeNull();
  expect(screen.queryByText('Forest')).toBeNull();
  expect(screen.queryByText(other.example)).toBeNull();
  await user.click(button('显示答案'));
  await user.click(button('不记得'));
  const completion = screen.getByText(/完成今天/);
  expect(completion).toBeVisible();
  expect(completion).toHaveAttribute('tabindex', '-1');
  expect(completion).toHaveFocus();
  expect(getAllReviewWords().words.map(w => w.lapses)).toEqual([0, 1]);
});

it('grades easy cards and warns on unavailable storage', async () => {
  localStorage.setItem(REVIEW_KEY, JSON.stringify([old]));
  const { unmount } = render(<VocabularyReview />);
  fireEvent.click(button('显示答案'));
  fireEvent.click(button('很简单'));
  await waitFor(() => expect(getAllReviewWords().words[0]?.easeFactor).toBe(2.6));
  unmount();
  localStorage.setItem(REVIEW_KEY, '{}');
  render(<VocabularyReview />);
  expect(screen.getByRole('alert')).toHaveTextContent('损坏');
});
