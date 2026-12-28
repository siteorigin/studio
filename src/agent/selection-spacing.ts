/** A single change to the outside of a selected section. No text from the site is parsed as a request. */
import { z } from 'zod';
import type { ToolHost } from './tool-host';
import { inTurns } from './preview-check';
import { MEASURE_AT_ONCE } from '@shared/measuring-frame';
import { spacingFields, type SpacingAxis } from '@shared/inspect-styles';
import { renderedPage, spacingReading, spacingSteps, type SpacingReading } from './spacing-readings';
import { effectiveTokens } from '@engine/effective-tokens';
import { codePlacesClass } from '@engine/tree';
import { cssPx } from '@shared/css-pixels';
import { cascadeStyles, followToken, SPACING_PAIRS, VIEWPORT_PRESETS } from '@shared/styles';
import { placementLayers } from '@shared/variants';
import { SCREEN_BREAKPOINTS, scopeForWidth } from '@shared/responsive-scopes';
import type { ProjectState, StyleValue } from '@shared/types';
import { answerOnly } from './quoted-text';
import type { SelectionTarget } from './selection';
import type { EditOperation } from '@shared/ops';
import { requestFor, sectionConstraint, type Scope } from './spacing-request';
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
  const layers = rootLayers(state, target);
  if (!layers || !appliesToSection(layers, request)) return;
  return { name: 'set_selected_style', target, revision, ...request };
}

function appliesToSection(layers: ReturnType<typeof placementLayers>, { property, scope }: Pick<SpacingFocus, 'scope' | 'property'>) {
  const keys = [property, ...(SPACING_PAIRS[property] ?? [])];
  for (const { styles } of layers)
    for (const [size, style] of Object.entries(styles ?? {})) {
      if (!style) continue;
      if (style.customCss) return false;
      const applies = size === 'base' || size === scope;
      if (!applies && scope !== 'base' && SCREEN_BREAKPOINTS.some((s) => s.scope === size)) continue;
      if (keys.some((key) => style[key] !== undefined && (!applies || key !== property))) return false;
    }
  return true;
}

// The preset and both ends of each bounded range. Include both desktop presets
// for an edit to All sizes. Never assume mobile styles are fixed lengths.
function widths(scope: Scope) {
  return SCREEN_BREAKPOINTS.filter((b) => scope === 'base' || scope === b.scope).flatMap((b) =>
    b.maxWidth === null ? [b.minWidth, VIEWPORT_PRESETS[b.scope]] : [Math.max(320, b.minWidth), VIEWPORT_PRESETS[b.scope], b.maxWidth - 1]
  );
}

function lengthsFor(state: ProjectState) {
  const tokens = effectiveTokens(state);
  return (raw: StyleValue | undefined, width: number) => {
    const css = raw && typeof raw === 'object' && typeof raw.token === 'string' ? followToken(tokens, raw.token) : raw;
    if (typeof css !== 'string' || css.includes('%') || css.length > 160) return;
    const px = cssPx(css, width, width);
    if (px !== null && Number.isFinite(px) && px >= 0) return px;
  };
}

// The neighbouring value on this site's scale, including token overrides.
// Refuse a direction that only holds at some of the sampled sizes.
export function spacingStep(state: ProjectState, focus: SpacingFocus, measured?: number[]) {
  const { scope, property, value } = focus;
  if (value !== 'larger' && value !== 'smaller') return;
  const layers = rootLayers(state, focus.target);
  if (!layers) return;
  const lengths = lengthsFor(state);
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
  return spacingSteps(state, current, widths(scope), property === 'paddingBlock' ? 'vertical' : 'horizontal')[value];
}

const sample = renderedPage.extend({
  viewportWidth: z.number(),
  previewRevision: z.number().optional(),
  targets: z.tuple([z.object({ omittedElements: z.literal(0).optional(), elements: z.tuple([z.unknown()]) })])
});

