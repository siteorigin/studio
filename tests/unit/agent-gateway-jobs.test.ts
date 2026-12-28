import { afterEach, expect, it, vi } from 'vitest';
import { rig, closeRigs, type Rig } from './helpers/agent-gateway';

afterEach(async () => {
  vi.useRealTimers();
  await closeRigs();
});

const poll = (r: Rig, job: unknown, signal?: AbortSignal) => r.call('studio_read', { operation: 'check_job', input: { job } }, signal);
const cancel = (r: Rig, job: unknown) => r.call('studio_act', { operation: 'cancel_job', input: { job } });
const save = (r: Rig, name: string) => r.call('studio_act', { operation: 'save_version', input: { name } });
const advance = () => vi.advanceTimersByTimeAsync(1800);

async function held() {
  const r = await rig({
    patience: 40_000,
    answers: { 'project:saveVersion': () => ({ ok: true }), 'project:deleteVersion': () => ({ ok: true }) }
  });
  const { id } = await r.session.saveVersion('Opening');
  const external = new AbortController();
  let question!: AbortSignal;
  let answer!: (choice: string | null) => void;
  r.author.answer = (_q, signal) =>
    new Promise((resolve) => {
      question = signal;
      answer = resolve;
      signal.addEventListener('abort', () => resolve('Delete'), { once: true });
    });
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  const start = r.call('studio_act', { operation: 'delete_version', input: { id } }, external.signal);
  await advance();
  const first = await start;
  expect(first.body).toMatchObject({ status: 'running', waitingFor: 'the user' });
  return { r, question, answer, external, job: first.body.job };
}

it('keeps the original cancel signal connected after returning a job', async () => {
  const { r, question, external, job } = await held();
  external.abort();
  expect(question.aborted).toBe(true);
  const done = await poll(r, job);
  expect(done.isError).toBe(true);
  expect(done.body.message).toMatch(/cancel/i);
  expect(r.requests).toHaveLength(0);
  expect((await save(r, 'Next')).body.status).toBe('done');
});

it('tells an edit it waits behind a question and cancels it without releasing the question or the next edit', async () => {
  const { r, question, answer } = await held();
  let reported = false;
  const queued = save(r, 'Skipped');
  void queued.then(() => (reported = true));
  const next = save(r, 'Kept');
  await advance();
  expect(reported).toBe(true);
  const { body } = await queued;
  expect(body).toMatchObject({ status: 'running', queued: true, waitingFor: 'the user' });
  expect(body.message).toMatch(/another|earlier/);
  const stopped = await cancel(r, body.job);
  expect(stopped.body).toMatchObject({ status: 'done', job: body.job, requested: true });
  expect((await poll(r, body.job)).body).toMatchObject({ status: 'refused', changed: false });
  expect(question.aborted).toBe(false);
  expect(r.requests).toHaveLength(0);
  answer(null);
  expect((await poll(r, (await next).body.job)).body.status).toBe('done');
  expect(r.requests.map((x) => x.args[0])).toEqual(['Kept']);
});

it('only cancels an active job on its own connection and preserves the final answer', async () => {
  const other = await rig();
  const { r, question, job } = await held();
  expect((await cancel(other, job)).isError).toBe(true);
  expect((await r.call('studio_read', { operation: 'cancel_job', input: { job } })).isError).toBe(true);
  expect((await r.call('studio_act', { operation: 'cancel_job', input: { job, extra: true } })).isError).toBe(true);
  expect(question.aborted).toBe(false);
  expect((await cancel(r, job)).body).toMatchObject({ status: 'done', requested: true });
  expect(question.aborted).toBe(true);
  const original = await poll(r, job);
  expect(original.isError).toBe(true);
  expect((await cancel(r, job)).body).toMatchObject({ status: 'done', requested: false });
  expect(await poll(r, job)).toEqual(original);
  expect(r.requests).toHaveLength(0);
});

it('canceling a poll stops the wait without taking the question away', async () => {
  const { r, question, job, answer } = await held();
  const stop = new AbortController();
  const query = poll(r, job, stop.signal);
  let returned = false;
  void query.then(() => (returned = true));
  await vi.advanceTimersByTimeAsync(1);
  stop.abort();
  await vi.advanceTimersByTimeAsync(2);
  expect(returned).toBe(true);
  expect((await query).isError).toBe(true);
  expect(question.aborted).toBe(false);
  answer('Delete');
  expect((await poll(r, job)).body.status).toBe('done');
  expect(r.requests).toHaveLength(1);
});
