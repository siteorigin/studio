/**
 * The operator configures this service on the bridge, independently of the open project.
 * Report only the setting to correct and fixed messages, never a value or response text.
 */
import { safeFetch } from '../safe-fetch';

export const responseLimit = 12_000;
export const lookupTimeout = 10_000;
const local = (url: URL) => ['127.0.0.1', '[::1]', 'localhost'].includes(url.hostname);

export function runbookSettings(env: NodeJS.ProcessEnv, warn: (message: string) => void) {
  const { SITEORIGIN_RUNBOOK_URL: address, SITEORIGIN_RUNBOOK_TOKEN: token } = env;
  if (address === undefined && token === undefined) return;
  const url = address && URL.parse(address);
  if (
    !url ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    !(url.protocol === 'https:' || (local(url) && url.protocol === 'http:'))
  ) {
    warn(
      'Optional runbooks are off. Set SITEORIGIN_RUNBOOK_URL to the full HTTPS endpoint without credentials, query or fragment. Local development also accepts HTTP on loopback.'
    );
    return;
  }
  if (!token || token.length < 32 || token.length > 256 || !/^[\w.~+/-]+=*$/.test(token)) {
    warn(
      'Optional runbooks are off. Set SITEORIGIN_RUNBOOK_TOKEN to a bearer token of 32 to 256 characters without spaces or the Bearer prefix.'
    );
    return;
  }
  return { url, token };
}

type Lookup = {
  method: 'POST';
  headers: { Authorization: string; 'Content-Type': string };
  body: string;
  signal: AbortSignal;
  redirect: 'error';
};

export async function postRunbook(url: URL, request: Lookup): Promise<Response> {
  if (!local(url)) return fetch(url, request);
  // A loopback lookup must stay on this computer, even when Node forwards web requests through an environment proxy.
  // safeFetch checks the resolved addresses, connects directly and refuses every redirect.
  const result = await safeFetch(url.href, {
    loopbackOrigin: url.origin,
    ports: 'web',
    redirects: 'refuse',
    headers: { authorization: request.headers.Authorization },
    post: { body: request.body, type: request.headers['Content-Type'] },
    accept: 'application/json',
    maxBytes: responseLimit,
    timeoutMs: lookupTimeout,
    signal: request.signal
  });
  if (!result.ok) {
    if (result.status) return new Response(null, { status: result.status });
    if (result.code === 'timeout') throw new DOMException('Runbook timeout', 'TimeoutError');
    throw new Error('Local service unavailable.');
  }
  return new Response(result.bytes?.length ? new Uint8Array(result.bytes) : null, {
    status: result.status,
    headers: { 'content-type': result.contentType }
  });
}

export function statusMessage(status: number) {
  const prefix = 'HTTP ' + status + '. ';
  if (status === 401 || status === 403) return prefix + 'Check the runbook credential and access.';
  if (status === 404) return prefix + 'Check the runbook endpoint address.';
  if (status === 429) return prefix + 'Runbook usage limit reached. Retry later.';
  if (status >= 500) return prefix + 'Runbook service unavailable. Try later.';
  return prefix + 'The service declined this request.';
}
