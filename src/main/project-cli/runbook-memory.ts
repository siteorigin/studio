/**
 * Optional, per-bridge references to an exact local plan. A client can fix
 * one field or open a preview without transcribing a long batch. There is no
 * route from an ID to saving. Every preview still goes through Studio.
 */
import { randomBytes } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { z } from 'zod';
import type { Reply } from '../agent-gateway/gateway';
import { proposalReview } from '../agent-gateway/review-args';
import { textRevisions } from '../agent-gateway/text-revision-args';
import { SURFACE } from '../agent-gateway/surface';
import { briefRows } from './runbook-feedback';
import { preparedId, type guide, type prepare, type Read } from './runbook-inputs';
import type { changeList } from './runbook-list';

const edit = SURFACE.studio_edit.schema;
export const guidedEdit = edit.extend({
  changes: z.union([edit.shape.changes, preparedId.describe('Use the exact preview from studio_runbook.')])
});
type Options = z.infer<typeof prepare>;
type Guide = z.infer<typeof guide>;
const missingRows = z
  .array(z.object({ row: z.number().int().min(1).max(8), fields: z.array(z.string()).min(1) }))
  .min(1)
  .max(8);
const pick = z.strictObject({ matchId: z.string().min(1).max(1000) });
const rowChoices = z
  .array(
    z.object({
      row: z.number().int().min(1).max(12),
      reason: z.literal('ambiguous'),
      choices: z.array(z.object(pick.shape)).min(1)
    })
  )
  .min(1)
  .max(12);
export const fillList = z
  .strictObject({
    prepared: preparedId,
    inspect: z.literal(true).optional(),
    keep: z.array(z.number().int().min(1).max(12)).min(1).max(12).optional(),
    // A task list has eight rows. Copy changes can ask for up to twelve
    // locations, each a single match ID.
    rows: z
      .record(z.string().regex(/^(?:[1-9]|1[0-2])$/), z.record(z.string(), z.unknown()))
      .refine(
        (rows) => Object.keys(rows).every((row) => Number(row) <= 8) || Object.values(rows).every((row) => pick.safeParse(row).success)
      )
      .optional()
  })
  .refine((a) => [a.keep, a.rows, a.inspect].filter((v) => v !== undefined).length === 1);
type Entry = {
  task: string | string[];
  context: Options;
  guide: Guide | z.infer<typeof changeList>;
  local: boolean;
  preview?: z.infer<typeof edit>;
  missing?: z.infer<typeof missingRows>;
  choices?: z.infer<typeof rowChoices>;
  reviewedBatch?: boolean;
  needsPage?: boolean;
  feedback?: { revisions: unknown[]; checked: unknown; affected: unknown };
};
const expired = (): Reply => ({
  isError: true,
  body: {
    status: 'unavailable',
    changed: false,
    message: 'The prepared edit expired or the request changed. Read studio_context and prepare again.'
  }
});

// Corrections can fill in a missing selector, but must not transfer the
// rest of the client's values to a different section or list item.
function changedTarget(guide: Guide, saved: Options['values'], next: Options['values']) {
  if (!guide.focus || !saved || !next) return false;
  const keys = ['node'];
  if (guide.focus.item) keys.push('item');
  if (guide.focus.equals) keys.push(guide.focus.equals.value);
  return keys.some((key) => Object.hasOwn(saved, key) && Object.hasOwn(next, key) && !isDeepStrictEqual(saved[key], next[key]));
}

export class RunbookMemory {
  private readonly entries = new Map<string, { plan: Entry; timer: NodeJS.Timeout; filling?: boolean }>();

  private forget(id: string) {
    const entry = this.entries.get(id);
    if (entry) clearTimeout(entry.timer);
    this.entries.delete(id);
  }

