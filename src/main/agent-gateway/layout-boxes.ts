/** Compare rounded element bounds, line breaks and selected computed styles. */
import { isDeepStrictEqual } from 'node:util';
import { z } from 'zod';
import { COMPARE_LAYOUT_ARGS, compareLayoutProblem, comparisonFields } from '@agent/layout-args';
import { resolveLayoutTargets } from '@agent/layout-targets';
import { MAX_RESULT_CHARS } from '@agent/result';
import { viewScheme } from './view-scheme';
import { renderedPage, spacingReading, spacingSteps, type SpacingReading } from '@agent/spacing-readings';
import { MAX_COMPUTED_STYLE_LENGTH, type SpacingAxis } from '@shared/inspect-styles';
import { previewPage } from '@shared/inspect-target';
import { MEASURE_AT_ONCE } from '@shared/measuring-frame';
import { scopeForWidth } from '@shared/responsive-scopes';
import type { ElementRef, ProjectState } from '@shared/types';
import type { ListTarget } from '../capture-area';
import { rowTarget } from './picture-target';
import { originalPage, withPage } from './preview';
import type { QueryContext } from './queries';

const coordinate = z.number().int();
const size = coordinate.nonnegative();
const box = z.object({ x: coordinate, y: coordinate, width: size, height: size });
const flow = z.object({ widths: size.array().min(1).max(32), lastLineWords: size.max(1024) });
type TextLines = Array<z.infer<typeof flow> | null>;
const measurement = z.object({
  viewportWidth: size,
  documentWidth: size,
  documentHeight: size,
  targets: z.array(
    z.object({
      visible: z.boolean(),
      omittedElements: size.optional(),
      elements: z.array(
        z.object({
          measured: z.literal(true).optional(),
          visible: z.boolean(),
          box: box.nullable(),
          textFlow: flow.optional(),
          layout: z.unknown().optional(),
          waitingForEntrance: z.unknown().optional(),
          computed: z.record(z.string(), z.unknown()).optional()
        })
      )
    })
  )
});

type StyleIds = Array<number | null>;
type Properties = NonNullable<z.infer<typeof COMPARE_LAYOUT_ARGS>['styles']>;

/** Intern only the requested properties. A single style can apply to many
 * cards, widths and both sides of a proposal. IDs last for one reply. */
class StyleSets {
  readonly rows: Array<{ id: number } & Record<string, number | string | null>> = [];
  private readonly index = new Map<string, number>();

  constructor(private readonly properties: Properties) {}

  id(computed: Record<string, unknown> | undefined) {
    if (!computed) return null;
    const values: Record<string, string | null> = {};
    for (const name of this.properties) {
      const value = computed[name];
      // Never compare truncated font stacks or track lists by their shared prefix.
      values[name] =
        typeof value === 'string' && value.length && value.length <= MAX_COMPUTED_STYLE_LENGTH && !value.endsWith('…') ? value : null;
    }
    const key = JSON.stringify(values);
    const prior = this.index.get(key);
    if (prior) return prior;
    const id = this.rows.length + 1;
    this.rows.push({ id, ...values });
    this.index.set(key, id);
    return id;
  }

  comparison(styleIds: StyleIds, before?: StyleIds) {
    if (!before) return { styleIds };
    const complete = (id: number | null) => id !== null && !Object.values(this.rows[id - 1]).includes(null);
    const measured = styleIds.length > 0 && styleIds.length === before.length && styleIds.every(complete) && before.every(complete);
    const changed = !isDeepStrictEqual(styleIds, before);
    return { styleIds, ...(changed ? { beforeStyleIds: before } : {}), stylesChanged: measured ? changed : null };
  }
}

type Distances = Array<SpacingReading | null>;
type Boxes = Array<[number, number, number, number] | null>;
type View = {
  width: number;
  documentWidth: number;
  documentHeight: number;
  targets: Boxes[];
  text?: TextLines[];
  styles?: StyleIds[];
  spacing?: Distances[];
};

