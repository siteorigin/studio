/** One isolated render per snapshot. Every width and measurement uses those same files until the call ends. */
import { randomUUID } from 'node:crypto';
import { resolveLayoutTargets } from '@agent/layout-targets';
import { measurePage } from '@agent/inspection-tools';
import type { ToolOutcome } from '@agent/result';
import type { InspectLayoutOptions } from '@shared/api';
import { hasDarkPalette } from '@shared/color-scheme';
import { previewPage, type PreviewPage } from '@shared/inspect-target';
import type { InspectionDesc } from '@shared/inspection';
import { descOf } from '@shared/model';
import { scopeForWidth } from '@shared/responsive-scopes';
import { VIEWPORT_PRESETS } from '@shared/styles';
import type { ProjectState } from '@shared/types';
import type { Legend } from './drawing';
import type { Reply } from './gateway';
import { comparePictures, pagePicture, type Look } from './picture';
import type { CallContext, Proposal } from './work';

type Page = { error: string } | { url: string; inspect(width: number, options?: InspectLayoutOptions): Promise<unknown> };

async function withPage<T>(
  { studio, signal, opening }: CallContext,
  state: ProjectState,
  pageId: string,
  use: (page: Page) => Promise<T>
): Promise<T> {
  const preview = studio.previewUrl();
  if (!preview) {
    const runtime = studio.runtime();
    return use({
      error:
        runtime.state === 'error' || runtime.state === 'unavailable'
          ? `The preview isn’t running: ${runtime.message}`
          : 'The preview is still starting. Try again in a moment.'
    });
  }
  signal.throwIfAborted();
  if (!opening || studio.opening() !== opening) throw new Error('The project closed. Read studio_context again.');
  const made = await studio.preparePage(state, pageId, opening);
  if (!made.ok) return use({ error: made.message });
  try {
    const url = preview + made.path;
    const current = () => opening === studio.opening() && preview === studio.previewUrl();
    return await use({
      get url() {
        signal.throwIfAborted();
        if (!current()) throw new Error('The preview changed. Read studio_context again.');
        return url;
      },
      inspect: (width, options) =>
        studio.inspectPage({ requestId: randomUUID(), pageId, width, ...options }, signal, {
          state: () => state,
          pageUrl: () => (current() ? url : null)
        })
    });
  } finally {
    await studio.releasePage(made.key).catch(() => undefined);
  }
}

export function inspectProposal(ctx: CallContext, p: Proposal, pageId: string, width: number, options?: InspectLayoutOptions) {
  return withPage(ctx, p.state, pageId, async (page) => ('error' in page ? page : page.inspect(width, options)));
}

export function pictureTarget(state: ProjectState, pageId: string, target: Look['target']): InspectionDesc | string | undefined {
  if (!target) return;
  const resolved = resolveLayoutTargets(state, pageId, [
    { ...target, owner: target.owner ?? { kind: 'page', id: target.pageId ?? pageId } }
  ]);
  if (!resolved.ok) return resolved.message.replace('refs[0]', 'target');
  return descOf(state, resolved.targets[0]);
}

