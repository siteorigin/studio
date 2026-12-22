import './WorkingFor.css';
import { useSyncExternalStore } from 'react';
import { useStore } from '../store';

/** How long a request works before it says so: most are done by then. */
const SAY_AFTER_MS = 30_000;

/** How long a request has worked, as it is said (#6942), or null while it is too soon to say. */
export function workingText(ms: number): string | null {
  if (ms < SAY_AFTER_MS) return null;
  const minutes = Math.floor(ms / 60_000);
  if (!minutes) return 'Working for 30 seconds';
  return `Working for ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`;
}

/** In the active conversation, update the elapsed time even between steps.
 * Queues, questions and other conversations keep their quieter status. */
export function elapsedText(ms: number): string | null {
  if (!Number.isFinite(ms) || ms < 10_000) return null;
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  return minutes ? `Working for ${minutes}m ${String(seconds % 60).padStart(2, '0')}s` : `Working for ${seconds}s`;
}

/** Looks at the clock every second; only a change of words renders again. */
export function everySecond(tick: () => void) {
  const timer = setInterval(tick, 1000);
  return () => clearInterval(timer);
}

/**
 * The line under what a run is doing that says how long it has worked (#6942). It is never in a live region: the time
 * changes by itself, and is not news each time.
 */
export function WorkingFor({ since, detailed }: { since: number | undefined; detailed?: boolean }) {
  const read = () => (since === undefined ? null : (detailed ? elapsedText : workingText)(Date.now() - since));
  const text = useSyncExternalStore(everySecond, read, read);
  return text ? (
    <span className="run-elapsed" role={detailed ? 'timer' : undefined}>
      {text}
    </span>
  ) : null;
}

/** WorkingFor for one of this app's own requests, by its ID: none while it waits, or once it is stopping. */
export function RunWorkingFor({ runId, detailed }: { runId: string | null | undefined; detailed?: boolean }) {
  const since = useStore((s) => (runId ? s.aiRuns?.[runId]?.workingSince : undefined));
  return since === undefined ? null : <WorkingFor since={since} detailed={detailed} />;
}
