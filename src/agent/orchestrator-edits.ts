/** A run's changes to the project: what holds one back, and what is kept of code the project may not keep. */
import { type FormRoutingGrant, formRoutingReview } from '@engine/form-routing';
import { guestEditProblem } from '@engine/guest-edits';
import { contentModeRefusal } from '@pipeline/content-mode';
import { developerModeCheck } from '@pipeline/developer-mode';
import { type ChatMessage, turnSteers } from '@shared/api';
import { maskCode } from '@shared/chat-mentions';
import { checkEditBatch } from '@shared/live/capabilities';
import { withoutNoteFeedback } from '@shared/live/notes';
import type { EditOperation, ToolError } from '@shared/ops';
import type { ProjectState } from '@shared/types';
import { asksDecorative, captionInsteadOfAlt, newlyDecorative } from './alt-text';
import { assetUseLoss } from './asset-removal';
import { misplacedDestination, misplacedButton, misplacedHeading, misplacedListEntry } from './local-buttons';
import { isLocalStudent } from '@shared/ai-students';
import { approveLocalChanges, offersTextTool } from './local-review';
import { currentPhoneReview } from './local-component-repairs';
import { entryTextLosses, isLargeLoss, LOSS_AUTHOR, lossRefusal } from './entry-text';
import { approvePageRemoval } from './page-removal';
import { checksReached } from './preview-check';
import { pagesTouched } from './report';
import { type AuthorityGrants, type RequestedScope, authorityCheck, authorityLabel, requestedAuthority } from './scope';
import { CODE_OPERATIONS, CONTENT_MODE_DETAILS, type ToolHost, contentModeBatchRefusal } from './tools';
import type { RunAttempt } from './orchestrator-attempt';
import { measureLive } from './orchestrator-checks';
import { spacingAnswer, spacingQuestion } from './selection-spacing';
import { addActivity, readRevision, refused, restoredNothingMore } from './orchestrator-project';
import { READ_ONLY_REFUSAL, batchChecks } from './orchestrator-prompts';
import { approveRouting, askUser } from './orchestrator-questions';
import { localCopyChange } from './local-copy-change';
import { componentLineChoices, misplacedComponentText } from './local-component-text';
import { groupedChoices } from './item-choice';
import { listDescription, listTitleEdit } from './local-list-edit';
import { NO_SPAN } from './orchestrator-shared';

/** The author asked for a picture to be decorative, in their request or an answer to the run's question. */
// This request's own words and answers, read as the guard asks (an answer given during this run counts), and, for a
// Continue that carries a request on (`attempt.continuing`), that request's words and every answer since it: an
// earlier request's say-so is about another picture.
function saidDecorative(attempt: RunAttempt) {
  const { userMsg, msg, earlier, request, continuing } = attempt;

  const since = continuing ? earlier.slice(earlier.findLastIndex((m) => m.role === 'user' && m.text === request) + 1) : [];
  const mentions = (t: string) => /\bdecorative\b/i.test(t);
  // An answer is about decorative when its question was ("No" to "Mark it decorative?" is a no). A picture chosen in
  // answer (its name may say anything) is not words about it.
  const said = (m: ChatMessage) =>
    (Array.isArray(m.questions) ? m.questions : [])
      .filter((q) => !q.answeredAssetId && typeof q.answered === 'string')
      .map((q) => ({ about: mentions(q.text ?? '') || mentions(q.answered!), yes: asksDecorative(q.answered!) }));
  const text = (t: string) => ({ about: mentions(t), yes: asksDecorative(t) });
  // In the order the author said them: the latest words about decorative decide, so a later no undoes an earlier yes.
  const words = [
    text(continuing ? maskCode(request ?? '') : ''),
    ...since.flatMap(said),
    text(withoutNoteFeedback(maskCode(userMsg.text))),
    ...said(msg)
  ];
  return words.findLast((w) => w.about)?.yes === true;
}

/** A source patch the checks refused is kept now; one that landed is kept until the run is kept or undone. */
async function keepDrafts(attempt: RunAttempt, operations: EditOperation[], res: { ok: boolean; error?: { code: string } }) {
  const { runId, session, drafts } = attempt;

  // Refused for what it says: the code checks, or the operation's own limits (a source grown too long, say).
  const kind = res.ok ? 'applied' : res.error?.code === 'VALIDATION_FAILED' || res.error?.code === 'INVALID_ARGUMENT' ? 'rejected' : null;
  if (!kind) return;
  for (const op of operations) {
    if (op.type !== 'component.updateSource') continue;
    const def = Object.hasOwn(session.state.components, op.definitionId) ? session.state.components[op.definitionId] : undefined;
    const name = def?.name ?? op.definitionId;
    const list = kind === 'applied' ? drafts.applied : drafts.rejected;
    try {
      const path = await session.keepSourceDraft(runId, op.definitionId, op.source, kind);
      if (path && !list.some((d) => d.path === path))
        list.push({ definitionId: op.definitionId, name, path, reason: kind === 'applied' ? 'reverted' : 'rejected' });
    } catch (e) {
      drafts.lost.push(
        `The ${kind === 'rejected' ? 'refused ' : ''}code for "${name}" could not be kept in the recovery folder (${(e as Error).message}).`
      );
    }
  }
}

