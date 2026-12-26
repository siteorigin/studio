/** The useful parts of a page for a reader with no image input, on the same snapshot and at the same width as a picture. */
import { z } from 'zod';
import { resolveLayoutTargets } from '@agent/layout-targets';
import { PREVIEW_LAYOUT_ARGS } from '@agent/tool-args';
import { hasDarkPalette } from '@shared/color-scheme';
import { previewPage } from '@shared/inspect-target';
import { VIEWPORT_PRESETS } from '@shared/styles';
import type { ProjectState } from '@shared/types';
import { renderedTarget } from './drawing';
import { withPage } from './preview';
import { CONTROL_STYLE, OPEN_DISCLOSURE } from './surface';
import type { CallContext } from './work';

const schema = PREVIEW_LAYOUT_ARGS.pick({ pageId: true, viewport: true, scheme: true })
  .extend({
    pageId: z.string().min(1).describe('Page ID, entry ID or route, including a paginated archive.'),
    openDisclosure: OPEN_DISCLOSURE,
    control: CONTROL_STYLE,
    group: z
      .enum(['headings', 'links', 'controls', 'landmarks', 'images'])
      .optional()
      .describe('Choose images for intrinsic sizes, object fit and the visible source rectangle of cover photos.'),
    offset: z.number().int().nonnegative().default(0),
    limit: z.number().int().min(1).max(30).default(20)
  })
  .strict();

async function read(state: ProjectState, input: z.infer<typeof schema>, ctx: CallContext) {
  const page = previewPage(state, input.pageId);
  if (!page) return 'Unknown page, entry or archive. Use a page ID, an entry ID or a public route.';
  if (input.scheme === 'dark' && !hasDarkPalette(state.tokens)) return 'This site has one palette. Omit scheme.';
  const scheme = input.scheme ?? (hasDarkPalette(state.tokens) ? (ctx.studio.previewScheme() ?? 'light') : undefined);
  const width = typeof input.viewport === 'number' ? input.viewport : VIEWPORT_PRESETS[input.viewport];
  const { group, offset, limit, openDisclosure, control } = input;
  return withPage(ctx, state, page.id, async (visit) => {
    if ('error' in visit) return visit.error;
    const result = await ctx.studio.outline(visit.url, width, ctx.signal, { group, offset, limit, openDisclosure, control }, scheme);
    if (!result.ok) return result.detail;
    const { items, ...counts } = result.outline;
    const mapped = items.map(({ desc, ...entry }) => {
      const found = desc && renderedTarget(state, desc);
      if (!found || !resolveLayoutTargets(state, page.id, [found.target]).ok) return entry;
      return found.match ? { ...entry, container: found.target } : { ...entry, target: found.target };
    });
    return {
      page,
      width,
      scheme,
      openDisclosure,
      control,
      group,
      offset,
      ...counts,
      items: mapped,
      notChecked: ['keyboard order', 'interactions', 'embedded documents']
    };
  });
}

export const outline = {
  id: 'inspect_outline',
  title: 'Read the rendered page in accessibility tree order',
  summary:
    'Get headings, landmarks, links, buttons, form controls and images with accessible names at one width. Choose images to measure photo crops. Works on a proposal.',
  detail:
    'Names and roles come from Chromium. Counts cover the page, total covers the chosen group. Continue with nextOffset. Give studio_look the same page and width with an item’s area for a crop. A target is exact. A container is the surrounding element. For loaded images with cover fit and percentage focus, picture.sourceCropPercent measures the rectangle from the top left of the decoded image before masks and ancestor clipping. Internal links show paths without queries, external links show origins. Check interactions separately.',
  area: 'check',
  keywords: [
    'accessibility',
    'a11y',
    'headings',
    'reading',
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