  /** Complete a list without retransmitting the tasks, targets or any
   * previous values. Only the exact unanswered fields can be supplied. */
  async fill(
    input: z.infer<typeof fillList>,
    check: (task: Entry['task'], guide: Entry['guide'], options: Options, local: boolean) => Promise<Reply>
  ) {
    const { prepared } = input;
    const entry = this.entries.get(prepared);
    if (!entry || entry.filling) return;
    const plan = this.answers(input, entry.plan);
    if (!plan) return;
    // Keep the original answers and expiry until the local check accepts a
    // list. A misspelled item label must not discard seven other tasks.
    entry.filling = true;
    try {
      const reply = await check(plan.task, plan.guide, plan.context, plan.local);
      if (
        plan.guide.status === 'list' &&
        !reply.isError &&
        reply.body.status === 'unavailable' &&
        typeof reply.body.row === 'number' &&
        this.entries.get(prepared) === entry
      )
        return {
          body: {
            ...reply.body,
            prepared,
            next: 'Correct the row and repeat fill with all the requested fields. The original values are unchanged.'
          }
        };
      this.forget(prepared);
      return reply;
    } finally {
      entry.filling = false;
    }
  }

  private answers({ rows, keep }: z.infer<typeof fillList>, plan: Entry) {
    if (keep) {
      // Narrow an open review once. Row numbers refer to the exact checked
      // changes, never the note list, which includes pending decisions.
      if (plan.context.values?.feedback !== 'open' || !plan.preview || plan.guide.status !== 'guide' || typeof plan.task !== 'string')
        return;
      const [change] = plan.preview.changes;
      if (plan.preview.changes.length !== 1 || change.operation !== 'revise_site_text') return;
      const parsed = textRevisions.safeParse(change.input);
      if (!parsed.success || !parsed.data.notesVersion) return;
      const { items, notesVersion } = parsed.data;
      if (keep.length >= items.length || new Set(keep).size !== keep.length || keep.some((row) => !items[row - 1]?.noteId)) return;
      const feedback = keep.map((row) => items[row - 1].noteId!);
      const context = { ...plan.context, values: { ...plan.context.values, feedback, notesVersion } };
      return { task: plan.task, guide: plan.guide, context, local: plan.local };
    }
    if (!rows) return;
    if (plan.choices && plan.guide.status === 'guide' && typeof plan.task === 'string') {
      if (Object.keys(rows).length !== plan.choices.length) return;
      const parsed = textRevisions.safeParse({ items: plan.context.values?.items });
      if (!parsed.success) return;
      const { items } = parsed.data;
      for (const { row, choices } of plan.choices) {
        const choice = pick.safeParse(rows[row]);
        if (!choice.success || !items[row - 1] || !choices.some((c) => c.matchId === choice.data.matchId)) return;
        items[row - 1].matchId = choice.data.matchId;
      }
      const context = { ...plan.context, values: { ...plan.context.values, items } };
      return { task: plan.task, guide: plan.guide, context, local: plan.local };
    }
    if (!plan.missing || plan.guide.status !== 'list' || !plan.context.targets || !Array.isArray(plan.task)) return;
    if (Object.keys(rows).length !== plan.missing.length) return;
    for (const { row, fields } of plan.missing) {
      const values = rows[row];
      if (!values || Object.keys(values).length !== fields.length || !fields.every((key) => Object.hasOwn(values, key))) return;
    }
    const targets = plan.context.targets.map(({ page, values }, i) => ({ page, values: { ...values, ...rows[i + 1] } }));
    return { task: plan.task, guide: plan.guide, context: { ...plan.context, targets }, local: plan.local };
  }

  resume(id: string, task: Entry['task'], context: Options, local: boolean) {
    const saved = this.entries.get(id);
    if (!saved || saved.filling) return;
    const { plan: entry } = saved;
    if (entry.context.values?.feedback !== undefined || !isDeepStrictEqual(task, entry.task) || local !== entry.local) return;
    const { projectId, revision, page, reviewShared, targets } = entry.context;
    if (
      context.projectId !== projectId ||
      context.revision !== revision ||
      (!entry.needsPage && context.page !== page) ||
      context.reviewShared !== reviewShared
    )
      return;
    const { guide } = entry;
    // Asking for a missing value must not cancel the original render check.
    const corrected = { ...context, render: context.render ?? entry.context.render };
    if (guide.status === 'list') {
      const next = context.targets;
      if (!targets || !next || targets.length !== next.length || targets.length !== guide.items.length) return;
      if (targets.some((t, i) => t.page !== next[i].page || changedTarget(guide.items[i].guide, t.values, next[i].values))) return;
      this.forget(id);
      const merged = targets.map(({ page, values }, i) => ({ page, values: { ...values, ...next[i].values } }));
      return { guide, context: { ...corrected, targets: merged } };
    }
    if (context.targets || targets || changedTarget(guide, entry.context.values, context.values)) return;
    // Sentence and item numbers belong to the inspected window. Changing
    // even the order, filter or offset needs a fresh list of choices.
    if (
      entry.reviewedBatch &&
      Object.entries(context.values ?? {}).some(
        ([key, value]) => key !== 'replacements' && !isDeepStrictEqual(entry.context.values?.[key], value)
      )
    )
      return;
    this.forget(id);
    return { guide, context: { ...corrected, values: { ...entry.context.values, ...context.values } } };
  }

