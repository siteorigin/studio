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

// Keep a promise to leave other screens alone only if it names screens
// outside the requested scope. Never drop a second edit or a contradiction.
function preserves(scope: Scope, phrase: string) {
  if (scope === 'base') return false;
  if (phrase === 'larger screens') return true;
  return phrase.split(' and ').every((s) => s === 'desktop' || (scope === 'tablet' ? /^(?:mobile|phones?)$/ : /^tablets?$/).test(s));
}

function scopedRequest(text: string) {
  if (text.length > 320 || !/^[a-z\d.,:?’' \t-]+$/i.test(text)) return;
  const original = text.trim().toLowerCase().replace(/\s+/g, ' ').replace(/\.$/, '');
  const keep = /[?.] (?:leave|keep) (.+) (?:alone|unchanged|the same|as is)$/.exec(original);
  const except = / without changing (.+)$/.exec(original);
  const scopes = new Set<Scope>();
  const command = original
    .slice(0, keep ? keep.index + 1 : except?.index)
    .replace(/\.$/, '')
    .replace(/^when (?:i read|someone reads|people read|viewed) (?=on )/, '')
    .replace(/^(phones?|mobile|tablets?) (?=[a-z ]+: )/, 'on $1 ')
    .replace(/\b(?:every|each|all) screen sizes?\b/g, 'all sizes')
    .replace(/\b(mobile|tablet|phone) size\b/g, '$1')
    .replace(
      /\b(?:on|for|at|across) (?:(?:a|my|the) )?(phones?|mobile|tablets?|all (?:sizes|screens|widths))(?: only)?\b[,:]?/g,
      (_, which: string) => {
        scopes.add(which.startsWith('all') ? 'base' : which.startsWith('tablet') ? 'tablet' : 'phone');
        return ' ';
      }
    )
    .replace(/,? please$/, '')
    .replace(/\b(?:please|the|this section['’]s)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (scopes.size !== 1) return;
  const [scope] = scopes;
  if ((keep && !preserves(scope, keep[1])) || (except && !preserves(scope, except[1]))) return;
  const polite = /^(?:can|could|would) you /;
  if (command.endsWith('?') && !polite.test(command)) return;
  const request = command
    .replace(polite, '')
    .replace(/ ?\?$/, '')
    .replace(/^cut down (?:on )?/, 'reduce ')
    .replace(/^get rid of /, 'remove ')
    .replace(/^remove all\b/, 'remove')
    .replace(/^padding: (\S+) (above and below(?: content)?|left and right)$/, 'padding $2: $1')
    .replace(
      /\b(?:white ?space|space|(?:breathing )?room) inside (top and bottom|left and right)(?: edges?)?(?: of (?:this )?section)?\b/g,
      '$1 padding'
    );
  return { scope, request };
}

// Only precise requests for one axis or one edge. Leave adjustments to child
// parts, questions, multiple actions and exact changes by an amount to the wider menu.
function requestFor(text: string) {
  const scoped = scopedRequest(text);
  if (!scoped) return;
  const { scope, request } = scoped;
  const phrase = request
    .replace(
      /\b(?:vertical padding|top and bottom padding|padding (?:on )?top and bottom|(?:padding|space|(?:breathing )?room) above and below(?: (?:it|content|this section))?)\b/g,
      '@block'
    )
    .replace(/\b(?:horizontal padding|side padding|left and right padding|padding (?:on )?(?:both sides|left and right))\b/g, '@inline')
    .replace(
      /^put (?:a )?(\S+) margin (above|below) (?:this )?section$/,
      (_, size, edge) => 'set @' + (edge === 'above' ? 'top' : 'bottom') + ' ' + size
    )
    .replace(/\b(top|bottom) margin\b/g, '@$1')
    .replace(/^(@\w+): /, 'set $1 ')
    .replace(/\s+\./g, '.');
  const explicit = /^(?:set|make|change|give) @(block|inline|top|bottom) (?:to )?(\d{1,3}(?:\.\d{1,3})?(?:px|rem))$/.exec(phrase);
  const put = /^put (\d{1,3}(?:\.\d{1,3})?(?:px|rem)) of @(block|inline)$/.exec(phrase);
  const adjust =
    /^(reduce|tighten|trim|decrease|increase|remove) @(block|inline)$/.exec(phrase) ??
    /^(?:give (?:this )?section|i want) (?:a (?:little|bit) )?(more|less) @(block|inline)$/.exec(phrase);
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
  const checkGaps = /\b(?:space|room)\b/.test(request);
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
  const [first, ...rest] = text
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .split(/[?.!] */);
  if (rest.some((s) => s && !/^(?:only explain|explain only|do not edit(?: the site)?|leave (?:the site|it) unchanged)$/.test(s))) return;
  const device = / (?:on|at|for) (?:(?:a|my|the) )?(mobile|phones?|tablets?|desktop)$/.exec(first);
  if (!device) return;
  const lead = /^(?:what(?: is|’s|'s) (?:(?:causing|creating) (?:all |so much )?)?(?:the )?|why is there (?:so much )?|how much )/;
  if (!lead.test(first)) return;
  const subject = first
    .slice(0, device.index)
    .replace(lead, '')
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
export async function measuredStep(host: ToolHost, focus: SpacingFocus) {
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
  if (reports.every((r) => r && typeof r === 'object' && 'error' in r && typeof r.error === 'string' && !('targets' in r)))
    return spacingStep(host.state(), focus);
  const measured: number[] = [];
  for (const [i, report] of reports.entries()) {
    const seen = readSample(report, axis, sizes[i], focus.revision);
    if (!seen || seen.padding[0] !== seen.padding[1]) return;
    if (checkGaps && (!seen.separation || seen.separation.some(Boolean) || seen.margin.some((m) => m !== 0))) return;
    measured.push(seen.padding[0]);
  }
  return spacingStep(host.state(), focus, measured);
}
