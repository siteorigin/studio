/** The useful parts of a page for a reader with no image input, on the same snapshot and at the same width as a picture. */
import { z } from 'zod';
import { resolveLayoutTargets } from '@agent/layout-targets';
import { hasDarkPalette } from '@shared/color-scheme';
import { previewPage } from '@shared/inspect-target';
import { VIEWPORT_PRESETS } from '@shared/styles';
import type { ProjectState } from '@shared/types';
import { diffSequence } from '@shared/editorial/diff';
import { renderedTarget } from './drawing';
import { shortOutlineName, type PageOutline } from '../review-outline';
import { originalPage, withPage, withPicturePage } from './preview';
import { OUTLINE_ARGS, outlineProblem, type OutlineView } from './outline-args';
import type { QueryContext } from './queries';

// No DOM lookups per item in a comparison. Two complete, bounded
// sequences of exposed facts go through the same diff as an editorial review.
const MAX_ITEMS = 600;
type Item = PageOutline['items'][number];

function facts({ role, name, level, destination, expanded, disabled, required }: Item) {
  return { role, name, level, destination, expanded, disabled, required };
}

function key(item: Item, sameView: boolean) {
  // Occurrence is a locator, not content. Adding a second Book link
  // must not make the first one appear to have changed.
  // Within the same view, the original occurrence also identifies which
  // of two indistinguishable links the keyboard skipped.
  return JSON.stringify({ ...facts(item), occurrence: sameView ? item.occurrence : undefined });
}

function difference(before: PageOutline, after: PageOutline, offset: number, limit: number, sameView: boolean) {
  if ([before, after].some((p) => p.total > MAX_ITEMS || p.items.length !== p.total))
    return 'Too many items for a complete comparison. Choose one group or page through each outline separately.';
  const keys = (p: PageOutline) => p.items.map((item) => key(item, sameView));
  const steps = diffSequence(keys(before), keys(after), 2 * MAX_ITEMS);
  if (!steps) return 'The outlines differ too much to compare. Choose one group.';
  const changes = steps.filter((s) => s.op !== 'same');
  const added = changes.filter((s) => s.op === 'add').length;
  const page = changes.slice(offset, offset + limit).map((s) => {
    const add = s.op === 'add';
    const index = add ? s.b : s.a;
    const item = (add ? after : before).items[index];
    const name = shortOutlineName(item.name);
    return {
      op: add ? 'added' : 'removed',
      offset: index,
      ...facts(item),
      name,
      ...(item.name !== name ? { clipped: true } : {}),
      occurrence: item.occurrence,
      controlAtRest: item.controlAtRest
    };
  });
  const next = offset + page.length;
  return { added, removed: changes.length - added, changes: page, ...(next < changes.length ? { nextOffset: next } : {}) };
}

function at({ viewport, openDisclosure, control }: OutlineView) {
  return { width: typeof viewport === 'number' ? viewport : VIEWPORT_PRESETS[viewport], openDisclosure, control };
}