/** The owner clicked a grouped heading such as a day on a schedule.
 * No row is selected. Only a choice of an exact before and after allows a
 * write, through the same checks as any other edit. */
export async function chooseGroupedText(attempt: RunAttempt) {
  const { run, session, authority, msg } = attempt;
  if (
    attempt.ask ||
    attempt.teacher ||
    attempt.rebuild ||
    attempt.delegation ||
    attempt.ctl.carried ||
    run.learn ||
    run.target === 'draft' ||
    msg.questions?.length ||
    turnSteers(msg).length
  )
    return;
  const request = attempt.userMsg.text;
  const pair = authority.kind === 'selection' && authority.part?.texts?.pairedEdit;
  if (pair && authority.kind === 'selection' && authority.part?.itemId && directLocalText(attempt)) {
    const { owner, nodeId } = authority;
    const { prop, fields } = pair;
    return applyChosenText(
      attempt,
      { type: 'instance.setProp', owner, nodeId, prop, itemId: authority.part.itemId, value: fields },
      session.revision,
      'Update selected item',
      'Updated the selected item to “' + Object.values(fields).join('” and “') + '”.'
    );
  }
  const offer = groupedChoices(session.state, authority, request);
  if (!offer) return;
  const { value, choices, field } = offer;
  const revision = session.revision;
  // Keep long lists navigable and accept an item only on the page where
  // the owner saw its original text. A typed ordinal grants nothing.
  const size = 6;
  let offset = 0;
  let choice;
  while (!choice) {
    const page = choices.slice(offset, offset + size);
    const more = offset + size < choices.length;
    const navigation = [...(more ? ['Next items'] : []), ...(offset ? ['Previous items'] : []), 'Keep the original'];
    const answer = await askUser(
      attempt,
      'Which item should have its ' + field + ' changed to “' + value + '”? Only that item will change.',
      [...page.map((c) => c.label), ...navigation],
      false,
      undefined,
      'running',
      undefined,
      {},
      [...page.map((c) => 'From “' + c.previous + '” to “' + value + '”'), ...navigation.map(() => null)]
    );
    if (attempt.signal.aborted || attempt.keepAsked) throw new Error('Canceled');
    if (revision !== session.revision || turnSteers(msg).length)
      return { status: 'no-changes' as const, summary: 'The request or site changed. Select the item again. Nothing changed.' };
    if (more && answer === 'Next items') offset += size;
    else if (offset && answer === 'Previous items') offset -= size;
    else {
      choice = page.find((c) => c.label === answer);
      if (!choice) return { status: 'no-changes' as const, summary: 'No item changed.' };
    }
  }
  return applyChosenText(
    attempt,
    choice.operation,
    revision,
    'Change one ' + field,
    'Changed the ' + field + ' on item ' + choice.position + ' from “' + choice.previous + '” to “' + value + '”.',
    { itemChoice: { request, choice } }
  );
}

async function applyChosenText(
  attempt: RunAttempt,
  change: EditOperation | EditOperation[],
  revision: number,
  label: string,
  summary: string,
  grants?: AuthorityGrants
) {
  const operations = Array.isArray(change) ? change : [change];
  attempt.callRevision = revision;
  let result;
  try {
    result = await applyChange(attempt, operations, revision, label, 'chosen-text', { grants, requireOriginalRequest: true });
  } finally {
    attempt.callRevision = null;
  }
  // A follow-up or Stop can arrive after the session committed the
  // change but before apply returned. Record it first, just as runCalls
  // does. If the model joins the conversation now, it must know which
  // edits have already been made before it reads the new instruction.
  if (result.ok && attempt.session.revision !== revision) {
    attempt.mutated = true;
    attempt.executedOps.push(...operations);
    attempt.opResults.push(...operations.map((_, i) => result.results?.[i] ?? {}));
    attempt.items.push({ kind: 'assistant', text: 'Already saved. ' + summary, toolCalls: [] });
  }
  if (attempt.signal.aborted || attempt.keepAsked) throw new Error('Canceled');
  if (!result.ok && attempt.declinedLocalChange)
    return { status: 'no-changes' as const, summary: 'You chose to keep the original. Nothing changed.' };
  if (!result.ok && turnSteers(attempt.msg).length)
    return { status: 'no-changes' as const, summary: 'The request changed before the edit was saved. Nothing changed.' };
  if (!result.ok)
    return { status: 'failed' as const, summary: result.error?.author ?? 'Studio could not save that change. Select the item again.' };
  return { status: 'completed' as const, summary };
}

