/** The assistant, connected clients and prepared inspection steps use
 * the same rules for line ranges and literal matches. */
import { z } from 'zod';

export const READ_SOURCE_ARGS = z.object({
  definitionId: z.string().min(1),
  startLine: z.number().int().min(1).optional(),
  endLine: z.number().int().min(1).optional(),
  find: z
    .string()
    .min(1)
    .max(240)
    .optional()
    .describe(
      'Exact case-sensitive text. Instead of a line range, return up to eight matches with nearby code, line and column starting at 1, and the whole source hash. Read line 1 separately for editable properties.'
    ),
  offset: z
    .number()
    .int()
    .nonnegative()
    .optional()
    .describe('With find only. Skip this many matches. Continue at nextOffset with the same text and hash.'),
  hash: z.string().min(1).optional().describe('Require the source hash from a previous read.')
});

export function sourceReadProblem(a: z.infer<typeof READ_SOURCE_ARGS>): string | undefined {
  if (a.find !== undefined && (!a.find || a.startLine !== undefined || a.endLine !== undefined))
    return 'Give nonempty text in find without startLine or endLine.';
  if (a.find === undefined && a.offset !== undefined) return 'Use offset only with find. For a range of lines, give startLine and endLine.';
  if (a.endLine !== undefined && a.endLine < (a.startLine ?? 1)) return 'endLine must be at least startLine.';
}