async function read(state: ProjectState, input: z.infer<typeof OUTLINE_ARGS>, ctx: QueryContext) {
  const page = previewPage(state, input.pageId);
  if (!page) return 'Unknown page, entry or archive. Use a page ID, an entry ID or a public route.';
  if (input.scheme === 'dark' && !hasDarkPalette(state.tokens)) return 'This site has one palette. Omit scheme.';
  const scheme = input.scheme ?? (hasDarkPalette(state.tokens) ? (ctx.studio.previewScheme() ?? 'light') : undefined);
  const { group, offset, limit, compare, order } = input;
  const current = at(input);
  const problem = outlineProblem(input, !!ctx.proposalBase);
  if (problem) return problem;
  const base = compare === 'saved' ? ctx.proposalBase : undefined;
  if (base && !originalPage(base.state, page)) return 'This page did not exist in the starting revision.';
  const inspect = (url: string, { width, openDisclosure, control }: ReturnType<typeof at>) =>
    ctx.studio.outline(
      url,
      width,
      ctx.signal,
      {
        group,
        openDisclosure,
        control,
        order,
        ...(compare === 'reading' ? { compareReading: true } : {}),
        ...(compare ? { offset: 0, limit: MAX_ITEMS, orderOnly: true } : { offset, limit })
      },
      scheme
    );
  const notChecked = [order === 'tab' ? 'page keyboard handlers' : 'keyboard order', 'interactions', 'embedded documents'];
  const info = { page, ...current, scheme, group, offset, order };
  return withPicturePage(ctx, state, page.id, async (visit) => {
    if ('error' in visit) return visit.error;
    const result = await inspect(visit.url, current);
    if (!result.ok) return result.detail;
    if (compare) {
      ctx.signal.throwIfAborted();
      const previous =
        compare === 'saved' || compare === 'reading'
          ? current
          : compare === 'rest'
            ? { width: current.width, openDisclosure: current.control ? current.openDisclosure : undefined, control: undefined }
            : at(compare);
      const beforeOrder = compare === 'reading' ? 'reading' : order;
      let before: PageOutline;
      if (compare === 'reading') {
        if (!result.outline.reading) return 'The reading order was unavailable for this Tab check.';
        before = result.outline.reading;
      } else {
        const earlier = base
          ? await withPage(ctx, base.state, page.id, async (mounted) =>
              'error' in mounted ? mounted.error : inspect(mounted.url, previous)
            )
          : await inspect(visit.url, previous);
        if (typeof earlier === 'string') return earlier;
        if (!earlier.ok) return earlier.detail;
        before = earlier.outline;
      }
      const diff = difference(before, result.outline, offset, limit, compare === 'reading');
      if (typeof diff === 'string') return diff;
      return {
        ...info,
        ...(base ? { comparedWithRevision: base.revision } : {}),
        before: { ...previous, order: beforeOrder, total: before.total },
        total: result.outline.total,
        ...diff,
        notChecked: [...notChecked, 'layout and appearance', 'private parts of link addresses']
      };
    }
    const { items, ...counts } = result.outline;
    const mapped = items.map(({ desc, ...entry }) => {
      const found = desc && renderedTarget(state, desc);
      if (!found || !resolveLayoutTargets(state, page.id, [found.target]).ok) return entry;
      return found.match ? { ...entry, container: found.target } : { ...entry, target: found.target };
    });
    return { ...info, ...counts, items: mapped, notChecked };
  });
}

export const outline = {
  id: 'inspect_outline',
  title: 'Inspect page reading order or native Tab stops',
  summary:
    'Get headings, landmarks, links, controls and images with accessible names. Check keyboard order, photo crops or differences across widths, control states or a proposal.',
  detail:
    'Names and roles come from Chromium. Counts cover the full sequence, total covers the chosen group. With order tab, site scripts pause before Tab. Omit control. Check embedded pages, initial focus and longer lists separately. Occurrences always follow reading order. When controlAtRest is present, use that name and occurrence for pictures. Null means no original name. Continue with nextOffset. Give studio_look the same page and width with an item’s area for a crop. A target is exact. A container is the surrounding element. For images, picture.sourcePixels gives the decoded dimensions when available. naturalWidth and naturalHeight are density-adjusted CSS pixels. For loaded images with cover fit and percentage focus, picture.sourceCropPercent measures the rectangle from the top left of the decoded image before masks and ancestor clipping. Internal links show paths without queries, external links show origins. With compare, offset counts changes. A move or rename is a removal and an addition. Each change’s offset locates it in that side’s sequence. Rest keeps a menu open when comparing a control inside. A disabled button or an unselected radio may be skipped by design. Check site handlers separately.',
  area: 'check',
  keywords: [
    'accessibility',
    'a11y',
    'headings',
    'reading',
    'tab',
    'tabindex',
    'keyboard',
    'reachable',
    'compare',
    'differences',
    'aria',
    'alternative',
    'alt',
    'image',
    'crop',
    'cropped',
    'cropping',
    'framing',
    'intrinsic',
    'unlabeled',
    'missing',
    'names',
    'labels',
    'navigation',
    'controls',
    'buttons',
    'links',
    'forms',
    'disclosures',
    'menu',
    'faq',
    'expanded',
    'hover',
    'focus-visible',
    'focus'
  ],
  related: ['inspect_layout', 'studio_look', 'inspect_element'],
  schema: OUTLINE_ARGS,
  read
} as const;
