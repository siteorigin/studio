/**
 * Measuring in the live preview: inspect_layout and inspect_component.
 */
import type { z } from 'zod';
import type { InspectionLayout } from '@shared/inspection';
import type { ElementRef, ProjectState } from '@shared/types';
import { VIEWPORT_PRESETS } from '@shared/styles';
import { previewedEntry } from '@shared/inspect-target';
import { hasDarkPalette, type PaletteScheme } from '@shared/color-scheme';
import { previewTargetFor } from './context';
import { checkPhoneStyles, type PhoneStyle } from './component-repairs';
import { phoneSuggestions, recordPhoneCheck } from './local-component-repairs';
import {
  digestComponentInspection,
  inspectionSteps,
  MAX_CASES,
  planComponentInspection,
  resolveInspectTarget
} from './component-inspection';
import type { ComponentPreviewResult } from '@shared/component-preview';
import { resolveLayoutTargets, targetRef } from './layout-targets';
import { MAX_RESULT_CHARS, toolError, type ResultOutcome, type ToolOutcome } from './result';
import { scopeForWidth } from '@shared/responsive-scopes';
import type { PREVIEW_LAYOUT_ARGS } from './layout-args';
import type { TOOL_ARGS } from './tool-args';
import type { ToolHost } from './tool-host';

/** The widths inspect_layout measures at, by preset: the toolbar's own (#4730). */
const WIDTHS = VIEWPORT_PRESETS;

/**
 * The palette a layout report was measured in, for the top of its result where it is never cut (#2001), and the
 * report without it. A site with one palette has none.
 */
function measuredScheme(report: object): { scheme: { scheme?: PaletteScheme }; rest: Record<string, unknown> } {
  const { scheme, ...rest } = report as Record<string, unknown>;
  return { scheme: scheme === 'light' || scheme === 'dark' ? { scheme } : {}, rest };
}

/** Why a site with one palette cannot be measured in dark colors. */
const SINGLE_PALETTE = 'This site has a single color palette, so it has no dark colors to measure. Omit scheme.';

/**
 * Measure a page in the live preview at a width, for the model's inspect_layout and the application's own check
 * alike. A preview that is not running, did not load or did not answer is a check that could not run, never a clean
 * result; it names the page and width it was for in its details. `pageId` is an existing page's ID.
 */
export async function measurePage(
  inspect: (pageId: string, width: number) => Promise<unknown>,
  pageId: string,
  viewport: keyof typeof WIDTHS,
  revision: number,
  scheme?: PaletteScheme,
  width: number = WIDTHS[viewport]
): Promise<ToolOutcome> {
  // `scheme`: the palette asked for, which a check that could not run names with its page and width.
  const details = { pageId, viewport, ...(scheme ? { scheme } : {}) };
  try {
    const report = (await inspect(pageId, width)) as { error?: unknown } | null;
    if (!report || typeof report !== 'object' || report.error) {
      // A check the editor could not finish names the palette it was measuring in, when it said.
      const tried = (report as { scheme?: unknown } | null)?.scheme;
      return toolError('VALIDATION_FAILED', `Layout could not be inspected: ${String(report?.error ?? 'no report')}`, {
        details: { ...details, ...(!scheme && (tried === 'light' || tried === 'dark') ? { scheme: tried } : {}) }
      });
    }
    const measured = measuredScheme(report);
    const envelope = { revision, pageId, viewport, width, ...measured.scheme };
    return { ok: true, content: { ...envelope, report: fitInspection(envelope, measured.rest) }, report };
  } catch (e) {
    return toolError('VALIDATION_FAILED', `Layout could not be inspected: ${(e as Error).message}`, { details });
  }
}

/**
 * A layout report cut, when it must be, to fit a tool result with the rest of `envelope`: first the text previews
 * and runtime error details, then what sizes and spaces the repeats of an element asked for, then findings from the
 * longest lists, one at a time. One finding of every kind stays, and the counts (report.checks, report.images) are never
 * cut, so a short list never reads as a clean page; nor is the box of an element asked for, or whether it shows.
 */
