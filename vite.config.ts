import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { directModels, validateProxy } from './services/proxy';
import { applyConnectPolicy } from './scripts/connectPolicy';

export default defineConfig(({ mode }) => {
  const envPrefix = ['VITE_GEMINI_PROXY_URL', 'VITE_GEMINI_MODEL'];
  const { VITE_GEMINI_PROXY_URL: raw, VITE_GEMINI_MODEL: model } = loadEnv(mode, process.cwd(), envPrefix);
  if (model && !directModels.includes(model)) throw new Error('无效的直连模型');
  const proxy = raw && validateProxy(raw);
  if (raw && !proxy) throw new Error('无效的 Gemini 代理地址');
  return {
    envPrefix,
    // React Fast Refresh injects an inline preamble incompatible with this CSP.
    server: { hmr: false },
    plugins: [react(), {
      name: 'proxy-connect-src',
      transformIndexHtml(html) {
        return applyConnectPolicy(html, proxy);
      },
    }],
  };
});
