import type { CDPSession } from 'playwright';
import type { CdpPage } from '../../../src/main/review-shot';

/** Forward the events the hidden Studio preview listens for. */
export function reviewCdp(s: CDPSession): CdpPage {
  const listeners = new Set<(method: string, params: Record<string, unknown>) => void>();
  const events = [
    'DOM.setChildNodes',
    'Network.requestWillBeSent',
    'Network.responseReceived',
    'Network.loadingFinished',
    'Network.loadingFailed',
    'Page.loadEventFired'
  ] as const;
  for (const name of events) s.on(name, (params: unknown) => listeners.forEach((l) => l(name, params as Record<string, unknown>)));
  return {
    send: (method, params) => s.send(method as 'Page.enable', params as never),
    listen: (l) => (listeners.add(l), () => void listeners.delete(l))
  };
}
