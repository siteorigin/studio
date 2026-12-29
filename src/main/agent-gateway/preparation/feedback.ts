/** A reviewer's note is untrusted input. Recognise only a complete,
 * directed quotation pair. A note cannot name a tool or authorise a save. */
import { isDeepStrictEqual } from 'node:util';
import { z } from 'zod';
import { MAX_NOTES, NOTE_ID_RE, NOTE_SCHEMA, type LiveNote } from '@shared/live/notes';
import type { Reply } from '../gateway';
import { reviewPath } from '../review-args';
import { notesVersionSchema } from '../notes';
import { textRevisions } from '../text-revision-args';
import type { checkPlan, Read } from './bind';
import type { prepare, guide } from './args';
import { preparedId } from '../surface';

// Resolve only this exact pair of steps. An online service cannot supply a
// note, choose a page or decide which requests to include or leave out.
export const pinnedFeedback: z.infer<typeof guide> = {
  status: 'guide',
  goal: 'Review requests in open comments',
  verify: 'Check each original passage, suggested replacement and unresolved request.',
  steps: [
    { tool: 'studio_read', operation: 'list_notes', input: { status: 'open' } },
    { tool: 'studio_edit', operation: 'revise_site_text', input: { notesVersion: '$notesVersion', items: '$corrections' } }
  ]
};
export function isFeedback(steps: unknown) {
  return isDeepStrictEqual(steps, pinnedFeedback.steps);
}

const options = z.strictObject({
  feedback: z.union([z.literal('open'), z.array(z.string().regex(NOTE_ID_RE)).min(1).max(12)]),
  reviewFile: reviewPath.optional(),
  briefReview: z.literal(true).optional(),
  checkLayout: z.boolean().optional(),
  notesVersion: notesVersionSchema.optional()
});

export const feedbackRequest = z.union([
  options.extend({
    feedback: options.shape.feedback.default('open'),
    page: z.string().min(1).optional().describe('Page ID or route. Omit to review all pages.')
  }),
  z.strictObject({
    fill: z
      .strictObject({
        prepared: preparedId,
        keep: z.array(z.number().int().min(1).max(12)).min(1).max(12).optional(),
        inspect: z.literal(true).optional()
      })
      .refine((v) => !!v.keep !== !!v.inspect)
  })
]);
// A client choosing by row needs the exact words and the visible location.
// Keep the full coordinates for indistinguishable or shortened locations.
// The stored plan and subsequent identity check always use the full rows.
const located = z.looseObject({
  row: z.number().int(),
  page: z.string().min(1),
  section: z.string().optional(),
  label: z.string().min(1),
  from: z.string(),
  to: z.string(),
  noteId: z.string().min(1)
});
const addresses = new Set(['noteId', 'pageId', 'nodeId', 'itemId', 'rowId', 'columnId', 'prop', 'field']);
export function briefRows(revisions: unknown[]) {
  const rows = z.array(located).safeParse(revisions);
  if (!rows.success) return;
  const labels = rows.data.map((r) => JSON.stringify([r.page, r.section, r.label]));
  return rows.data.map((r, i) => {
    if (r.label.endsWith('…') || r.section?.endsWith('…') || labels.indexOf(labels[i]) !== labels.lastIndexOf(labels[i])) return r;
    return Object.fromEntries(Object.entries(r).filter(([k]) => !addresses.has(k)));
  });
}

const page = z.object({
  revision: z.number().int(),
  notesVersion: notesVersionSchema,
  total: z.number().int().min(0).max(MAX_NOTES),
  offset: z.number().int(),
  nextOffset: z.number().int().nullable(),
  notes: z.array(NOTE_SCHEMA)
});
const reasons = z.array(z.object({ row: z.number().int().min(1), reason: z.string().min(1) })).min(1);

