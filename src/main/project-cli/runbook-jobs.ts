/** A guide can need several local reads before it can return a review.
 * If Studio defers any one of them, keep the continuation here. A client
 * polling check_job must receive the outer result, including any prepared
 * plan and receipt. Never repeat a read, preview or remote lookup. */
import { randomUUID } from 'node:crypto';
import type { Reply } from '../agent-gateway/gateway';
import type { Call } from './mcp-connection';
import type { Read } from './runbook-inputs';

const kept = 8;
const lifetime = 5 * 60_000;
type Job = {
  id: string;
  call: Call;
  waiting: boolean;
  announced: boolean;
  next?: Promise<Reply>;
  wake?: () => void;
  reply?: Reply;
  expiry?: NodeJS.Timeout;
};

const unavailable = (): Reply => ({
  isError: true,
  body: { status: 'unavailable', message: 'The runbook result is unavailable. Check studio_context for open drafts before trying again.' }
});

export class RunbookJobs {
  private readonly jobs = new Map<string, Job>();
  private closed = false;

  constructor(private readonly patience = 35_000) {}

  run(call: Call, send: Read, prepare: (read: Read) => Promise<Reply>) {
    if (this.closed || call.cancelled) return Promise.resolve(unavailable());
    const job: Job = { id: 'rj_' + randomUUID(), call, waiting: false, announced: false };
    this.jobs.set(job.id, job);
    const read: Read = async (name, args) => {
      if (!this.jobs.has(job.id) || call.cancelled) return unavailable();
      let reply = await send(name, args);
      // Each poll waits inside Studio. There is only one poll per job
      // even if multiple clients of the bridge ask for the answer at once.
      while (!reply.isError && reply.body.status === 'running') {
        const id = reply.body.job;
        if (!this.jobs.has(job.id) || call.cancelled || typeof id !== 'string' || !id) return unavailable();
        job.waiting = reply.body.waitingFor === 'the user';
        job.wake?.();
        reply = await send('studio_read', { operation: 'check_job', input: { job: id } });
      }
      job.waiting = false;
      return reply;
    };
    const first = this.wait(job);
    const execute = async () => prepare(read);
    void execute().then(
      (reply) => this.complete(job, reply),
      () => this.complete(job, unavailable())
    );
    return first;
  }

  check(id: string) {
    const job = this.jobs.get(id);
    return job?.announced ? this.wait(job) : Promise.resolve(unavailable());
  }

  private wait(job: Job): Promise<Reply> {
    if (job.reply) return Promise.resolve(job.reply);
    if (job.next) return job.next;
    job.next = new Promise((resolve) => {
      const timer = setTimeout(() => job.wake?.(), this.patience);
      job.wake = () => {
        clearTimeout(timer);
        job.wake = undefined;
        job.next = undefined;
        if (!this.jobs.has(job.id) || job.call.cancelled) return resolve(unavailable());
        if (job.reply) return resolve(job.reply);
        job.announced = true;
        const detail = job.waiting ? 'Studio is waiting for the user to answer in the app. ' : '';
        resolve({
          body: {
            status: 'running',
            job: job.id,
            ...(job.waiting ? { waitingFor: 'the user' } : {}),
            message: detail + 'Ask studio_read with operation "check_job" and this job ID. Do not repeat the original call.'
          }
        });
      };
    });
    return job.next;
  }

  private complete(job: Job, reply: Reply) {
    job.reply = reply;
    job.wake?.();
    delete job.call.stop;
    if (!this.jobs.delete(job.id) || !job.announced || job.call.cancelled) return;
    // Order retained replies by completion. Never evict a running job.
    this.jobs.set(job.id, job);
    job.expiry = setTimeout(() => this.jobs.delete(job.id), lifetime).unref();
    const done = [...this.jobs.values()].filter((j) => j.reply);
    if (done.length > kept) {
      clearTimeout(done[0].expiry);
      this.jobs.delete(done[0].id);
    }
  }

  /** Forget any cached project data as soon as the app disconnects. */
  disconnected() {
    for (const job of this.jobs.values()) {
      clearTimeout(job.expiry);
      this.jobs.delete(job.id);
      if (!job.reply) {
        if (this.closed) job.call.cancelled = true;
        job.call.stop?.();
        job.wake?.();
      }
    }
  }

  close() {
    this.closed = true;
    this.disconnected();
  }
}
