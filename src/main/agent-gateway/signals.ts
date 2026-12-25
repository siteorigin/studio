/**
 * What stops a call part way without its having failed: a decision only a person may make, or work that can't be done
 * on a copy of the project. Everything the call did is put back, and the gateway goes on from there.
 */
import { createHash } from 'node:crypto';

export interface Decision {
  /** Names this very question: asked by another call, of another project or in other words, it is another decision. */
  id: string;
  question: string;
  choices: string[];
  detail?: string;
}

export class DecisionNeeded extends Error {
  readonly decision: Decision;
  constructor(decision: Decision) {
    super(decision.question);
    this.decision = decision;
  }
}

/** The change writes files, reaches the network or needs the project itself: it can't be worked out on a copy. */
export class NeedsLive extends Error {}

export class Answers {
  private readonly given: Readonly<Record<string, string>>;
  private readonly about: string;
  /** How many times each question has been answered and acted on, on this connection. */
  private readonly spent: Map<string, number>;
  private readonly taken = new Set<string>();
  /** The signal a call was stopped by, kept in case the tool it went through caught it. */
  stopped: DecisionNeeded | NeedsLive | null = null;

  /** `about`: the project and the call the questions come from, so an answer allows that call and no other. */
  constructor(given: Readonly<Record<string, string>> = {}, about = '', spent = new Map<string, number>()) {
    this.spent = spent;
    this.given = given;
    this.about = about;
  }

  /** The person's answer to this question, or the call stops to have it asked. `fact`: what else the answer is held to. */
  ask(question: string, choices: string[], detail?: string, fact = ''): string {
    const asked = JSON.stringify([this.about, question, choices, detail ?? '', fact]);
    const id = `d_${createHash('sha256')
      .update(`${this.spent.get(asked) ?? 0} ${asked}`)
      .digest('hex')
      .slice(0, 12)}`;
    if (Object.hasOwn(this.given, id)) {
      this.taken.add(asked);
      return this.given[id];
    }
    throw (this.stopped = new DecisionNeeded({ id, question, choices, ...(detail ? { detail } : {}) }));
  }

  /** The call did what its answers allowed: each is used up, and the same thing done again is asked about again. */
  spend(): void {
    for (const asked of this.taken) this.spent.set(asked, (this.spent.get(asked) ?? 0) + 1);
    this.taken.clear();
  }

  needLive(why: string): never {
    throw (this.stopped = new NeedsLive(why));
  }
}
