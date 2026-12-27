import { StrictMode } from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import App from '../App';
import * as GrammarModule from '../components/GrammarCorrector';
import ErrorBoundary from '../components/common/ErrorBoundary';
import ConnectionBar from '../components/ConnectionBar';
import { connectionMode, setSessionKey } from '../services/geminiService';
import { REVIEW_KEY } from '../services/reviewService';
import { old, grammar, reply, task, topic, word } from './fixtures';

const button = (name: string) => screen.getByRole('button', { name });

it('keeps the first Tab in navigation, returns focus on Escape and focuses main only on a view change', async () => {
  const user = userEvent.setup();
  render(<StrictMode><App /></StrictMode>);
  const menu = button('菜单');
  const main = screen.getByRole('main');
  expect(main).not.toHaveFocus();
  await user.tab();
  expect(menu).toHaveFocus();
  await user.keyboard('{Enter}{Tab}');
  expect(menu).toHaveAttribute('aria-expanded', 'true');
  expect(button('仪表盘')).toHaveFocus();
  await user.keyboard('{Escape}');
  expect(menu).toHaveAttribute('aria-expanded', 'false');
  expect(menu).toHaveFocus();
  await user.click(button('菜单'));
  await user.click(button('词汇复习'));
  expect(main).toHaveFocus();
  await user.keyboard('{Escape}');
  expect(main).toHaveFocus();
});

it('validates pasted session keys in the form and when native validation is bypassed', async () => {
  const user = userEvent.setup();
  render(<ConnectionBar />);
  const input = screen.getByLabelText<HTMLInputElement>('Gemini API Key');
  for (const value of ['中文', '内含 space', 'a b', '   ']) {
    fireEvent.input(input, { target: { value } });
    expect(input.validity.patternMismatch).toBe(true);
    await user.click(button('设置会话密钥'));
    expect(screen.getByRole('alert')).toHaveTextContent('可见 ASCII');
    expect(connectionMode()).toBe('missing');
  }
  fireEvent.input(input, { target: { value: '密钥' } });
  fireEvent.submit(input.form!);
  expect(screen.getByRole('alert')).toHaveTextContent('可见 ASCII');
  expect(connectionMode()).toBe('missing');
  fireEvent.input(input, { target: { value: '  !key~  ' } });
  expect(input.checkValidity()).toBe(true);
  await user.click(button('设置会话密钥'));
  expect(connectionMode()).toBe('direct');
  expect(screen.queryByRole('alert')).toBeNull();
  expect(fetch).not.toHaveBeenCalled();
});

it('starts offline, uses native keyboard controls and clears memory-only credentials', async () => {
  const user = userEvent.setup();
  render(<StrictMode><App /></StrictMode>);
  expect(button('仪表盘')).toHaveAttribute('aria-current', 'page');
  const key = screen.getByLabelText('Gemini API Key');
  expect(key).toHaveAttribute('type', 'password');
  await user.type(key, 'session-fixture{Enter}');
  expect(connectionMode()).toBe('direct');
  expect(localStorage.length + sessionStorage.length).toBe(0);
  expect(document.cookie).toBe('');
  expect(document.body.innerHTML).not.toContain('session-fixture');
  await user.click(button('清除密钥'));
  expect(connectionMode()).toBe('missing');
  await user.click(button('菜单'));
  expect(button('菜单')).toHaveAttribute('aria-expanded', 'true');
  await user.click(button('词汇复习'));
  expect(button('菜单')).toHaveAttribute('aria-expanded', 'false');
  expect(screen.getByText(/今天没有/)).toBeVisible();
  await user.click(button('仪表盘'));
  const feature = within(screen.getByRole('main')).getByRole('button', { name: /写作助手/ });
  feature.focus();
  await user.keyboard('{Enter}');
  expect(await screen.findByRole('alert')).toHaveTextContent('设置本次会话');
  expect(fetch).not.toHaveBeenCalled();
});

it('protects unsaved vocabulary during navigation until the plan is saved', async () => {
  setSessionKey('test');
  reply([word]);
  render(<App />);
  fireEvent.click(within(screen.getByRole('main')).getByRole('button', { name: /词汇构建/ }));
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Nature' } });
  fireEvent.click(button('生成'));
  await screen.findByText('River');
  fireEvent.click(button('仪表盘'));
  fireEvent.click(button('保留词表'));
  fireEvent.click(button('添加到复习计划'));
  fireEvent.click(button('仪表盘'));
  expect(screen.queryByRole('dialog')).toBeNull();
  fireEvent.click(within(screen.getByRole('main')).getByRole('button', { name: /语法修正/ }));
  expect(button('检查语法')).toBeDisabled();
  fireEvent.click(button('仪表盘'));
  reply(topic);
  fireEvent.click(within(screen.getByRole('main')).getByRole('button', { name: /口语练习/ }));
  expect(await screen.findByText(topic.topic)).toBeVisible();
});

it('reflects proxy status and invalid deployment configuration', () => {
  vi.stubEnv('VITE_GEMINI_PROXY_URL', '/api/ai');
  const { unmount } = render(<ConnectionBar />);
  expect(screen.getByRole('status')).toHaveTextContent('代理');
  expect(screen.queryByLabelText('Gemini API Key')).toBeNull();
  unmount();
  vi.stubEnv('VITE_GEMINI_PROXY_URL', '//evil.org');
  render(<ConnectionBar />);
  expect(screen.getByRole('alert')).toHaveTextContent('无效');
});

