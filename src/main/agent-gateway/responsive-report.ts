/** A responsive report for one read, or a short account of a simulated batch. */
import { isDeepStrictEqual } from 'node:util';
import type { ProjectState } from '@shared/types';
import { hasDarkPalette } from '@shared/color-scheme';
import { previewPage } from '@shared/inspect-target';
import { CHECK_KINDS } from '@shared/inspection';
import { responsiveRows, unlistedContrast, type ResponsiveRow, type ResponsiveWidthResult } from '@shared/responsive-check';
import { originalPage, withPage } from './preview';
import { measureResponsive } from '../responsive-check';
import type { QueryContext } from './queries';
import type { ResponsiveArgs } from './responsive-args';
import type { CallContext } from './work';

const PAGE_SIZE = 10;
const kinds = Object.keys(CHECK_KINDS) as (keyof typeof CHECK_KINDS)[];
const unknownPage = 'Unknown page, entry or archive. Use a page ID, an entry ID or a public route.';

function coverage(m: ResponsiveWidthResult) {
  const { error, omittedIssues, runtimeErrors, checks } = m;
  const incomplete = kinds.filter((kind) => {
    const check = checks?.[kind];
    if (!check || check.incomplete || [check.checked, check.failed, check.unverified].some((n) => !Number.isSafeInteger(n) || n < 0))
      return true;
    return check.skipped && !(kind === 'tapTargets' && m.viewport !== 'phone');
  });
  let unlistedFailures = 0;
  for (const kind of kinds) {
    const failed = checks?.[kind]?.failed;
    if (!failed) continue;
    const listed = m.findings.reduce((n, f) => n + (f.kind === CHECK_KINDS[kind].failed ? (f.count ?? 1) : 0), 0);
    unlistedFailures += Math.max(0, failed - listed);
  }
  return {
    ...(error ? { error } : {}),
    ...(!error && incomplete.length ? { incompleteChecks: incomplete } : {}),
    ...(omittedIssues ? { omittedIssues } : {}),
    ...(runtimeErrors ? { runtimeErrors } : {}),
    ...(unlistedFailures ? { unlistedFailures } : {})
  };
}

function inspect(state: ProjectState, id: string, scheme: ResponsiveArgs['scheme'], ctx: CallContext) {
  return withPage(ctx, state, id, async (page) => {
    if ('error' in page) return page.error;
    const measured = await measureResponsive((width) => page.inspect(width, { scheme }));
    ctx.signal.throwIfAborted();
    return measured;
  });
}

function report(pageId: string, scheme: ResponsiveArgs['scheme'], measurements: ResponsiveWidthResult[], offset: number) {
  const rows = responsiveRows(measurements);
  const findings = rows.slice(offset, offset + PAGE_SIZE).map(({ key: _key, ...finding }) => finding);
  const widths = measurements.map((m) => ({
    viewport: m.viewport,
    width: m.width,
    ...coverage(m),
    checks: m.checks,
    findings: m.findings.length,
    unlistedContrast: unlistedContrast(m)
  }));
  return {
    pageId,
    scheme,
    complete: widths.every((w) => !incomplete(w)),
    widths,
    total: rows.length,
    offset,
    findings,
    ...(offset + findings.length < rows.length ? { nextOffset: offset + findings.length } : {})
  };
}

function incomplete(w: ReturnType<typeof coverage>) {
  return !!(w.error || w.incompleteChecks || w.omittedIssues || w.runtimeErrors || w.unlistedFailures);
}

