import { assertServerOnly, isCommerceMock, serverEnv } from './env';

assertServerOnly('turnstile');

/** Cloudflare's always-pass test secret. */
export const TURNSTILE_TEST_SECRET = '1x0000000000000000000000000000000AA';

type Siteverify = {
  success: boolean;
  action?: string;
  hostname?: string;
  'error-codes'?: string[];
};

function allowedHostnames(): Set<string> {
  const hosts = new Set(
    (serverEnv('TURNSTILE_HOSTNAMES') || '')
      .split(',')
      .map((hostname) => hostname.trim())
      .filter(Boolean),
  );
  const vercelEnv = serverEnv('VERCEL_ENV');
  const vercelUrl = (serverEnv('VERCEL_URL') || '').replace(/^https?:\/\//, '');
  if (vercelEnv === 'preview' && vercelUrl) hosts.add(vercelUrl);
  if (vercelEnv === 'production') {
    hosts.delete('localhost');
    hosts.delete('127.0.0.1');
  }
  return hosts;
}

/**
 * Verify a Turnstile response token with Cloudflare.
 * In DEV or COMMERCE_MOCK, Cloudflare test secrets/keys are accepted without a remote call.
 * A live secret requires success, the form action, and an approved frontend hostname.
 */
export async function verifyTurnstile(
  token: string | undefined,
  remoteIp?: string,
  fetchImpl: typeof fetch = fetch,
  expectedAction?: string,
): Promise<boolean> {
  const secret = serverEnv('TURNSTILE_SECRET_KEY') || '';
  const mockOrDev = isCommerceMock() || serverEnv('NODE_ENV') !== 'production';

  if (mockOrDev && (!secret || secret === TURNSTILE_TEST_SECRET)) {
    return Boolean(token);
  }

  if (!secret || secret === TURNSTILE_TEST_SECRET) return false;
  if (typeof token !== 'string' || token.length === 0 || token.length > 2048) return false;

  const hostnames = allowedHostnames();
  if (hostnames.size === 0) return false;

  const body = new URLSearchParams({ secret, response: token });
  if (remoteIp) body.set('remoteip', remoteIp);

  let data: Siteverify;
  try {
    const res = await fetchImpl('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      signal: AbortSignal.timeout(10_000),
      body,
    });
    if (!res.ok) return false;
    data = (await res.json()) as Siteverify;
  } catch {
    return false;
  }

  if (data.success !== true) return false;
  if (expectedAction && data.action !== expectedAction) return false;
  if (!data.hostname || !hostnames.has(data.hostname)) return false;
  return true;
}
