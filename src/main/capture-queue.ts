/** A capture can outlive its transport call and be polled as a job. Keep
 * the limit until the work itself ends. Queue the author's review edition
 * ahead of agents, in arrival order within each group. */
type Source = 'author' | 'agent';
type Ticket = (slot?: number) => void;

export class CaptureUnavailable extends Error {}

export class CaptureQueue {
  private readonly free = [1, 0];
  private readonly waiting = { author: new Set<Ticket>(), agent: new Set<Ticket>() };

  private wait(source: Source, signal?: AbortSignal) {
    const queue = this.waiting[source];
    // Leave room for a full connection's outstanding calls without letting
    // successive waves of background jobs grow the line indefinitely.
    if (source === 'agent' && queue.size >= 32)
      throw new CaptureUnavailable('The picture queue is full. Wait for the current captures and try again.');
    return new Promise<number | undefined>((resolve) => {
      const take: Ticket = (slot) => {
        queue.delete(take);
        signal?.removeEventListener('abort', cancel);
        resolve(slot);
      };
      const cancel = () => take();
      queue.add(take);
      signal?.addEventListener('abort', cancel, { once: true });
    });
  }

  async run<T>(source: Source, signal: AbortSignal | undefined, work: (slot: number) => Promise<T>) {
    const stopped = () => new CaptureUnavailable('The capture was stopped.');
    if (signal?.aborted) throw stopped();
    const slot = this.free.pop() ?? (await this.wait(source, signal));
    if (slot === undefined) throw stopped();
    try {
      if (signal?.aborted) throw stopped();
      return await work(slot);
    } finally {
      const next = this.waiting.author.values().next().value ?? this.waiting.agent.values().next().value;
      if (next) next(slot);
      else this.free.push(slot);
    }
  }

  clear() {
    for (const queue of Object.values(this.waiting)) for (const take of queue) take();
  }
}
