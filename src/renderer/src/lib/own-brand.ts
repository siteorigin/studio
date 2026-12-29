/** The brand color an author chose for the site themselves, which a style variation would otherwise replace. */
import { sameValue } from '@engine/restore';
import { effectiveTokens, siteTokens } from '@engine/effective-tokens';
import { recordedVariation } from '@shared/style-variation';
import { parseColor } from '@shared/color';
import { linkOf } from '@shared/styles';
import { contrastBetween } from '@shared/contrast';
import type { ProjectState, TokenDef, TokenValue } from '@shared/types';
import type { ThemePack } from '@catalogue/pack';

/** The brand color with the two made to go with it: its hover color and the text on it. */
const BRAND = ['color.brand', 'color.brand-strong', 'color.on-brand'];

/** A color of the site as it paints, followed through any style it is linked to; null when it leads to no plain color. */
function painted(tokens: readonly TokenDef[], id: string): string | null {
  const seen = new Set<string>();
  for (let at: string | null = id; at && !seen.has(at);) {
    seen.add(at);
    const value: unknown = tokens.find((t) => t.id === at)?.value;
    const next = linkOf(value, 'color');
    if (!next) return typeof value === 'string' ? value : null;
    at = next;
  }
  return null;
}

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
  const now = siteTokens(state.site.themeId, state.tokens, 'light', theme.tokens);
  return BRAND.flatMap((id): Array<[string, TokenValue]> => {
    const token = theme.tokens.find((t) => t.id === id);
    // The color itself, not the style it follows, which the other look may set.
    return token ? [[id, painted(now, id) ?? (Object.hasOwn(state.tokens.overrides, id) ? state.tokens.overrides[id] : token.value)]] : [];
  });
}

/** Whether the site's brand color is hard to tell from its background, as links and buttons in it need to be. */
export function brandFades(state: ProjectState): boolean {
  const tokens = effectiveTokens(state);
  const color = (id: string) => parseColor(painted(tokens, id) ?? '');
  const [brand, background] = [color(BRAND[0]), color('color.background')];
  return !!brand && !!background && contrastBetween(brand, background) < 3;
}
