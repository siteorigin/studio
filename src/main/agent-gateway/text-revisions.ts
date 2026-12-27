/** Client copy changes are different from a project-wide rename. Resolve each
 * phrase once on the same snapshot. An ambiguous row holds back the whole list. */
import { textRevisions, type TextRevision } from './text-revision-args';
import { contentFields, findContent, planReplace, itemKeyOf, type ContentMatch } from '@shared/find-content';
import { pageAtAddress } from '@shared/former-pages';
import { MAX_RESULT_CHARS } from '@agent/result';
import type { ProjectState } from '@shared/types';
import { contentLocation } from '@agent/content-tools';

export const reviseText = {
  id: 'revise_site_text',
  title: 'Preview client text changes',
  summary:
    'Find and preview a list of different exact replacements in page content. One occurrence per row. Returns all ambiguous or missing rows together. Nothing is saved.',
  detail:
    'Send alone in preview or check mode. Use separate fields for each row. Page copy only, excluding shared layouts, settings, alt text and link destinations. Check each location and replacement before applying with studio_finish. For one change everywhere use replace_site_text.',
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
  related: ['search_site_content', 'replace_site_text', 'inspect_outline'],
  schema: textRevisions
} as const;

type Change = { operation: string; input: Record<string, unknown> };
type Issue = { reason: string; message?: string; total?: number; choices?: Record<string, unknown>[] };
type Resolved = { row: number; target: ContentMatch; to: string; change: Change };

// A word boundary can cut a number in two. "£9" must not pick the
// first digits of "£9.50", or "9" the last digit of "8:09".
function splitsNumber(m: ContentMatch) {
  return (/\d$/u.test(m.match) && /^[.,:/]\d/u.test(m.after)) || (/^\d/u.test(m.match) && /\d[.,:/]$/u.test(m.before));
}

function address(state: ProjectState, m: ContentMatch) {
  const { owner, where, ...whereInPage } = contentLocation(m.field);
  const pageId = m.field.owner.id;
  return { pageId, page: state.pages[pageId].route, ...whereInPage };
}

function resolve(state: ProjectState, fields: ReturnType<typeof contentFields>, item: TextRevision, row: number): Issue | Resolved {
  const { from, to, page, matchId, beside } = item;
  if (!from.trim() || !to.trim() || from.trim() !== from || to.trim() !== to || from === to)
    return { reason: 'wording', message: 'Use two different phrases without surrounding spaces.' };
  const pageId =
    page === undefined
      ? undefined
      : Object.hasOwn(state.pages, page)
        ? page
        : page.startsWith('/')
          ? pageAtAddress(state, page.endsWith('/') ? page : page + '/')
          : undefined;
  if (page !== undefined && !pageId) return { reason: 'page', message: 'Supply an existing page ID or route.' };
  const scope = pageId ? fields.filter((f) => f.owner.id === pageId) : fields;
  const options = { matchCase: true, wholeWord: true, limit: 1001 };
  const matches = findContent(state, from, options, scope);
  if (matches.length > 1000) return { reason: 'common', message: 'Use a longer phrase or a page.' };
  let hits = matches.filter((m) => m.kind === 'text' && (!matchId || matchId === m.id));
  if (beside !== undefined) {
    const context = findContent(state, beside, options, scope);
    if (context.length > 1000) return { reason: 'common', message: 'Use a more specific list item label.' };
    const siblings = new Map<string, Set<string>>();
    for (const m of context) {
      const key = itemKeyOf(m.field);
      if (!key || m.kind !== 'text' || m.match !== beside || splitsNumber(m)) continue;
      const set = siblings.get(key) ?? new Set<string>();
      set.add(m.field.key);
      siblings.set(key, set);
    }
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
  if (target.match !== from || splitsNumber(target))
    return { reason: 'partial', message: 'Use the exact wording, including any complete numbers.' };
  const plan = planReplace(state, [target], to);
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
  return { row, target, to, change: { operation, input } };
}

export function prepareRevisions(state: ProjectState, { items }: { items: TextRevision[] }) {
  const fields = contentFields(state).filter((f) => f.owner.kind === 'page' && !f.setting && !f.alt);
  const found: Resolved[] = [];
  const issues = new Map<number, Issue>();
  const seen = new Map<string, number>();
  for (const [i, item] of items.entries()) {
    const row = i + 1;
    const result = resolve(state, fields, item, row);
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
      from: target.match,
      to,
      ...(items[row - 1].beside ? { beside: items[row - 1].beside } : {})
    })),
    // Re-read the same stored fields, including list item IDs. A changing
    // property can affect a condition, and a field may no longer be present.
    verify(after: ProjectState) {
      const fields = new Map(contentFields(after).map((f) => [f.key, f]));
      return found.every(({ target, to }) => {
        const current = fields.get(target.field.key);
        return current && findContent(after, to, { matchCase: true }, [current]).some((m) => m.id === target.id && m.match === to);
      });
    }
  };
}
