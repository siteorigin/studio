/** A call with several reports has one result budget. Always keep counts and say how to get the detail. */
import { archivePages } from '@shared/archives';
import { isDraftEntry, siteEntries } from '@shared/collections';
import { previewPage } from '@shared/inspect-target';
import type { ProjectState } from '@shared/types';

type Fields = Record<string, unknown>;
const count = (items: unknown) => (Array.isArray(items) ? items.length : undefined);

const someNames = (names: string[]) => names.slice(0, 6).map((name) => name.slice(0, 80));
const totals = (published: number, drafts: string[]) => ({
  published,
  drafts: someNames(drafts),
  ...(drafts.length > 6 ? { moreDrafts: drafts.length - 6 } : {})
});

/** Launch sampling and complete layout reviews start with the same publication. */
export function publication(state: ProjectState) {
  const pages = state.site.pageOrder.map((id) => state.pages[id]);
  const articles = siteEntries(state);
  const archives = archivePages(state).map(({ route, collectionId }) => ({ kind: 'archive' as const, id: route, route, collectionId }));
  const published = pages.filter((p) => !p.draft).map(({ id, route }) => ({ kind: 'page' as const, id, route }));
  const entries = articles
    .filter(({ entry }) => !isDraftEntry(entry))
    .map(({ entry, route, collection }) => ({ kind: 'entry' as const, id: entry.id, route, collectionId: collection.settings.id }));
  return { pages, articles, archives, published, entries };
}

/** A publication may have just a home page in the page list. Sample its other layouts too. */
export function launchTargets(state: ProjectState, requested?: string[]) {
  const { pages, articles, archives, published, entries } = publication(state);
  const groups = [published, archives, entries];
  const chosen = new Set<string>();
  if (requested) {
    for (const ref of requested) {
      const target = previewPage(state, ref);
      if (!target) return { error: `Unknown page, entry or archive “${ref.slice(0, 120)}”. Use a page or entry ID, or a public address.` };
      chosen.add(target.id);
    }
  } else {
    for (let i = 0; i < 6; i++) for (const group of groups) if (group[i] && chosen.size < 6) chosen.add(group[i].id);
  }
  const skipped = groups
    .flat()
    .filter((p) => !chosen.has(p.id))
    .map((p) => p.route);
  const rest = Math.max(0, skipped.length - 6);
  return {
    chosen: [...chosen],
    counts: {
      pages: totals(
        published.length,
        pages.filter((p) => p.draft).map((p) => p.title)
      ),
      entries: totals(
        entries.length,
        articles.filter(({ entry }) => isDraftEntry(entry)).map(({ entry }) => entry.title)
      ),
      archives: archives.length
    },
    notChecked: skipped.length ? [`the layout of ${someNames(skipped).join(', ')}${rest ? ' and ' + rest + ' more pages' : ''}`] : []
  };
}

export function layoutSummary(measured: Fields, budget: number): Fields {
  if (JSON.stringify(measured).length <= budget) return measured;
  const { pageId, viewport, width, scheme } = measured;
  const where = { pageId, viewport, width, scheme };
  const r = measured.report as Fields | undefined;
  if (!r || typeof r !== 'object') return { ...where, error: 'Measurement unavailable. Try inspect_layout at this width.' };
  const images = r.images as Fields | undefined;
  return {
    ...where,
    report: {
      documentWidth: r.documentWidth,
      documentHeight: r.documentHeight,
      issueCount: r.issueCount ?? count(r.issues),
      runtimeErrorCount: r.runtimeErrorCount ?? count(r.runtimeErrors),
      ...(images ? { images: { total: images.total, loaded: images.loaded, failed: images.failed, unverified: images.unverified } } : {}),
      detail: 'For individual findings call inspect_layout with viewport set to this width.'
    }
  };
}

export function auditSummary(operation: string, input: Fields, result: Fields): Fields {
  if (JSON.stringify(result).length <= 3000) return result;
  const { status, revision, profile, scope, total, counts, measuredRevision, stale, exportBlocked } = result;
  const more = { operation, input };
  if (result.error || status === 'refused' || result.truncated)
    return { status: 'refused', error: 'Read this check separately for details.', more };
  const totalIn = (list: unknown, omitted: unknown) => (count(list) ?? 0) + (typeof omitted === 'number' ? omitted : 0);
  const projectTotals =
    result.projectTotals ??
    (Array.isArray(result.errors)
      ? {
          errors: totalIn(result.errors, result.omittedErrors),
          warnings: totalIn(result.warnings, result.omittedWarnings)
        }
      : undefined);
  return { status, revision, profile, scope, total, counts, projectTotals, measuredRevision, stale, exportBlocked, more };
}