type Target = ElementRef | ListTarget;
function resolve(state: ProjectState, pageId: string, refs: z.infer<typeof COMPARE_LAYOUT_ARGS>['refs']): Target[] | string {
  const found = resolveLayoutTargets(
    state,
    pageId,
    refs.map((r) => (r.partId === undefined ? { ...r, itemId: undefined } : r))
  );
  if (!found.ok) return found.message;
  const targets: Target[] = [...found.targets];
  for (const [i, ref] of refs.entries()) {
    if (ref.itemId === undefined || ref.partId !== undefined) continue;
    const row = rowTarget(state, pageId, found.targets[i], ref.itemId, ref.field);
    if (typeof row === 'string') return 'Ref ' + (i + 1) + '. ' + row;
    targets[i] = row;
  }
  return targets;
}

function measured(
  report: unknown,
  width: number,
  expected: number,
  includeText?: boolean,
  sets?: StyleSets,
  axis?: SpacingAxis
): View | string {
  if (report && typeof report === 'object' && 'error' in report && typeof report.error === 'string') return report.error;
  if (axis && !renderedPage.safeParse(report).success)
    return 'The page did not render cleanly. Check inspect_layout at this width before comparing spacing.';
  const result = measurement.safeParse(report);
  if (!result.success || result.data.viewportWidth !== width || result.data.targets.length !== expected)
    return 'The layout measurement is incomplete. Retry with inspect_layout at this width.';
  const { documentWidth, documentHeight } = result.data;
  const targets: Boxes[] = [];
  const text: TextLines[] | undefined = includeText ? [] : undefined;
  const styles: StyleIds[] | undefined = sets ? [] : undefined;
  const spacing: Distances[] | undefined = axis ? [] : undefined;
  for (const [i, t] of result.data.targets.entries()) {
    if (t.omittedElements) return 'Ref ' + (i + 1) + ' has too many matches. Include an itemId or inspect that width with inspect_layout.';
    if (t.visible !== t.elements.some((e) => e.visible) || t.elements.some((e) => e.visible && !e.box))
      return 'The preview could not measure every visible element for ref ' + (i + 1) + '.';
    targets.push(t.elements.map(({ visible, box: b }) => (visible && b ? [b.x, b.y, b.width, b.height] : null)));
    text?.push(t.elements.map((e) => (e.visible && e.textFlow ? e.textFlow : null)));
    if (axis) spacing?.push(t.elements.map((e) => (e.box?.width && e.box.height ? spacingReading(e, axis) : null)));
    if (sets) styles?.push(t.elements.map((e) => sets.id(e.computed)));
  }
  return { width, documentWidth, documentHeight, targets, text, styles, spacing };
}

function wrapping(text?: TextLines, before?: TextLines) {
  if (!text) return {};
  if (!before) return { text };
  const complete = text.length > 0 && text.length === before.length && text.every(Boolean) && before.every(Boolean);
  const changed = !isDeepStrictEqual(text, before);
  return { text, ...(changed ? { beforeText: before } : {}), textChanged: complete ? changed : null };
}

function distances(readings: Distances | undefined, before?: Distances) {
  if (!readings) return {};
  if (!before) return { spacing: readings };
  const complete = (r: SpacingReading | null) => r?.separation && r.margin.every((n) => n !== null);
  const measured = readings.length > 0 && readings.length === before.length && readings.every(complete) && before.every(complete);
  // Animation state affects visibility, but does not itself change a distance.
  const values = (r: SpacingReading | null) => r && [r.padding, r.margin, r.separation, r.facingPadding];
  const changed = !isDeepStrictEqual(readings.map(values), before.map(values));
  return { spacing: readings, ...(changed ? { beforeSpacing: before } : {}), spacingChanged: measured ? changed : null };
}