export function fitInspection<R>(envelope: Record<string, unknown>, report: R): R {
  const room = MAX_RESULT_CHARS - 200;
  const size = (r: unknown) => JSON.stringify({ ...envelope, report: r }).length;
  if (!report || typeof report !== 'object' || size(report) <= room) return report;
  const r = { ...(report as Record<string, unknown>) };
  const issues: Array<Record<string, unknown>> = Array.isArray(r.issues)
    ? (r.issues as Array<Record<string, unknown>>).map((i) => ({ ...i }))
    : [];
  for (const i of issues) {
    delete i.text;
    delete i.cutText;
    if (i.with && typeof i.with === 'object') {
      const { text: _text, ...rest } = i.with as Record<string, unknown>;
      i.with = rest;
    }
  }
  if (Array.isArray(r.runtimeErrors)) r.runtimeErrors = (r.runtimeErrors as unknown[]).slice(-5).map((e) => String(e).slice(0, 300));
  // The notes on the page's rhythm are few (one of each kind) and kept whole but for the text they quote.
  const notes = Array.isArray(r.rhythm)
    ? (r.rhythm as unknown[]).filter((n): n is Record<string, unknown> => !!n && typeof n === 'object')
    : null;
  if (notes)
    r.rhythm = notes.map(({ text: _text, ...n }) => {
      if (!n.with || typeof n.with !== 'object') return n;
      const { text: _with, ...rest } = n.with as Record<string, unknown>;
      return { ...n, with: rest };
    });
  r.issues = issues;
  // Advice gives way before findings do: the notes keep only what they say before any finding goes.
  if (notes && size(r) > room) r.rhythm = notes.map((n) => ({ kind: n.kind, message: n.message }));
  const spacing = targetLayouts(r);
  // The first place an element shows keeps what spaces it: its repeats, the last first, are mostly laid out alike.
  for (const at of spacing.repeats) if (size(r) > room) spacing.drop(at);
  let omitted = 0;
  while (size(r) > room) {
    const byKind = new Map<string, number>();
    for (const i of issues) byKind.set(String(i.kind), (byKind.get(String(i.kind)) ?? 0) + 1);
    const [kind, n] = [...byKind].sort((a, b) => b[1] - a[1])[0] ?? ['', 0];
    if (n < 2) break;
    issues.splice(issues.map((i) => String(i.kind)).lastIndexOf(kind), 1);
    omitted++;
  }
  if (omitted) r.omittedIssues = omitted;
  // Many elements asked for at once: the ancestors around the last ones go, then all that spaces them, before the
  // result would be cut short.
  for (const at of spacing.firsts) if (size(r) > room) spacing.dropWithin(at);
  for (const at of spacing.firsts) if (size(r) > room) spacing.drop(at);
  // Still too long with one finding of each kind: the notes go, before the whole result would be cut short, saying
  // so when that fits.
  if (notes && size(r) > room) {
    delete r.rhythm;
    r.omittedRhythm = notes.length;
    if (size(r) > room) delete r.omittedRhythm;
  }
  return r as R;
}

type MeasuredTarget = {
  elements?: Array<Record<string, unknown> & { layout?: InspectionLayout }>;
  omittedLayouts?: number;
  omittedWithin?: boolean;
};

/**
 * The layouts in a narrowed report's `targets` (copied into `r`, so the report given stays as it was), in the order they
 * give way: `repeats`, the places after the first an element has one for, and `firsts`, the last element asked for first.
 */
function targetLayouts(r: Record<string, unknown>) {
  const targets: MeasuredTarget[] = Array.isArray(r.targets)
    ? (r.targets as MeasuredTarget[]).map((t) => ({
        ...t,
        ...(Array.isArray(t.elements) ? { elements: t.elements.map((e) => ({ ...e })) } : {})
      }))
    : [];
  if (targets.length) r.targets = targets;
  const held = targets.flatMap((t) => (t.elements ?? []).filter((e) => e.layout).map((e, i) => ({ t, e, i }))).reverse();
  type At = (typeof held)[number];
  return {
    repeats: held.filter((h) => h.i > 0).sort((a, b) => b.i - a.i),
    firsts: held.filter((h) => h.i === 0),
    drop: ({ t, e }: At) => {
      delete e.layout;
      t.omittedLayouts = (t.omittedLayouts ?? 0) + 1;
    },
    dropWithin: ({ t, e }: At) => {
      if (!e.layout?.within) return;
      const { within: _within, ...layout } = e.layout;
      e.layout = layout;
      t.omittedWithin = true;
    }
  };
}