/** A local shortcut can use the author's message alone only on a fresh
 * direct request with no extra instructions, files or outstanding questions. */
function directLocalRequest(attempt: RunAttempt) {
  const { run, msg, userMsg } = attempt;
  const ctx = userMsg.context;
  return !!(
    attempt.ad.onDevice &&
    attempt.minimal &&
    !attempt.teacher &&
    !attempt.delegation &&
    !attempt.rebuild &&
    !attempt.ctl.carried &&
    !attempt.mutated &&
    !run.learn &&
    !run.deviceAdvice &&
    run.target !== 'draft' &&
    ctx &&
    !ctx.additionalSelections?.length &&
    !ctx.task &&
    !ctx.copiedComponent &&
    !ctx.assetIds?.length &&
    !ctx.textFiles?.length &&
    !ctx.screenshots?.length &&
    !ctx.pins?.length &&
    !ctx.mentions?.length &&
    !msg.questions?.length &&
    !turnSteers(msg).length
  );
}

function directLocalText(attempt: RunAttempt) {
  return !attempt.ask && !attempt.session.readOnly && directLocalRequest(attempt);
}

export async function chooseLocalCopy(attempt: RunAttempt) {
  if (!directLocalText(attempt) || !attempt.toolCaps.sectionEdits || attempt.userMsg.context?.selectionText) return;
  const { session, authority, userMsg } = attempt;
  const plan = localCopyChange(session.state, authority, userMsg.text);
  if (!plan) return;
  if (!plan.operation) return { status: 'no-changes' as const, summary: plan.summary };
  return applyChosenText(attempt, plan.operation, session.revision, 'Edit text', plan.summary);
}

// An explicit measurement question in Edit is still read-only. Do not make the
// local model guess the defaults of a theme, or restate a number from memory.
export async function answerSelectedSpacing(attempt: RunAttempt) {
  const { userMsg, selected, session, host } = attempt;
  const ctx = userMsg.context;
  if (
    !directLocalRequest(attempt) ||
    !ctx?.selection ||
    ctx.selection.instancePath.length ||
    ctx.selection.itemPath?.length ||
    ctx.selectionText ||
    !selected ||
    selected.owner.kind !== 'page' ||
    selected.owner.id !== ctx.pageId ||
    selected.partId !== undefined ||
    selected.itemId !== undefined ||
    selected.nested ||
    !session.state.pages[selected.owner.id]?.rootIds.includes(selected.nodeId) ||
    (!attempt.ask && attempt.authority.kind !== 'selection')
  )
    return;
  const question = spacingQuestion(userMsg.text);
  if (!question) return;
  const activity = addActivity(attempt, 'Measuring section spacing', 'inspect_layout');
  let answer: string | undefined;
  try {
    answer = await spacingAnswer(host, selected, question);
  } catch {
    /* A closed preview cannot establish a measurement. */
  }
  if (session.revision !== attempt.startRevision || attempt.signal.aborted) answer = undefined;
  activity.status = answer ? 'done' : 'error';
  return answer ?? 'I could not measure this section. Check that the page is visible in Preview and ask again.';
}

/** A request for one row can also name a new row. Hold both until
 * the author has reviewed any inferred or duplicate title. */
export async function chooseListText(attempt: RunAttempt) {
  const { userMsg, selected, current, session, msg } = attempt;
  const ctx = userMsg.context;
  if (
    !directLocalText(attempt) ||
    !ctx?.selection ||
    ctx.selection.instancePath.length ||
    ctx.selection.itemPath?.length ||
    ctx.selectionText ||
    !selected ||
    selected.itemId ||
    selected.partId ||
    selected.texts ||
    !current.tools.some((t) => t.name === 'edit_selected_list')
  )
    return;
  const plan = listTitleEdit(session.state, attempt.authority, userMsg.text);
  if (!plan) return;
  const unchanged = (summary: string) => ({ status: 'no-changes' as const, summary });
  if (!plan.operations) return unchanged(plan.notice + ' Nothing changed.');
  const revision = session.revision;
  if (plan.confirm) {
    const answer = await askUser(
      attempt,
      plan.offerDescription
        ? 'To include a description, reply with its exact words in quotes. Choose Apply changes for the title alone.'
        : 'Apply these changes to the list?',
      ['Keep the original', 'Apply changes'],
      false,
      undefined,
      'running',
      undefined,
      { detail: plan.details }
    );
    if (attempt.signal.aborted || attempt.keepAsked) throw new Error('Canceled');
    if (revision !== session.revision || turnSteers(msg).length)
      return unchanged('The request or list changed. Check the items again. Nothing changed.');
    if (answer !== 'Apply changes') {
      const line = plan.offerDescription && listDescription(answer);
      const filled = line ? listTitleEdit(session.state, attempt.authority, userMsg.text, line) : undefined;
      if (!filled?.operations) return unchanged('The list is unchanged.');
      return applyChosenText(attempt, filled.operations, revision, 'Edit list', filled.details);
    }
  }
  return applyChosenText(attempt, plan.operations, revision, 'Edit list', plan.details);
}

