/** Use a single palette across a set of measurements. An edit may add or
 * remove the dark palette. Light is the common default in that case. */
import { hasDarkPalette, type PaletteScheme } from '@shared/color-scheme';
import type { ProjectState } from '@shared/types';
import type { Studio } from './studio';

export function viewScheme(studio: Studio, state: ProjectState, requested?: PaletteScheme, before?: ProjectState) {
  const dual = hasDarkPalette(state.tokens);
  const wasDual = before ? hasDarkPalette(before.tokens) : dual;
  if (requested === 'dark' && !dual) return { error: 'This site has one palette. Omit scheme.' };
  if (requested === 'dark' && !wasDual) return { error: 'The starting revision has one palette. Choose light.' };
  const scheme: PaletteScheme | undefined =
    dual !== wasDual ? 'light' : (requested ?? (dual ? (studio.previewScheme() ?? 'light') : undefined));
  return { scheme };
}
