/** The bridge and Studio validate the same inputs before asking for a render. */
import { z } from 'zod';

export const RESPONSIVE_ARGS = z.strictObject({
  pageId: z.string().min(1).describe('Page ID, entry ID or route.'),
  scheme: z.enum(['light', 'dark']).optional().describe('Choose a palette on a site with two. Defaults to the canvas palette.'),
  compare: z.literal('saved').optional().describe('With a proposal, show only differences from its starting revision.'),
  offset: z.number().int().nonnegative().default(0).describe('Continue at nextOffset on the same version.')
});

export const SITE_LAYOUT_ARGS = z.strictObject({
  scheme: RESPONSIVE_ARGS.shape.scheme,
  compare: z
    .literal('saved')
    .optional()
    .describe('On a proposal, compare with its starting revision and include routes that left publication.'),
  details: z
    .literal(true)
    .optional()
    .describe(
      'Include complete check_responsive rows instead of grouped examples. Follow each page’s nextOffset with check_responsive, including zero.'
    ),
  limit: z.number().int().min(1).max(6).default(6).describe('Maximum pages in this batch.'),
  cursor: z
    .string()
    .regex(/^[1-9]\d{0,8}\.[\w-]{16}$/)
    .optional()
    .describe('Pass the entire next input from the previous batch on the same revision and proposal version.')
});

export type ResponsiveArgs = z.infer<typeof RESPONSIVE_ARGS>;