// A long inspection must not displace the pictures' coordinates, labels or the results at other widths.
// Keep counts even when only the dedicated inspection has room for individual findings.
function measurement(result: ToolOutcome, width: number, budget: number) {
  const { revision: _revision, ...measured } = result.content;
  if (JSON.stringify(measured).length <= budget) return { ...measured, width };
  if (!('report' in measured)) return { width, error: 'Measurement unavailable. Try inspect_layout at this width.' };
  const { report, ...where } = measured;
  if (!report || typeof report !== 'object') return { width, error: 'Measurement unavailable. Try inspect_layout at this width.' };
  const r = report as Record<string, unknown>;
  const count = (items: unknown) => (Array.isArray(items) ? items.length : undefined);
  const images = r.images as Record<string, unknown> | undefined;
  return {
    ...where,
    width,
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

export async function renderViews(ctx: CallContext, p: Proposal, target: PreviewPage, a: Look, element?: InspectionDesc) {
  const pageId = target.id;
  // Pin the preference for both snapshots and every width, even if the author switches palettes during the call.
  const scheme = a.scheme ?? (hasDarkPalette(p.state.tokens) ? (ctx.studio.previewScheme() ?? 'light') : undefined);
  const images: NonNullable<Reply['images']> = [];
  const views: Array<Record<string, unknown>> = [];
  const widths = [...new Set(a.widths ?? [VIEWPORT_PRESETS.desktop, VIEWPORT_PRESETS.phone])];
  const legend: Legend = [];
  const kind = a.view ?? 'page';
  const picture = async (url: string, width: number, state: ProjectState, desc?: InspectionDesc) => {
    ctx.signal.throwIfAborted();
    const shot = await ctx.studio.shoot(url, width, ctx.signal, scheme, {
      target: desc,
      view: kind,
      area: a.area,
      padding: a.padding,
      from: a.from,
      height: a.height,
      compare: a.compare
    });
    ctx.signal.throwIfAborted();
    return pagePicture(shot, width, a, state, pageId, legend);
  };
  const add = (label: string, width: number, shown: Awaited<ReturnType<typeof picture>>) => {
    if (!shown.image) return { unavailable: shown.unavailable };
    images.push({ label: `${label}, ${target.title}, ${width} px wide${kind === 'page' ? '' : ', ' + kind}`, image: shown.image });
    return { ...shown.details, image: images.length };
  };
  const original = a.compare ? pictureTarget(p.base, pageId, a.target) : undefined;
  const capture = async (page: Page, before?: Page) => {
    for (const width of widths) {
      ctx.signal.throwIfAborted();
      const viewport = scopeForWidth(width);
      const view: Record<string, unknown> = { width, viewport, ...(scheme ? { scheme } : {}) };
      views.push(view);
      if ('error' in page) {
        view.picture = { unavailable: page.error };
        continue;
      }
      const shown = await picture(page.url, width, p.state, element);
      view.picture = add(a.proposal ? 'Proposed' : 'Saved', width, shown);
      if (shown.image && before) {
        if ('error' in before) view.compared = { unavailable: before.error };
        else if (typeof original === 'string') view.compared = { unavailable: original };
        else {
          const proposedLabels = legend.length;
          const was = await picture(before.url, width, p.base, original);
          if (!was.image) view.compared = { unavailable: was.unavailable };
          else {
            const difference = await comparePictures(was.comparison, shown.comparison);
            if (!difference) {
              legend.length = proposedLabels;
              view.compared = 'identical';
            } else
              view.compared = {
                ...difference,
                heightBefore: was.details.pageHeight,
                heightNow: shown.details.pageHeight,
                before: add('Before', width, was)
              };
          }
        }
      }
      if (a.measure !== false) {
        ctx.signal.throwIfAborted();
        // Keep the actual width, even between presets. The temporary route and mount's copy aren't findings.
        const result = await measurePage(
          async () => {
            const report = await page.inspect(width, { scheme });
            if (!report || typeof report !== 'object') return report;
            const { preview: _preview, path: _path, ...findings } = report as Record<string, unknown>;
            return findings;
          },
          pageId,
          viewport,
          p.revision,
          scheme,
          width
        );
        view.measured = measurement(result, width, Math.floor(10000 / widths.length));
      }
    }
  };
  await withPage(ctx, p.state, pageId, (page) => {
    if (!a.compare || 'error' in page) return capture(page);
    const saved = previewPage(p.base, pageId);
    if (
      !saved ||
      saved.kind !== target.kind ||
      (target.kind !== 'page' && (saved.kind === 'page' || saved.collectionId !== target.collectionId))
    )
      return capture(page, { error: 'The page is new.' });
    return withPage(ctx, p.base, pageId, (before) => capture(page, before));
  });
  return { images, views, legend };
}
