// Only the deployment configuration can choose an endpoint. The same parser
// runs at build time (CSP) and in the browser (request destination).
export function validateProxy(value: string): string | null {
  if (!value || value.length > 512 || /[^a-zA-Z0-9._:/-]/.test(value)) return null;
  if (/\/{1,2}\.{1,2}(?:\/|$)/.test(value)) return null;
  if (value.startsWith('/') && !value.startsWith('//')) {
    return value;
  }
  if (!/^https:\/\/[a-z0-9.-]+(?::\d+)?(?:\/|$)/i.test(value)) return null;
  try {
    const url = new URL(value);
    const host = url.hostname;
    // Require a DNS name. This excludes IPv6 and URL-normalized numeric IPv4 forms too.
    if (host.length > 253 || !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(host)
      || /\.(localhost|local|localdomain|lan|internal|intranet|corp|private|home|arpa|onion|test|invalid)$/.test(host)
      || url.port === '0') return null;
    return url.href;
  } catch {
    return null;
  }
}

export const directModels = ['gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-2.5-pro'];
