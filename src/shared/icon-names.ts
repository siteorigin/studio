/**
 * Which icons there are, by the value a design stores: a Lucide icon ("house") or a brand mark ("instagram") by its
 * name, and a Phosphor icon as "ph:house" (its regular weight) or "ph:house-bold" (another). Names only, so a value can
 * be checked without loading the drawings (icons.ts).
 */
import { BRANDS, LUCIDE, PHOSPHOR } from './icon-data/names.generated';

export const PHOSPHOR_WEIGHTS = ['thin', 'light', 'regular', 'bold', 'fill', 'duotone'] as const;
export type PhosphorWeight = (typeof PHOSPHOR_WEIGHTS)[number];
export type IconFamily = 'lucide' | 'phosphor' | 'brands';
export const PHOSPHOR_PREFIX = 'ph:';

/** Every Lucide icon, those the picker groups by use first. */
export const LUCIDE_NAMES: readonly string[] = LUCIDE.split(' ');
export const BRAND_NAMES: readonly string[] = BRANDS.split(' ');
/** Every Phosphor icon, without its prefix or a weight. */
export const PHOSPHOR_NAMES: readonly string[] = PHOSPHOR.split(' ');

const lucide = new Set(LUCIDE_NAMES);
const brands = new Set(BRAND_NAMES);
const phosphor = new Set(PHOSPHOR_NAMES);

export const isPhosphorWeight = (v: unknown): v is PhosphorWeight => (PHOSPHOR_WEIGHTS as readonly unknown[]).includes(v);

/** The Phosphor icon and weight a value names, or null when it names none. No icon's own name ends in a weight. */
export function phosphorIcon(value: string): { name: string; weight: PhosphorWeight } | null {
  if (!value.startsWith(PHOSPHOR_PREFIX)) return null;
  const name = value.slice(PHOSPHOR_PREFIX.length);
  if (phosphor.has(name)) return { name, weight: 'regular' };
  const at = name.lastIndexOf('-');
  const weight = name.slice(at + 1);
  // One value for each drawing: the regular weight is the name alone.
  return at > 0 && weight !== 'regular' && isPhosphorWeight(weight) && phosphor.has(name.slice(0, at))
    ? { name: name.slice(0, at), weight }
    : null;
}

/** The value that stores a Phosphor icon in a weight. */
export const phosphorValue = (name: string, weight: PhosphorWeight): string =>
  `${PHOSPHOR_PREFIX}${name}${weight === 'regular' ? '' : `-${weight}`}`;

/** The family of the bundled icon a value names, or null when it names none. */
export function iconFamily(value: string): IconFamily | null {
  return lucide.has(value) ? 'lucide' : brands.has(value) ? 'brands' : phosphorIcon(value) ? 'phosphor' : null;
}

export const isIconName = (value: unknown): value is string => typeof value === 'string' && iconFamily(value) !== null;
