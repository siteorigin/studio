/**
 * What stops a call part way without its having failed: the author said no, or the work can't be done on a copy of the
 * project. Everything the call did is put back, and the gateway goes on from there.
 */

/** A question Studio puts to the author itself, in its own window: no agent answers for them. */
export interface Question {
  /** Name supplied by the connected client, for display only. */
  client?: string;
  question: string;
  choices: string[];
  detail?: string;
}

/** The author said no, or never answered: the message says which. */
export class Declined extends Error {}

/** The change writes files, reaches the network or needs the project itself: it can't be worked out on a copy. */
export class NeedsLive extends Error {}

/** The author's answers during one call. */
export class Answers {
  private readonly put: (q: Question) => Promise<string>;
  private readonly given = new Map<string, string>();
  /** The signal a call was stopped by, kept in case the tool it went through caught it. */
  stopped: Declined | NeedsLive | null = null;

  /** `put`: ask the author, failing with Declined when there is no yes or no to go on. */
  constructor(put: (q: Question) => Promise<string>) {
    this.put = put;
  }

  /**
   * The author's choice. A call that starts again on the project itself doesn't ask the same thing twice; `fact` is what
   * else the answer is held to.
   */
  async ask(question: string, choices: string[], detail?: string, fact = ''): Promise<string> {
    const asked = JSON.stringify([question, choices, detail ?? '', fact]);
    const before = this.given.get(asked);
    if (before !== undefined) return before;
    try {
      const answer = await this.put({ question, choices, ...(detail ? { detail } : {}) });
      this.given.set(asked, answer);
      return answer;
    } catch (e) {
      throw (this.stopped = e instanceof Declined ? e : new Declined((e as Error).message));
    }
  }

  needLive(why: string): never {
    throw (this.stopped = new NeedsLive(why));
  }
}

/** Ask before something no Undo takes back; anything but `yes` calls it off. */
export const confirmed = async (answers: Answers, question: string, yes: string, detail: string, fact?: string) => {
  if ((await answers.ask(question, [yes, 'Cancel'], detail, fact)) !== yes)
    return { ok: false as const, message: 'The user chose not to go ahead, so nothing was done.' };
  return null;
};
