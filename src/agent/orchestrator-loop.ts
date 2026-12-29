/** An attempt at a request, from its opening to its result: the run loop, one request to the model a step. */
import { turnSteers } from '@shared/api';
import { newId } from '@shared/ids';
import { answerQuestion, judgeEdit } from './orchestrator-answers';
import type { RunAttempt } from './orchestrator-attempt';
import { runCalls } from './orchestrator-calls';
import { answerSelectedSpacing, chooseLocalCopy, chooseGroupedText, chooseComponentText, chooseListText } from './orchestrator-edits';
import { hearSteers, readSteerBranches } from './orchestrator-context';
import { type Round, concludeAfterSteers, ended, endUnusedRun, leave, nextStep, revertAndFinish, stopAsAsked } from './orchestrator-ending';
import { routeFirstStep } from './orchestrator-groups';
import { openAttempt } from './orchestrator-opening';
import { type StepReply, judgeFailure, streamStep, takeReply } from './orchestrator-stream';
import { type SentStep, addressStep, endIfTooLong, fitStep, shortenStep } from './orchestrator-window';

/**
 * One attempt at the request, on the run's model or the tier `ctl` names. An attempt that hands the request on sets
 * `ctl.handedOff`, its changes undone, and ends with no result: the next attempt gives the turn its result.
 */
export async function runAttempt(attempt: RunAttempt): Promise<void> {
  if (await openAttempt(attempt)) await runSteps(attempt);
}

/**
 * The run loop: one request to the model a step, until something gives the turn its result. Each step enters the next
 * one itself (nextStep), so the loop's own wait is never between a step's last word and the next step's first.
 */
async function runSteps(attempt: RunAttempt): Promise<void> {
  try {
    let at = nextStep(attempt);
    while (at === 'again') at = await runStep(attempt);
    await at;
  } catch (thrown) {
    let e = thrown as Error;
    // A step that Stop and keep (#6943) cut short: what the run had finished is checked and kept, as at any other point.
    if (e.message === 'Canceled' && attempt.keepAsked && !attempt.endingAsAsked) {
      try {
        return await stopAsAsked(attempt);
      } catch (again) {
        e = again as Error;
      }
    }
    const cancelled = attempt.signal.aborted || e.message === 'Canceled';
    if (cancelled) await revertAndFinish(attempt, 'cancelled', 'Stopped.');
    else await revertAndFinish(attempt, 'failed', `Something went wrong: ${e.message}`, e.message);
  }
}

function finishChoice(attempt: RunAttempt, chosen: { status: 'completed' | 'no-changes' | 'failed'; summary: string }) {
  return chosen.status === 'completed'
    ? concludeReply(attempt, chosen.summary)
    : ended(endUnusedRun(attempt, chosen.status, chosen.summary));
}

