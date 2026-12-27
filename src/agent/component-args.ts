/** The assistant, the MCP client and its prepared reads use the same component addresses. */
import { z } from 'zod';

/** The most components one batched read_component names. */
const MAX_BATCH_COMPONENTS = 8;

export const READ_COMPONENT_ARGS = z.object({
  componentId: z.string().optional(),
  componentIds: z
    .array(z.string().max(120))
    .min(1)
    .max(MAX_BATCH_COMPONENTS)
    .optional()
    .describe(
      'Several components at once, up to 8: each contract in one result, an unknown ID reported beside the others. Alone: no structure.'
    ),
  packId: z
    .string()
    .min(1)
    .max(40)
    .optional()
    .describe("With componentId or componentIds: another installed theme's, from search_components."),
  definitionId: z.string().optional(),
  structure: z.boolean().optional().describe('Its design too.'),
  section: z
    .enum(['markup', 'css', 'tokens', 'text'])
    .optional()
    .describe(
      'With structure, text lists a managed design’s own text and button labels with their bindings. Add placement for its overrides.'
    ),
  offset: z.number().int().min(0).optional().describe('With structure: next, from the last read.'),
  placement: z.string().optional().describe('With structure: a node ID placing it, for its overrides.')
});

export function componentReadProblem(a: z.infer<typeof READ_COMPONENT_ARGS>) {
  const details = a.section !== undefined || a.offset !== undefined || a.placement !== undefined;
  if (a.componentIds !== undefined) {
    if (a.componentId !== undefined || a.definitionId !== undefined)
      return 'componentIds goes alone: name one component with componentId or definitionId, or several with componentIds.';
    if (a.structure !== undefined || details)
      return "componentIds reads contracts alone: read a design's structure one component at a time.";
    return;
  }
  if (a.packId !== undefined && (a.componentId === undefined || a.definitionId !== undefined))
    return 'packId names the theme of a componentId: give it with componentId, and no definitionId.';
  if (!a.definitionId?.trim() && !a.componentId?.trim()) return 'Name the component with definitionId or componentId.';
  if (details && !a.structure)
    return 'section, offset and placement go with structure: true. Placement accepts section "text" or the first part of the full design.';
  if (a.placement !== undefined && a.section !== 'text' && (a.offset !== undefined || a.section !== undefined))
    return 'placement comes with the first part of a design: leave section and offset out.';
}