function readSample(report: unknown, axis: SpacingAxis, width: number, revision: number) {
  const result = sample.safeParse(report);
  if (!result.success) return;
  const { viewportWidth, previewRevision, targets } = result.data;
  if (viewportWidth !== width || (previewRevision !== undefined && previewRevision !== revision)) return;
  return spacingReading(targets[0].elements[0], axis);
}
function inspect(host: ToolHost, target: SelectionTarget, axis: SpacingAxis, width: number) {
  const { owner, nodeId } = target;
  return host.inspectLayout(owner.id, width, {
    targets: [{ owner, nodeId, instancePath: [] }],
    computed: true,
    styleFields: spacingFields(axis)
  });
}

// Only direct requests for one measurement. Retain every clause of a
// combined question for the assistant, even after a question mark.
export function spacingQuestion(text: string) {
  if (text.length > 260) return;
  const [question, ...rest] = text
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .split(/[?.!] */);
  if (rest.some((s) => s && !answerOnly(s) && !/^leave (?:the site|it) unchanged$/.test(s))) return;
  const first = question.replace(/^((?:on|at|for) (?:(?:a|my|the) )?(?:mobile|phones?|tablets?|desktop)),? (.+)$/, '$2 $1');
  const device = / (?:on|at|for) (?:(?:a|my|the) )?(mobile|phones?|tablets?|desktop)$/.exec(first);
  if (!device) return;
  const lead = /^(?:what(?: is|’s|'s) (?:(?:causing|creating) (?:all |so much )?)?(?:the )?|why is there (?:so much )?|how much )/;
  if (!lead.test(first)) return;
  const subject = first
    .slice(0, device.index)
    .replace(lead, '')
    .replace(/ is this section using(?: right now)?$/, '')
    .replace(/ (?:does this section have|is there)\b/, '')
    .replace(/ (?:(?:in|on|around|of) )?this section$/, '')
    .replace(/\b(?:is )?(?:at|on) (?:the )?(top and bottom|left and right|both sides)$/, '$1')
    .replace(/^(top and bottom|left and right|side) padding$/, 'padding $1')
    .replace(/ (?:side|both sides)$/, ' on the sides')
    .replace(/ top and bottom$/, ' above and below');
  const ask =
    /^(?:(vertical|horizontal) )?(?:white ?space|space|padding|room)(?: (above and below|on (?:the )?sides|left and right))?$/.exec(
      subject
    );
  if (!ask || !!ask[1] === !!ask[2]) return;
  const axis: SpacingAxis = ask[1] === 'horizontal' || (ask[2] && ask[2] !== 'above and below') ? 'horizontal' : 'vertical';
  const size = device[1].startsWith('tablet') ? 'tablet' : device[1] === 'desktop' ? 'desktop' : 'phone';
  return { axis, width: VIEWPORT_PRESETS[size] };
}

/** Answer a dimensional question with the preview's numbers. A measured distance
 * can already include a margin, so don't total the two as separate contributions. */
export async function spacingAnswer(host: ToolHost, target: SelectionTarget, { axis, width }: { axis: SpacingAxis; width: number }) {
  const revision = host.revision();
  const report = await inspect(host, target, axis, width);
  if (host.revision() !== revision || host.signal?.aborted) return;
  const seen = readSample(report, axis, width, revision);
  if (!seen) return;
  const [a, b] = axis === 'vertical' ? ['top', 'bottom'] : ['left', 'right'];
  const [first, second] = axis === 'vertical' ? ['above', 'below'] : ['on the left', 'on the right'];
  function pair(values: SpacingReading['margin'], name: string) {
    const [start, end] = values;
    if (start === null || end === null) return;
    return start === end
      ? start + 'px of ' + name + ' at the ' + a + ' and ' + b
      : start + 'px of ' + name + ' at the ' + a + ' and ' + end + 'px at the ' + b;
  }
  const margin = pair(seen.margin, 'margin');
  const parts = ['At ' + width + 'px, this section has ' + pair(seen.padding, 'padding') + (margin ? ' and ' + margin : '') + '.'];
  if (seen.waitingForEntrance) parts.push('Its entrance animation has yet to start.');
  for (const [index, side] of [first, second].entries()) {
    const gap = seen.separation?.[index];
    const facing = seen.facingPadding?.[index];
    if (gap && gap > 0) parts.push('The next box ' + side + ' is ' + gap + 'px away.');
    if (gap && gap < 0) parts.push('The box ' + side + ' overlaps by ' + -gap + 'px.');
    if (facing) parts.push('The box ' + side + ' has ' + facing + 'px of padding on the side facing this section.');
  }
  return parts.join(' ');
}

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
async function measuredPadding(host: ToolHost, focus: SpacingFocus) {
  const { scope, target, property, checkGaps } = focus;
  if (property !== 'paddingBlock' && property !== 'paddingInline') return;
  const axis = property === 'paddingBlock' ? 'vertical' : 'horizontal';
  const sizes = widths(scope);
  const reports = await inTurns(sizes, MEASURE_AT_ONCE, async (width) => {
    if (host.signal?.aborted || host.revision() !== focus.revision) return;
    return inspect(host, target, axis, width);
  });
  // A host without a preview may still have an explicit padding value. Never
  // combine measured and inferred values or infer margins from absent CSS.
  if (reports.every((r) => r && typeof r === 'object' && 'error' in r && typeof r.error === 'string' && !('targets' in r))) return null;
  const measured: number[] = [];
  for (const [i, report] of reports.entries()) {
    const seen = readSample(report, axis, sizes[i], focus.revision);
    if (!seen || seen.padding[0] !== seen.padding[1]) return;
    if (checkGaps && (!seen.separation || seen.separation.some(Boolean) || seen.margin.some((m) => m !== 0))) return;
    measured.push(seen.padding[0]);
  }
  return measured;
}

export async function measuredStep(host: ToolHost, focus: SpacingFocus) {
  const measured = await measuredPadding(host, focus);
  if (measured === undefined) return;
  return spacingStep(host.state(), focus, measured ?? undefined);
}

// Check the operation itself when a free-form instruction kept the wider
// menu available. The single-purpose tool already checks its own arguments,
// measures the preview and chooses the value before it calls apply.
export async function spacingProblem(host: ToolHost, target: SelectionTarget, text: string, operations: EditOperation[], revision: number) {
  if (target.partId || target.nested || target.itemId !== undefined || target.owner.kind !== 'page') return;
  const request = requestFor(text) ?? sectionConstraint(text);
  if (!request) return;
  const layers = rootLayers(host.state(), target);
  if (!layers) return;
  const { property, scope, value } = request;
  const required = 'Use ' + property + ' on the selected section itself at scope ' + scope + '.';
  const pair = SPACING_PAIRS[property];
  const keys = new Set<string>();
  let amount: StyleValue | null | undefined;
  for (const op of operations) {
    if (
      op.type !== 'node.setStyle' ||
      op.owner.kind !== 'page' ||
      op.owner.id !== target.owner.id ||
      op.nodeId !== target.nodeId ||
      (op.partId !== undefined && op.partId !== 'root') ||
      op.itemId !== undefined ||
      op.state ||
      op.scope !== scope ||
      keys.has(op.property)
    )
      return required;
    if (amount !== undefined && op.value !== amount) return required;
    amount = op.value;
    keys.add(op.property);
  }
  if (!(keys.size === 1 && keys.has(property)) && !(pair && keys.size === pair.length && pair.every((k) => keys.has(k)))) return required;
  if (value !== 'larger' && value !== 'smaller')
    return amount === value || (amount === '0' && value === '0px') ? undefined : required + ' Keep the requested value ' + value + '.';
  const focus: SpacingFocus = { ...request, name: 'set_selected_style', revision, target };
  const failure = required + ' Check that both sides become ' + value + ' and stay positive at every width.';
  if (!amount || !appliesToSection(layers, request)) return failure;
  const measured = await measuredPadding(host, focus);
  if (!measured || host.revision() !== revision || host.signal?.aborted || !sameSection(focus, host.selection?.())) return failure;
  const next = lengthsFor(host.state());
  for (const [index, w] of widths(scope).entries()) {
    const px = next(amount, w);
    if (px === undefined || px <= 0 || (value === 'larger' ? px <= measured[index] : px >= measured[index])) return failure;
  }
}
