/** One isolated render per snapshot. Every width and measurement uses those same files until the call ends. */
import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { measurePage } from '@agent/inspection-tools';
import type { InspectLayoutOptions } from '@shared/api';
import { encodeItemId } from '@shared/model';
import { previewPage, type PreviewPage } from '@shared/inspect-target';
import { scopeForWidth } from '@shared/responsive-scopes';
import { VIEWPORT_PRESETS } from '@shared/styles';
import type { ProjectState } from '@shared/types';
import { CaptureQueue } from '../capture-queue';
import { captureAnchor, controlCrop, hasCaptureRegion, type Box, type CaptureTarget } from '../capture-area';
import { sameFrame, type ReviewShot } from '../review-shot';
import type { LayoutOptions } from '../layout-inspection';
import type { Legend } from './drawing';
import type { Reply } from './gateway';
import { comparePictures, pagePicture, type Look } from './picture';
import { reviewDetails } from './review-details';
import type { ReviewView } from '../review-changes';
import { pictureTarget } from './picture-target';
import { layoutSummary } from './reports';
import type { CallContext, Proposal } from './work';

type Page = { error: string } | { url: string; inspect(width: number, options?: LayoutOptions): Promise<unknown> };

export async function readyPreview({ studio, signal, opening, keepPreview }: CallContext): Promise<{ url: string } | { error: string }> {
  // A fast client can finish editing a new site before the preview server has a URL.
  // Wait only while startup is in progress. Never follow a different project opening.
  signal.throwIfAborted();
  if (!opening || studio.opening() !== opening) throw new Error('The project closed. Read studio_context again.');
  keepPreview();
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
          : runtime.state === 'idle'
            ? 'The preview is stopped. Open the project in Studio and try again.'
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

// A picture can involve two mounted pages, several widths and multiple
// passes through Chromium. Admit the whole comparison before mounting
// either side. The shared camera separately prioritizes author reviews.
const pictures = new CaptureQueue();
export function withPicturePage<T>(ctx: CallContext, state: ProjectState, pageId: string, use: (page: Page) => Promise<T>) {
  return pictures.run('agent', ctx.signal, () => withPage(ctx, state, pageId, use));
}

export function inspectProposal(ctx: CallContext, p: Proposal, pageId: string, width: number, options?: InspectLayoutOptions) {
  return withPage(ctx, p.state, pageId, async (page) => ('error' in page ? page : page.inspect(width, options)));
}

/** A reused address is not evidence of an earlier version of this page. */
export function originalPage(state: ProjectState, target: PreviewPage) {
  const saved = previewPage(state, target.id);
  return saved &&
    saved.kind === target.kind &&
    (target.kind === 'page' || (saved.kind !== 'page' && saved.collectionId === target.collectionId))
    ? saved
    : undefined;
}

function disclosureFor(a: Look, element?: CaptureTarget) {
  if (a.openDisclosure !== true) return a.openDisclosure;
  if (!element || !a.target?.itemId) throw new Error('Opening an item needs a resolved list target.');
  const { ctx, node, items } = 'members' in element ? element.members[0] : element;
  const part = a.target.partId;
  return { item: { ctx, node, items, partItem: encodeItemId(a.target.itemId), ...(part && { part }) } };
}

export async function renderViews(
  ctx: CallContext,
  p: Proposal,
  target: PreviewPage,
  a: Look & { review?: true },
  element?: CaptureTarget
) {
  const pageId = target.id;
  const scheme = a.scheme;
  const images: NonNullable<Reply['images']> = [];
  const reviews: ReviewView[] = [];
  let compared = 0;
  const views: Array<Record<string, unknown>> = [];
  const widths = [...new Set(a.widths ?? [VIEWPORT_PRESETS.desktop, VIEWPORT_PRESETS.phone])];
  const legend: Legend = [];
  const kind = a.view ?? 'page';
  const shoot = async (
    url: string,
    width: number,
    desc?: CaptureTarget,
    mode: 'shown' | 'rest' | 'pair' = 'shown',
    anchor?: Box,
    comparedHeight?: number
  ) => {
    ctx.signal.throwIfAborted();
    const rest = mode === 'rest';
    const shot = await ctx.studio.shoot(url, width, ctx.signal, scheme, {
      target: desc,
      // Compare one thing at a time. To compare a link inside an open
      // menu, keep that same menu open in the resting picture.
      openDisclosure: rest && !a.control ? undefined : disclosureFor(a, desc),
      control: rest ? undefined : a.control,
      withRest: mode === 'pair',
      view: kind,
      // At rest the styled link may move or the answer may be hidden.
      // Use the same coordinates in Chromium and in the returned image.
      area: anchor && typeof a.area === 'string' ? controlCrop(anchor, a.padding) : a.area,
      restAnchor: anchor,
      padding: a.padding,
      from: a.from,
      height: a.height,
      // A caller may ask for the same region by target first, then by
      // coordinates with comparison off. Sample both on the same grid.
      preferPageRaster: !!a.compare || hasCaptureRegion(a),
      comparedHeight
    });
    ctx.signal.throwIfAborted();
    return shot;
  };
  const add = (label: string, width: number, shown: Awaited<ReturnType<typeof pagePicture>>) => {
    if (!shown.comparison) return { unavailable: shown.unavailable };
    if (!shown.image) return shown.details;
    images.push({ label: `${label}, ${target.title}, ${width} px wide${kind === 'page' ? '' : ', ' + kind}`, image: shown.image });
    return { ...shown.details, image: images.length };
  };
  const rest = a.baseline === 'rest';
  const base = rest ? p.state : p.base;
  const original = a.compare ? pictureTarget(base, pageId, a.target) : undefined;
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
      let tallest = 0;
      const current = () => shoot(page.url, width, element, 'shown', undefined, tallest);
      let first = await shoot(page.url, width, element, rest && a.control && kind !== 'wireframe' ? 'pair' : 'shown');
      const paired = first.ok ? first.atRest : undefined;
      const anchor = rest && first.ok ? captureAnchor(a, first) : undefined;
      let previous: (() => Promise<ReviewShot>) | undefined;
      let second: ReviewShot | undefined;
      if (first.ok && before) {
        if ('error' in before) view.compared = { unavailable: before.error };
        else if (typeof original === 'string') view.compared = { unavailable: original };
        else if (original && 'list' in original && element && 'list' in element && original.list !== element.list)
          view.compared = { unavailable: 'This item belonged to a different list.' };
        else {
          // With separate documents we only learn the second height after
          // the first shot. Retry a short first side if the second was too
          // tall for the same raster. Keep that choice on confirmation.
          tallest = first.height;
          previous = () => shoot(before.url, width, original, rest ? 'rest' : 'shown', anchor, tallest);
          second = paired ?? (await previous());
          if (second.ok) {
            tallest = Math.max(tallest, second.height);
            if (!paired && !first.clip && second.clip) {
              const aligned = await current();
              if (!aligned.ok) second = aligned;
              else if (!aligned.clip || !sameFrame(first, aligned))
                second = { ok: false, reason: 'failed', detail: 'The page moved while comparing pictures.' };
              else first = aligned;
            }
          }
        }
      }
      let shown = await pagePicture(first, width, a, p.state, pageId, legend);
      let comparison: Awaited<ReturnType<typeof comparePictures>> | undefined;
      if (shown.comparison && previous && second) {
        const proposedLabels = legend.length;
        const was = await pagePicture(second, width, a, base, pageId, legend, anchor);
        if (!was.comparison) view.compared = { unavailable: was.unavailable };
        else {
          const areas: Box[] | undefined = a.review ? [] : undefined;
          comparison = await comparePictures(
            shown,
            was,
            paired
              ? 'verified'
              : {
                  proposed: async () => pagePicture(await current(), width, a, p.state, pageId, legend.slice(0, startLabels)),
                  saved: async () => pagePicture(await previous(), width, a, base, pageId, legend.slice(0, proposedLabels), anchor)
                },
            a.compare,
            areas
          );
          if (areas && comparison.shown) {
            if (comparison.difference && !areas.length) throw new Error('Could not locate the changes for review.');
            reviews.push(await reviewDetails(width, comparison.was, comparison.shown, areas, ctx.signal));
          }
          if (comparison.shown) shown = comparison.shown;
          if (!comparison.difference) legend.length = proposedLabels;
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
              before: add(rest ? 'At rest' : 'Before', width, comparison.was)
            }
          : 'identical';
      }
      if (a.measure !== false && !a.openDisclosure && !a.control) {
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
  const newPage = a.compare && !rest && !originalPage(p.base, target);
  await withPicturePage(ctx, p.state, pageId, (page) => {
    if (!a.compare || 'error' in page) return capture(page);
    if (rest) return capture(page, page);
    if (newPage) return capture(page, { error: 'The page is new.' });
    return withPage(ctx, p.base, pageId, (before) => capture(page, before));
  });
  // With pictures requested, a new page has just its first image.
  // A changes-only result always needs both sides at every width.
  const both = a.compare && !(newPage && a.compare === true);
  return { images, views, legend, reviews, ok: both ? compared === widths.length : images.length > 0 };
}
