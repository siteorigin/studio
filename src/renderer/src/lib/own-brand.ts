/** The brand color an author chose for the site themselves, which a style variation would otherwise replace. */
import { sameValue } from '@engine/restore';
import { effectiveTokens } from '@engine/effective-tokens';
import { recordedVariation } from '@shared/style-variation';
import { parseColor } from '@shared/color';
import { contrastBetween } from '@shared/contrast';
import type { ProjectState, TokenValue } from '@shared/types';
import type { ThemePack } from '@catalogue/pack';

/** The brand color with the two made to go with it: its hover color and the text on it. */
const BRAND = ['color.brand', 'color.brand-strong', 'color.on-brand'];

/**
 * The site's brand colors as they are now, by their styles' IDs, when the brand color is one the author chose: neither
 * the theme's nor the variation's it starts from. All three, changed or not, since text and hover colors made for
 * another brand color can't be read on this one. None while the brand color is as the look gave it.
 */
export function ownBrandColors(state: ProjectState, theme: Pick<ThemePack, 'tokens'>): Array<[string, TokenValue]> {
  const brand = theme.tokens.find((t) => t.id === BRAND[0]);
  if (!brand || !Object.hasOwn(state.tokens.overrides, BRAND[0])) return [];
  const start = recordedVariation(state.tokens)?.tokens ?? {};
  if (sameValue(state.tokens.overrides[BRAND[0]], Object.hasOwn(start, BRAND[0]) ? start[BRAND[0]] : brand.value)) return [];
  return BRAND.flatMap((id): Array<[string, TokenValue]> => {
    const token = theme.tokens.find((t) => t.id === id);
    return token ? [[id, Object.hasOwn(state.tokens.overrides, id) ? state.tokens.overrides[id] : token.value]] : [];
  });
}

/** Whether the site's brand color is hard to tell from its background, as links and buttons in it need to be. */
export function brandFades(state: ProjectState): boolean {
  const color = (id: string) => {
    const value = effectiveTokens(state).find((t) => t.id === id)?.value;
    return typeof value === 'string' ? parseColor(value) : null;
  };
  const [brand, background] = [color(BRAND[0]), color('color.background')];
  return !!brand && !!background && contrastBetween(brand, background) < 3;
}
