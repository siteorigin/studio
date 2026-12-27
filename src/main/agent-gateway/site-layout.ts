/** A bounded tour of the published site, with one compact report per batch. */
import { createHash } from 'node:crypto';
import type { z } from 'zod';
import { MAX_RESULT_CHARS } from '@agent/result';
import { RESPONSIVE_VIEWPORTS, responsiveWidth } from '@shared/responsive-check';
import { eachStateDay, scheduleClock, generationDay } from '@shared/generation-day';
import type { ProjectState } from '@shared/types';
import type { QueryContext } from './queries';
import { publication } from './reports';
import { SITE_LAYOUT_ARGS, type ResponsiveArgs } from './responsive-args';
import { compareReports, measurePage, pageReport, measurementGaps } from './responsive-report';
import { viewScheme } from './view-scheme';

function documents(state: ProjectState) {
  const { published: pages, archives, entries } = publication(state);
  return [...pages, ...archives, ...entries];
}
type Route = ReturnType<typeof documents>[number];
const dayRoutes = eachStateDay<Route[]>();
const published = (state: ProjectState) => dayRoutes(state, () => documents(state));
type Visit = { route: Route; publication?: 'entered' | 'left'; was?: string };
const key = (r: Route) => JSON.stringify([r.kind, r.kind === 'page' ? null : r.collectionId, r.id]);

// Match pages and entries by identity. A different document at a reused
// address is new, and a page made into a draft has left publication.
function visits(state: ProjectState, before?: ProjectState): Visit[] {
  const routes = published(state);
  if (!before) return routes.map((route) => ({ route }));
  const earlier = new Map(published(before).map((r) => [key(r), r]));
  const ordered: Visit[] = routes.map((route) => {
    const id = key(route);
    const prior = earlier.get(id);
    earlier.delete(id);
    if (!prior) return { route, publication: 'entered' as const };
    return prior.route === route.route ? { route } : { route, was: prior.route };
  });
  for (const route of earlier.values()) ordered.push({ route, publication: 'left' });
  return ordered;
}

type Finding = ReturnType<typeof pageReport>['findings'][number] | ReturnType<typeof compareReports>['changes'][number];
type Page = Record<string, unknown> & {
  pageId: string;
  kind: Route['kind'];
  route: string;
  publication?: Visit['publication'];
  was?: string;
  more?: number;
};
type Result = { page: Page; complete: boolean; review: boolean; total: number; rows: Finding[] };

const short = (s: string) => (s.length > 160 ? s.slice(0, 159).replace(/[\uD800-\uDBFF]$/u, '') + '…' : s);

function concise(gap: ReturnType<typeof measurementGaps> | undefined) {
  if (!gap?.error) return gap;
  return { ...gap, error: short(gap.error).replace(/\p{Cc}+/gu, ' ') };
}

function present(row: Finding) {
  const { owner, nodeId, partId, itemId, match } = row.ref ?? {};
  const before = 'before' in row ? row.before : undefined;
  const widths = row.measures.map((m) => responsiveWidth(m.viewport));
  const prior = before?.measures;
  const oldAt = (viewport: (typeof RESPONSIVE_VIEWPORTS)[number]) => prior?.find((m) => m.viewport === viewport);
  const nowAt = (viewport: (typeof RESPONSIVE_VIEWPORTS)[number]) => row.measures.find((m) => m.viewport === viewport);
  // Use the first difference. A phone warning can stay the same while
  // the desktop text gets wider or disappears entirely.
  const at =
    prior &&
    RESPONSIVE_VIEWPORTS.find((viewport) => {
      const a = oldAt(viewport),
        b = nowAt(viewport);
      return a?.message !== b?.message || a?.count !== b?.count;
    });
  const sample = at ? nowAt(at) : row.measures[0];
  const was = at ? oldAt(at) : prior?.[0];
  return {
    kind: row.kind,
    ...('op' in row ? { op: row.op } : {}),
    ...(owner && nodeId ? { target: { owner, nodeId, partId, itemId }, match } : {}),
    widths,
    ...(prior ? { beforeWidths: prior.map((m) => responsiveWidth(m.viewport)) } : {}),
    ...(at || widths.length > 1 ? { at: at ? responsiveWidth(at) : widths[0] } : {}),
    ...(sample ? { message: short(sample.message), count: sample.count } : {}),
    ...(row.text ? { text: short(row.text) } : {}),
    ...(was ? { before: short(was.message), beforeCount: was.count } : {})
  };
}

