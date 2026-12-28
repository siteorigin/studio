/** A single change to the outside of a selected section. No text from the site is parsed as a request. */
import { z } from 'zod';
import type { ToolHost } from './tool-host';
import { inTurns } from './preview-check';
import { MEASURE_AT_ONCE } from '@shared/measuring-frame';
import { SPACING_STEPS } from '@catalogue/pack';
import { effectiveTokens } from '@engine/effective-tokens';
import { codePlacesClass } from '@engine/tree';
import { cssPx } from '@shared/css-pixels';
import { cascadeStyles, followToken, SPACING_PAIRS, VIEWPORT_PRESETS } from '@shared/styles';
import { placementLayers } from '@shared/variants';
import { SCREEN_BREAKPOINTS, scopeForWidth } from '@shared/responsive-scopes';
import type { ProjectState, StyleValue } from '@shared/types';
import type { SelectionTarget } from './selection';

type Scope = 'phone' | 'tablet' | 'base';
type Property = 'paddingBlock' | 'paddingInline' | 'marginBlockStart' | 'marginBlockEnd';
export type SpacingFocus = {
  name: 'set_selected_style';
  target: SelectionTarget;
  revision: number;
  scope: Scope;
  property: Property;
  value: string;
  /** "Space above and below" can come from a gap or a margin instead. */
  checkGaps?: true;
};