/** One step: hear the author, fit the request to the window, send it, and act on the reply. */
async function runStep(attempt: RunAttempt): Promise<Round> {
  const { signal, deps } = attempt;
  await readSteerBranches(attempt);
  // Stopped, or the project closed, while they were read: nothing more is sent.
  if (signal.aborted) throw new Error('Canceled');
  if (attempt.keepAsked) return ended(stopAsAsked(attempt));
  hearSteers(attempt);
  if (attempt.localExcerpt && turnSteers(attempt.msg).length) attempt.localExcerpt = undefined;
  if (attempt.turns === 1 && attempt.ad.onDevice && attempt.selected) {
    const response = await answerSelectedSpacing(attempt);
    if (signal.aborted) throw new Error('Canceled');
    if (attempt.keepAsked) return ended(stopAsAsked(attempt));
    if (response)
      return concludeAfterSteers(attempt, response, () => {
        attempt.msg.text = response;
        return ended(endUnusedRun(attempt, 'no-changes', response));
      });
  }
  if (attempt.turns === 1 && attempt.authority.kind === 'selection' && attempt.authority.part?.partId) {
    const chosen = await chooseGroupedText(attempt);
    if (chosen) return finishChoice(attempt, chosen);
  }

  const fitted = fitStep(attempt);
  if (!fitted) return nextStep(attempt);
  if (attempt.turns === 1 && attempt.ad.onDevice) {
    const chosen = await chooseLocalCopy(attempt);
    if (chosen) return finishChoice(attempt, chosen);
  }
  if (attempt.turns === 1 && attempt.current.mode === 'selection') {
    const chosen = await chooseListText(attempt);
    if (chosen) return finishChoice(attempt, chosen);
  }
  if (attempt.turns === 1 && attempt.current.mode === 'definition') {
    const chosen = await chooseComponentText(attempt);
    if (chosen) return finishChoice(attempt, chosen);
  }
  if (attempt.turns === 1 && !attempt.routerAsked) {
    attempt.routerAsked = true;
    // The pre-turn tool router (#5501), once, on the first request as it would go out: what it reads is what the
    // model would be sent. One that already fills the window is not given more tools up front. The step is then
    // asked again, with what it opened and the author's messages sent meanwhile, and nothing goes after a Stop.
    if (fitted.routable && !fitted.budget.overflow && deps.routeToolGroups) {
      const asked = await routeFirstStep(attempt, attempt.current, fitted.tools);
      if (signal.aborted) throw new Error('Canceled');
      if (asked) {
        // The step is weighed for compaction again, with what the author sent meanwhile.
        attempt.compactRetry = { setting: fitted.setting };
        attempt.turns--;
        return nextStep(attempt);
      }
    }
  }

  if (!shortenStep(attempt, fitted)) return nextStep(attempt);
  const step = addressStep(attempt, fitted);
  const tooLong = endIfTooLong(attempt, step);
  if (tooLong) return ended(tooLong);
  const excerpt = attempt.localExcerpt;
  if (excerpt && !attempt.mutated) {
    const problem = excerpt.unavailable(attempt.items, attempt.session.revision);
    if (problem) return ended(endUnusedRun(attempt, 'no-changes', problem));
    if (excerpt.offset !== null && step.tools.length === 1 && step.tools[0].name === 'read_collection_entry') {
      const toolCalls = [
        { id: newId('call'), name: 'read_collection_entry', arguments: JSON.stringify({ ...excerpt.target, offset: excerpt.offset }) }
      ];
      attempt.items.push({ kind: 'assistant', text: '', toolCalls });
      return runCalls(attempt, step, { toolCalls }, (text) => concludeReply(attempt, text));
    }
  }
  // For a uniquely identified page or section the first menu can consist
  // solely of read_page with all IDs fixed. Read it after the scope grant
  // through the usual tool checks. Keep the call/result pair for the model
  // without reporting model usage. Recordings still run through the adapter.
  const target = attempt.current.initialPageRead;
  if (target && attempt.turns === 1 && !attempt.run.learn && step.tools.length === 1 && step.tools[0].name === 'read_page') {
    const toolCalls = [{ id: newId('call'), name: 'read_page', arguments: JSON.stringify(target) }];
    attempt.items.push({ kind: 'assistant', text: '', toolCalls });
    return runCalls(attempt, step, { toolCalls }, (text) => concludeReply(attempt, text));
  }
  return streamStep(attempt, step, (reply) => followReply(attempt, step, reply));
}

/** What follows a step's reply, started at once: the step again with less, the attempt's end, its calls or its answer. */
function followReply(attempt: RunAttempt, step: SentStep, { done, failed }: StepReply): Round | Promise<Round> {
  if (failed) return leave(attempt, judgeFailure(attempt, step, failed));
  if (!done) throw new Error('Canceled');
  const taken = takeReply(attempt, done);
  if (taken) return leave(attempt, taken);
  const conclude = (text: string) => concludeReply(attempt, text);
  return done.toolCalls.length ? runCalls(attempt, step, done, conclude) : conclude(done.text);
}

function concludeReply(attempt: RunAttempt, text: string): Promise<Round> {
  return concludeAfterSteers(attempt, text, () => (attempt.ask ? leave(attempt, answerQuestion(attempt)) : judgeEdit(attempt)));
}
