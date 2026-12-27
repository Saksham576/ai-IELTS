import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { applyConnectPolicy } from '../scripts/connectPolicy';

const html = readFileSync('index.html', 'utf8');
const direct = "connect-src 'self' https://generativelanguage.googleapis.com";

it.each([
  ['', direct],
  ['/api/ai', "connect-src 'self'"],
  ['https://ai.example.org:8443/api/ai', "connect-src 'self' https://ai.example.org:8443"],
])('restricts connect-src to the configured destination for "%s"', (proxy, expected) => {
  const output = applyConnectPolicy(html, proxy);
  const document = new DOMParser().parseFromString(output, 'text/html');
  const csp = document.querySelector<HTMLMetaElement>('meta[http-equiv="Content-Security-Policy"]')!.content;
  expect(csp.split(';').map(rule => rule.trim()).filter(rule => rule.startsWith('connect-src'))).toEqual([expected]);
});

it.each(['', "connect-src 'self' *", direct + '; ' + direct])('rejects a missing or changed CSP directive (%s)', rule => {
  const changed = html.replace(direct, rule);
  expect(() => applyConnectPolicy(changed, '/api/ai')).toThrow(/CSP connect-src/);
});
