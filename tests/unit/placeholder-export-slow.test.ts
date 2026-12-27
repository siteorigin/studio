import { expect, it } from 'vitest';
import { createStarterState } from '@catalogue/starters';
import { placeholderImageCount } from '@generator/checks';
import { generateProject, pageFile } from '@generator/index';
import { renderRoute } from './fixtures/render-route';

// Compare the warning given at delivery to the markup the Svelte build
// actually returns to visitors. Optional portraits should never add boxes.
it.each([false, true])('counts only the empty boxes in the generated starter (pictures = %s)', async (pictures) => {
  const state = createStarterState('business', 'North Studio', pictures);
  const files = generateProject(state);
  let visible = 0;
  for (const page of Object.values(state.pages)) {
    const html = await renderRoute(files, pageFile(page));
    visible += [...html.matchAll(/<[^>]*\bclass="[^"]*\bso-img--placeholder\b[^"]*"/g)].length;
  }
  expect(visible).toBe(pictures ? 0 : 6);
  expect(placeholderImageCount(state)).toBe(visible);
});
