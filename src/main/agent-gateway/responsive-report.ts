/** A detailed responsive report for one read, or a short account of a simulated batch. */
import type { ProjectState } from '@shared/types';
import { hasDarkPalette } from '@shared/color-scheme';
import { previewPage } from '@shared/inspect-target';
import { CHECK_KINDS } from '@shared/inspection';
import { responsiveRows, unlistedContrast } from '@shared/responsive-check';
import { withPage } from './preview';
import { measureResponsive } from '../responsive-check';
import type { CallContext } from './work';

export async function responsiveReport(
  state: ProjectState,
  { pageId, offset, scheme: requested }: { pageId: string; offset: number; scheme?: 'light' | 'dark' },
  ctx: CallContext
) {
  const resolved = previewPage(state, pageId);
  if (!resolved) return 'Unknown page, entry or archive. Use a page ID, an entry ID or a public route.';
  if (requested === 'dark' && !hasDarkPalette(state.tokens)) return 'This site has one palette. Omit scheme.';
  const scheme = requested ?? (hasDarkPalette(state.tokens) ? (ctx.studio.previewScheme() ?? 'light') : undefined);
  return withPage(ctx, state, resolved.id, async (page) => {
    if ('error' in page) return page.error;
    const measurements = await measureResponsive((width) => page.inspect(width, { scheme }));
    const rows = responsiveRows(measurements);
    const findings = rows.slice(offset, offset + 10).map(({ key: _key, ...finding }) => finding);
    const kinds = Object.keys(CHECK_KINDS) as (keyof typeof CHECK_KINDS)[];
    const widths = measurements.map((m) => {
      const incomplete = kinds.filter((kind) => !m.checks?.[kind] || m.checks[kind].incomplete);
      return {
        viewport: m.viewport,
        width: m.width,
        error: m.error,
        checks: m.checks,
        ...(!m.error && incomplete.length ? { incompleteChecks: incomplete } : {}),
        findings: m.findings.length,
        unlistedContrast: unlistedContrast(m)
      };
    });
    return {
      pageId: resolved.id,
      scheme,
      complete: widths.every((w) => !w.error && !w.incompleteChecks),
      widths,
      total: rows.length,
      offset,
      findings,
      ...(offset + findings.length < rows.length ? { nextOffset: offset + findings.length } : {})
    };
  });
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
    const result = await responsiveReport(state, { pageId: page, offset: 0, scheme }, ctx);
    ctx.signal.throwIfAborted();
    if (typeof result === 'string') {
      complete = false;
      pages.push({ page, error: result });
      continue;
    }
    const incomplete = result.widths
      .filter((w) => w.error || w.incompleteChecks)
      .map(({ width, error, incompleteChecks }) => ({ width, error, incompleteChecks }));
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
      ...(incomplete.length ? { incomplete } : {})
    });
  }
  return { complete, review: !complete || review, scheme, pages };
}
