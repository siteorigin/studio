import { afterEach, expect, it, vi } from 'vitest';
import { closeRigs, rig } from './helpers/agent-gateway';
afterEach(closeRigs);

it('bounds mounts and captures across a burst of requests, even after the calls turn into jobs', async () => {
  const r = await rig({ patience: 30 });
  let running = 0,
    peak = 0;
  let release = () => {};
  const hold = new Promise<void>((resolve) => {
    release = resolve;
  });
  const prepare = vi.spyOn(r.studio, 'preparePage');
  const released = vi.spyOn(r.studio, 'releasePage');
  r.studio.shoot = async () => {
    peak = Math.max(peak, ++running);
    await hold;
    running--;
    return { ok: false, reason: 'failed', detail: 'The test stopped here.' };
  };
  const look = () => r.call('studio_look', { widths: [390], pageId: '/', measure: false });
  try {
    const first = await Promise.all(Array.from({ length: 32 }, look));
    expect(first.every((r) => r.body.status === 'running')).toBe(true);
    const more = await Promise.all(Array.from({ length: 48 }, look));
    expect(peak).toBe(2);
    expect(prepare).toHaveBeenCalledTimes(2);
    const busy = more.filter((r) => r.isError);
    expect(busy.length).toBeGreaterThan(0);
    expect(busy.every((r) => String(r.body.message).includes('queue'))).toBe(true);
    const queued = first.at(-1)!.body.job;
    const stop = await r.call('studio_act', { operation: 'cancel_job', input: { job: queued } });
    expect(stop.isError).not.toBe(true);
    release();
    const n = first.length + more.length - busy.length - 1;
    await vi.waitFor(() => expect(released).toHaveBeenCalledTimes(n));
    expect(prepare).toHaveBeenCalledTimes(n);
    expect(peak).toBe(2);
  } finally {
    release();
  }
});

it('drops waiting pictures on cancellation or a change of project before any new mount', async () => {
  const r = await rig();
  let release = () => {};
  const hold = new Promise<void>((resolve) => {
    release = resolve;
  });
  const prepare = vi.spyOn(r.studio, 'preparePage');
  r.studio.shoot = async () => {
    await hold;
    return { ok: false, reason: 'failed', detail: 'Stopped' };
  };
  const cancelled = new AbortController();
  const shots = Array.from({ length: 4 }, (_, i) =>
    r.call('studio_look', { widths: [390], pageId: '/', measure: false }, i === 2 ? cancelled.signal : undefined)
  );
  try {
    await vi.waitFor(() => expect(prepare.mock.calls.length).toBeGreaterThanOrEqual(2));
    expect(prepare).toHaveBeenCalledTimes(2);
    cancelled.abort();
    expect((await shots[2]).isError).toBe(true);
    r.settings.opening = 'reopened';
  } finally {
    release();
    await Promise.all(shots);
  }
  expect((await shots[3]).isError).toBe(true);
  expect(prepare).toHaveBeenCalledTimes(2);
});
