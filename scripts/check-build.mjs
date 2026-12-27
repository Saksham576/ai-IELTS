import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { cwd, env } from 'node:process';
import { setTimeout } from 'node:timers/promises';
import { URL } from 'node:url';
import { JSDOM } from 'jsdom';
import { loadEnv } from 'vite';

const html = readFileSync('dist/index.html', 'utf8');
const { window } = new JSDOM(html, { url: 'https://app.example.org/' });
const { document } = window;
const scripts = document.querySelectorAll('script');
assert.equal(scripts.length, 1);
const entry = document.querySelector('script[type="module"]')?.getAttribute('src');
const style = document.querySelector('link[rel="stylesheet"]')?.getAttribute('href');
assert.match(entry, /^\/assets\/[\w.-]+\.js$/);
assert.match(style, /^\/assets\/[\w.-]+\.css$/);
const policy = document.querySelector('meta[http-equiv="Content-Security-Policy"]')?.content;
assert.ok(policy, 'Missing CSP');
const directives = policy.split(';').map(directive => directive.trim());
for (const rule of [
  "default-src 'self'", "script-src 'self'", "style-src 'self'", "img-src 'self' data:",
  "object-src 'none'", "base-uri 'self'", "form-action 'self'",
]) assert.ok(directives.includes(rule), 'Missing CSP directive: ' + rule);
const { VITE_GEMINI_PROXY_URL: proxy } = loadEnv('production', cwd(), 'VITE_GEMINI_PROXY_URL');
const endpoint = proxy || 'https://generativelanguage.googleapis.com';
const expectedConnect = endpoint.startsWith('/') ? "connect-src 'self'" : "connect-src 'self' " + new URL(endpoint).origin;
assert.deepEqual(directives.filter(rule => /^connect-src\b/i.test(rule)), [expectedConnect]);
assert.doesNotMatch(html, /unsafe-inline|importmap|(?:src|href)=["'](?:https?:)?\/\//i);
for (const path of [entry, style, '/favicon.svg']) {
  assert.ok(statSync('dist' + path).size > 0, 'Empty asset');
}
assert.ok(readFileSync('dist' + style, 'utf8').includes('.action'), 'Missing compiled Tailwind styles');

const sentinels = [env.API_KEY, env.GEMINI_API_KEY, env.VITE_GEMINI_API_KEY].filter(Boolean);
for (const file of readdirSync('dist', { recursive: true })) {
  const path = 'dist/' + file;
  if (!statSync(path).isFile()) continue;
  const content = readFileSync(path, 'utf8');
  if (/cdn\.tailwindcss\.com|esm\.sh\/|fonts\.(googleapis|gstatic)\.com|cdn\.jsdelivr\.net|unpkg\.com/i.test(content)
      || /AIza[\w-]{35}|(?:GEMINI_)?API_KEY\s*[:=]\s*["'][^"']+["']/.test(content)
      || sentinels.some(value => content.includes(value))) {
    throw new Error('Unexpected CDN or credential in ' + file);
  }
}

// Execute the actual bundled entry without an HTTP server or a network transport.
Object.assign(globalThis, {
  MutationObserver: window.MutationObserver,
  window, document, location: window.location, history: window.history, localStorage: window.localStorage,
  fetch: () => { throw new Error('Unexpected request during startup'); },
});
await import('../dist' + entry);
for (let i = 0; i < 50 && !document.querySelector('#root main h2'); i++) await setTimeout(20);
assert.match(document.querySelector('#root main h2')?.textContent ?? '', /雅思领航员/);
if (proxy) {
  assert.ok(document.querySelector('section input[type="password"]') === null);
  assert.ok(document.querySelector('main')?.textContent.includes('代理发送'));
} else {
  assert.ok(document.querySelector('section input[type="password"]'));
}
window.close();
