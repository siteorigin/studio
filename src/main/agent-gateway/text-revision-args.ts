/** The bridge and Studio accept the same local replacements. Never bind
 * an individual phrase or choose a location from a remote guide. */
import { z } from 'zod';

const item = z.strictObject({
  from: z.string().min(1).max(200).describe('Current wording, case sensitive. Include the full price, date or time.'),
  to: z.string().min(1).max(600).describe('Approved replacement words.'),
  page: z.string().min(1).max(512).optional().describe('Page ID or route. Otherwise match across pages.'),
  beside: z
    .string()
    .min(1)
    .max(200)
    .optional()
    .describe('Exact words in a different field of the same list item, such as the class name beside a price.'),
  matchId: z.string().min(1).max(1000).optional().describe('A choice for this phrase on this revision.')
});

export const textRevisions = z.strictObject({ items: z.array(item).min(1).max(12) });
export type TextRevision = z.infer<typeof item>;