/**
 * A component check cut, when it must be, to fit a tool result whole, so it keeps the fields that say what it is
 * (and the budget reads): first the texts of its findings, then findings from the end, keeping one of every kind.
 */
function fitComponentCheck(content: Record<string, unknown>): Record<string, unknown> {
  const room = MAX_RESULT_CHARS - 200;
  if (JSON.stringify(content).length <= room) return content;
  // Optional layout evidence never displaces a finding or the status of a check.
  const { measuredGridColumns: _sample, ...checks } = content;
  if (JSON.stringify(checks).length <= room || !Array.isArray(checks.findings)) return checks;
  const findings = (checks.findings as Array<Record<string, unknown>>).map(({ text: _t, ...f }) =>
    f.with && typeof f.with === 'object' ? { ...f, with: { ...(f.with as Record<string, unknown>), text: undefined } } : f
  );
  const out = { ...checks, findings };
  let omitted = Number(content.omittedFindings ?? 0);
  while (JSON.stringify(out).length > room) {
    const last = findings.findLastIndex((f, i) => findings.findIndex((g) => g.kind === f.kind) !== i);
    if (last < 0) break;
    findings.splice(last, 1);
    omitted++;
  }
  return omitted ? { ...out, omittedFindings: omitted } : out;
}

/** inspect_layout: a page, or chosen elements of it, measured in the preview. */
export async function inspectLayout(
  a: z.infer<typeof PREVIEW_LAYOUT_ARGS>,
  state: ProjectState,
  host: ToolHost,
  revision: number
): Promise<ToolOutcome | ResultOutcome> {
  const width = typeof a.viewport === 'number' ? a.viewport : WIDTHS[a.viewport];
  const viewport = typeof a.viewport === 'number' ? scopeForWidth(width) : a.viewport;
  // A page, by its ID or address, a published collection entry's page, by its address (#2738), or a collection's
  // index, by its address (#2850): the check of an entry's page or an index is how its collection's shared entry or
  // index layout is measured.
  // An index takes the address of a draft page there (archivePages), so an address names the index the website shows.
  // An entry ID also names a draft in Studio's own preview, even though it has no public address.
  const resolved =
    (host.isolatedLayouts && a.pageId.startsWith('en_') && previewedEntry(state, a.pageId)?.entry.id) ||
    previewTargetFor(state, a.pageId)?.pageId;
  const dual = hasDarkPalette(state.tokens);
  // No page to file it under: the card names the address asked for, in the palette asked for.
  if (!resolved)
    return toolError('INVALID_ARGUMENT', 'Unknown page.', {
      details: { viewport, ...(a.scheme && dual ? { scheme: a.scheme } : {}) }
    });
  // Filed under the palette asked for, so a refusal never stands in for a check of the light one.
  if (a.scheme === 'dark' && !dual)
    return toolError('INVALID_ARGUMENT', SINGLE_PALETTE, { details: { pageId: resolved, viewport, scheme: a.scheme } });
  // Asked for one palette, or the one the preview shows (the editor chooses it, and the report names it). A site
  // with one palette is measured as the preview shows it, never forced to the device's light setting.
  const scheme = a.scheme && dual ? { scheme: a.scheme } : undefined;
  // A narrowed check names the elements it measured, so it is never read as a check of the whole page.
  let targets: ElementRef[] | undefined;
  if (a.refs) {
    const found = resolveLayoutTargets(state, resolved, a.refs);
    if (!found.ok) return toolError('INVALID_ARGUMENT', found.message, { details: { pageId: resolved, viewport } });
    targets = found.targets;
  }
  if (a.computed && !targets)
    return toolError('INVALID_ARGUMENT', 'Pass refs for the elements whose computed styles you want to measure.', {
      details: { pageId: resolved, viewport }
    });
  // Measured from the project as the call read it.
  if (!targets)
    return measurePage(
      (pageId, width) => (scheme ? host.inspectLayout(pageId, width, scheme) : host.inspectLayout(pageId, width)),
      resolved,
      viewport,
      revision,
      scheme?.scheme,
      width
    );
  try {
    const report = (await host.inspectLayout(resolved, width, { targets, ...scheme, ...(a.computed ? { computed: true } : {}) })) as {
      error?: unknown;
      targets?: unknown;
    } | null;
    // One measurement per element asked for, each saying whether it shows and where it rendered.
    // An element the preview could not measure is no answer, never one that does not show.
    const answered = (t: unknown) => {
      const m = t as { visible?: unknown; elements?: unknown } | null;
      return (
        !!m &&
        typeof m === 'object' &&
        typeof m.visible === 'boolean' &&
        Array.isArray(m.elements) &&
        !m.elements.some((e) => !e || typeof e !== 'object' || (e as { measured?: unknown }).measured === false)
      );
    };
    const measured =
      Array.isArray(report?.targets) && report.targets.length === targets.length && report.targets.every(answered)
        ? (report.targets as Array<Record<string, unknown>>)
        : null;
    // A preview that is not running or did not load is a failed check, never a clean result; nor is a narrowed
    // check that did not say what it found for each element.
    if (!report || typeof report !== 'object' || report.error || !measured)
      return toolError(
        'VALIDATION_FAILED',
        `Layout could not be inspected: ${String(report?.error ?? (report ? 'the elements were not measured' : 'no report'))}`,
        { details: { pageId: resolved, viewport, ...scheme } }
      );
    const measuredIn = measuredScheme(report);
    const envelope = {
      revision,
      pageId: resolved,
      viewport,
      width,
      ...measuredIn.scheme,
      scope: 'elements' as const
    };
    const shaped = { ...measuredIn.rest, targets: measured.map((t, i) => ({ ...t, ref: targetRef(a.refs![i]) })) };
    const content = { ...envelope, report: fitInspection(envelope, shaped) };
    // Nothing left to leave out: fewer elements, rather than a report cut off part way.
    if (JSON.stringify(content).length > MAX_RESULT_CHARS - 200)
      return toolError('VALIDATION_FAILED', 'The report is too long for one result. Pass fewer refs.', {
        details: { pageId: resolved, viewport, ...scheme }
      });
    return { ok: true, content };
  } catch (e) {
    return toolError('VALIDATION_FAILED', `Layout could not be inspected: ${(e as Error).message}`, {
      details: { pageId: resolved, viewport, ...scheme }
    });
  }
}

