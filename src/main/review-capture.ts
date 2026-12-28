/**
 * Review edition pictures (#1133) taken in the app: each page at each width in a window of its own that is never
 * shown or focused, opened for the one picture and destroyed after it (main/hidden-page). The steps of the picture
 * are main/review-shot's, spoken through the window's DevTools session.
 */
import { CaptureQueue, CaptureUnavailable } from './capture-queue';
import type { BrowserWindow, Session } from 'electron';
import { guardedSession, inHiddenPage, OPEN_MS, within } from './hidden-page';
import { shootReviewPage, type CdpPage, type ReviewFailure, type ReviewOutline, type ReviewShot, type ShotOptions } from './review-shot';
import type { OutlineRequest } from './review-outline';

/** The windows' own session: in memory, shared with nothing else. */
const PARTITION = 'siteorigin-review-capture';

export interface ReviewShooter {
  /** Photograph the page at `url` laid out `width` CSS pixels wide. */
  shoot(url: string, width: number, signal?: AbortSignal, opts?: Pick<ShotOptions, 'mounts' | 'scheme' | 'frame'>): Promise<ReviewShot>;
  outline(url: string, width: number, signal: AbortSignal, request: OutlineRequest, scheme?: ShotOptions['scheme']): Promise<ReviewOutline>;
  /** Destroy every window still taking a picture. */
  dispose(): void;
}

export function createReviewShooter(): ReviewShooter {
  const queue = new CaptureQueue();
  const open = new Set<BrowserWindow>();
  /** How many times the windows were disposed of: a picture that began before the last one opens none. */
  let disposals = 0;
  // Storage clearing cannot be cancelled. The picture can give its slot back
  // immediately, but another visit to that session must wait for the reset.
  const clearing = new WeakMap<Session, Set<() => void>>();

  async function reset(ses: Session, ended: AbortSignal) {
    while (!ended.aborted) {
      const busy = clearing.get(ses);
      if (!busy) break;
      // Drop a cancelled or expired waiter even if Electron never answers.
      await new Promise<void>((resolve) => {
        const resume = () => {
          busy.delete(resume);
          ended.removeEventListener('abort', resume);
          resolve();
        };
        busy.add(resume);
        ended.addEventListener('abort', resume, { once: true });
      });
    }
    if (ended.aborted) return;
    const waiting = new Set<() => void>();
    clearing.set(ses, waiting);
    try {
      await ses.clearStorageData();
      return ses;
    } catch {
      return undefined;
    } finally {
      clearing.delete(ses);
      for (const resume of waiting) resume();
    }
  }

  // Give a slow reset half the opening deadline before trying one spare.
  // Once both have started, either may succeed even if the other fails.
  async function firstVisit(slot: number, stopped: () => boolean, signal?: AbortSignal) {
    const name = PARTITION + '-' + slot;
    const usual = guardedSession(name);
    const spare = () => guardedSession(name + '-spare');
    const first = clearing.has(usual) ? spare() : usual;
    const finished = new AbortController();
    const ended = signal ? AbortSignal.any([signal, finished.signal]) : finished.signal;
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const ready = new Promise<Session | undefined>((resolve) => {
        if (ended.aborted) return resolve(undefined);
        ended.addEventListener('abort', () => resolve(undefined), { once: true });
        let pending = 0;
        function attempt(ses: Session) {
          pending++;
          void reset(ses, ended).then((clean) => {
            pending--;
            if (clean || !pending) resolve(clean);
          });
        }
        attempt(first);
        timer = setTimeout(() => {
          if (stopped()) return;
          try {
            const other = first === usual ? spare() : usual;
            if (other !== first) attempt(other);
          } catch {
            // The first session can still finish if the spare cannot open.
          }
        }, OPEN_MS / 2);
      });
      return await within(ready, undefined);
    } finally {
      clearTimeout(timer);
      finished.abort();
    }
  }

  const capture = async <T extends ReviewShot | ReviewOutline>(
    source: 'agent' | 'author',
    width: number,
    signal: AbortSignal | undefined,
    visit: (page: CdpPage, gone: AbortSignal) => Promise<T>
  ): Promise<T | ReviewFailure> => {
    const generation = disposals;
    try {
      return await queue.run<T | ReviewFailure>(source, signal, async (slot) => {
        if (generation !== disposals) throw new CaptureUnavailable('The capture was stopped.');
        const stopped = () => !!signal?.aborted || generation !== disposals;
        const ses = await firstVisit(slot, stopped, signal);
        if (stopped()) return { ok: false, reason: 'failed', detail: 'The capture was stopped.' };
        if (!ses)
          return {
            ok: false,
            reason: 'failed',
            detail: 'What an earlier page stored could not be cleared, so the page would not be shown as a first visit.'
          };
        const done = await inHiddenPage({ session: ses, width, signal, open }, visit);
        if (done.ok) {
          if (!done.value.ok && done.lost && !signal?.aborted)
            return { ok: false, reason: 'failed', detail: 'The page stopped responding.' };
          return done.value;
        }
        if (done.why === 'not-opened')
          return {
            ok: false,
            reason: done.ended ? 'failed' : 'timeout',
            detail: signal?.aborted ? 'The capture was stopped.' : 'The capture window did not open.'
          };
        return {
          ok: false,
          reason: 'failed',
          detail: `The page could not be captured: ${done.error instanceof Error ? done.error.message : String(done.error)}`
        };
      });
    } catch (error) {
      if (error instanceof CaptureUnavailable) return { ok: false, reason: 'failed', detail: error.message };
      throw error;
    }
  };

  return {
    shoot: (url, width, signal, opts) =>
      capture(opts?.mounts ? 'agent' : 'author', width, signal, (page, gone) =>
        shootReviewPage(page, url, width, { ...opts, signal: gone })
      ),
    outline: (url, width, signal, request, scheme) =>
      capture('agent', width, signal, (page, gone) => shootReviewPage(page, url, width, { mounts: true, scheme, signal: gone }, request)),
    dispose() {
      disposals++;
      queue.clear();
      for (const w of open) if (!w.isDestroyed()) w.destroy();
      open.clear();
    }
  };
}
