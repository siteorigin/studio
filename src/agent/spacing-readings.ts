/** The same physical sides in an answer on this device and an MCP comparison. */
import { z } from 'zod';
import { SPACING_STEPS } from '@catalogue/pack';
import { effectiveTokens } from '@engine/effective-tokens';
import { followToken, tokenVar } from '@shared/styles';
import { cssPx } from '@shared/css-pixels';
import { spacingFields, type SpacingAxis } from '@shared/inspect-styles';
import type { ProjectState } from '@shared/types';

// A partially rendered page can have plausible bounds and the wrong neighbours.
export const renderedPage = z.object({
  runtimeErrorCount: z.literal(0).optional(),
  runtimeErrors: z.array(z.unknown()).max(0).optional(),
  error: z.never().optional()
});

// No element names, selectors or text from the preview belong in the answer.
const edge = z.object({
  space: z.number(),
  paddingBottom: z.number().nonnegative().optional(),
  paddingTop: z.number().nonnegative().optional(),
  paddingRight: z.number().nonnegative().optional(),
  paddingLeft: z.number().nonnegative().optional()
});
const measurement = z.object({
  visible: z.boolean(),
  waitingForEntrance: z.literal(true).optional(),
  computed: z.record(z.string(), z.unknown()),
  layout: z
    .object({
      above: edge.optional(),
      below: edge.optional(),
      left: edge.optional(),
      right: edge.optional(),
      incomplete: z.boolean().optional()
    })
    .optional()
});
function pixels(value: unknown) {
  if (typeof value !== 'string' || value.length > 32 || !/^[-]?\d+(?:\.\d+)?px$/.test(value)) return null;
  return parseFloat(value);
}
type Pair = [number | null, number | null];
export type SpacingReading = {
  padding: [number, number];
  margin: Pair;
  separation: Pair | null;
  facingPadding: Pair | null;
  waitingForEntrance?: true;
};

export function spacingReading(element: unknown, axis: SpacingAxis): SpacingReading | null {
  const read = measurement.safeParse(element);
  if (!read.success) return null;
  const { visible, waitingForEntrance, computed, layout } = read.data;
  if ((!visible && !waitingForEntrance) || computed.writingMode !== 'horizontal-tb') return null;
  const horizontal = axis === 'horizontal';
  if (horizontal && computed.direction !== 'ltr' && computed.direction !== 'rtl') return null;
  const flip = horizontal && computed.direction === 'rtl';
  const [paddingStart, paddingEnd, marginStart, marginEnd] = spacingFields(axis);
  const first = pixels(computed[flip ? paddingEnd : paddingStart]);
  const second = pixels(computed[flip ? paddingStart : paddingEnd]);
  if (first === null || second === null || first < 0 || second < 0) return null;
  const leading = horizontal ? layout?.left : layout?.above;
  const trailing = horizontal ? layout?.right : layout?.below;
  const known = layout && !layout.incomplete;
  return {
    padding: [first, second],
    margin: [pixels(computed[flip ? marginEnd : marginStart]), pixels(computed[flip ? marginStart : marginEnd])],
    separation: known ? [leading?.space ?? null, trailing?.space ?? null] : null,
    facingPadding: known
      ? [
          leading ? (leading[horizontal ? 'paddingRight' : 'paddingBottom'] ?? 0) : null,
          trailing ? (trailing[horizontal ? 'paddingLeft' : 'paddingTop'] ?? 0) : null
        ]
      : null,
    ...(waitingForEntrance ? { waitingForEntrance } : {})
  };
}

// Return only neighbours that hold in the same direction at every width.
// Compare authored tokens by their current value, even after a theme change.
type SpacingStep = { css: string; token: string } | { css: string; by: string };
export function spacingSteps(
  state: ProjectState,
  current: readonly number[],
  widths: readonly number[],
  axis: SpacingAxis
): { smaller?: SpacingStep; larger?: SpacingStep } {
  if (!current.length || current.some((x) => !Number.isFinite(x) || x < 0)) return {};
  const tokens = effectiveTokens(state);
  const values = SPACING_STEPS.flatMap((token) => {
    const css = followToken(tokens, token);
    if (typeof css !== 'string' || css.length > 32 || !/^\d+(?:\.\d+)?(?:px|rem)$/.test(css)) return [];
    const px = cssPx(css, 1, 1);
    return px && Number.isFinite(px) ? [{ px, token, css }] : [];
  }).sort((a, b) => a.px - b.px);
  const min = Math.min(...current),
    max = Math.max(...current);
  // Moving to the next fixed token can double a narrow gutter, flatten a
  // responsive section, or be impossible at the top of the scale. Adjust a
  // matching site rule by a small step in that case. Derive no formula from
  // a single reading, a percentage of a container, or an arbitrary curve.
  const base = axis === 'vertical' ? 'space.section' : 'container.gutter';
  const rule = followToken(tokens, base);
  const followsRule =
    min >= 18 &&
    max - min >= 1 &&
    current.length === widths.length &&
    new Set(widths).size >= 3 &&
    typeof rule === 'string' &&
    rule.length <= 160 &&
    !rule.includes('%') &&
    widths.every((w, i) => {
      const px = cssPx(rule, w, w);
      return px !== null && Math.abs(px - current[i]) <= 0.02;
    });
  const offset =
    followsRule &&
    values
      .filter((v) => v.px >= 2 && v.px <= Math.min(12, min / 5))
      .sort((a, b) => Math.abs(a.px - min / 10) - Math.abs(b.px - min / 10))[0];
  function step(value: (typeof values)[number] | undefined, sign: '+' | '-') {
    if (offset && (!value || value.px < max / 2 || value.px > 1.5 * min)) {
      const css = 'calc(var(' + tokenVar(base) + ') ' + sign + ' var(' + tokenVar(offset.token) + '))';
      return { css, by: offset.css };
    }
    if (value) return { token: value.token, css: value.css };
  }
  const smaller = step(
    values.findLast((v) => v.px <= min - 0.5),
    '-'
  );
  const larger = step(
    values.find((v) => v.px >= max + 0.5),
    '+'
  );
  return { ...(smaller ? { smaller } : {}), ...(larger ? { larger } : {}) };
}
