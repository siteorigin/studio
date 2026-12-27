/** The bridge and Studio validate the same inputs before asking for a render. */
import { z } from 'zod';

export const RESPONSIVE_ARGS = z.strictObject({
  pageId: z.string().min(1).describe('Page ID, entry ID or route.'),
  scheme: z.enum(['light', 'dark']).optional().describe('Choose a palette on a site with two. Defaults to the canvas palette.'),
  compare: z.literal('saved').optional().describe('With a proposal, show only differences from its starting revision.'),
  offset: z.number().int().nonnegative().default(0).describe('Continue at nextOffset on the same version.')
});

export type ResponsiveArgs = z.infer<typeof RESPONSIVE_ARGS>;