/** inspect_component: a component measured with its variants and content at several widths. */
export async function inspectComponent(
  a: z.infer<(typeof TOOL_ARGS)['inspect_component']>,
  state: ProjectState,
  host: ToolHost
): Promise<ToolOutcome | ResultOutcome> {
  const pinned = host.inspectionDefinition?.();
  const review = host.phoneReview?.();
  if (pinned && (a.definitionId !== pinned || a.componentId !== undefined || a.nodeId !== undefined || a.owner !== undefined))
    return toolError('SCOPE_MISMATCH', `Inspect the open component with definitionId "${pinned}".`);
  const target = resolveInspectTarget(state, a);
  if ('error' in target) return toolError('INVALID_ARGUMENT', target.error);
  const dualPalette = hasDarkPalette(state.tokens);
  if (a.scheme === 'dark' && !dualPalette) return toolError('INVALID_ARGUMENT', SINGLE_PALETTE, { details: { scheme: a.scheme } });
  // A site with one palette is shown as the preview shows it, never forced to the device's light setting.
  if (!dualPalette) delete a.scheme;
  const cases = planComponentInspection(target);
  const offset = a.offset ?? 0;
  // Which check could not run, as a result that did would name it.
  const which = {
    definitionId: target.def.id,
    ...(target.placement ? { placement: target.placement } : {}),
    ...(offset ? { offset } : {}),
    ...(a.scheme ? { scheme: a.scheme } : {})
  };
  // Never one of the sweep's windows: a call past its end leaves a check that measured every case a clean one.
  if (offset >= cases.length)
    return toolError('INVALID_ARGUMENT', `There are ${cases.length} cases to measure; offset ${offset} is past the last.`);
  const failed = (message: string, recoverable?: boolean) =>
    toolError('VALIDATION_FAILED', `The component could not be inspected: ${message}`, { details: which, recoverable });
  // No call in this run can measure it.
  if (!host.inspectComponent) return failed('measuring a component is not available here.', false);
  const window = cases.slice(offset, offset + MAX_CASES);
  const revision = host.revision();
  const local =
    review && review.definitionId === pinned && pinned === target.def.id && !target.placement && !offset && !dualPalette
      ? review
      : undefined;
  // Starting another measurement invalidates its predecessor even when
  // the next frame fails to load. Keep an earlier edit for its receipt.
  if (local) {
    local.measured = undefined;
    if (local.offer?.revision === revision) local.offer = undefined;
  }
  let results: ComponentPreviewResult[];
  try {
    const steps = inspectionSteps(target, window);
    results = await (a.scheme ? host.inspectComponent(steps, a.scheme) : host.inspectComponent(steps));
  } catch (e) {
    return failed((e as Error).message);
  }
  // Measured against a project that changed meanwhile: it says nothing certain about either.
  if (host.revision() !== revision)
    return toolError('STALE_REVISION', 'The project changed while the component was measured. Inspect it again.', {
      details: which,
      revision: host.revision()
    });
  const digest = digestComponentInspection(target, window, Array.isArray(results) ? results : [], {
    offset,
    total: cases.length,
    all: cases
  });
  // Nothing measured is a check that could not run, never a clean component.
  if (!digest.measured)
    return failed(
      String((digest.content.failed as Array<{ error: string }> | undefined)?.[0]?.error ?? 'the preview gave no measurements.')
    );
  const content = fitComponentCheck({ revision, ...digest.content });
  const roomFor = (extra: object) => JSON.stringify({ ...content, ...extra }).length <= MAX_RESULT_CHARS - 200;
  const request = local && host.phoneReview?.() === local && typeof local.request === 'object' ? local.request : undefined;
  const focus =
    typeof a.suggestRepairs === 'string' ? { width: a.suggestRepairs === 'width', color: a.suggestRepairs === 'contrast' } : undefined;
  let tested: PhoneStyle[] | undefined;
  if ((request || (!review && a.suggestRepairs)) && !dualPalette && !content.omittedFindings) {
    const inspect = host.inspectComponent;
    try {
      const checked = await checkPhoneStyles(
        state,
        target.def,
        digest,
        async (trial) => {
          const reports = await inspect(inspectionSteps(target, window), a.scheme, trial);
          return digestComponentInspection(target, window, reports, { offset, total: cases.length, all: cases });
        },
        request ?? focus
      );
      if (checked && (!review || host.phoneReview?.() === local)) {
        const { styles, repair, findings, desktop } = checked;
        const extra = request ? phoneSuggestions(styles, findings, repair.remaining, desktop) : { repair };
        if (roomFor(extra)) {
          Object.assign(content, extra);
          if (request) tested = styles;
        }
      }
    } catch {
      // A failed second measurement never invalidates the original findings.
    }
    if (host.revision() !== revision)
      return toolError('STALE_REVISION', 'The project changed while the repair was checked. Inspect it again.', {
        details: which,
        revision: host.revision()
      });
  }
  if (local && host.phoneReview?.() === local) recordPhoneCheck(local, revision, digest, tested);
  if (!review && a.suggestRepairs && !content.repair && content.findings) {
    const repairUnavailable = dualPalette
      ? 'This design uses two palettes. Check the findings in both before editing.'
      : 'Studio could not verify a phone fix for these findings. Review the design and its placements.';
    if (roomFor({ repairUnavailable })) content.repairUnavailable = repairUnavailable;
  }
  return { ok: true, content };
}
