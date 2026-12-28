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
  // A slow reset may outlive its picture. Never give that session to
  // another picture until all earlier resets have finished.
  const clearing = new WeakMap<Session, Promise<void>>();
  function reset(ses: Session) {
    const prior = clearing.get(ses) ?? Promise.resolve();
    const fresh = within(
      prior.then(() => true),
      false
    ).then(async (free) => {
      if (!free) return;
      try {
        await ses.clearStorageData();
        return ses;
      } catch {
        return undefined;
      }
    });
    const done = Promise.all([prior, fresh]).then(() => {
      if (clearing.get(ses) === done) clearing.delete(ses);
    });
    clearing.set(ses, done);
    return fresh;
  }

  // Each slot has its own in-memory session. If its reset stalls,
  // use the second half of the same deadline to try one spare. The
  // spare needs its own successful reset and never opens a second window.
  async function firstVisit(slot: number, stopped: () => boolean) {
    const name = PARTITION + '-' + slot;
    const usual = guardedSession(name);
    // If the previous picture already waited for this reset, start the
    // next width on its spare. Every visit still needs a fresh reset.
    const spareSession = () => guardedSession(name + '-spare');
    const session = clearing.has(usual) ? spareSession() : usual;
    const primary = reset(session);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const pending = new Promise<void>((resolve) => {
      timer = setTimeout(resolve, OPEN_MS / 2);
    });
    const spare = pending
      .then(async () => {
        if (!stopped()) {
          const other = session === usual ? spareSession() : usual;
          if (other !== session) return (await reset(other)) ?? primary;
        }
        return primary;
      })
      .catch(() => primary);
    try {
      return await within(Promise.race([primary, spare]), undefined);
    } finally {
      clearTimeout(timer);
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
        const ses = await firstVisit(slot, stopped);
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
