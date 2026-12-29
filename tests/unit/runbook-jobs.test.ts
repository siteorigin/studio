import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Reply } from '../../src/main/agent-gateway/gateway';
import type { Read } from '../../src/main/agent-gateway/preparation/bind';
import { RunbookJobs } from '../../src/main/project-cli/runbook-jobs';

const review = { body: { status: 'review', saved: false, preview: { changes: 'ready' } } };
const unavailable = { isError: true, body: { status: 'unavailable' } };
function later() {
  let finish!: (value: Reply) => void;
  const result = new Promise<Reply>((resolve) => (finish = resolve));
  return { finish, result };
}
const call = () => ({ cancelled: false, stop: vi.fn() });

describe('multi-step guide jobs', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
  });

  it('starts the deadline once for the whole plan, even when no individual step times out', async () => {
    const jobs = new RunbookJobs(20);
    const delayed: Read = () => new Promise((resolve) => setTimeout(() => resolve(review), 16));
    const first = jobs.run(call(), delayed, async (read) => {
      await read('studio_context', {});
      return read('studio_edit', { mode: 'check' });
    });
    await vi.advanceTimersByTimeAsync(20);
    const reply = await first;
    expect(reply.body).toMatchObject({ status: 'running', job: expect.stringMatching(/^rj_/) });
    const id = String(reply.body.job);
    const poll = jobs.check(id);
    const again = jobs.check(id);
    await vi.advanceTimersByTimeAsync(12);
    expect(await poll).toEqual(review);
    expect(await again).toEqual(review);
    expect(await new RunbookJobs().check(id)).toMatchObject(unavailable);
    await vi.advanceTimersByTimeAsync(299999);
    expect(await jobs.check(id)).toEqual(review);
    await vi.advanceTimersByTimeAsync(1);
    expect(await jobs.check(id)).toMatchObject(unavailable);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('relays an in-app prompt and follows two consecutive Studio jobs exactly once', async () => {
    const jobs = new RunbookJobs(20);
    const first = later(),
      last = later();
    const send = vi
      .fn<Read>()
      .mockResolvedValueOnce({ body: { status: 'running', job: 'j_a', waitingFor: 'the user' } })
      .mockReturnValueOnce(first.result)
      .mockResolvedValueOnce({ body: { status: 'running', job: 'j_b' } })
      .mockReturnValueOnce(last.result);
    const start = await jobs.run(call(), send, async (read) => {
      if ((await read('studio_read', { operation: 'list_notes' })).isError) return unavailable;
      const checked = await read('studio_edit', { mode: 'check' });
      return checked.isError ? checked : review;
    });
    const id = String(start.body.job);
    expect(start.body).toMatchObject({ status: 'running', waitingFor: 'the user' });
    expect(id).not.toBe('j_a');
    const waiting = jobs.check(id);
    await vi.advanceTimersByTimeAsync(20);
    expect(await waiting).toEqual(start);
    const next = jobs.check(id);
    first.finish({ body: { status: 'done' } });
    const running = await next;
    expect(running.body).toMatchObject({ status: 'running', job: id });
    expect(running.body.waitingFor).toBeUndefined();
    last.finish({ body: { status: 'checked' } });
    expect(await jobs.check(id)).toEqual(review);
    expect(send.mock.calls).toEqual([
      ['studio_read', { operation: 'list_notes' }],
      ['studio_read', { operation: 'check_job', input: { job: 'j_a' } }],
      ['studio_edit', { mode: 'check' }],
      ['studio_read', { operation: 'check_job', input: { job: 'j_b' } }]
    ]);
  });

  it.each([true, false])('stops ongoing calls on close, even before handing out the ID (deferred = %s)', async (deferred) => {
    const jobs = new RunbookJobs(20);
    const hold = later(),
      active = call();
    const send = vi.fn<Read>().mockReturnValueOnce(hold.result);
    const task = jobs.run(active, send, async (read) => {
      await read('studio_context', {});
      return read('studio_edit', { mode: 'preview' });
    });
    let waiting = task;
    if (deferred) {
      await vi.advanceTimersByTimeAsync(20);
      waiting = jobs.check(String((await task).body.job));
    }
    jobs.close();
    expect(active.stop).toHaveBeenCalledOnce();
    expect(active.cancelled).toBe(true);
    expect(await waiting).toMatchObject(unavailable);
    hold.finish(review);
    await vi.advanceTimersByTimeAsync(1);
    expect(send).toHaveBeenCalledOnce();
    expect(vi.getTimerCount()).toBe(0);
    expect(await jobs.run(call(), send, () => Promise.resolve(review))).toMatchObject(unavailable);
  });

  it('stops the inner job once, wakes both callers, and skips further steps', async () => {
    const cancelInner = vi.fn().mockResolvedValue({ body: { status: 'done', requested: true } });
    const jobs = new RunbookJobs(20, cancelInner);
    const active = call(),
      stop = active.stop;
    const poll = later();
    const send = vi
      .fn<Read>()
      .mockResolvedValueOnce({ body: { status: 'running', job: 'j_blocked', queued: true, waitingFor: 'the user' } })
      .mockReturnValueOnce(poll.result);
    const task = await jobs.run(active, send, async (read) => {
      await read('studio_context', {});
      return read('studio_edit', { mode: 'preview' });
    });
    const id = String(task.body.job);
    expect(task.body).toMatchObject({ queued: true, waitingFor: 'the user' });
    const waiting = jobs.check(id);
    expect(new RunbookJobs().cancel(id)).toMatchObject(unavailable);
    expect(jobs.cancel(id).body).toMatchObject({ job: id, requested: true });
    expect(jobs.cancel(id).body).toMatchObject({ job: id, requested: false });
    expect(cancelInner.mock.calls).toEqual([['j_blocked']]);
    expect(active.cancelled).toBe(true);
    expect(stop).toHaveBeenCalledOnce();
    poll.finish({ body: { status: 'running', job: 'j_blocked' } });
    await vi.advanceTimersByTimeAsync(1);
    expect(await waiting).toMatchObject({ body: { status: 'canceled', saved: false }, isError: true });
    expect(await jobs.check(id)).toEqual(await waiting);
    expect(send).toHaveBeenCalledTimes(2);
    expect(cancelInner).toHaveBeenCalledOnce();
    jobs.close();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('stops an inner job announced just after a cancellation, even if the app has gone away', async () => {
    const cancelInner = vi.fn().mockRejectedValue(Error('closed'));
    const jobs = new RunbookJobs(20, cancelInner);
    const handle = later();
    const start = jobs.run(
      call(),
      () => handle.result,
      (read) => read('studio_edit', { mode: 'preview' })
    );
    await vi.advanceTimersByTimeAsync(20);
    const id = String((await start).body.job);
    expect(jobs.cancel(id).body.requested).toBe(true);
    handle.finish({ body: { status: 'running', job: 'j_delayed' } });
    await vi.advanceTimersByTimeAsync(1);
    expect(cancelInner.mock.calls).toEqual([['j_delayed']]);
    expect((await jobs.check(id)).body.message).toContain('studio_context');
  });

  it('stops a provider lookup with no Studio work and keeps the final answer available', async () => {
    const jobs = new RunbookJobs(20);
    const handle = later();
    const active = { cancelled: false, stop: vi.fn(() => handle.finish(unavailable)) };
    const stop = active.stop;
    const start = jobs.run(active, vi.fn(), () => handle.result);
    await vi.advanceTimersByTimeAsync(20);
    const id = String((await start).body.job);
    const poll = jobs.check(id);
    expect(jobs.cancel(id).body.requested).toBe(true);
    expect(stop).toHaveBeenCalledOnce();
    expect((await poll).body.status).toBe('canceled');
    expect((await jobs.check(id)).body.status).toBe('canceled');
    expect(jobs.cancel(id).body.requested).toBe(false);
    await vi.advanceTimersByTimeAsync(300001);
    expect(jobs.cancel(id)).toMatchObject(unavailable);
  });

  it('reports a preview that finished as its cancellation arrived', async () => {
    const jobs = new RunbookJobs(20);
    const handle = later();
    const start = jobs.run(
      call(),
      () => handle.result,
      (read) => read('studio_edit', { mode: 'preview' })
    );
    await vi.advanceTimersByTimeAsync(20);
    const id = String((await start).body.job);
    const proposed = { body: { status: 'proposed', saved: false, proposal: 'p_done' } };
    handle.finish(proposed);
    expect(jobs.cancel(id).body.requested).toBe(true);
    expect(await jobs.check(id)).toEqual(proposed);
    expect(jobs.cancel(id).body.requested).toBe(false);
  });

  it('expires only completed jobs, newest completion last', async () => {
    const jobs = new RunbookJobs(20);
    const pending = Array.from({ length: 10 }, later);
    const requests = pending.map((p) => jobs.run(call(), vi.fn(), () => p.result));
    await vi.advanceTimersByTimeAsync(20);
    const ids = (await Promise.all(requests)).map((r) => String(r.body.job));
    for (const p of pending.slice(1)) p.finish(review);
    await vi.advanceTimersByTimeAsync(1);
    expect(await jobs.check(ids[1])).toMatchObject(unavailable);
    expect(await jobs.check(ids[2])).toEqual(review);
    pending[0].finish(review);
    expect(await jobs.check(ids[0])).toEqual(review);
    expect(await jobs.check(ids[2])).toMatchObject(unavailable);
    expect(await jobs.check(ids[3])).toEqual(review);
    expect(vi.getTimerCount()).toBe(8);
    jobs.close();
    expect(vi.getTimerCount()).toBe(0);
    expect(await jobs.check(ids[0])).toMatchObject(unavailable);
  });

  it('does not guess a job ID, mask a Studio error, leak a rejected continuation or start a cancelled call', async () => {
    const jobs = new RunbookJobs(20);
    const send = vi
      .fn<Read>()
      .mockResolvedValueOnce({ body: { status: 'running' } })
      .mockResolvedValueOnce({ body: { status: 'running', job: 'j_c' } })
      .mockResolvedValueOnce({ isError: true, body: { status: 'unknown' } });
    const read = (next: Read) => next('studio_context', {});
    expect(await jobs.run(call(), send, read)).toMatchObject(unavailable);
    expect(await jobs.check(String((await jobs.run(call(), send, read)).body.job))).toEqual({ isError: true, body: { status: 'unknown' } });
    expect(
      await jobs.run(call(), send, async () => {
        throw Error('internal details');
      })
    ).toEqual(
      expect.objectContaining({
        isError: true,
        body: expect.objectContaining({ status: 'unavailable', message: expect.not.stringContaining('internal') })
      })
    );
    const skipped = vi.fn().mockResolvedValue(review);
    expect(await jobs.run({ cancelled: true }, send, skipped)).toMatchObject(unavailable);
    expect(skipped).not.toHaveBeenCalled();
    expect(send).toHaveBeenCalledTimes(3);
  });
});
