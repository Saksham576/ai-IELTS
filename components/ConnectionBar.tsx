import { useState } from 'react';
import { connectionMode, safeMessage, sessionKeyHint, sessionKeyPattern, setSessionKey } from '../services/geminiService';

export default function ConnectionBar() {
  const [mode, setMode] = useState(connectionMode);
  const [error, setError] = useState('');
  if (mode === 'invalid') return <p role="alert">代理地址或直连模型无效，请检查部署配置。</p>;
  if (mode === 'proxy') return <p role="status" className="mb-6">AI 请求通过已配置的代理发送。</p>;

  return (
    <section aria-label="AI 设置" className="mb-8 rounded-xl border bg-white p-4 text-sm">
      <p role="status" className="mb-2">
        {mode === 'direct' ? '已设置会话密钥，刷新即清除。' : '本地复习无需密钥。AI 功能需要 Gemini API Key。仅在可信设备上使用，刷新即清除。'}
      </p>
      {mode === 'direct' ? (
        <button className="secondary" onClick={() => {
          setSessionKey('');
          setMode(connectionMode());
        }}>清除密钥</button>
      ) : (
        <form autoComplete="off" className="row" onSubmit={event => {
          event.preventDefault();
          const field = event.currentTarget.querySelector('input')!;
          try {
            setSessionKey(field.value);
          } catch (err) {
            setError(safeMessage(err));
            return;
          }
          setError('');
          field.value = '';
          setMode(connectionMode());
        }}>
          <input type="password" autoComplete="off" required pattern={sessionKeyPattern} maxLength={256}
            title={sessionKeyHint} aria-invalid={!!error} onInvalid={() => setError(sessionKeyHint)}
            onInput={() => setError('')}
            aria-label="Gemini API Key" placeholder="Gemini API Key" className="flex-1 basis-48" />
          <button className="action">设置会话密钥</button>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
