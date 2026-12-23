/**
 * The weight the icon picker shows Phosphor's icons in: the one last used, for every project. A convenience, so it may
 * be lost.
 */
import { isPhosphorWeight, type PhosphorWeight } from '@shared/icon-names';

const WEIGHT_KEY = 'siteorigin.icons.weight';

/** The weight last used; regular when none was kept. */
export function rememberedIconWeight(): PhosphorWeight {
  try {
    const v = globalThis.localStorage?.getItem(WEIGHT_KEY);
    return isPhosphorWeight(v) ? v : 'regular';
  } catch {
    return 'regular';
  }
}

/** Keep the weight for the next time the picker opens. */
export function rememberIconWeight(weight: PhosphorWeight): void {
  try {
    globalThis.localStorage?.setItem(WEIGHT_KEY, weight);
  } catch {
    // Not kept: the picker opens in regular next time.
  }
}
