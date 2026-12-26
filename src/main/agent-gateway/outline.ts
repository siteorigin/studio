/** The useful parts of a page for a reader with no image input, on the same snapshot and at the same width as a picture. */
import { z } from 'zod';
import { resolveLayoutTargets } from '@agent/layout-targets';
import { PREVIEW_LAYOUT_ARGS } from '@agent/tool-args';
import { hasDarkPalette } from '@shared/color-scheme';
import { previewPage } from '@shared/inspect-target';
import { VIEWPORT_PRESETS } from '@shared/styles';
import type { ProjectState } from '@shared/types';
import { diffSequence } from '@shared/editorial/diff';
import { renderedTarget } from './drawing';
import { shortOutlineName, type PageOutline } from '../review-outline';
import { originalPage, withPage } from './preview';
import { CONTROL_STYLE, OPEN_DISCLOSURE } from './surface';
import type { QueryContext } from './queries';

const view = z.strictObject({ viewport: PREVIEW_LAYOUT_ARGS.shape.viewport, openDisclosure: OPEN_DISCLOSURE, control: CONTROL_STYLE });

const schema = z.strictObject({
  scheme: PREVIEW_LAYOUT_ARGS.shape.scheme,
  pageId: z.string().min(1).describe('Page ID, entry ID or route, including a paginated archive.'),
  ...view.shape,
  compare: z
    .union([z.enum(['rest', 'saved']), view])
    .optional()
    .describe(
      'Return reading order differences only. Compare against rest, the proposal’s starting revision (saved), or an explicit baseline view of this snapshot.'
    ),
  group: z
    .enum(['headings', 'links', 'controls', 'landmarks', 'images'])
    .optional()
    .describe('Choose images for intrinsic sizes, object fit and the visible source rectangle of cover photos.'),
  offset: z.number().int().nonnegative().default(0),
  limit: z.number().int().min(1).max(30).default(20)
});

// No DOM lookups per item in a comparison. Two complete, bounded
// sequences of exposed facts go through the same diff as an editorial review.
const MAX_ITEMS = 600;
type Item = PageOutline['items'][number];

function facts({ role, name, level, destination, expanded, disabled, required }: Item) {
  return { role, name, level, destination, expanded, disabled, required };
}

function key(item: Item) {
  // Occurrence is a locator, not content. Adding a second Book link
  // must not make the first one appear to have changed.
  return JSON.stringify(facts(item));
}

function difference(before: PageOutline, after: PageOutline, offset: number, limit: number) {
  if ([before, after].some((p) => p.total > MAX_ITEMS || p.items.length !== p.total))
    return 'Too many items for a complete comparison. Choose one group or page through each outline separately.';
  const steps = diffSequence(before.items.map(key), after.items.map(key), 2 * MAX_ITEMS);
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
      occurrence: item.occurrence
    };
  });
  const next = offset + page.length;
  return { added, removed: changes.length - added, changes: page, ...(next < changes.length ? { nextOffset: next } : {}) };
}

function at({ viewport, openDisclosure, control }: z.infer<typeof view>) {
  return { width: typeof viewport === 'number' ? viewport : VIEWPORT_PRESETS[viewport], openDisclosure, control };
}

async function read(state: ProjectState, input: z.infer<typeof schema>, ctx: QueryContext) {
  const page = previewPage(state, input.pageId);
  if (!page) return 'Unknown page, entry or archive. Use a page ID, an entry ID or a public route.';
  if (input.scheme === 'dark' && !hasDarkPalette(state.tokens)) return 'This site has one palette. Omit scheme.';
  const scheme = input.scheme ?? (hasDarkPalette(state.tokens) ? (ctx.studio.previewScheme() ?? 'light') : undefined);
  const { group, offset, limit, compare } = input;
  const current = at(input);
  if (compare === 'rest' && !current.control && !current.openDisclosure)
    return 'Give control or openDisclosure to compare against the page at rest.';
  const base = compare === 'saved' ? ctx.proposalBase : undefined;
  if (compare === 'saved' && !base) return 'Give a proposal to compare it with its starting revision.';
  if (base && !originalPage(base.state, page)) return 'This page did not exist in the starting revision.';
  const inspect = (url: string, { width, openDisclosure, control }: ReturnType<typeof at>) =>
    ctx.studio.outline(
      url,
      width,
      ctx.signal,
      { group, openDisclosure, control, ...(compare ? { offset: 0, limit: MAX_ITEMS, orderOnly: true } : { offset, limit }) },
      scheme
    );
  const notChecked = ['keyboard order', 'interactions', 'embedded documents'];
  const info = { page, ...current, scheme, group, offset };
  return withPage(ctx, state, page.id, async (visit) => {
    if ('error' in visit) return visit.error;
    const result = await inspect(visit.url, current);
    if (!result.ok) return result.detail;
    if (compare) {
      ctx.signal.throwIfAborted();
      const previous =
        compare === 'saved'
          ? current
          : compare === 'rest'
            ? { width: current.width, openDisclosure: current.control ? current.openDisclosure : undefined, control: undefined }
            : at(compare);
      const earlier = base
        ? await withPage(ctx, base.state, page.id, async (mounted) => ('error' in mounted ? mounted.error : inspect(mounted.url, previous)))
        : await inspect(visit.url, previous);
      if (typeof earlier === 'string') return earlier;
      if (!earlier.ok) return earlier.detail;
      const diff = difference(earlier.outline, result.outline, offset, limit);
      if (typeof diff === 'string') return diff;
      return {
        ...info,
        ...(base ? { comparedWithRevision: base.revision } : {}),
        before: { ...previous, total: earlier.outline.total },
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
  title: 'Read the rendered page in accessibility tree order',
  summary:
    'Get headings, landmarks, links, buttons, form controls and images with accessible names at one width. Measure photo crops or compare reading order across widths, control states or a proposal.',
  detail:
    'Names and roles come from Chromium. Counts cover the page, total covers the chosen group. Continue with nextOffset. Give studio_look the same page and width with an item’s area for a crop. A target is exact. A container is the surrounding element. For loaded images with cover fit and percentage focus, picture.sourceCropPercent measures the rectangle from the top left of the decoded image before masks and ancestor clipping. Internal links show paths without queries, external links show origins. With compare, offset counts changes. A move or rename is a removal and an addition. Each change’s offset locates it in the corresponding ordinary outline. Rest keeps a menu open when comparing a control inside. Check interactions separately.',
  area: 'check',
  keywords: [
    'accessibility',
    'a11y',
    'headings',
    'reading',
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
  schema,
  read
} as const;
