/** A closed set of resolved properties shared by the preview and the reader.
 * Layout-specific properties are only measured on matching containers. */
export const ELEMENT_STYLES = [
  'display',
  'position',
  'color',
  'backgroundColor',
  'opacity',
  'fontFamily',
  'fontSize',
  'fontStyle',
  'fontWeight',
  'lineHeight',
  'letterSpacing',
  'textAlign',
  'textTransform',
  'borderRadius',
  'overflowX',
  'overflowY'
] as const;
export const CONTAINER_STYLES = ['rowGap', 'columnGap', 'alignItems', 'justifyContent'] as const;
export const GRID_STYLES = ['gridTemplateColumns', 'gridTemplateRows'] as const;
export const FLEX_STYLES = ['flexDirection', 'flexWrap'] as const;
/** Compare individual sides, including asymmetric or mixed declarations. Opt in so single-width reports stay compact. */
export const BOX_STYLES = [
  'direction',
  'writingMode',
  'boxSizing',
  'paddingBlockStart',
  'paddingBlockEnd',
  'paddingInlineStart',
  'paddingInlineEnd',
  'marginBlockStart',
  'marginBlockEnd',
  'marginInlineStart',
  'marginInlineEnd',
  'minBlockSize',
  'maxBlockSize',
  'minInlineSize',
  'maxInlineSize'
] as const;
export const MAX_STYLE_FIELDS = 8;
export const INSPECT_STYLES = [...BOX_STYLES, ...ELEMENT_STYLES, ...CONTAINER_STYLES, ...GRID_STYLES, ...FLEX_STYLES] as const;
export const MAX_COMPUTED_STYLE_LENGTH = 240;

export type SpacingAxis = 'vertical' | 'horizontal';
export function spacingFields(axis: SpacingAxis) {
  return axis === 'vertical'
    ? (['paddingBlockStart', 'paddingBlockEnd', 'marginBlockStart', 'marginBlockEnd', 'writingMode'] as const)
    : (['paddingInlineStart', 'paddingInlineEnd', 'marginInlineStart', 'marginInlineEnd', 'writingMode', 'direction'] as const);
}
