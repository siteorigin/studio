/** One isolated render per snapshot. Every width and measurement uses those same files until the call ends. */
import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { resolveLayoutTargets } from '@agent/layout-targets';
import { measurePage } from '@agent/inspection-tools';
import type { InspectLayoutOptions } from '@shared/api';
import { codeTextField, codeTextValue } from '@shared/code-text';
import { hasDarkPalette } from '@shared/color-scheme';
import { previewPage, type PreviewPage } from '@shared/inspect-target';
import { placementItems, repeatedPartList } from '@shared/item-styles';
import { descOf, resolveRef } from '@shared/model';
import { scopeForWidth } from '@shared/responsive-scopes';
import { VIEWPORT_PRESETS } from '@shared/styles';
import type { ProjectState } from '@shared/types';
import type { CaptureTarget } from '../capture-area';
import type { Legend } from './drawing';
import type { Reply } from './gateway';
import { comparePictures, pagePicture, type Look } from './picture';
import { layoutSummary } from './reports';
import type { CallContext, Proposal } from './work';

type Page = { error: string } | { url: string; inspect(width: number, options?: InspectLayoutOptions): Promise<unknown> };

export async function readyPreview({ studio, signal, opening }: CallContext): Promise<{ url: string } | { error: string }> {
  // A fast client can finish editing a new site before the preview server has a URL.
  // Wait only while startup is in progress. Never follow a different project opening.
  let preview = studio.previewUrl();
  for (let attempts = 0; !preview && attempts < 80; attempts++) {
    if (!opening || studio.opening() !== opening) throw new Error('The project closed. Read studio_context again.');
    const { state } = studio.runtime();
    if (state !== 'starting' && state !== 'preparing') break;
    await delay(100, undefined, { signal });
    preview = studio.previewUrl();
  }
  if (!preview) {
    const runtime = studio.runtime();
    return {
      error:
        runtime.state === 'error' || runtime.state === 'unavailable'
          ? `The preview isn’t running: ${runtime.message}`
          : 'The preview is still starting. Try again in a moment.'
    };
  }
  signal.throwIfAborted();
  if (!opening || studio.opening() !== opening) throw new Error('The project closed. Read studio_context again.');
  return { url: preview };
}