  retain(plan: Entry, result: Reply): Reply {
    const { body, isError } = result;
    // A device choice, editor selection or spoken instruction needs a fresh
    // lookup. Never turn an opaque reference into a model invocation.
    if (
      !plan.context.reuse ||
      (plan.guide.status === 'guide' &&
        plan.guide.steps.some(
          (s) =>
            s.input.target === '$selection' ||
            (s.tool !== 'studio_look' && (s.operation === 'draft_site_copy' || s.operation === 'ask_local_assistant'))
        ))
    )
      return result;
    // Feedback can change between calls. Retain only an exact, versioned preview.
    if (plan.context.values?.feedback !== undefined && (!body.preview || isError)) return result;
    if (!isError && body.status !== 'needs_input' && !body.preview) return result;
    if (
      body.status === 'needs_input' &&
      !isError &&
      plan.context.page === undefined &&
      plan.guide.status === 'guide' &&
      Array.isArray(body.fields) &&
      body.fields.includes('page')
    )
      plan.needsPage = true;
    if (body.batch) plan.reviewedBatch = true;
    if (!isError && plan.guide.status === 'list' && body.status === 'needs_input') {
      const missing = missingRows.safeParse(body.missing);
      if (!missing.success) return result;
      plan.missing = missing.data;
    }
    if (!isError && plan.guide.status === 'guide' && body.status === 'needs_input' && plan.guide.steps.length === 1) {
      const [step] = plan.guide.steps;
      if (step.tool === 'studio_edit' && step.operation === 'revise_site_text') {
        const choices = rowChoices.safeParse(body.unresolved);
        if (choices.success) plan.choices = choices.data;
      }
    }
    const checked = body.preview && !isError ? edit.safeParse(body.preview) : undefined;
    if (checked?.success && checked.data.mode === 'preview' && body.checked) plan.preview = checked.data;
    // For feedback the first review must show every pin, old and new
    // phrase and location so the author can choose a subset before drafting.
    if (
      plan.preview &&
      body.feedback &&
      Array.isArray(body.revisions) &&
      plan.preview.changes.length === 1 &&
      plan.preview.changes[0].operation === 'revise_site_text'
    ) {
      plan.feedback = { revisions: body.revisions, checked: body.checked, affected: body.affected };
    }
    if (Buffer.byteLength(JSON.stringify(plan)) > 256 * 1024) return result;
    const id = 'r_' + randomBytes(16).toString('base64url');
    if (this.entries.size >= 8) this.forget(this.entries.keys().next().value!);
    const timer = setTimeout(() => this.forget(id), 5 * 60_000).unref();
    this.entries.set(id, { plan, timer });
    // The full inputs remain visible in changes. For a clean wording
    // check, send the field-by-field receipt once, on the actual preview.
    // A warning still needs its locations now, before taking another step.
    const brief = plan.feedback && plan.context.values?.briefReview ? briefRows(plan.feedback.revisions) : undefined;
    const { revisions, ...details } = body;
    const summary =
      plan.preview?.changes[0]?.operation === 'revise_site_text' && body.status === 'ready' && Array.isArray(revisions)
        ? {
            ...details,
            resolved: revisions.length,
            next: 'Review changes. Send preview to studio_edit once to check each location and replacement.'
          }
        : body;
    return {
      ...result,
      body: {
        ...summary,
        prepared: id,
        ...(brief && { briefReview: true, revisions: brief }),
        ...(plan.feedback && {
          next:
            body.next +
            (brief ? ' For full IDs use fill with prepared and inspect true.' : '') +
            (plan.context.values?.feedback === 'open' && plan.feedback.revisions.length > 1
              ? ' For a subset use fill with prepared and keep [row numbers].'
              : '')
        }),
        ...(plan.choices
          ? {
              next: 'Use fill with this prepared ID. For each unresolved row supply only one listed matchId in rows. Ask the author when uncertain.'
            }
          : {}),
        ...(plan.missing
          ? { next: 'Send only fill with this prepared ID and rows keyed by row number. Include exactly the missing fields.' }
          : {}),
        ...(plan.preview
          ? {
              ...(plan.feedback ? { operation: 'revise_site_text' } : { changes: plan.preview.changes }),
              preview: { ...plan.preview, changes: id }
            }
          : {})
      }
    };
  }

