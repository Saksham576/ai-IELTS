export function applyConnectPolicy(html: string, proxy?: string | null) {
  const policies = [...html.matchAll(/<meta http-equiv="Content-Security-Policy" content="([^"]*)"/g)];
  const policy = policies[0]?.[1];
  const direct = "connect-src 'self' https://generativelanguage.googleapis.com";
  const rules = policy?.split(';').map(rule => rule.trim()).filter(rule => /^connect-src\b/i.test(rule));
  if (policies.length !== 1 || rules?.length !== 1 || rules[0] !== direct) {
    throw new Error('Expected exactly one default CSP connect-src directive in index.html');
  }
  if (!proxy) return html;
  const origin = proxy.startsWith('/') ? '' : ' ' + new URL(proxy).origin;
  const meta = policies[0]![0];
  return html.replace(meta, meta.replace(direct, "connect-src 'self'" + origin));
}