export async function withPage<T>(ctx: CallContext, state: ProjectState, pageId: string, use: (page: Page) => Promise<T>): Promise<T> {
  const { studio, signal, opening } = ctx;
  const ready = await readyPreview(ctx);
  if ('error' in ready) return use(ready);
  const preview = ready.url;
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

export function pictureTarget(state: ProjectState, pageId: string, target: Look['target']): CaptureTarget | string | undefined {
  if (!target) return;
  const owner = target.owner ?? { kind: 'page' as const, id: target.pageId ?? pageId };
  const { nodeId, itemId, partId } = target;
  const resolved = resolveLayoutTargets(state, pageId, [{ owner, nodeId, partId, itemId: partId ? itemId : undefined }]);
  if (!resolved.ok) return resolved.message.replace('refs[0]', 'target');
  const placement = resolved.targets[0];
  const desc = descOf(state, placement);
  if (!itemId || partId) return desc;

  // An edit_list target names a row even when its component exposes only
  // text markers (a timetable), or several independent parts (a gallery).
  // Never infer the rendered order from the list index.
  const { node } = resolveRef(state, placement);
  const unavailable = 'Choose one local list item with inspect_element, or give the repeated partId and itemId.';
  if (node?.kind !== 'instance') return unavailable;
  const def = state.components[node.definitionId];
  if (!def) return unavailable;
  const lists = Object.keys(def.properties).filter((key) => {
    const prop = def.properties[key];
    return (
      prop.type === 'list' &&
      !prop.feed &&
      !Object.hasOwn(node.listSources ?? {}, key) &&
      placementItems(def, node, key).some((i) => i.id === itemId)
    );
  });
  if (lists.length !== 1) return unavailable;
  const list = lists[0];
  const prop = def.properties[list];
  if (prop.type !== 'list') return unavailable;
  const parts = Object.keys(def.parts).filter((key) => repeatedPartList(def, key) === list);
  const found = resolveLayoutTargets(
    state,
    pageId,
    parts.map((partId) => ({ owner, nodeId, partId, itemId }))
  );
  if (!found.ok) return unavailable;
  const members = found.targets.map((t) => descOf(state, t));
  if (def.kind === 'code')
    for (const field of Object.keys(prop.fields)) {
      if ('problem' in codeTextField(def.properties, { prop: list, field })) continue;
      members.push({ ...desc, bind: codeTextValue(list + '.' + field, itemId) });
    }
  if (!members.length) return 'This component has no marked parts or text for that item. Choose an area or the section.';
  return { list, members };
}

export async function renderViews(ctx: CallContext, p: Proposal, target: PreviewPage, a: Look, element?: CaptureTarget) {
  const pageId = target.id;
  // Pin the preference for both snapshots and every width, even if the author switches palettes during the call.
  const scheme = a.scheme ?? (hasDarkPalette(p.state.tokens) ? (ctx.studio.previewScheme() ?? 'light') : undefined);
  const images: NonNullable<Reply['images']> = [];
  let compared = 0;
  const views: Array<Record<string, unknown>> = [];
  const widths = [...new Set(a.widths ?? [VIEWPORT_PRESETS.desktop, VIEWPORT_PRESETS.phone])];
  const legend: Legend = [];
  const kind = a.view ?? 'page';
  const picture = async (url: string, width: number, state: ProjectState, desc?: CaptureTarget, labels = legend) => {
    ctx.signal.throwIfAborted();
    const shot = await ctx.studio.shoot(url, width, ctx.signal, scheme, {
      target: desc,
      openDisclosure: a.openDisclosure,
      view: kind,
      area: a.area,
      padding: a.padding,
      from: a.from,
      height: a.height,
      compare: !!a.compare
    });
    ctx.signal.throwIfAborted();
    return pagePicture(shot, width, a, state, pageId, labels);
  };
  const add = (label: string, width: number, shown: Awaited<ReturnType<typeof picture>>) => {
    if (!shown.comparison) return { unavailable: shown.unavailable };
    if (!shown.image) return shown.details;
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
      const startLabels = legend.length;
      let shown = await picture(page.url, width, p.state, element);
      let comparison: Awaited<ReturnType<typeof comparePictures>> | undefined;
      if (shown.comparison && before) {
        if ('error' in before) view.compared = { unavailable: before.error };
        else if (typeof original === 'string') view.compared = { unavailable: original };
        else if (original && 'list' in original && element && 'list' in element && original.list !== element.list)
          view.compared = { unavailable: 'This item belonged to a different list.' };
        else {
          const proposedLabels = legend.length;
          const was = await picture(before.url, width, p.base, original);
          if (!was.comparison) view.compared = { unavailable: was.unavailable };
          else {
            comparison = await comparePictures(
              shown,
              was,
              () => picture(page.url, width, p.state, element, legend.slice(0, startLabels)),
              () => picture(before.url, width, p.base, original, legend.slice(0, proposedLabels))
            );
            if (comparison.shown) shown = comparison.shown;
            if (!comparison.difference) legend.length = proposedLabels;
          }
        }
      }
      view.picture = add(a.proposal ? 'Proposed' : 'Saved', width, shown);
      if (comparison?.unavailable) view.compared = { unavailable: comparison.unavailable };
      else if (comparison?.shown) {
        compared++;
        view.compared = comparison.difference
          ? {
              ...comparison.difference,
              heightBefore: comparison.was.details.pageHeight,
              heightNow: comparison.shown.details.pageHeight,
              before: add('Before', width, comparison.was)
            }
          : 'identical';
      }
      if (a.measure !== false && !a.openDisclosure) {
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
        const { revision: _revision, ...found } = result.content;
        view.measured = layoutSummary({ ...found, width }, Math.floor(10000 / widths.length));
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
  return { images, views, legend, ok: a.compare === 'summary' ? compared === widths.length : images.length > 0 };
}
