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
export const INSPECT_STYLES = [...ELEMENT_STYLES, ...CONTAINER_STYLES, ...GRID_STYLES, ...FLEX_STYLES] as const;
export const MAX_COMPUTED_STYLE_LENGTH = 240;
