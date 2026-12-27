/**
 * Review edition pictures (#1133) taken in the app: each page at each width in a window of its own that is never
 * shown or focused, opened for the one picture and destroyed after it (main/hidden-page). The steps of the picture
 * are main/review-shot's, spoken through the window's DevTools session.
 */
import { CaptureQueue, CaptureUnavailable } from './capture-queue';
import type { BrowserWindow } from 'electron';
import { guardedSession, inHiddenPage, within } from './hidden-page';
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
  /** The last clear of the windows' stored state, finished or not. */
  let lastClear: Promise<unknown> = Promise.resolve();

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
        // Concurrent pages must not clear each other's first visit.
        const ses = guardedSession(PARTITION + '-' + slot);
        // Each picture starts as a first visit: nothing a page stored, and no worker it registered, at another width.
        // One clear at a time, each after the last (chained before anything is awaited): an earlier one still running,
        // its picture called off, would wipe this one's page.
        const prior = lastClear;
        const clear = within(
          prior.then(() => true),
          false
        ).then((free) =>
          free
            ? ses.clearStorageData().then(
                () => true,
                () => false
              )
            : false
        );
        // The next waits for this clear and for every earlier one still running, even one this picture gave up waiting for.
        lastClear = Promise.all([prior, clear]).then(() => undefined);
        const cleared = await within(clear, false);
        // Called off, or the windows disposed of, meanwhile: no window is made for it.
        if (signal?.aborted || generation !== disposals) return { ok: false, reason: 'failed', detail: 'The capture was stopped.' };
        if (!cleared)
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