// Only precise requests for one axis or one edge. Leave adjustments to child
// parts, questions, multiple actions and exact changes by an amount to the wider menu.
function requestFor(text: string) {
  if (text.length > 320 || !/^[a-z\d.,’' \t-]+$/i.test(text)) return;
  const scopes = new Set<Scope>();
  const phrase = text
    .trim()
    .toLowerCase()
    .replace(/[.]$/, '')
    .replace(
      /\b(?:on|for|at|across) (?:a |the )?(phones?|mobile|tablets?|all (?:sizes|screens|widths))(?: only)?\b,?/g,
      (_, which: string) => {
        scopes.add(which.startsWith('all') ? 'base' : which.startsWith('tablet') ? 'tablet' : 'phone');
        return ' ';
      }
    )
    .replace(/\b(?:please|the|this section['’]s)\b/g, ' ')
    .replace(/^remove all\b/, 'remove')
    .replace(/\s+/g, ' ')
    .replace(
      /\b(?:vertical padding|top and bottom padding|padding (?:on )?top and bottom|(?:padding|space|(?:breathing )?room) above and below(?: (?:it|content|this section))?)\b/g,
      '@block'
    )
    .replace(/\b(?:horizontal padding|left and right padding|padding (?:on )?left and right)\b/g, '@inline')
    .replace(/\b(top|bottom) margin\b/g, '@$1')
    .replace(/\s+\./g, '.')
    .replace(/\s+/g, ' ')
    .trim();
  if (scopes.size !== 1) return;
  const [scope] = scopes;
  const explicit = /^(?:set|make|change) @(block|inline|top|bottom) (?:to )?(\d{1,3}(?:\.\d{1,3})?(?:px|rem))$/.exec(phrase);
  const put = /^put (\d{1,3}(?:\.\d{1,3})?(?:px|rem)) of @(block|inline)$/.exec(phrase);
  const adjust =
    /^(reduce|tighten|decrease|increase|remove) @(block|inline)$/.exec(phrase) ??
    /^give (?:this )?section (more|less) @(block|inline)$/.exec(phrase);
  const relative =
    /^(?:this section has|there is) (?:a little )?too much @(block|inline)\. (reduce|tighten) it(?: up)?$/.exec(phrase) ??
    /^make @(block|inline) (smaller|larger)$/.exec(phrase);
  const axis = explicit?.[1] ?? put?.[2] ?? adjust?.[2] ?? relative?.[1];
  if (!axis) return;
  const direction = adjust?.[1] ?? relative?.[2] ?? '';
  const value =
    explicit?.[2] ?? put?.[1] ?? (direction === 'remove' ? '0px' : /^(?:increase|more|larger)$/.test(direction) ? 'larger' : 'smaller');
  const property: Property =
    axis === 'block' ? 'paddingBlock' : axis === 'inline' ? 'paddingInline' : axis === 'top' ? 'marginBlockStart' : 'marginBlockEnd';
  const checkGaps = /\b(?:space|room)\b/i.test(text);
  if (checkGaps && value !== 'smaller' && value !== 'larger') return;
  return { scope, property, value, ...(checkGaps ? { checkGaps: true as const } : {}) };
}

function rootLayers(state: ProjectState, target: SelectionTarget) {
  if (target.owner.kind !== 'page' || target.partId || target.nested || target.itemId !== undefined) return;
  const page = state.pages[target.owner.id];
  const node = page?.nodes[target.nodeId];
  if (node?.kind !== 'instance' || node.locked || !page.rootIds.includes(node.id)) return;
  const def = state.components[node.definitionId];
  // The root is styled through the placement’s class. A part override alone
  // does not mean a custom component places that class on its root.
  if (!def || !codePlacesClass(def)) return;
  return placementLayers(def, node, 'root', node.overrides?.root);
}

export function selectionSpacing(state: ProjectState, target: SelectionTarget, text: string, revision: number): SpacingFocus | undefined {
  const request = requestFor(text);
  if (!request) return;
  const { property, scope } = request;
  const layers = rootLayers(state, target);
  if (!layers) return;
  const keys = [property, ...(SPACING_PAIRS[property] ?? [])];
  for (const { styles } of layers)
    for (const [size, style] of Object.entries(styles ?? {})) {
      if (!style) continue;
      if (style.customCss) return;
      const applies = size === 'base' || size === scope;
      if (!applies && scope !== 'base' && SCREEN_BREAKPOINTS.some((s) => s.scope === size)) continue;
      if (keys.some((key) => style[key] !== undefined && (!applies || key !== property))) return;
    }
  return { name: 'set_selected_style', target, revision, ...request };
}

// The preset and both ends of each bounded range. Include both desktop presets
// for an edit to All sizes. Never assume mobile styles are fixed lengths.
function widths(scope: Scope) {
  return SCREEN_BREAKPOINTS.filter((b) => scope === 'base' || scope === b.scope).flatMap((b) =>
    b.maxWidth === null ? [b.minWidth, VIEWPORT_PRESETS[b.scope]] : [Math.max(320, b.minWidth), VIEWPORT_PRESETS[b.scope], b.maxWidth - 1]
  );
}

// The neighbouring value on this site's scale, including token overrides.
// Refuse a direction that only holds at some of the sampled sizes.
export function spacingStep(state: ProjectState, focus: SpacingFocus, measured?: number[]) {
  const { scope, property, value } = focus;
  if (value !== 'larger' && value !== 'smaller') return;
  const layers = rootLayers(state, focus.target);
  if (!layers) return;
  const tokens = effectiveTokens(state);
  const lengths = (raw: StyleValue | undefined, width: number) => {
    const css = raw && typeof raw === 'object' && typeof raw.token === 'string' ? followToken(tokens, raw.token) : raw;
    if (typeof css !== 'string' || css.includes('%') || css.length > 160) return;
    const px = cssPx(css, width, width);
    if (px !== null && Number.isFinite(px) && px >= 0) return px;
  };
  const current: number[] = measured ?? [];
  if (!measured) {
    if (focus.checkGaps) return;
    const styles = cascadeStyles(layers);
    for (const w of widths(scope)) {
      const s = styles[scopeForWidth(w)];
      const own = s?.[property];
      const px = lengths(own, w);
      if (px === undefined) return;
      current.push(px);
    }
  }
  if (!current.length || current.some((x) => !Number.isFinite(x) || x < 0)) return;
  const smaller = value === 'smaller';
  let best: { css: string; token: string; distance: number } | undefined;
  for (const token of SPACING_STEPS) {
    const css = followToken(tokens, token);
    if (typeof css !== 'string' || !/^\d+(?:\.\d+)?(?:px|rem)$/.test(css)) continue;
    const px = cssPx(css, 1, 1);
    if (!px || !Number.isFinite(px) || !current.every((at) => (smaller ? at - px >= 0.5 : px - at >= 0.5))) continue;
    const distance = Math.abs(current[0] - px);
    if (!best || distance < best.distance) best = { css, token, distance };
  }
  return best;
}

const gap = z.object({ space: z.number() });
const sample = z.object({
  viewportWidth: z.number(),
  previewRevision: z.number().optional(),
  runtimeErrorCount: z.literal(0).optional(),
  error: z.never().optional(),
  targets: z.tuple([
    z.object({
      omittedElements: z.literal(0).optional(),
      elements: z.tuple([
        z.object({
          visible: z.boolean(),
          waitingForEntrance: z.literal(true).optional(),
          computed: z.record(z.string(), z.string()),
          layout: z.object({ above: gap.optional(), below: gap.optional(), incomplete: z.boolean().optional() }).optional()
        })
      ])
    })
  ])
});

export function sameSection(focus: SpacingFocus, target: SelectionTarget | null | undefined) {
  return (
    !!target &&
    target.owner.kind === focus.target.owner.kind &&
    target.owner.id === focus.target.owner.id &&
    target.nodeId === focus.target.nodeId &&
    target.itemId === undefined &&
    target.partId === undefined &&
    !target.nested
  );
}

// The preview has the final word on a code component's own CSS.
// Only accept two equal sides in the expected writing mode at the requested widths.
export async function measuredStep(host: ToolHost, focus: SpacingFocus) {
  const {
    scope,
    target: { owner, nodeId },
    property,
    checkGaps
  } = focus;
  if (property !== 'paddingBlock' && property !== 'paddingInline') return;
  const sides =
    property === 'paddingBlock'
      ? (['paddingBlockStart', 'paddingBlockEnd'] as const)
      : (['paddingInlineStart', 'paddingInlineEnd'] as const);
  const margins = checkGaps ? (['marginBlockStart', 'marginBlockEnd'] as const) : [];
  const sizes = widths(scope);
  const reports = await inTurns(sizes, MEASURE_AT_ONCE, async (width) => {
    if (host.signal?.aborted || host.revision() !== focus.revision) return;
    return host.inspectLayout(owner.id, width, {
      targets: [{ owner, nodeId, instancePath: [] }],
      computed: true,
      styleFields: [...sides, ...margins, 'writingMode']
    });
  });
  // A host without a preview may still have an explicit padding value. Never
  // combine measured and inferred values or infer margins from absent CSS.
  if (reports.every((r) => r && typeof r === 'object' && 'error' in r && typeof r.error === 'string' && !('targets' in r)))
    return spacingStep(host.state(), focus);
  const measured: number[] = [];
  for (const [i, report] of reports.entries()) {
    const parsed = sample.safeParse(report);
    if (!parsed.success) return;
    const { viewportWidth, previewRevision, targets } = parsed.data;
    if (viewportWidth !== sizes[i] || (previewRevision !== undefined && previewRevision !== focus.revision)) return;
    const { computed, visible, waitingForEntrance, layout } = targets[0].elements[0];
    if (!visible && !waitingForEntrance) return;
    if (
      checkGaps &&
      (!layout || layout.incomplete || layout.above?.space || layout.below?.space || margins.some((key) => computed[key] !== '0px'))
    )
      return;
    const css = computed[sides[0]];
    if (computed.writingMode !== 'horizontal-tb' || !/^\d+(?:\.\d+)?px$/.test(css) || css !== computed[sides[1]]) return;
    measured.push(parseFloat(css));
  }
  return spacingStep(host.state(), focus, measured);
}