/** The owner named the entire replacement. Match it against the current
 * component, never the page behind it. A duplicate needs a visible choice. */
export async function chooseComponentText(attempt: RunAttempt) {
  const { session, authority, msg, current, userMsg } = attempt;
  const ctx = userMsg.context;
  if (
    !directLocalText(attempt) ||
    authority.kind !== 'component' ||
    ctx?.component?.id !== authority.definitionId ||
    ctx.selection ||
    current.mode !== 'definition' ||
    !current.tools.some((t) => t.name === 'edit_definition_node')
  )
    return;
  const { definitionId } = authority;
  const def = session.state.components[definitionId];
  const plan = def && componentLineChoices(def, userMsg.text);
  if (!plan) return;
  const unchanged = (summary: string) => ({ status: 'no-changes' as const, summary });
  if (!plan.choices) return unchanged(plan.notice + ' Nothing changed.');
  const { choices } = plan;
  const revision = session.revision;
  const valueFor = (line: (typeof choices)[number]) => line.replacement ?? plan.value;
  const description = (line: (typeof choices)[number]) =>
    (line.bound ? 'Default' : 'Shared text') + ' from “' + line.previous + '” to “' + valueFor(line) + '”';
  const change = (line: (typeof choices)[number]): EditOperation => ({
    type: 'node.setContent',
    owner: { kind: 'component', id: definitionId },
    nodeId: line.nodeId,
    field: 'text',
    value: valueFor(line)
  });
  if (plan.exchange) {
    const answer = await askUser(
      attempt,
      'Swap both lines of text wherever this component is used? Placements with their own text keep it.',
      ['Keep the original', 'Swap both lines'],
      false,
      undefined,
      'running',
      undefined,
      { detail: choices.map(description).join('\n') }
    );
    if (attempt.signal.aborted || attempt.keepAsked) throw new Error('Canceled');
    if (revision !== session.revision || turnSteers(msg).length)
      return unchanged('The request or component changed. Check both lines again. Nothing changed.');
    if (answer !== 'Swap both lines') return unchanged('No text changed.');
    return applyChosenText(
      attempt,
      choices.map(change),
      revision,
      'Swap component text',
      'Swapped “' + choices[0].previous + '” and “' + choices[1].previous + '”. Placements with their own text kept it.'
    );
  }
  let choice = choices[0];
  if (choices.length > 1) {
    const answer = await askUser(
      attempt,
      (choices.some((c) => c.replacement) ? 'Which price should change to “' : 'Which line should read “') +
        plan.value +
        '”? This changes the component wherever it is used. Placements with their own text keep it.',
      [...choices.map((c) => c.label), 'Keep the original'],
      false,
      undefined,
      'running',
      undefined,
      {},
      [...choices.map(description), null]
    );
    if (attempt.signal.aborted || attempt.keepAsked) throw new Error('Canceled');
    if (revision !== session.revision || turnSteers(msg).length)
      return unchanged('The request or component changed. Select the line again. Nothing changed.');
    const selected = choices.find((c) => c.label === answer);
    if (!selected) return unchanged('No text changed.');
    choice = selected;
  }
  const value = valueFor(choice);
  if (value === choice.previous) return unchanged('That line already reads “' + value + '”. Nothing changed.');
  const summary = choice.bound
    ? 'Changed the default from “' + choice.previous + '” to “' + value + '”. Placements with their own text kept it.'
    : 'Changed the shared text from “' + choice.previous + '” to “' + value + '”.';
  return applyChosenText(attempt, change(choice), revision, 'Change component text', summary);
}

