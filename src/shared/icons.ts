/**
 * The bundled icons' drawings, by the value a design stores (icon-names.ts): Lucide's outlines, and Phosphor's and the
 * brands' filled shapes, all on one 24px grid and drawn the same way. Written by scripts/extract-icons.mjs. The data is
 * text until one of its icons is first asked for, so loading this costs little.
 */
import { DRAWINGS } from './icon-data/lucide.generated';
import { PATHS as BOLD } from './icon-data/phosphor-bold.generated';
import { PATHS as DUOTONE } from './icon-data/phosphor-duotone.generated';
import { PATHS as FILL } from './icon-data/phosphor-fill.generated';
import { PATHS as LIGHT } from './icon-data/phosphor-light.generated';
import { PATHS as REGULAR } from './icon-data/phosphor-regular.generated';
import { PATHS as THIN } from './icon-data/phosphor-thin.generated';
import { PHOSPHOR_NAMES, phosphorIcon, type PhosphorWeight } from './icon-names';

export type IconElement = [string, Record<string, string | number>];

/** The icon drawn when a name is unknown. */
export const FALLBACK_ICON = 'sparkles';

const PHOSPHOR: Record<PhosphorWeight, string> = {
  thin: THIN,
  light: LIGHT,
  regular: REGULAR,
  bold: BOLD,
  fill: FILL,
  duotone: DUOTONE
};
/** Phosphor draws on a 256px grid. */
const PHOSPHOR_SCALE = `scale(${24 / 256})`;

let outlines: Record<string, IconElement[]> | undefined;
let places: Map<string, number> | undefined;
const weights = new Map<PhosphorWeight, string[]>();
const drawn = new Map<string, IconElement[]>();

/** The drawing of the bundled icon `value` names, or undefined when it names none. */
export function iconDrawing(value: string): IconElement[] | undefined {
  const icon = phosphorIcon(value);
  if (!icon) {
    outlines ??= JSON.parse(DRAWINGS) as Record<string, IconElement[]>;
    return Object.hasOwn(outlines, value) ? outlines[value] : undefined;
  }
  let drawing = drawn.get(value);
  if (!drawing) {
    places ??= new Map(PHOSPHOR_NAMES.map((n, i) => [n, i]));
    let rows = weights.get(icon.weight);
    if (!rows) weights.set(icon.weight, (rows = PHOSPHOR[icon.weight].split('\n')));
    drawing = rows[places.get(icon.name)!].split('\t').map((path): IconElement => {
      // "~" marks a duotone's faint back layer.
      const back = path.startsWith('~');
      const attrs = { d: back ? path.slice(1) : path, fill: 'currentColor', stroke: 'none', transform: PHOSPHOR_SCALE };
      return ['path', back ? { ...attrs, opacity: 0.2 } : attrs];
    });
    drawn.set(value, drawing);
  }
  return drawing;
}

/** The drawing shown for `value`: its own, or the default icon's when it names none. */
export const shownDrawing = (value: string): IconElement[] => iconDrawing(value) ?? iconDrawing(FALLBACK_ICON)!;