const unavailable = (message: string): Reply => ({ body: { status: 'unavailable', message, saved: false } });
async function openNotes(read: Read, revision: number, pageId?: string, expected?: string) {
  const notes: LiveNote[] = [];
  let notesVersion = expected;
  do {
    const result = await read('studio_read', {
      operation: 'list_notes',
      input: { pageId, status: 'open', offset: notes.length, notesVersion }
    });
    const parsed = page.safeParse(result.body);
    if (result.isError || !parsed.success) return;
    const batch = parsed.data;
    if (
      batch.revision !== revision ||
      (notesVersion && batch.notesVersion !== notesVersion) ||
      batch.offset !== notes.length ||
      batch.notes.some((n) => n.resolved || (pageId && n.pageId !== pageId))
    )
      return;
    notesVersion = batch.notesVersion;
    notes.push(...batch.notes);
    if (batch.nextOffset === null) {
      if (notes.length !== batch.total || new Set(notes.map((n) => n.id)).size !== notes.length) return;
      return { notes, notesVersion };
    }
    if (!batch.notes.length || batch.nextOffset !== notes.length || notes.length >= batch.total) return;
  } while (notes.length < MAX_NOTES);
}

function correction(note: LiveNote) {
  const phrases: string[] = [];
  // Words in the quotes may themselves say "to" or "with". Operate on
  // the sentence outside the quotes only. Any extra clause leaves it open.
  const command = note.text
    .replace(/"([^"“”]+)"|“([^"“”]+)”/g, (_all, a, b) => {
      phrases.push(a ?? b);
      return '#';
    })
    .toLowerCase()
    .replace(/^please /, '')
    .replace(/\.$/, '');
  if (phrases.length !== 2) return;
  const backwards = command === 'use # instead of #';
  if (!backwards && !/^(?:replace # with #|(?:change|rename|update) # to #|# (?:→|->) #)$/.test(command)) return;
  const [from, to] = backwards ? phrases.reverse() : phrases;
  if (from === to || from.trim() !== from || to.trim() !== to || from.length > 200) return;
  return { from, to, noteId: note.id };
}

type Suggestion = { note: LiveNote; item: NonNullable<ReturnType<typeof correction>> };
type Held = { author: string; id: string; text: string; reason: string; role: string; pageId?: string };
// Keep changes on one page together so neither side of a conflict can
// slip through a batch boundary. Bound the work even for a long session.
function batches(suggestions: Suggestion[]) {
  if (suggestions.length <= 12) return [suggestions];
  if (suggestions.length > 24) return;
  const groups = new Map<string, Suggestion[]>();
  for (const suggestion of suggestions) {
    const id = suggestion.note.pageId!;
    const group = groups.get(id) ?? [];
    group.push(suggestion);
    groups.set(id, group);
  }
  const batches: Suggestion[][] = [];
  for (const group of groups.values()) {
    if (group.length > 12) return;
    const last = batches.at(-1);
    if (last && last.length + group.length <= 12) last.push(...group);
    else batches.push(group);
  }
  return batches;
}

export async function prepareFeedback(
  opts: z.infer<typeof prepare>,
  pageId: string | undefined,
  details: { goal: string; verify: string },
  read: Read,
  check: typeof checkPlan
): Promise<Reply> {
  const { projectId, revision } = opts;
  const parsed = options.safeParse(opts.values);
  if (!parsed.success && parsed.error.issues.some((issue) => issue.path[0] === 'reviewFile'))
    return unavailable('Use a new absolute HTML path outside the project for reviewFile.');
  if (!parsed.success || opts.reviewShared || opts.targets || (parsed.data.checkLayout && opts.render))
    return unavailable('Choose open feedback or up to 12 open note IDs. Use checkLayout or a render list.');
  const { feedback, reviewFile, checkLayout, briefReview } = parsed.data;
  if (briefReview && opts.reuse !== true) return unavailable('Set reuse to true for a brief review.');
  if (reviewFile && opts.reuse !== true)
    return unavailable('To prepare a separate comparison, use reuse true with a new absolute HTML path in reviewFile.');
  const all = await openNotes(read, revision, pageId, parsed.data.notesVersion);
  if (!all) return unavailable('Cannot verify the current notes. Read studio_context and list_notes again.');
  const { notes, notesVersion } = all;
  const selected = feedback === 'open' ? notes : notes.filter((n) => feedback.includes(n.id));
  if (feedback !== 'open' && selected.length !== feedback.length)
    return unavailable('Choose distinct open note IDs within the selected page scope.');
  const held: Held[] = [];
  const hold = (n: LiveNote, reason: string) =>
    held.push({ author: n.authorName, id: n.id, text: n.text, reason, role: n.authorRole, pageId: n.pageId });
  const suggestions: Suggestion[] = [];
  for (const note of selected) {
    const item = correction(note);
    if (!item || !note.pageId) hold(note, 'review');
    else suggestions.push({ note, item });
  }
  const summary = (rows: Suggestion[]) => ({
    open: notes.length,
    considered: selected.length,
    proposed: rows.length,
    held: held.length,
    sources: rows.map(({ note }, i) => ({ row: i + 1, author: note.authorName, role: note.authorRole })),
    pending: held.slice(0, 12),
    ...(held.length > 12 ? { morePending: held.length - 12 } : {})
  });
  const named = feedback !== 'open';
  const stop = (status: string, next: string): Reply => ({ body: { status, ...details, saved: false, feedback: summary([]), next } });
  const narrow = (rows: Suggestion[], next: string) => {
    for (const { note } of rows) hold(note, 'not included');
    return stop('needs_input', next);
  };
  const fewer = 'Choose up to 12 open notes with exact wording using feedback. Use list_notes to review the complete list.';
  const groups = batches(suggestions);
  if (!groups || (held.length && named)) return narrow(suggestions, fewer);
  if (!suggestions.length) return stop('review', 'No exact edits to propose. Review any remaining feedback. All notes are unchanged.');
  const pageIds = (rows: Suggestion[]) => [...new Set(rows.map((s) => s.note.pageId!))];
  const large = (rows: Suggestion[]) => (checkLayout || reviewFile) && pageIds(rows).length > 3;

  function inspect(rows: Suggestion[], measure: boolean) {
    const pages = pageIds(rows);
    const input = textRevisions.parse({ notesVersion, items: rows.map((s) => s.item) });
    return check(
      {
        preview: { projectId, revision, mode: 'preview', onlyPages: pages, changes: [{ operation: 'revise_site_text', input }] },
        details,
        review: false,
        pages
      },
      measure ? (checkLayout ? pages : opts.render) : undefined,
      read
    );
  }

  // Remove stale requests and both sides of conflicts *before* counting
  // pages for the layout check. Never publish an intermediate batch.
  const rejected = new Map<Suggestion, string>();
  let result: Reply | undefined;
  for (const rows of groups) {
    const measure = groups.length === 1 && !large(rows);
    const checked = await inspect(rows, measure);
    if (checked.isError) return checked;
    if (checked.body.preview) {
      if (measure) result = checked;
      continue;
    }
    if (checked.body.status !== 'needs_input') return checked;
    const issues = reasons.safeParse(checked.body.unresolved);
    if (!issues.success || issues.data.some(({ row }) => row > rows.length)) return unavailable('Review the note locations in Studio.');
    for (const { row, reason } of issues.data) rejected.set(rows[row - 1], reason);
  }
  // A named set is indivisible. For all open feedback retain the original
  // order for both the decision list and the final, single preview.
  const ready = suggestions.filter((row) => {
    const reason = rejected.get(row);
    if (!reason && (!named || !rejected.size)) return true;
    hold(row.note, reason ?? 'not included');
    return false;
  });
  if (!ready.length) return stop(named ? 'needs_input' : 'review', 'Review the remaining notes. No changes were prepared.');
  if (ready.length > 12) return narrow(ready, fewer);
  if (large(ready)) return narrow(ready, 'Choose notes on up to three pages for a layout check or comparison.');
  result ??= await inspect(ready, true);
  if (!result.body.preview) return result;
  const clean = result.body.status === 'ready';
  // A clean technical check is never permission to accept a guest's words.
  result.body.status = 'review';
  result.body.feedback = summary(ready);
  const next = 'Review suggestions and pending notes. Send preview to studio_edit. Notes stay open.';
  result.body.next = clean ? next : result.body.next + ' ' + next;
  if (reviewFile) result.body.next += ' Check exportReview before sending it to studio_act to write the file.';
  return result;
}