/** Apply a batch of the model's to the project, once everything that holds the run back has passed it. */
export async function applyChange(
  attempt: RunAttempt,
  operations: EditOperation[],
  expectedRevision: number,
  label: string,
  key: string,
  {
    grants,
    requested,
    requireOriginalRequest
  }: { grants?: AuthorityGrants; requested?: RequestedScope; requireOriginalRequest?: boolean } = {}
): ReturnType<ToolHost['apply']> {
  const { runId, signal, session, ask, applyKey, perf, delegation, codeEnabled, described, assetRemovals, owner } = attempt;
  // A question is offered no tool that changes the site; anything that tries anyway is refused here.
  // Nothing in this run can get past these: no corrected call would be applied.
  if (ask || attempt.componentReviewOnly) return refused(attempt, 'SCOPE_MISMATCH', READ_ONLY_REFUSAL, false);
  if (signal.aborted) return refused(attempt, 'CANCELLED', 'Canceled', false);
  // Asked to stop and keep what is finished (#6943): nothing new is begun. A call whose first change has landed makes the
  // rest of it, so nothing is kept half made.
  const heldBack = () => attempt.keepAsked && session.revision === attempt.callRevision;
  if (heldBack()) return refused(attempt, 'CANCELLED', 'Canceled', false);
  // From here the run may have something to keep, the links the app connects itself included.
  attempt.run.acted = true;
  // A request that restored a saved version has let go of the project: that restore was its change (#1947).
  if (attempt.restored) return refused(attempt, 'CONFLICT', restoredNothingMore(attempt.restored), false);
  // A different tool must not turn a failed link change into a label change either.
  const labels = attempt.macros.protectedButtonLabels;
  if (
    labels &&
    operations.some(
      (op) =>
        (op.type === 'instance.setProp' || op.type === 'instance.resetProp') &&
        op.owner.kind === 'page' &&
        labels.some((key) => key.pageId === op.owner.id && key.nodeId === op.nodeId && key.label === op.prop)
    )
  )
    return refused(attempt, 'INVALID_ARGUMENT', 'Changing a button label does not change its destination. Leave its words alone.', false);
  // Asset records are created only by the verified importer, never by the model.
  if (operations.some((o) => o.type === 'asset.add' || o.type === 'asset.relink'))
    return refused(
      attempt,
      'SCOPE_MISMATCH',
      'Images are never added with operations. import_remote_image brings one in from its web address, where it is offered (or after request_tools with import_images); otherwise ask the user to add them in Assets, then use search_assets.',
      false
    );
  if (operations.some((o) => o.type === 'asset.convert'))
    return refused(
      attempt,
      'SCOPE_MISMATCH',
      'The assistant cannot convert images. Ask the user to do it in Assets, with Convert format.',
      false
    );
  if (operations.some((o) => o.type === 'asset.edit'))
    return refused(
      attempt,
      'SCOPE_MISMATCH',
      'The assistant cannot crop or turn images. Ask the user to do it in Assets, with Crop and rotate.',
      false
    );
  if (operations.some((o) => o.type === 'component.import'))
    return refused(
      attempt,
      'SCOPE_MISMATCH',
      'The assistant cannot import component packages. Ask the user to import the package from the component library.',
      false
    );
  // Content mode (#2407) before the run's scope: no wider scope, and no approval to widen, lets a design change through.
  const locked = contentModeRefusal(session.state, operations);
  if (locked) {
    const r = contentModeBatchRefusal(session.state, operations, locked.message);
    return {
      ok: false as const,
      revision: readRevision(attempt),
      error: {
        code: 'SCOPE_MISMATCH' as const,
        message: r.message,
        recoverable: r.recoverable,
        author: 'The design is locked, so nothing was changed.',
        details: CONTENT_MODE_DETAILS
      }
    };
  }
  // A collaborator's request changes only what that collaborator could change by hand, checked as its own edits
  // are, and first: its limits on copies hold before anything below copies the project to check the batch.
  if (delegation) {
    const allowed = checkEditBatch('collaborator', { operations });
    if (!allowed.ok)
      return refused(
        attempt,
        'SCOPE_MISMATCH',
        `${allowed.error.message} This request was sent by a guest in a live session, so it can make only the edits a guest can. Nothing in this batch was applied.`,
        true
      );
  }
  // The scope the call asks for is checked against the run's, never taken as more (spec 13.3): one that reaches
  // further is refused, and a narrower one limits the call on top of the run's own limits.
  const asked = requested ? requestedAuthority(session.state, requested, attempt.authority) : null;
  const narrower = asked && !('code' in asked) && asked.authority !== attempt.authority ? asked.authority : null;
  // The shared header and footer are edited in place; removing one would empty it on every page.
  const shellRoot = operations.find(
    (o) =>
      (o.type === 'node.remove' || o.type === 'node.removeKeepContent') &&
      o.owner.kind === 'shell' &&
      session.state.site.shell[o.owner.id as 'header' | 'footer']?.rootIds?.includes(o.nodeId)
  );
  // Refused for that, or for the scope it asks for, a batch's reach is never looked at (Developer mode comes first).
  const reach = !shellRoot && !(asked && 'code' in asked);
  // Developer mode's copies, the run's reach and the narrower reach the call asks for are each checked against the
  // project as the batch's operations before them leave it, in one walk of the batch, as each walk of its own would.
  const [refusal, denied, own] = owner.timedCheck('agent.authorityCheck', () => {
    // A reason Developer mode gives without a walk comes first: the batch's reach is not looked at then.
    const code = !codeEnabled ? developerModeCheck(session.state, operations) : null;
    const looked = reach && typeof code !== 'string';
    return batchChecks(session.state, operations, [
      code,
      looked ? authorityCheck(session.state, operations, attempt.authority, grants) : null,
      looked && narrower ? authorityCheck(session.state, operations, narrower, grants) : null
    ]);
  });
  // Code, and copies that would make new code (duplicating a code component, say), need Developer mode.
  if (!codeEnabled) {
    if (refusal)
      return refused(
        attempt,
        'SCOPE_MISMATCH',
        `${operations.some((o) => CODE_OPERATIONS.has(o.type)) ? `Custom code is turned off for this user (Developer mode is off${delegation ? '' : '; only they can turn it on, in Settings > General'}).` : `${refusal} Developer mode is off for this user.`} Build this with theme components, layout primitives and styles instead.`,
        false
      );
  }
  if (shellRoot)
    return refused(
      attempt,
      'SCOPE_MISMATCH',
      'The shared header and footer cannot be removed. Edit their properties with instance.setProp and instance.listInsert instead.',
      true,
      'The shared header and footer can’t be removed, so nothing was changed.'
    );
  const beyond = (denied: string) => {
    // Named as the run is offered it: the small selection tools ask with their own tool.
    const widen = attempt.current.tools.some((t) => t.name === 'request_wider_scope')
      ? 'request_wider_scope'
      : 'request_clarification (widenScope: true)';
    const limit =
      attempt.authority.kind === 'selection'
        ? attempt.authority.part
          ? `one part of ${attempt.authority.label}`
          : attempt.authority.label
        : 'a selection';
    const why =
      attempt.authority.kind === 'component'
        ? `This request is about the ${attempt.authority.label} component, edited everywhere, so changes are limited to its design.`
        : attempt.authority.kind === 'page'
          ? `This request is limited to ${attempt.authority.label}: its sections and its own settings.`
          : attempt.authority.kind === 'entry'
            ? `This request was sent with ${attempt.authority.label} open, so changes are limited to its words, details and address, filed under categories it already has.`
            : attempt.authority.kind === 'template'
              ? `This request was sent with ${attempt.authority.label} open, so changes are limited to it: its sections and elements, not a page, the header or footer, or the collection's fields and entries.`
              : `This request was sent with ${limit} selected, so changes are limited to it.`;
    const author = `This would change more than ${attempt.authority.kind === 'selection' ? 'the selection' : authorityLabel(attempt.authority)}, so nothing was changed.`;
    // Recoverable: the user can let the run change more.
    return refused(
      attempt,
      'SCOPE_MISMATCH',
      `${denied} ${why} Nothing in this batch was applied. Ask the user with ${widen} before changing more.`,
      true,
      author
    );
  };
  if (asked && 'code' in asked) {
    // A scope that names nothing (or something it cannot tell apart) is a wrong ID, not a request for more.
    if (asked.code === 'INVALID_ARGUMENT' || asked.reread)
      return refused(
        attempt,
        asked.code,
        `${asked.message} Nothing in this batch was applied.${asked.reread ? ' Read the project again for the right ID.' : ''}`,
        true
      );
    return beyond(asked.message);
  }
  if (denied) return beyond(denied);
  if (own)
    return refused(
      attempt,
      'SCOPE_MISMATCH',
      `${own} This call asked to change only ${authorityLabel(asked!.authority)}. Nothing in this batch was applied: send it with a scope that covers what it changes.`,
      true,
      'This would change more than the assistant set out to change, so nothing was changed.'
    );
  if (
    !attempt.delegation &&
    session.revision === expectedRevision &&
    !turnSteers(attempt.msg).length &&
    !attempt.msg.questions?.length &&
    captionInsteadOfAlt(maskCode(attempt.userMsg.text), operations)
  )
    return refused(
      attempt,
      'INVALID_ARGUMENT',
      'That would display the requested alt text as a caption. Nothing changed. Edit the image’s alt field, keeping the asset and its caption. For example, use image.alt when offered.',
      true
    );
  if (
    attempt.ad.onDevice &&
    attempt.authority.kind === 'component' &&
    !turnSteers(attempt.msg).length &&
    !attempt.msg.questions?.length &&
    expectedRevision === session.revision &&
    misplacedComponentText(session.state.components[attempt.authority.definitionId], maskCode(attempt.userMsg.text), operations)
  )
    return refused(
      attempt,
      'INVALID_ARGUMENT',
      'Nothing changed. Check which field the author asked to change. Read the component and use that field’s nodeId. If the quote names a nearby item, keep its name.',
      true
    );
  if (
    attempt.toolCaps.sectionEdits &&
    !delegation &&
    !attempt.selected &&
    (attempt.authority.kind === 'page' || attempt.authority.kind === 'site') &&
    expectedRevision === session.revision
  ) {
    const text = maskCode(attempt.userMsg.text);
    const conflict =
      misplacedDestination(session.state, text, operations) ??
      misplacedButton(session.state, text, operations, !!(turnSteers(attempt.msg).length || attempt.msg.questions?.length)) ??
      misplacedHeading(session.state, text, operations) ??
      misplacedListEntry(session.state, text, operations);
    if (conflict) return refused(attempt, 'INVALID_ARGUMENT', conflict, true);
  }
  // Drafting a page silently strands links and bypasses the removal review.
  // A declined deletion must not turn into a draft on a subsequent round either.
  if (operations.some((op) => op.type === 'page.update' && op.draft === true && attempt.retainedPages.has(op.pageId)))
    return refused(attempt, 'SCOPE_MISMATCH', 'The author kept that page. Leave its publication status unchanged.', false);
  if (
    attempt.removalTarget &&
    operations.some((op) => op.type === 'page.update' && op.draft === true && op.pageId === attempt.removalTarget)
  )
    return refused(
      attempt,
      'INVALID_ARGUMENT',
      'A draft does not delete the page or redirect any links. Nothing was changed. Use delete_page with pageId and the requested replacementPageId. For a redirect from its published address use keepAddress true. Studio will ask the author to confirm.',
      true
    );
  // A write that leaves an article a fragment of itself is far more often a paragraph sent as the whole text than what
  // was asked for. It is refused once, with what would go; sent again, it stands.
  if (!attempt.ad.onDevice && !isLocalStudent(attempt.teacher)) {
    const loss = entryTextLosses(session.state, operations).find((l) => {
      const told = attempt.textLossTold.get(`${l.collectionId}/${l.entryId}`);
      // The same cut sent again stands; a deeper one, or one of a text changed since, is another.
      return isLargeLoss(l) && !(told?.was === l.was && l.wordsAfter >= told.words * 0.9);
    });
    if (loss) {
      attempt.textLossTold.set(`${loss.collectionId}/${loss.entryId}`, { was: loss.was, words: loss.wordsAfter });
      return refused(attempt, 'INVALID_ARGUMENT', lossRefusal(loss, { textTool: offersTextTool(attempt), asks: false }), true, LOSS_AUTHOR);
    }
  }
  const declined = await approveLocalChanges(attempt, operations, expectedRevision);
  if (declined) return declined;
  if (operations.some((op) => op.type === 'page.remove')) {
    const removal = await approvePageRemoval(attempt, operations, expectedRevision);
    if (removal) return removal;
  }
  // The pages the batch will change are measured as they are, before this run reached them, for the preview check.
  const endBaselines = perf ? perf.span('ai.baselines') : NO_SPAN;
  await attempt.preview.beforeApply(
    operations,
    session.state,
    (pageId, viewport, scheme) => measureLive(attempt, pageId, viewport, undefined, scheme),
    (pageId, viewport, scheme) => attempt.inspections.fresh(pageId, viewport, scheme)
  );
  endBaselines();
  // Stopped while the preview measured: the batch never lands.
  if (signal.aborted || heldBack()) return refused(attempt, 'CANCELLED', 'Canceled', false);
  const before = session.state;
  const revision = session.revision;
  // Asked as the batch's turn comes and as it is saved: a guest whose access has gone since lands nothing, and no
  // batch may change what only the host decides (where a contact form sends its messages).
  const guest = delegation
    ? (next: ProjectState | null): ToolError | null => {
        const gone = delegation.check();
        if (gone) return { code: 'CANCELLED', message: gone, recoverable: false };
        const problem = next ? guestEditProblem(session.state, next) : null;
        return problem ? { code: 'SCOPE_MISMATCH', message: `${problem} Nothing in this batch was applied.`, recoverable: true } : null;
      }
    : undefined;
  // Nor may any change take away a use of a library file the author chose to keep, or to replace (#2838).
  const kept =
    guest || [...assetRemovals.values()].some((d) => d.choice !== 'remove')
      ? (next: ProjectState | null): ToolError | null =>
          guest?.(next) ?? (next ? assetUseLoss(assetRemovals, session.state, next, operations) : null)
      : undefined;
  // Nor mark a picture decorative because the describer found it so (#4267): that verdict is only offered, and the
  // author's own words (their request, or an answer they gave) are what mark one.
  const decorativeOffered = (next: ProjectState | null): ToolError | null => {
    const assetId = next && described.size ? newlyDecorative(session.state, next, described) : null;
    if (!assetId || saidDecorative(attempt)) return null;
    const name = Object.hasOwn(next!.assets.assets, assetId) ? next!.assets.assets[assetId].name : assetId;
    return {
      code: 'SCOPE_MISMATCH',
      message: `${name} looks decorative to the image describer, but that is only an offer: never mark it decorative yourself. Leave it as it is and say in your reply that it looks decorative and the author can mark it so, or ask them with request_clarification. Nothing in this batch was applied.`,
      recoverable: true
    };
  };
  // A new instruction can arrive while a verified edit is waiting for
  // its turn to save. The old offer then has no authority to write.
  const phone = attempt.current?.phoneStyles;
  // A request that mentions two fields is the only reason the click
  // reaches both. Its permission cannot outlive the instruction.
  const originalOnly =
    requireOriginalRequest ||
    !!attempt.localExcerpt ||
    !!attempt.current?.localBrand ||
    (attempt.authority.kind === 'selection' && !!attempt.authority.part?.texts?.pairedEdit);
  const guard =
    kept || described.size || phone || originalOnly
      ? (next: ProjectState | null): ToolError | null => {
          if ((phone && currentPhoneReview(attempt)?.offer !== phone) || (originalOnly && turnSteers(attempt.msg).length))
            return { code: 'SCOPE_MISMATCH', message: 'The request changed. Check it again before editing.', recoverable: true };
          return kept?.(next) ?? decorativeOffered(next);
        }
      : undefined;
  let res: Awaited<ReturnType<typeof session.apply>>;
  try {
    // A layout's run writes that layout: the grant is the run's own authority, never the model's (see shared/collection-grant).
    const collectionWrite =
      attempt.authority.kind === 'template' ? ({ kind: 'layout', owner: attempt.authority.owner } as const) : grants?.collectionWrite;
    const send = (formRouting?: FormRoutingGrant) =>
      session.apply(
        { operations, expectedRevision },
        {
          label,
          source: 'ai',
          runId,
          history: false,
          idempotencyKey: `${applyKey}:${key}`,
          ...(collectionWrite ? { collectionWrite } : {}),
          ...(grants?.sourceWrite ? { sourceWrite: grants.sourceWrite } : {}),
          ...(grants?.sourceConnect ? { sourceConnect: grants.sourceConnect } : {}),
          ...(grants?.sourceRemove ? { sourceRemove: grants.sourceRemove } : {}),
          ...(grants?.briefWrite ? { briefWrite: grants.briefWrite } : {}),
          ...(grants?.taskWrite ? { taskWrite: grants.taskWrite } : {}),
          ...(grants?.shopifyWrite ? { shopifyWrite: grants.shopifyWrite } : {}),
          // Never a guest's: a collaborator's run changes no author profile (#4332), as checkEditBatch also says.
          ...(grants?.authorWrite && !delegation ? { authorWrite: grants.authorWrite } : {}),
          ...(formRouting ? { formRouting } : {}),
          ...(guard ? { guard } : {}),
          // A guest's run credits no author the guest did not name (#4327).
          ...(delegation ? { guest: true } : {})
        }
      );
    res = await send();
    // Asked once: a batch refused again, with the user's say, changes something they were not shown. Never asked of
    // a guest: where a form sends is the host's alone, and a guest's batch that changes it is refused as it is.
    const review = res.ok || delegation ? null : formRoutingReview(res.error);
    if (review) res = await approveRouting(attempt, review, send);
    // Refused again, or a guest's batch refused: the model hears why, never the session's review of it.
    if (formRoutingReview(res.error))
      res = { ...res, error: { code: res.error!.code, message: res.error!.message, recoverable: res.error!.recoverable } };
  } catch (e) {
    // A save that failed part way may have published the source before it threw: the run is undone, so it is kept.
    await keepDrafts(attempt, operations, { ok: true });
    throw e;
  }
  if (res.ok && session.revision !== revision) {
    const reach = attempt.preview.landed(operations, before, session.state);
    // A page check made before the change no longer describes a page it changed the look of; a component check
    // stops vouching for any page whose content it sampled.
    attempt.inspections.invalidate(
      reach.shared || reach.lists ? 'all' : checksReached(reach, session.state),
      pagesTouched(operations, session.state)
    );
  }
  await keepDrafts(attempt, operations, res);
  return res;
}