// Round robin gives each route a chance. Only combine identical reports
// on a named element, including the original messages before shortening.
function examples(results: Result[], room: number) {
  const shown = new Map<string, ReturnType<typeof present> & { pages: number[] }>();
  const counts = results.map(() => 0);
  const depth = Math.max(...results.map((r) => r.rows.length), 0);
  for (let i = 0; i < depth; i++)
    for (const [n, result] of results.entries()) {
      const row = result.rows[i];
      if (!row) continue;
      const id = row.ref ? JSON.stringify(row) : n + ':' + i;
      const existing = shown.get(id);
      if (existing) {
        if (!existing.pages.includes(n + 1)) {
          existing.pages.push(n + 1);
          counts[n]++;
        }
        continue;
      }
      if (shown.size >= 12) continue;
      const example = { ...present(row), pages: [n + 1] };
      const size = JSON.stringify(example).length + 20;
      if (size > room) continue;
      room -= size;
      shown.set(id, example);
      counts[n]++;
    }
  results.forEach(({ page, total }, i) => {
    if (total > counts[i]) page.more = total - counts[i];
  });
  return [...shown.values()];
}

// Keep a contiguous prefix for each page. When a page runs out of room,
// check_responsive can supply the next row at exactly the returned offset.
function fullFindings(results: Result[], room: number) {
  const rows = results.map(() => [] as Finding[]);
  const depth = Math.max(...results.map((r) => r.rows.length), 0);
  for (let i = 0; i < depth; i++)
    for (const [n, r] of results.entries()) {
      if (!r.rows[i] || rows[n].length !== i) continue;
      const size = JSON.stringify(r.rows[i]).length + 1;
      if (size > room) continue;
      room -= size;
      rows[n].push(r.rows[i]);
    }
  return results.map(({ page, total }, n) => {
    const count = rows[n].length;
    return { ...page, ...(count ? { details: rows[n] } : {}), ...(count < total ? { more: total - count, nextOffset: count } : {}) };
  });
}

async function visit(
  { route, publication, was }: Visit,
  state: ProjectState,
  before: ProjectState | undefined,
  scheme: ResponsiveArgs['scheme'],
  ctx: QueryContext
): Promise<Result> {
  const page = { pageId: route.id, route: route.route, kind: route.kind, publication, was };
  if (publication === 'left') return { page, complete: true, review: true, total: 0, rows: [] };
  const missing = (error: string) => ({ page: { ...page, error: short(error) }, complete: false, review: true, total: 0, rows: [] });
  const current = await measurePage(state, route.id, scheme, ctx);
  if (typeof current === 'string') return missing(current);
  if (!before || publication === 'entered') {
    const summary = pageReport(route.id, scheme, current, 0);
    const gaps = current.flatMap((m) => {
      const details = measurementGaps(m);
      return Object.keys(details).length ? [{ width: m.width, ...concise(details) }] : [];
    });
    return {
      page: { ...page, findings: summary.total, ...(gaps.length ? { gaps } : {}) },
      complete: !gaps.length,
      review: !!(summary.total || publication || gaps.length),
      total: summary.total,
      rows: summary.findings
    };
  }
  ctx.current();
  const previous = await measurePage(before, route.id, scheme, ctx);
  if (typeof previous === 'string') return missing('Starting revision, ' + previous);
  const { complete, review, widths, added, removed, changed, unchanged, total, changes } = compareReports(previous, current, 0);
  const gaps = widths.filter((w) => !w.compared).map((w) => ({ width: w.width, before: concise(w.before), after: concise(w.after) }));
  const fewerChecks = widths.flatMap((w) => (w.fewerChecks ? [{ width: w.width, checks: Object.keys(w.fewerChecks) }] : []));
  return {
    page: { ...page, added, removed, changed, unchanged, ...(gaps.length ? { gaps } : {}), ...(fewerChecks.length ? { fewerChecks } : {}) },
    complete,
    review: review || !!(was || total),
    total,
    rows: changes
  };
}

