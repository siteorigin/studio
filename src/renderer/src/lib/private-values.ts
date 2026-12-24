/** The question a publish or push asks before private .env values it found in the website go out with it. */
import type { PrivateValuesFound } from '@shared/private-values';
import { api, confirmDialog } from '../store';

/**
 * Send with `send`, and when it stopped for private values, ask the author: going ahead is kept for those variables in
 * those files, and sends again. Left at the question, the stop is what it came to. `current`: whether whoever asked is
 * still there to send it.
 */
export async function askingPrivateValues<R extends { ok: true } | { ok: false; privateValues?: PrivateValuesFound }>(
  opening: string,
  what: 'publish' | 'push',
  send: () => Promise<R>,
  current: () => boolean
): Promise<R> {
  const r = await send();
  if (r.ok || !r.privateValues || !current()) return r;
  const { ids, lines } = r.privateValues;
  const ok = await confirmDialog({
    title: what === 'push' ? 'Push private values?' : 'Publish private values?',
    body: `Values from your .env files are written in the website, so ${what === 'push' ? 'anyone who can read the repository' : 'visitors'} may be able to read them. Nothing was sent yet. If you go ahead, SiteOrigin Studio won’t ask again about these variables in these files and their compressed copies.`,
    details: lines.map((text) => ({ kind: 'risk' as const, text })),
    confirmLabel: what === 'push' ? 'Push anyway' : 'Publish anyway',
    tone: 'caution',
    icon: 'warning'
  });
  if (!ok || !current() || !(await api.project.allowPrivateValues(opening, ids)) || !current()) return r;
  return askingPrivateValues(opening, what, send, current);
}
