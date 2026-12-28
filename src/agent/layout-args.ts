/** Shared inspection contracts for chat, the Studio gateway and the plain Node bridge.
 * Keep this file independent of the renderer and the implementation of the tools. */
import { z } from 'zod';
import { INSPECT_STYLES, MAX_STYLE_FIELDS, spacingFields } from '@shared/inspect-styles';

/** How many elements one call measures at most. */
const MAX_LAYOUT_TARGETS = 10;

/** A finding's ref as the model sends it back; what it adds to explain a finding (match, definition) is not needed. */
const LAYOUT_TARGET = z.object({
  // The same shape as every other owner, so a grammar can share it; only a page's own, an entry's layout (on an entry's
  // page), an index layout (on its index) or its header or footer resolves.
  owner: z.object({ kind: z.enum(['page', 'shell', 'component', 'template', 'archive']), id: z.string() }),
  nodeId: z.string(),
  partId: z.string().optional(),
  itemId: z.string().optional()
});
export type LayoutTarget = z.infer<typeof LAYOUT_TARGET>;

export const LAYOUT_ARGS = z.object({
  pageId: z.string(),
  viewport: z.enum(['phone', 'tablet', 'desktop', 'wide']),
  refs: z
    .array(LAYOUT_TARGET)
    .min(1)
    .max(MAX_LAYOUT_TARGETS)
    .optional()
    .describe('Findings’ refs or {owner,nodeId} elements. Omit for the whole page.'),
  computed: z
    .boolean()
    .optional()
    .describe('With refs, include CSS, text line widths and image framing for the first three matches per target.'),
  scheme: z
    .enum(['light', 'dark'])
    .optional()
    .describe('Palette for contrast checks. Defaults to the preview’s. The result names the scheme measured.')
});

/** Isolated checks choose their own viewport sizes. Exactly one subject is required. */
export const INSPECT_COMPONENT_ARGS = z.object({
  definitionId: z.string().min(1).optional().describe('A component of the project.'),
  componentId: z.string().min(1).optional().describe('Or a theme catalog component, whether or not the project has it yet.'),
  owner: LAYOUT_TARGET.shape.owner
    .extend({ id: z.string().min(1) })
    .strict()
    .optional()
    .describe('Or, with nodeId, a placement: its own content and variant choices are the starting point.'),
  nodeId: z.string().min(1).optional(),
  offset: z.number().int().min(0).optional().describe('Continue a sweep: the offset a previous call returned in next.'),
  suggestRepairs: z
    .union([z.boolean(), z.enum(['width', 'contrast'])])
    .optional()
    .describe(
      'With definitionId, use true to test phone fixes on a copy. Choose width to include fixed minimum widths, or contrast for text colors alone. Review the changes before editing.'
    ),
  scheme: LAYOUT_ARGS.shape.scheme
});

export type ComponentInspectionArgs = z.infer<typeof INSPECT_COMPONENT_ARGS>;
export function componentInspectionTarget({
  definitionId,
  componentId,
  owner,
  nodeId,
  suggestRepairs,
  offset
}: ComponentInspectionArgs):
  { definitionId: string } | { componentId: string } | Pick<LayoutTarget, 'owner' | 'nodeId'> | { error: string } {
  const named = [definitionId !== undefined, componentId !== undefined, owner !== undefined || nodeId !== undefined].filter(Boolean).length;
  if (named !== 1) return { error: 'Name one component: definitionId, componentId, or a placement (owner and nodeId).' };
  if (suggestRepairs && (!definitionId || offset))
    return { error: 'To check repairs, inspect the whole design with definitionId from the first case.' };
  if (definitionId !== undefined) return { definitionId };
  if (componentId !== undefined) return { componentId };
  if (!owner || !nodeId) return { error: 'A placement needs both owner and nodeId.' };
  return { owner, nodeId };
}

/** A host that can mount an isolated snapshot can inspect drafts by ID and compare exact widths across a breakpoint.
 * The chat model's own schema stays at the four editor presets. */
export const PREVIEW_LAYOUT_ARGS = LAYOUT_ARGS.extend({
  viewport: LAYOUT_ARGS.shape.viewport.or(z.number().int().min(240).max(2560))
});

/** Exact breakpoint checks reuse inspect_layout's elements on each snapshot. */
export const COMPARE_LAYOUT_ARGS = z.strictObject({
  pageId: z.string().min(1).describe('Page or entry ID, or a public route.'),
  refs: z
    .array(LAYOUT_TARGET.extend({ field: z.string().min(1).optional() }))
    .min(1)
    .max(MAX_LAYOUT_TARGETS)
    .describe('Distinct inspect_layout refs. Use itemId alone for a row, or add field to measure one marked text field in it.'),
  widths: z
    .array(z.number().int().min(240).max(2560))
    .min(1)
    .max(4)
    .describe('Distinct widths in CSS pixels, for example [390,767,768,1280].'),
  scheme: LAYOUT_ARGS.shape.scheme,
  spacing: z
    .enum(['vertical', 'horizontal'])
    .optional()
    .describe('Measure padding, margins and nearby boxes. Vertical uses five of the eight CSS properties and horizontal uses six.'),
  text: z.boolean().optional().describe('Include text line widths and the word count on the last line for short text elements.'),
  styles: z
    .array(z.enum(INSPECT_STYLES))
    .min(1)
    .max(MAX_STYLE_FIELDS)
    .optional()
    .describe(
      'Compare computed CSS values for up to three matches per ref. Use logical sides for padding and margins. Request grid and flex properties on their containers.'
    ),
  compare: z.literal('saved').optional().describe('With a proposal, include changed bounds from its starting revision.')
});

export function comparisonFields({ spacing, styles }: z.infer<typeof COMPARE_LAYOUT_ARGS>) {
  return spacing ? [...new Set([...spacingFields(spacing), ...(styles ?? [])])] : styles;
}

export function compareLayoutProblem(input: z.infer<typeof COMPARE_LAYOUT_ARGS>, proposal: boolean) {
  const { widths, refs, compare, styles } = input;
  if (refs.some((ref) => ref.field !== undefined && (!ref.itemId || ref.partId !== undefined)))
    return 'A text field needs an itemId and no partId.';
  if (new Set(widths).size !== widths.length || new Set(refs.map((ref) => JSON.stringify(ref))).size !== refs.length)
    return 'Give each ref and each width only once.';
  if (styles && new Set(styles).size !== styles.length) return 'Give each style property only once.';
  if ((comparisonFields(input)?.length ?? 0) > MAX_STYLE_FIELDS)
    return 'Together spacing and styles need more than ' + MAX_STYLE_FIELDS + ' CSS properties. Ask for fewer styles or omit spacing.';
  if (compare && !proposal) return 'Give a proposal to compare it with its starting revision.';
}
