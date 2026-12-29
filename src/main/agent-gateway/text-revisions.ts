/** Client copy changes are different from a project-wide rename. Resolve each
 * phrase once on the same snapshot. An ambiguous row holds back the whole list. */
import { textRevisions, type TextRevision } from './text-revision-args';
import {
  changesContactLabel,
  contentFields,
  isWholeLabel,
  contentRun,
  contentTarget,
  findContent,
  planAgentReplace,
  itemKeyOf,
  type ContentMatch
} from '@shared/find-content';
import { isDraftPage } from '@engine/published-state';
import { hiddenLayers } from '@generator/search';
import { pageAtAddress } from '@shared/former-pages';
import { MAX_RESULT_CHARS } from '@agent/result';
import { sameRef, type ProjectState } from '@shared/types';
import type { LiveNote } from '@shared/live/notes';
import { noteTargetShown } from '@shared/noteHandoff';
import { contentLocation } from '@agent/content-tools';
import { selectionTarget } from '@agent/selection';
import { textAt } from './targets';

export const reviseText = {
  id: 'revise_site_text',
  title: 'Preview client text changes',
  summary:
    'Find and preview a list of different exact replacements in page content. One occurrence per row. Returns all ambiguous or missing rows together. Nothing is saved.',
  detail:
    'Send alone in preview or check mode. Use separate fields for each row. Page copy only, including drafts and hidden layers (flagged in results). Excludes shared layouts, settings, alt text and link destinations. Check each location and replacement before applying with studio_finish. For one change everywhere use replace_site_text.',
  kind: 'draft',
  effect: 'edit',
  area: 'content',
  keywords: [
    'revisions',
    'client',
    'email',
    'list',
    'proofread',
    'prices',
    'wording',
    'copy',
    'replace',
    'batch',
    'phrases',
    'corrections',
    'across',
    'pages'
  ],
  related: ['list_notes', 'search_site_content', 'replace_site_text', 'inspect_outline'],
  schema: textRevisions
} as const;

type Change = { operation: string; input: Record<string, unknown> };
type Issue = { reason: string; message?: string; total?: number; choices?: Record<string, unknown>[] };
type Resolved = { row: number; target: ContentMatch; to: string; expected: string; change: Change };