async function read(
  state: ProjectState,
  { scheme: requested, compare, limit, cursor, details }: z.infer<typeof SITE_LAYOUT_ARGS>,
  ctx: QueryContext
) {
  const base = compare && ctx.proposalBase;
  if (compare && !base) return 'Give a proposal to compare it with its starting revision.';
  const { scheme, error } = viewScheme(ctx.studio, state, requested, base?.state);
  if (error) return error;
  // Publication can change without a project edit. Use the same date
  // and schedule markers as the generator and cached route list.
  const stamp = () =>
    JSON.stringify([
      ctx.current(),
      scheme,
      compare,
      limit,
      details,
      generationDay(state),
      scheduleClock(state),
      ...(base ? [generationDay(base.state), scheduleClock(base.state)] : [])
    ]);
  const snapshot = stamp();
  const cursorAt = (offset: number) =>
    offset +
    '.' +
    createHash('sha256')
      .update(snapshot + ':' + offset)
      .digest('base64url')
      .slice(0, 16);
  const routes = visits(state, base?.state);
  const offset = cursor ? Number(cursor.split('.')[0]) : 0;
  const stale = 'The site, proposal or review scope changed. Start review_site_layout again without a cursor.';
  if (cursor && (cursor !== cursorAt(offset) || offset >= routes.length)) return stale;
  const results: Result[] = [];
  for (const route of routes.slice(offset, offset + limit)) {
    ctx.current();
    results.push(await visit(route, state, base?.state, scheme, ctx));
  }
  if (stamp() !== snapshot) return stale;
  const end = offset + results.length;
  const body = {
    scheme,
    ...(base ? { comparedWithRevision: base.revision } : {}),
    widths: RESPONSIVE_VIEWPORTS.map(responsiveWidth),
    total: routes.length,
    offset,
    remaining: routes.length - end,
    ...(end < routes.length ? { next: { cursor: cursorAt(end), scheme, compare, limit, details } } : {}),
    batchComplete: results.every((r) => r.complete),
    review: results.some((r) => r.review),
    pages: results.map((r) => r.page)
  };
  const room = MAX_RESULT_CHARS - 1200 - JSON.stringify(ctx.current()).length - JSON.stringify(body).length;
  if (details) return { ...body, pages: fullFindings(results, room) };
  return { ...body, examples: examples(results, Math.min(7200, room)) };
}

export const siteLayout = {
  id: 'review_site_layout',
  title: 'Review responsive layout across the site',
  summary:
    'Check every published page, entry and archive for clipping, overflow, tap targets and contrast in batches. Follow next until remaining is zero. With a proposal, compare against its starting revision.',
  detail:
    'Each batch covers phone, tablet and desktop. Pass next as input on the same connection and proposal. Check batchComplete, review and gaps in each reply. With details, read each page’s full findings or changes under details. For any nextOffset continue check_responsive on that page at that offset, with the same scheme, proposal and compare unless the page entered publication. Examples use page numbers starting at one in this batch. When warnings span several widths, at identifies the sample width. A missing message at that width means it disappeared. For more, use check_responsive with pageId. With compare, unchanged counts existing findings, entered marks new public documents and left marks those no longer published. A removed finding or fewer checks can mean an element was hidden. Verify those changes with studio_look. Check keyboard access separately with inspect_outline.',
  area: 'check' as const,
  keywords: [
    'whole',
    'all',
    'every',
    'sitewide',
    'multiple',
    'across',
    'entire',
    'audit',
    'site-wide',
    'responsive',
    'contrast',
    'tap',
    'overflow',
    'regressions'
  ],
  related: ['check_responsive', 'inspect_outline', 'check_launch', 'studio_look'],
  schema: SITE_LAYOUT_ARGS,
  read
};