// Keep the finding identity and per-width measurements used by Project health.
// Compare only the intersection of widths we can account for on BOTH sides.
// A missing report, hidden item or omitted failure is not evidence of a fix.
function compareReports(saved: ResponsiveWidthResult[], proposed: ResponsiveWidthResult[], offset: number) {
  const before: ResponsiveWidthResult[] = [];
  const after: ResponsiveWidthResult[] = [];
  const gaps = (m: ResponsiveWidthResult) => {
    const unseen = unlistedContrast(m);
    return { ...coverage(m), ...(unseen ? { unlistedContrast: unseen } : {}) };
  };
  const widths = proposed.map((current, i) => {
    const start = saved[i];
    const a = gaps(start);
    const b = gaps(current);
    const compared = !Object.keys(a).length && !Object.keys(b).length;
    if (compared) {
      before.push(start);
      after.push(current);
    }
    // A disappearing link can remove its tap-target warning. Surface a
    // smaller sample even when every reported problem went away.
    const fewerChecks: Partial<Record<keyof typeof CHECK_KINDS, { before: number; after: number }>> = {};
    if (compared)
      for (const kind of kinds) {
        const from = start.checks?.[kind].checked;
        const to = current.checks?.[kind].checked;
        if (from !== undefined && to !== undefined && to < from) fewerChecks[kind] = { before: from, after: to };
      }
    return {
      viewport: current.viewport,
      width: current.width,
      compared,
      ...(compared ? {} : { before: a, after: b }),
      ...(Object.keys(fewerChecks).length ? { fewerChecks } : {})
    };
  });
  const earlier = new Map(responsiveRows(before).map((row) => [row.key, row]));
  const later = responsiveRows(after);
  const details = ({ text, measures }: ResponsiveRow) => ({ ...(text ? { text } : {}), measures });
  const finding = (row: ResponsiveRow) => ({ kind: row.kind, ref: row.ref, withRef: row.withRef, ...details(row) });
  const changes: Array<ReturnType<typeof finding> & { op: 'added' | 'removed' | 'changed'; before?: ReturnType<typeof details> }> = [];
  let added = 0,
    changed = 0;
  for (const row of later) {
    const previous = earlier.get(row.key);
    if (!previous) {
      changes.push({ op: 'added', ...finding(row) });
      added++;
    } else {
      earlier.delete(row.key);
      if (!isDeepStrictEqual(details(row), details(previous))) {
        changes.push({ op: 'changed', ...finding(row), before: details(previous) });
        changed++;
      }
    }
  }
  for (const row of earlier.values()) changes.push({ op: 'removed', ...finding(row) });
  const complete = widths.every((w) => w.compared);
  const page = changes.slice(offset, offset + PAGE_SIZE);
  const next = offset + page.length;
  return {
    complete,
    review: !complete || !!later.length || widths.some((w) => w.fewerChecks),
    widths,
    added,
    removed: earlier.size,
    changed,
    unchanged: later.length - added - changed,
    total: changes.length,
    offset,
    changes: page,
    ...(next < changes.length ? { nextOffset: next } : {})
  };
}

export async function responsiveReport(
  state: ProjectState,
  { pageId, offset, scheme: requested, compare }: ResponsiveArgs,
  ctx: QueryContext
) {
  const resolved = previewPage(state, pageId);
  if (!resolved) return unknownPage;
  const base = compare && ctx.proposalBase;
  if (compare && !base) return 'Give a proposal to compare it with its starting revision.';
  if (base && !originalPage(base.state, resolved)) return 'This page did not exist in the starting revision. Omit compare.';
  const dual = hasDarkPalette(state.tokens);
  const wasDual = base ? hasDarkPalette(base.state.tokens) : dual;
  if (requested === 'dark' && !dual) return 'This site has one palette. Omit scheme.';
  if (requested === 'dark' && !wasDual) return 'The starting revision has one palette. Choose light.';
  const scheme = dual !== wasDual ? 'light' : (requested ?? (dual ? (ctx.studio.previewScheme() ?? 'light') : undefined));
  const current = await inspect(state, resolved.id, scheme, ctx);
  if (typeof current === 'string') return current;
  if (!base) return report(resolved.id, scheme, current, offset);
  const saved = await inspect(base.state, resolved.id, scheme, ctx);
  if (typeof saved === 'string') return 'Starting revision, ' + saved;
  return { pageId: resolved.id, scheme, comparedWithRevision: base.revision, ...compareReports(saved, current, offset) };
}

// Use only caller-supplied handles. A page or element ID created by a check
// disappears with its disposable state. The same route works in a new preview.
export async function renderEdit(state: ProjectState, requested: string[], ctx: CallContext) {
  const scheme = hasDarkPalette(state.tokens) ? (ctx.studio.previewScheme() ?? 'light') : undefined;
  const pages = [];
  let complete = true;
  let review = false;
  for (const page of new Set(requested)) {
    ctx.signal.throwIfAborted();
    const resolved = previewPage(state, page);
    const measurements = resolved ? await inspect(state, resolved.id, scheme, ctx) : unknownPage;
    ctx.signal.throwIfAborted();
    if (typeof measurements === 'string') {
      complete = false;
      pages.push({ page, error: measurements });
      continue;
    }
    const result = report(page, scheme, measurements, 0);
    const missing = result.widths
      .filter(incomplete)
      .map(({ width, error, incompleteChecks, omittedIssues, runtimeErrors, unlistedFailures }) => ({
        width,
        error,
        incompleteChecks,
        omittedIssues,
        runtimeErrors,
        unlistedFailures
      }));
    const unlistedContrast = result.widths.reduce((n, w) => n + w.unlistedContrast, 0);
    const failed = result.widths.some((w) => Object.values(w.checks ?? {}).some((c) => c.failed > 0));
    if (!result.complete) complete = false;
    if (failed || result.total || unlistedContrast) review = true;
    pages.push({
      page,
      widths: result.widths.map((w) => w.width),
      findings: result.total,
      ...(result.total
        ? {
            examples: result.findings
              .slice(0, 3)
              .map(({ kind, message, viewports }) => ({ kind, message: message.slice(0, 240), viewports }))
          }
        : {}),
      ...(unlistedContrast ? { unlistedContrast } : {}),
      ...(missing.length ? { incomplete: missing } : {})
    });
  }
  return { complete, review: !complete || review, scheme, pages };
}