  /** Expanding a short review never consumes it or performs another remote lookup. */
  async inspect(prepared: string, read: Read): Promise<Reply> {
    const plan = this.entries.get(prepared)?.plan;
    if (!plan?.feedback || !plan.context.values?.briefReview || !plan.preview) return expired();
    const parsed = textRevisions.safeParse(plan.preview.changes[0].input);
    if (!parsed.success || !parsed.data.notesVersion) return expired();
    const { notesVersion } = parsed.data;
    const { projectId, revision } = plan.context;
    const current = async () => {
      const ctx = await read('studio_context', {});
      return !ctx.isError && ctx.body.projectId === projectId && ctx.body.revision === revision;
    };
    if (!(await current())) return expired();
    const notes = await read('studio_read', { operation: 'list_notes', input: { status: 'open', limit: 1, notesVersion } });
    if (
      notes.isError ||
      notes.body.notesVersion !== notesVersion ||
      notes.body.revision !== revision ||
      !(await current()) ||
      this.entries.get(prepared)?.plan !== plan
    )
      return expired();
    return { body: { status: 'review', saved: false, prepared, projectId, revision, revisions: plan.feedback.revisions } };
  }

  async preview(input: Record<string, unknown>, read: Read): Promise<Reply> {
    const id = input.changes;
    if (typeof id !== 'string' || !preparedId.safeParse(id).success)
      return {
        isError: true,
        body: {
          status: 'invalid',
          changed: false,
          message: 'Send changes as an array of edits or use the exact preview from studio_runbook. Do not encode the array as a string.'
        }
      };
    const plan = this.entries.get(id)?.plan;
    if (!plan?.preview || !isDeepStrictEqual(input, { ...plan.preview, changes: id })) return expired();
    this.forget(id);
    const current = await read('studio_context', {});
    if (current.isError) return current;
    if (current.body.projectId !== plan.context.projectId || current.body.revision !== plan.context.revision) return expired();
    const reply = await read('studio_edit', plan.preview);
    if (!plan.feedback || reply.isError || reply.body.status !== 'proposed') return reply;
    // Never abbreviate a difference. Agreement includes the actual item,
    // source note, surrounding text, affected documents and check results.
    const { revisions, ...body } = reply.body;
    if (
      body.saved !== false ||
      body.truncated ||
      body.projectId !== plan.preview.projectId ||
      body.fromRevision !== plan.preview.revision ||
      !isDeepStrictEqual(body.onlyPages, plan.preview.onlyPages) ||
      !isDeepStrictEqual({ revisions, checked: body.checked, affected: body.affected }, plan.feedback)
    ) {
      return {
        ...reply,
        body: { ...reply.body, next: 'The draft differs from the feedback review. Check the draft again before applying.' }
      };
    }
    // Only a caller-supplied destination and the pages actually confirmed
    // can form an export. The caller still has to send the action.
    const path = plan.context.values?.reviewFile;
    const request =
      path === undefined
        ? undefined
        : proposalReview.safeParse({ proposal: body.proposal, proposalVersion: body.proposalVersion, pages: body.onlyPages, path });
    const exportReview = request?.success
      ? { projectId: body.projectId, operation: 'export_proposal_review', input: request.data }
      : undefined;
    return { ...reply, body: { ...body, confirmedRows: plan.feedback.revisions.length, ...(exportReview && { exportReview }) } };
  }
}
