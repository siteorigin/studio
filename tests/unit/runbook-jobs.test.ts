import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Reply } from '../../src/main/agent-gateway/gateway';
import type { Read } from '../../src/main/project-cli/runbook-inputs';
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
