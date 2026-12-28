/** The same physical sides in an answer on this device and an MCP comparison. */
import { z } from 'zod';
import { SPACING_STEPS } from '@catalogue/pack';
import { effectiveTokens } from '@engine/effective-tokens';
import { followToken } from '@shared/styles';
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
export function spacingSteps(state: ProjectState, current: readonly number[]) {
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
  const smaller = values.findLast((v) => v.px <= min - 0.5);
  const larger = values.find((v) => v.px >= max + 0.5);
  return {
    ...(smaller ? { smaller: { css: smaller.css, token: smaller.token } } : {}),
    ...(larger ? { larger: { css: larger.css, token: larger.token } } : {})
  };
}
