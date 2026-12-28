/**
 * The app's window for review edition pictures (src/main/review-capture.ts, #1133), with Electron stood in for: each
 * picture gets a window of its own that is never shown or focused and is destroyed after it, whose page opens nothing,
 * whose stored state is cleared first, and whose DevTools session is opened only once the window has a page (a window
 * that has loaded nothing never answers it, so every picture would time out). The stand-in session answers as a page
 * does, so a picture is taken only when the window's events reach the capture.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const env = vi.hoisted(() => ({
  windows: [] as FakeWindow[],
  steps: [] as string[],
  cleared: 0,
  clearing: 0,
  overlapped: false,
  clearMs: 5,
  reset: undefined as undefined | ((partition: string) => Promise<void>),
  requests: [] as Array<(details: { resourceType: string; url: string }, done: (r: { cancel: boolean }) => void) => void>
}));

interface FakeWindow {
  options: Record<string, unknown>;
  destroyed: boolean;
  openHandler?: () => unknown;
}

type Listener = (e: unknown, method: string, params: Record<string, unknown>) => void;

/** A PNG header for a picture `width` × `height`. */
function png(width: number, height: number): string {
  const b = Buffer.alloc(24);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(b, 0);
  b.write('IHDR', 12, 'latin1');
  b.writeUInt32BE(width, 16);
  b.writeUInt32BE(height, 20);
  return b.toString('base64');
}

vi.mock('electron', () => {
  class BrowserWindow implements FakeWindow {
    destroyed = false;
    openHandler?: () => unknown;
    private attached = false;
    private blank = false;
    private width = 0;
    private messages = new Set<Listener>();
    webContents = {
      setAudioMuted: () => undefined,
      on: () => undefined,
      once: () => undefined,
      setWindowOpenHandler: (h: () => unknown) => void (this.openHandler = h),
      // The blank page arrives a moment later, as a real window's does.
      loadURL: (url: string) =>
        new Promise<void>((resolve) =>
          setTimeout(() => {
            env.steps.push(`load ${url}`);
            this.blank = true;
            resolve();
          }, 5)
        ),
      debugger: {
        attach: () => {
          env.steps.push('attach');
          this.attached = true;
        },
        isAttached: () => this.attached,
        detach: () => {
          env.steps.push('detach');
          this.attached = false;
        },
        on: (event: string, l: Listener) => void (event === 'message' && this.messages.add(l)),
        removeListener: (_: string, l: Listener) => void this.messages.delete(l),
        sendCommand: async (method: string, params: Record<string, unknown> = {}) => {
          if (!this.blank) throw new Error('no page');
          env.steps.push(method);
          const emit = (m: string, p: Record<string, unknown>) => setTimeout(() => this.messages.forEach((l) => l({}, m, p)), 1);
          switch (method) {
            case 'Emulation.setDeviceMetricsOverride':
              this.width = params.width as number;
              return {};
            case 'Page.getFrameTree':
              return { frameTree: { frame: { id: 'main' } } };
            case 'Page.navigate': {
              const url = params.url as string;
              if (url.includes('/fail/')) return { errorText: 'net::ERR_ABORTED' };
              emit('Network.responseReceived', { requestId: 'doc', type: 'Document', frameId: 'main', response: { status: 200, url } });
              emit('Page.loadEventFired', {});
              return { frameId: 'main' };
            }
            case 'Runtime.evaluate':
              if (String(params.expression).includes('p?.mounted')) return { result: { value: null } };
              return {
                result: {
                  value: String(params.expression).includes('backgrounds') ? { broken: [], fontErrors: [], fonts: 'loaded', held: 0 } : true
                }
              };
            case 'Page.getLayoutMetrics':
              return { cssContentSize: { height: 50 }, contentSize: { height: 50 } };
            case 'Page.captureScreenshot':
              return { data: png(this.width, 50) };
            default:
              return {};
          }
        }
      }
    };
    constructor(readonly options: Record<string, unknown>) {
      env.windows.push(this);
    }
    isDestroyed = () => this.destroyed;
    destroy = () => {
      env.steps.push('destroy');
      this.destroyed = true;
    };
  }
  const ses = {
    setPermissionRequestHandler: () => undefined,
    setPermissionCheckHandler: () => undefined,
    on: () => undefined,
    webRequest: { onBeforeRequest: (l: (typeof env.requests)[number]) => void env.requests.push(l) },
    clearStorageData: () => {
      if (env.clearing) env.overlapped = true;
      env.clearing++;
      return new Promise<void>((r) => setTimeout(() => (env.clearing--, env.cleared++, r()), env.clearMs));
    }
  };
  const sessions = new Map<string, typeof ses & { partition: string }>();
  return {
    BrowserWindow,
    session: {
      fromPartition: (id: string) => {
        if (!env.reset) return ses;
        if (!sessions.has(id)) sessions.set(id, { ...ses, partition: id, clearStorageData: () => env.reset!(id) });
        return sessions.get(id);
      }
    }
  };
});