function paddingSteps(state: ProjectState, views: View[], axis: SpacingAxis) {
  const widths = views.map((v) => v.width);
  const steps = views[0].targets.flatMap((_, i) => {
    const sizes: number[] = [];
    for (const v of views) {
      const row = v.spacing?.[i];
      if (row?.length !== 1 || !row[0] || row[0].padding[0] !== row[0].padding[1]) return [];
      sizes.push(row[0].padding[0]);
    }
    const pair = spacingSteps(state, sizes, widths, axis);
    return pair.smaller || pair.larger ? [{ ref: i + 1, ...pair }] : [];
  });
  return steps.length ? { paddingSteps: steps } : {};
}

function view({ width, documentWidth, documentHeight, targets, text, styles, spacing }: View, before?: View, sets?: StyleSets) {
  const changedRefs: number[] = [];
  const positions = targets.map((boxes, i) => {
    const ref = i + 1;
    const was = before?.targets[i];
    const moved = was && !isDeepStrictEqual(was, boxes);
    if (moved) changedRefs.push(ref);
    return {
      ref,
      boxes,
      ...(moved ? { before: was } : {}),
      ...distances(spacing?.[i], before?.spacing?.[i]),
      ...wrapping(text?.[i], before?.text?.[i]),
      ...(sets && styles ? sets.comparison(styles[i], before?.styles?.[i]) : {})
    };
  });
  return {
    width,
    viewport: scopeForWidth(width),
    documentWidth,
    documentHeight,
    targets: positions,
    ...(before ? { changedRefs } : {}),
    ...(before && before.documentWidth !== documentWidth ? { widthBefore: before.documentWidth } : {}),
    ...(before && before.documentHeight !== documentHeight ? { heightBefore: before.documentHeight } : {})
  };
}

async function read(state: ProjectState, input: z.infer<typeof COMPARE_LAYOUT_ARGS>, ctx: QueryContext) {
  const page = previewPage(state, input.pageId);
  if (!page) return 'Unknown page, entry or archive. Use a page ID, an entry ID or a public route.';
  const { widths, compare, refs } = input;
  const problem = compareLayoutProblem(input, !!ctx.proposalBase);
  if (problem) return problem;
  const base = compare && ctx.proposalBase;
  if (base && !originalPage(base.state, page)) return 'This page did not exist in the starting revision. Omit compare.';
  const { scheme, error } = viewScheme(ctx.studio, state, input.scheme, base?.state);
  if (error) return error;
  const found = resolve(state, page.id, refs);
  if (typeof found === 'string') return found;
  const original = base && resolve(base.state, page.id, refs);
  if (typeof original === 'string') return 'In the starting revision, ' + original + ' Omit compare to measure new elements.';
  for (const [i, was] of (original ?? []).entries()) {
    const current = found[i];
    if ('list' in was && (!('list' in current) || was.list !== current.list))
      return 'An item belonged to a different list in the starting revision. Compare its placement instead.';
  }
  const sets = input.styles && new StyleSets(input.styles);
  const sample = (snapshot: ProjectState, targets: Target[]) =>
    withPage(ctx, snapshot, page.id, async (visit) => {
      if ('error' in visit) return visit.error;
      const views: View[] = [];
      // One measurement per hidden window. Keep the snapshot mounted until every started
      // measurement settles, even if a different width failed or the caller canceled.
      const options = {
        targets,
        scheme,
        ...(input.text || sets || input.spacing ? { computed: true, styleFields: comparisonFields(input) ?? [] } : {})
      };
      for (let start = 0; start < widths.length; start += MEASURE_AT_ONCE) {
        const batch = widths.slice(start, start + MEASURE_AT_ONCE);
        const measuredWidths = await Promise.allSettled(
          batch.map(async (width) => {
            ctx.signal.throwIfAborted();
            return visit.inspect(width, options);
          })
        );
        ctx.signal.throwIfAborted();
        for (const [i, result] of measuredWidths.entries()) {
          if (result.status === 'rejected') throw result.reason;
          const row = measured(result.value, batch[i], targets.length, input.text, sets, input.spacing);
          if (typeof row === 'string') return batch[i] + ' px. ' + row;
          views.push(row);
        }
      }
      return views;
    });
  const now = await sample(state, found);
  if (typeof now === 'string') return now;
  const before = base && original && (await sample(base.state, original));
  if (typeof before === 'string') return 'Starting revision, ' + before;
  const answer = {
    pageId: page.id,
    scheme,
    refs,
    ...(base ? { comparedWithRevision: base.revision } : {}),
    units:
      'Refs start at 1. Boxes in DOM order are [x, y, width, height] in rounded CSS pixels from the page top left. A hidden match is null. An empty list means no matches. Geometry only.',
    ...(input.spacing
      ? {
          spacingAxis: input.spacing,
          spacingUnits:
            'CSS pixels in ' +
            (input.spacing === 'vertical' ? 'top, bottom' : 'left, right') +
            ' order. Separation to nearby boxes can include margins. facingPadding is on those boxes. Null means no reading. spacingChanged compares complete distances. paddingSteps suggests {token} for equal sides across these widths. For a responsive step with by, use css as written. changedRefs compares boxes only.',
          ...paddingSteps(state, now, input.spacing)
        }
      : {}),
    ...(input.text
      ? {
          textUnits:
            'Occupied line widths in rounded CSS pixels before clipping. lastLineWords counts words ending on the last line. Null means unavailable. changedRefs compares boxes only.'
        }
      : {}),
    ...(sets
      ? {
          styleSets: sets.rows,
          styleUnits:
            'styleIds follow boxes. Match each ID to a styleSets entry. Null means missing, inapplicable or too long. stylesChanged compares complete CSS values only. changedRefs compares boxes only.'
        }
      : {}),
    views: now.map((v, i) => view(v, before?.[i], sets))
  };
  if (JSON.stringify(answer).length > MAX_RESULT_CHARS - 1000) return 'The complete comparison is too long. Request fewer refs or widths.';
  return answer;
}

