/** The bridge and Studio accept the same local replacements. Never bind
 * an individual phrase or choose a location from a remote guide. */
import { z } from 'zod';
import { NOTE_ID_RE } from '@shared/live/notes';
import { notesVersionSchema } from './notes';

const item = z.strictObject({
  from: z.string().min(1).max(200).describe('Current wording, case sensitive. Include the full price, date or time.'),
  to: z.string().min(1).max(600).describe('Approved replacement words.'),
  page: z.string().min(1).max(512).optional().describe('Page ID or route. Otherwise match across pages.'),
  beside: z
    .string()
    .min(1)
    .max(200)
    .optional()
    .describe('The full text of another field in that list item, such as the entire class name beside a price.'),
  noteId: z
    .string()
    .regex(NOTE_ID_RE)
    .optional()
    .describe('An open note from list_notes. Restricts the change to its page and pin. Include notesVersion.'),
  matchId: z.string().min(1).max(1000).optional().describe('A choice for this phrase on this revision.')
});

export const textRevisions = z
  .strictObject({ items: z.array(item).min(1).max(12), notesVersion: notesVersionSchema.optional() })
  .refine(({ items, notesVersion }) => items.some((i) => i.noteId) === (notesVersion !== undefined), {
    message: 'Include notesVersion exactly when using one or more note IDs.'
  });
export type TextRevision = z.infer<typeof item>;