const { OPEN_MS } = await import('../../src/main/hidden-page');
const { createReviewShooter } = await import('../../src/main/review-capture');

beforeEach(() => {
  env.windows.length = 0;
  env.steps.length = 0;
  env.cleared = 0;
  env.clearing = 0;
  env.overlapped = false;
  env.reset = undefined;
  env.clearMs = 5;
});

describe('the review capture window', () => {
  it('pictures the page in a hidden, unfocusable window of its own, given a page before it is spoken to, and destroys it after', async () => {
    const shooter = createReviewShooter();
    const r = await shooter.shoot('http://127.0.0.1:1/about/', 390);
    expect(r).toMatchObject({ ok: true, height: 50 });
    expect(env.windows).toHaveLength(1);
    const [w] = env.windows;
    expect(w.options).toMatchObject({ show: false, focusable: false, skipTaskbar: true, width: 390, paintWhenInitiallyHidden: true });
    expect(w.options.webPreferences).toMatchObject({
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      disableDialogs: true,
      backgroundThrottling: false
    });
    expect(w.openHandler?.()).toEqual({ action: 'deny' });
    expect(env.steps.slice(0, 3)).toEqual(['load about:blank', 'attach', 'Page.enable']);
    expect(env.steps).toContain('Page.captureScreenshot');
    // The page is pictured at rest (#5825): asked for before it opens, so nothing of its motion ever arms.
    expect(env.steps.indexOf('Emulation.setEmulatedMedia')).toBeGreaterThan(-1);
    expect(env.steps.indexOf('Emulation.setEmulatedMedia')).toBeLessThan(env.steps.indexOf('Page.navigate'));
    expect(env.steps.slice(-2)).toEqual(['detach', 'destroy']);
    expect(env.cleared).toBe(1);
    // Picturing the published website is never a visit to its analytics: Fathom's script and beacons are left out (#1485).
    const answer = (resourceType: string, url: string) =>
      new Promise<boolean>((r) => env.requests.at(-1)!({ resourceType, url }, ({ cancel }) => r(cancel)));
    expect(await answer('script', 'https://cdn.usefathom.com/script.js')).toBe(true);
    expect(await answer('ping', 'https://www.google-analytics.com/g/collect')).toBe(true);
    expect(await answer('script', 'https://cdn.example/widget.js')).toBe(false);
    expect(await answer('stylesheet', 'http://127.0.0.1:1/_app/immutable/assets/0.css')).toBe(false);
    // The next picture starts in a window of its own, as a first visit.
    expect(await shooter.shoot('http://127.0.0.1:1/fail/', 1440)).toMatchObject({ ok: false, reason: 'navigation' });
    expect(env.windows).toHaveLength(2);
    expect(env.windows[0].destroyed && env.windows[1].destroyed).toBe(true);
    expect(env.cleared).toBe(2);
  });

  it('limits hidden cameras and starts the author’s waiting review before more agent pictures', async () => {
    const shooter = createReviewShooter();
    const url = 'http://127.0.0.1:1/about/';
    const agent = (width: number, signal?: AbortSignal) => shooter.shoot(url, width, signal, { mounts: true, frame: { view: 'page' } });
    const cancel = new AbortController();
    const replies = [agent(390), agent(834), agent(1280), agent(320, cancel.signal), shooter.shoot(url, 960)];
    cancel.abort();
    const results = await Promise.all(replies);
    expect(results.map((r) => r.ok)).toEqual([true, true, true, false, true]);
    expect(env.windows.map((w) => w.options.width)).toEqual([390, 834, 960, 1280]);
    expect(env.windows.every((w) => w.destroyed)).toBe(true);
    expect(env.cleared).toBe(4);
    expect(env.overlapped).toBe(false);
  });

  it('stops the entire waiting line at disposal and accepts a fresh visit', async () => {
    const shooter = createReviewShooter();
    const take = () => shooter.shoot('http://127.0.0.1:1/', 390, undefined, { mounts: true });
    const shots = Array.from({ length: 12 }, take);
    shooter.dispose();
    expect((await Promise.all(shots)).every((r) => !r.ok && r.detail === 'The capture was stopped.')).toBe(true);
    expect(env.windows).toHaveLength(0);
    expect(env.cleared).toBe(2);
    expect((await take()).ok).toBe(true);
  });

  // Stand in for the separate in-memory sessions in Electron. A delayed
  // reset is released explicitly, even if an assertion stops a test.
  function delayedReset(block: (id: string, first: string) => boolean) {
    vi.useFakeTimers();
    const shooter = createReviewShooter();
    let release!: () => void;
    const waiting = new Promise<void>((resolve) => {
      release = resolve;
    });
    const resets: string[] = [];
    env.reset = (id) => {
      resets.push(id);
      return block(id, resets[0]) ? waiting : Promise.resolve();
    };
    const take = (width: number, agent = false) =>
      shooter.shoot('http://127.0.0.1:1/', width, undefined, agent ? { mounts: true } : undefined);
    const close = async () => {
      release();
      shooter.dispose();
      await vi.advanceTimersByTimeAsync(OPEN_MS);
      vi.useRealTimers();
    };
    return { take, shooter, resets, release, close };
  }

  it('does not make an independent first visit wait for another partition to clear', async () => {
    const { take, resets, release, close } = delayedReset((id, first) => id === first);
    try {
      const a = take(390, true);
      const b = take(1280);
      await vi.advanceTimersByTimeAsync(250);
      expect(new Set(resets).size).toBe(2);
      expect(env.windows.map((w) => w.options.width)).toEqual([1280]);
      expect(env.windows[0].options.webPreferences).toMatchObject({ session: { partition: resets[1] } });
      release();
      await vi.advanceTimersByTimeAsync(250);
      expect((await Promise.all([a, b])).map((r) => r.ok)).toEqual([true, true]);
      expect(env.windows.map((w) => w.options.width)).toEqual([1280, 390]);
      expect(env.windows.every((w) => w.destroyed)).toBe(true);
    } finally {
      await close();
    }
  });

  it('keeps the original deadline and uses only a cleared partition when the usual one stalls', async () => {
    const { take, resets, release, close } = delayedReset((id, first) => id === first);
    try {
      const picture = take(390);
      await vi.advanceTimersByTimeAsync(OPEN_MS - 1);
      expect(new Set(resets).size).toBe(2);
      expect(env.windows).toHaveLength(1);
      expect(env.windows[0].options.webPreferences).toMatchObject({ session: { partition: resets[1] } });
      expect((await picture).ok).toBe(true);
      expect(env.windows[0].destroyed).toBe(true);
      release();
      await vi.advanceTimersByTimeAsync(OPEN_MS);
      expect(env.windows).toHaveLength(1);
      const next = take(1280);
      await vi.advanceTimersByTimeAsync(OPEN_MS);
      expect((await next).ok).toBe(true);
      expect(resets).toHaveLength(3);
      expect(env.windows).toHaveLength(2);
    } finally {
      await close();
    }
  });

  it('uses the cleared spare promptly at later widths while the previous reset is still busy', async () => {
    const { take, resets, release, close } = delayedReset((id, first) => id === first);
    try {
      const initial = take(390);
      await vi.advanceTimersByTimeAsync(OPEN_MS / 2 + 250);
      expect((await initial).ok).toBe(true);
      const [normal, spare] = resets;
      expect(spare).toBeDefined();
      for (const width of [768, 1280, 1440]) {
        const shot = take(width, true);
        await vi.advanceTimersByTimeAsync(250);
        expect(env.windows.at(-1)?.options.width).toBe(width);
        expect((await shot).ok).toBe(true);
        expect(env.windows.at(-1)?.options.webPreferences).toMatchObject({ session: { partition: spare } });
      }
      expect(resets).toEqual([normal, spare, spare, spare, spare]);
      release();
      await vi.advanceTimersByTimeAsync(250);
      const next = take(960);
      await vi.advanceTimersByTimeAsync(250);
      expect((await next).ok).toBe(true);
      expect(resets).toEqual([normal, spare, spare, spare, spare, normal]);
      expect(env.windows.map((w) => w.options.width)).toEqual([390, 768, 1280, 1440, 960]);
      expect(env.windows.every((w) => w.destroyed)).toBe(true);
    } finally {
      await close();
    }
  });

  it('opens no page when every reset stalls and starts no more after disposal', async () => {
    const { take, shooter, resets, release, close } = delayedReset(() => true);
    try {
      const picture = take(390);
      await vi.advanceTimersByTimeAsync(OPEN_MS);
      expect(await picture).toMatchObject({ ok: false, detail: expect.stringContaining('first visit') });
      expect(new Set(resets).size).toBe(2);
      expect(env.windows).toHaveLength(0);
      const next = take(1280);
      shooter.dispose();
      await vi.advanceTimersByTimeAsync(OPEN_MS);
      expect(await next).toMatchObject({ ok: false, detail: 'The capture was stopped.' });
      expect(resets).toHaveLength(2);
      release();
      await vi.advanceTimersByTimeAsync(OPEN_MS);
      expect(env.windows).toHaveLength(0);
    } finally {
      await close();
    }
  });

  it('waits for the spare if the original reset fails after the spare has started', async () => {
    vi.useFakeTimers();
    const shooter = createReviewShooter();
    const resets: string[] = [];
    env.reset = async (id) => {
      resets.push(id);
      if (resets.length === 1) {
        await new Promise<void>((resolve) => setTimeout(resolve, OPEN_MS / 2 + 50));
        throw Error('original reset failed');
      }
      await new Promise<void>((resolve) => setTimeout(resolve, 150));
    };
    try {
      const shot = shooter.shoot('http://127.0.0.1:1/', 390);
      await vi.advanceTimersByTimeAsync(OPEN_MS / 2 + 100);
      expect(new Set(resets).size).toBe(2);
      expect(env.windows).toHaveLength(0);
      await vi.advanceTimersByTimeAsync(250);
      expect((await shot).ok).toBe(true);
      expect(env.windows).toHaveLength(1);
      expect(env.windows[0].options.webPreferences).toMatchObject({ session: { partition: resets[1] } });
      expect(env.windows[0].destroyed).toBe(true);
    } finally {
      shooter.dispose();
      vi.useRealTimers();
    }
  });

  it('releases a cancelled agent’s slot to the author even while its reset is still busy', async () => {
    const { shooter, take, resets, release, close } = delayedReset((id) => !id.endsWith('-spare'));
    const stop = new AbortController();
    try {
      const agent = shooter.shoot('http://127.0.0.1:1/', 390, stop.signal, { mounts: true });
      const busy = take(834, true);
      const author = take(1440);
      await vi.advanceTimersByTimeAsync(50);
      expect(new Set(resets).size).toBe(2);
      stop.abort();
      await vi.advanceTimersByTimeAsync(250);
      expect(env.windows.map((w) => w.options.width)).toEqual([1440]);
      expect(await agent).toMatchObject({ ok: false, detail: 'The capture was stopped.' });
      expect((await author).ok).toBe(true);
      expect(resets).toEqual([resets[0], resets[1], resets[0] + '-spare']);
      release();
      await vi.advanceTimersByTimeAsync(OPEN_MS);
      expect((await busy).ok).toBe(true);
      expect(env.windows.map((w) => w.options.width)).toEqual([1440, 834]);
      expect(env.windows.every((w) => w.destroyed)).toBe(true);
    } finally {
      await close();
    }
  });

  it('does not start a cancelled reset behind two still busy sessions', async () => {
    const { shooter, take, resets, release, close } = delayedReset(() => true);
    const stop = new AbortController();
    try {
      const first = take(390);
      await vi.advanceTimersByTimeAsync(OPEN_MS);
      expect((await first).ok).toBe(false);
      expect(new Set(resets).size).toBe(2);
      const later = shooter.shoot('http://127.0.0.1:1/', 834, stop.signal, { mounts: true });
      await vi.advanceTimersByTimeAsync(50);
      stop.abort();
      release();
      await vi.advanceTimersByTimeAsync(OPEN_MS);
      expect(await later).toMatchObject({ ok: false, detail: 'The capture was stopped.' });
      expect(resets).toHaveLength(2);
      expect(env.windows).toHaveLength(0);
    } finally {
      await close();
    }
  });

  it('still uses the original clean session when the spare fails', async () => {
    vi.useFakeTimers();
    const shooter = createReviewShooter();
    const url = 'http://127.0.0.1:1/';
    const resets: string[] = [];
    env.reset = async (id) => {
      resets.push(id);
      if (resets.length === 1) await new Promise<void>((r) => setTimeout(r, OPEN_MS * 0.75));
      else throw Error('spare unavailable');
    };
    try {
      const picture = shooter.shoot(url, 390);
      await vi.advanceTimersByTimeAsync(OPEN_MS - 1);
      expect(new Set(resets).size).toBe(2);
      expect((await picture).ok).toBe(true);
      expect(env.windows).toHaveLength(1);
      expect(env.windows[0].options.webPreferences).toMatchObject({ session: { partition: resets[0] } });
      expect(env.windows[0].destroyed).toBe(true);
    } finally {
      shooter.dispose();
      vi.useRealTimers();
    }
  });

  it('still takes a fresh picture after a synchronous reset failure', async () => {
    const shooter = createReviewShooter();
    const url = 'http://127.0.0.1:1/';
    let attempts = 0;
    env.reset = () => {
      if (!attempts++) throw Error('reset failed');
      return Promise.resolve();
    };
    expect(await shooter.shoot(url, 390)).toMatchObject({ ok: false, reason: 'failed', detail: expect.stringContaining('first visit') });
    expect(env.windows).toHaveLength(0);
    expect((await shooter.shoot(url, 834)).ok).toBe(true);
    expect(env.windows).toHaveLength(1);
    expect(env.windows[0].destroyed).toBe(true);
    expect(attempts).toBe(2);
  });

  it('opens no late window if the caller stops while two resets are running', async () => {
    const { resets, release, close, shooter } = delayedReset(() => true);
    const controller = new AbortController();
    try {
      const picture = shooter.shoot('http://127.0.0.1:1/', 390, controller.signal, { mounts: true });
      await vi.advanceTimersByTimeAsync(OPEN_MS - 1);
      expect(new Set(resets).size).toBe(2);
      controller.abort();
      release();
      await vi.advanceTimersByTimeAsync(OPEN_MS);
      expect(await picture).toMatchObject({ ok: false, detail: 'The capture was stopped.' });
      expect(env.windows).toHaveLength(0);
    } finally {
      await close();
    }
  });
  it('takes no picture once the capture is called off', async () => {
    const stop = new AbortController();
    stop.abort();
    expect(await createReviewShooter().shoot('http://127.0.0.1:1/', 1440, stop.signal)).toMatchObject({ ok: false, reason: 'failed' });
    expect(env.windows).toHaveLength(0);
  });

  it('opens no window for a picture whose windows were disposed of while its stored state was cleared', async () => {
    const shooter = createReviewShooter();
    const shooting = shooter.shoot('http://127.0.0.1:1/', 1440);
    shooter.dispose();
    expect(await shooting).toMatchObject({ ok: false, reason: 'failed', detail: 'The capture was stopped.' });
    expect(env.windows).toHaveLength(0);
  });

  it('starts the next picture’s clear of stored state only once a called-off one has finished', async () => {
    env.clearMs = 50;
    const shooter = createReviewShooter();
    const first = shooter.shoot('http://127.0.0.1:1/', 1440);
    shooter.dispose();
    const next = shooter.shoot('http://127.0.0.1:1/', 390);
    expect(await first).toMatchObject({ ok: false });
    expect(await next).toMatchObject({ ok: true });
    expect(env.cleared).toBe(2);
    expect(env.overlapped).toBe(false);
  });

  it('ends a picture under way when the capture is called off, and destroys its window', async () => {
    const stop = new AbortController();
    const shooting = createReviewShooter().shoot('http://127.0.0.1:1/', 1440, stop.signal);
    // Once the window is there, on its way to its blank page.
    await vi.waitFor(() => expect(env.windows).toHaveLength(1));
    stop.abort();
    expect(await shooting).toMatchObject({ ok: false, reason: 'failed', detail: 'The capture was stopped.' });
    expect(env.windows[0].destroyed).toBe(true);
    expect(env.steps).not.toContain('Page.captureScreenshot');
  });
});