// A word boundary can cut a price, measurement, time or date in two.
// Test the underlying run. Search collapses spaces for display and clips context.
function exactRun(state: ProjectState, m: ContentMatch, phrase: string, to?: string) {
  const text = contentRun(state, m.field, m.part);
  if (text === undefined || text.slice(m.start, m.end) !== phrase) return;
  const before = text.slice(0, m.start);
  const after = text.slice(m.end);
  // A search word can end inside a contraction, an elision, or a Swiss
  // price. A free-standing quotation mark still bounds a whole word.
  if (/[\p{L}\p{N}\p{M}]$/u.test(phrase) && /^['’ʼ＇][\p{L}\p{N}]/u.test(after)) return;
  if (/^[\p{L}\p{N}]/u.test(phrase) && /[\p{L}\p{N}\p{M}]['’ʼ＇]$/u.test(before)) return;
  if (/\p{Nd}$/u.test(phrase) && /^(?:[.,:/\u066b\u066c\u2010\u2011–-]\p{Nd}|[ \u00a0\u2009\u202f]\p{Nd}{3}(?!\p{Nd}))/u.test(after))
    return;
  if (/^\p{Nd}/u.test(phrase) && /\p{Nd}[.,:/\u066b\u066c\u2010\u2011–\u00a0\u2009\u202f-]$/u.test(before)) return;
  if (/^\p{Nd}{3}(?!\p{Nd})/u.test(phrase) && /\p{Nd} $/u.test(before)) return;
  if (to !== undefined && ((/\p{Sc}$/u.test(before) && /^\p{Sc}/u.test(to)) || (/^\p{Sc}/u.test(after) && /\p{Sc}$/u.test(to)))) return;
  return { before, after };
}

function address(state: ProjectState, m: ContentMatch) {
  const { owner, where, ...whereInPage } = contentLocation(m.field);
  const pageId = m.field.owner.id;
  const page = state.pages[pageId];
  return {
    pageId,
    page: page.route,
    ...whereInPage,
    ...(isDraftPage(state, page) ? { draft: true } : {}),
    ...(hiddenLayers(page).has(m.field.nodeId) ? { hidden: true } : {})
  };
}

const noteProblem = {
  reason: 'note',
  message: 'Use an open note attached to this page or element. Read list_notes again to check its location.'
};

async function pinnedTo(state: ProjectState, note: LiveNote): Promise<(m: ContentMatch) => boolean> {
  const ref = note.target;
  if (!ref) return () => true;
  // A section includes its own fields. A note on a part addresses that
  // exact part and repeated item, never a sibling or a different placement.
  if (!ref.instancePath.length && !ref.partId && !ref.itemPath?.length && ref.slot === undefined)
    return (m) => ref.nodeId === m.field.nodeId;
  const part = selectionTarget(ref);
  const page = note.pageId && state.pages[note.pageId];
  const node = page && part ? page.nodes[part.nodeId] : undefined;
  if (node?.kind === 'instance' && state.components[node.definitionId]?.kind === 'code') {
    // A code placement has no design tree. Ask the same source-backed
    // selection reader used for a direct edit instead of guessing prop names.
    if (!part?.partId || part.nested || ref.slot !== undefined || (ref.itemPath?.length ?? 0) > 1) return () => false;
    const words = await textAt(state, part);
    return ({ field }) => {
      const s = field.source;
      return (
        typeof words !== 'string' &&
        field.nodeId === part.nodeId &&
        s?.kind === 'prop' &&
        s.itemId === part.itemId &&
        Object.hasOwn(words, s.field === undefined ? s.prop : s.prop + '.' + s.field)
      );
    };
  }
  return (m) => {
    const field = contentTarget(state, m.field, note.pageId ?? null);
    return !!field && sameRef(ref, field.selection) && (!ref.partId || ref.partId === field.selection.partId);
  };
}

async function resolve(
  state: ProjectState,
  fields: ReturnType<typeof contentFields>,
  item: TextRevision,
  row: number,
  notes: readonly LiveNote[]
): Promise<Issue | Resolved> {
  const { from, to, page, matchId, beside } = item;
  if (!from.trim() || !to.trim() || from.trim() !== from || to.trim() !== to || from === to)
    return { reason: 'wording', message: 'Use two different phrases without surrounding spaces.' };
  const note = item.noteId ? notes.find((n) => n.id === item.noteId) : undefined;
  if (
    item.noteId &&
    (!note?.pageId ||
      note.resolved ||
      !Object.hasOwn(state.pages, note.pageId) ||
      (note.target && (note.target.owner.kind !== 'page' || note.target.owner.id !== note.pageId || !noteTargetShown(state, note))))
  )
    return noteProblem;
  const pageId =
    page === undefined
      ? note?.pageId
      : Object.hasOwn(state.pages, page)
        ? page
        : page.startsWith('/')
          ? pageAtAddress(state, page.endsWith('/') ? page : page + '/')
          : undefined;
  if (page !== undefined && !pageId) return { reason: 'page', message: 'Supply an existing page ID or route.' };
  if (note && pageId !== note.pageId) return noteProblem;
  const scope = pageId ? fields.filter((f) => f.owner.id === pageId) : fields;
  const options = { matchCase: true, wholeWord: true, limit: 1001 };
  const matches = findContent(state, from, options, scope);
  if (matches.length > 1000) return { reason: 'common', message: 'Use a longer phrase or a page.' };
  const atPin = note ? await pinnedTo(state, note) : undefined;
  let hits = matches.filter((m) => m.kind === 'text' && (!matchId || matchId === m.id) && (!atPin || atPin(m)));
  if (beside !== undefined) {
    const context = findContent(state, beside, options, scope);
    if (context.length > 1000) return { reason: 'common', message: 'Use a more specific list item label.' };
    const siblings = new Map<string, Set<string>>();
    let partial = false;
    for (const m of context) {
      const key = itemKeyOf(m.field);
      if (!key || m.kind !== 'text' || !exactRun(state, m, beside)) continue;
      if (!isWholeLabel(state, m.field, beside)) {
        partial = true;
        continue;
      }
      const set = siblings.get(key) ?? new Set<string>();
      set.add(m.field.key);
      siblings.set(key, set);
    }
    if (!siblings.size && partial)
      return { reason: 'partial', message: 'Use the complete label of the list item. Those words are only part of a label.' };
    hits = hits.filter((m) => {
      const keys = siblings.get(itemKeyOf(m.field) ?? '');
      return keys && (keys.size > 1 || !keys.has(m.field.key));
    });
  }
  if (!hits.length) return { reason: 'missing' };
  if (hits.length !== 1)
    return {
      reason: 'ambiguous',
      total: hits.length,
      choices: hits.slice(0, 4).map((m) => ({
        matchId: m.id,
        ...address(state, m),
        before: m.before,
        after: m.after,
        ...(m.blocked ? { blocked: m.blocked } : {})
      }))
    };
  const [target] = hits;
  if (target.blocked) return { reason: 'blocked', message: target.blocked };
  const run = exactRun(state, target, from, to);
  if (!run) return { reason: 'partial', message: 'Use the exact wording, including any complete numbers.' };
  if (changesContactLabel(state, scope, target, to))
    return {
      reason: 'contact',
      message: 'The displayed address or number would disagree with its link. Review the text and destination together in a separate edit.'
    };
  const plan = planAgentReplace(state, [target], to);
  const [op] = plan.operations;
  const [result] = plan.changes;
  if (
    plan.error ||
    plan.operations.length !== 1 ||
    plan.changes.length !== 1 ||
    result.knockOn ||
    result.field.key !== target.field.key ||
    (op.type !== 'instance.setProp' && op.type !== 'node.setContent' && op.type !== 'instance.editTable') ||
    op.owner.kind !== 'page' ||
    op.owner.id !== target.field.owner.id ||
    op.nodeId !== target.field.nodeId
  )
    return { reason: 'blocked', message: plan.error ?? 'This change needs a separate review.' };
  const { type: operation, ...input } = op;
  return { row, target, to, expected: run.before + to + run.after, change: { operation, input } };
}

export async function prepareRevisions(state: ProjectState, { items }: { items: TextRevision[] }, notes: readonly LiveNote[] = []) {
  const fields = contentFields(state).filter((f) => f.owner.kind === 'page' && !f.setting && !f.alt);
  const found: Resolved[] = [];
  const issues = new Map<number, Issue>();
  const seen = new Map<string, number>();
  for (const [i, item] of items.entries()) {
    const row = i + 1;
    const result = await resolve(state, fields, item, row, notes);
    if ('reason' in result) {
      issues.set(row, result);
      continue;
    }
    const key = result.target.field.key;
    const previous = seen.get(key);
    if (previous) {
      const issue = { reason: 'conflict', message: 'Combine edits to the same field in one replacement.' };
      issues.set(previous, issue);
      issues.set(row, issue);
    }
    seen.set(key, row);
    found.push(result);
  }
  if (issues.size) {
    // Long section labels must not crowd out another row's issue. Keep
    // the count even when only some choices fit beside the others.
    const room = (MAX_RESULT_CHARS - 2200) / issues.size;
    const unresolved = [...issues]
      .sort(([a], [b]) => a - b)
      .map(([row, issue]) => {
        const result = { row, ...issue };
        while (result.choices?.length && JSON.stringify(result).length > room) result.choices.pop();
        if (JSON.stringify(result).length > room) delete result.message;
        return result;
      });
    return { unresolved };
  }
  return {
    changes: found.map((m) => m.change),
    revisions: found.map(({ row, target, to }) => ({
      row,
      ...address(state, target),
      ...(items[row - 1].noteId ? { noteId: items[row - 1].noteId } : {}),
      from: items[row - 1].from,
      ...(target.before ? { before: target.before } : {}),
      ...(target.after ? { after: target.after } : {}),
      to,
      ...(items[row - 1].beside ? { beside: items[row - 1].beside } : {})
    })),
    // Re-read the same stored fields, including list item IDs. A changing
    // property can affect a condition, and a field may no longer be present.
    verify(after: ProjectState) {
      const fields = new Map(contentFields(after).map((f) => [f.key, f]));
      return found.every(({ target, expected }) => {
        const current = fields.get(target.field.key);
        return current && contentRun(after, current, target.part) === expected;
      });
    }
  };
}