export const layoutBoxes = {
  id: 'compare_layout',
  title: 'Compare element positions and sizes across widths',
  summary:
    'Measure boxes, spacing, selected CSS values and text wrapping across breakpoints without images. Check card positions, phone stacking, hidden elements or what moved in a proposal.',
  detail:
    'Give the same refs as inspect_layout. Each view lists boxes in DOM order. Use itemId to follow a row through a reorder. Add field instead of partId for one marked text field in that row. With compare saved, changedRefs lists changed boxes. With text, target a heading or paragraph. The first three matches can report occupied lines in one horizontal flow. textChanged compares line widths and the last line word count, separately from boxes. Use spacing to separate padding, margins and the space to nearby boxes. With styles, request up to eight computed properties including those used for spacing. styleIds refer to styleSets across all widths. stylesChanged compares these values in the first three matches. Null means incomplete. Use studio_look to check appearance and inspect_layout to trace gaps and collapsed margins.',
  area: 'check',
  keywords: [
    'breakpoint',
    'responsive',
    'widths',
    'geometry',
    'stacked',
    'stack',
    'columns',
    'cards',
    'bounds',
    'moves',
    'moved',
    'positions',
    'move',
    'compare',
    'changes',
    'boxes',
    'shift',
    'wrap',
    'wrapping',
    'text',
    'lines',
    'line breaks',
    'headline',
    'widow',
    'orphan',
    'computed',
    'CSS',
    'font size',
    'font weight',
    'letter spacing',
    'line height',
    'typography',
    'color',
    'spacing',
    'padding',
    'margins',
    'grid tracks'
  ],
  related: ['inspect_layout', 'inspect_styles', 'check_responsive', 'inspect_outline', 'studio_look'],
  schema: COMPARE_LAYOUT_ARGS,
  read
} as const;
