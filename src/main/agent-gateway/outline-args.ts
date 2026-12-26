/** The local bridge can check suggested outline steps without mounting a page. */
import { z } from 'zod';
import { PREVIEW_LAYOUT_ARGS } from '@agent/layout-args';
import { CONTROL_STYLE, OPEN_DISCLOSURE } from './surface';

const view = z.strictObject({ viewport: PREVIEW_LAYOUT_ARGS.shape.viewport, openDisclosure: OPEN_DISCLOSURE, control: CONTROL_STYLE });

export const OUTLINE_ARGS = z.strictObject({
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

export type OutlineView = z.infer<typeof view>;

export function outlineProblem(input: z.infer<typeof OUTLINE_ARGS>, proposal: boolean) {
  if (input.compare === 'rest' && !input.control && !input.openDisclosure)
    return 'Give control or openDisclosure to compare against the page at rest.';
  if (input.compare === 'saved' && !proposal) return 'Give a proposal to compare it with its starting revision.';
}
