/** Shared by Studio and the bridge when suggesting a local review export. */
import { isAbsolute } from 'node:path';
import { z } from 'zod';

export const absolutePath = z
  .string()
  .refine((p) => isAbsolute(p) && !p.includes('\0'), 'Give an absolute path.')
  .describe('An absolute path on this computer.');
export const reviewPath = absolutePath
  .refine((p) => /\.html?$/i.test(p), 'Choose a new HTML file.')
  .describe('An unused absolute .html path outside the project.');

export const proposalReview = z.strictObject({
  proposal: z.string().min(1).describe('Open proposal ID from studio_edit.'),
  proposalVersion: z.number().int().positive().describe('The exact draft version to review.'),
  pages: z.array(z.string().trim().min(1).max(500)).min(1).max(3).describe('IDs or routes of existing pages to compare.'),
  widths: z
    .array(z.number().int().min(240).max(2560))
    .min(1)
    .max(3)
    .optional()
    .describe('Screen widths in CSS pixels. Defaults to 390 and 1280.'),
  path: reviewPath
});
export type ProposalReview = z.infer<typeof proposalReview>;