it('reports storage corruption, refreshes counts across tabs and caps the badge', () => {
  localStorage.setItem(REVIEW_KEY, 'oops');
  render(<App />);
  expect(screen.getByRole('alert')).toHaveTextContent('损坏');
  localStorage.setItem(REVIEW_KEY, JSON.stringify(Array.from({ length: 101 }, (_, i) => ({ ...old, word: 'w' + i }))));
  fireEvent(window, new StorageEvent('storage', { key: REVIEW_KEY }));
  expect(screen.getByText('99+')).toBeVisible();
  expect(screen.getByText(/101 个词汇/)).toBeVisible();
  fireEvent.click(screen.getByText('99+'));
  expect(screen.getByText(/1 \/ 101/)).toBeVisible();
});

it('preserves grammar snapshots, guards navigation and restores the current hash on cancellation', async () => {
  setSessionKey('test');
  reply(grammar);
  render(<App />);
  fireEvent.click(button('语法修正'));
  const editor = screen.getByRole('textbox');
  expect(button('检查语法')).toBeDisabled();
  fireEvent.change(editor, { target: { value: 'He run.' } });
  fireEvent.click(button('检查语法'));
  expect(await screen.findByText('He runs.')).toBeVisible();
  expect(screen.queryByText(grammar.original)).toBeNull();
  fireEvent.change(editor, { target: { value: 'More' } });
  expect(screen.getByText('He run.')).toBeVisible();
  history.replaceState(null, '', '#SPEAKING');
  fireEvent(window, new HashChangeEvent('hashchange'));
  expect(screen.getByRole('dialog')).toBeVisible();
  expect(location.hash).toBe('#GRAMMAR');
  fireEvent.click(button('保留草稿'));
  expect(editor).toHaveValue('More');
  fireEvent.click(button('词汇构建'));
  fireEvent.click(button('确认丢弃'));
  expect(screen.getByLabelText('词汇主题')).toBeVisible();
  expect(location.hash).toBe('#VOCABULARY');
  history.replaceState(null, '', '#REVIEW');
  fireEvent(window, new HashChangeEvent('hashchange'));
  expect(screen.getByText(/今天没有/)).toBeVisible();
});

it('aborts on navigation and makes one initial request per StrictMode exercise', async () => {
  setSessionKey('test');
  vi.mocked(fetch).mockImplementationOnce(() => new Promise(() => {}));
  render(<StrictMode><App /></StrictMode>);
  fireEvent.click(button('口语练习'));
  await waitFor(() => expect(fetch).toHaveBeenCalledOnce());
  const signal = vi.mocked(fetch).mock.calls[0]![1]?.signal;
  reply(task);
  fireEvent.click(button('写作助手'));
  expect(signal?.aborted).toBe(true);
  expect(await screen.findByText(task.question)).toBeVisible();
  expect(fetch).toHaveBeenCalledTimes(2);
  reply(topic);
  fireEvent.click(button('口语练习'));
  expect(await screen.findByText(topic.topic)).toBeVisible();
  expect(fetch).toHaveBeenCalledTimes(3);
});

it('labels simultaneous exercise and navigation dialogs with their own headings', async () => {
  setSessionKey('test');
  reply(task);
  history.replaceState(null, '', '#WRITING');
  render(<App />);
  await screen.findByText(task.question);
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Draft' } });
  fireEvent.click(button('换个题目'));
  history.replaceState(null, '', '#REVIEW');
  fireEvent(window, new HashChangeEvent('hashchange'));
  const dialogs = screen.getAllByRole('dialog');
  expect(dialogs).toHaveLength(2);
  for (const dialog of dialogs) {
    const title = dialog.getAttribute('aria-labelledby');
    expect(title).toBeTruthy();
    expect(document.getElementById(title!)).toBe(within(dialog).getByRole('heading'));
  }
});

it('clears the dirty draft flag when a failed view is retried', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  history.replaceState(null, '', '#GRAMMAR');
  const { rerender } = render(<App />);
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'draft' } });
  fireEvent.click(button('仪表盘'));
  fireEvent.click(button('保留草稿'));
  const failure = vi.spyOn(GrammarModule, 'default').mockImplementation(() => { throw new Error('broken'); });
  rerender(<App />);
  failure.mockRestore();
  fireEvent.click(button('重试'));
  expect(screen.getByRole('textbox')).toHaveValue('');
  fireEvent.click(button('仪表盘'));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(button('仪表盘')).toHaveAttribute('aria-current', 'page');
});

it('retries a failed render without exposing the underlying exception', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  let broken = true;
  function Child() {
    if (broken) throw new Error('secret');
    return <p>recovered</p>;
  }
  render(<ErrorBoundary><Child /></ErrorBoundary>);
  expect(screen.getByRole('alert')).not.toHaveTextContent('secret');
  broken = false;
  fireEvent.click(button('重试'));
  expect(screen.getByText('recovered')).toBeVisible();
});

it('mounts the real application entry in strict mode', async () => {
  const container = document.createElement('div');
  container.id = 'root';
  document.body.appendChild(container);
  await act(async () => { await import('../index'); });
  expect(within(container).getByRole('main')).toBeVisible();
  container.remove();
});
