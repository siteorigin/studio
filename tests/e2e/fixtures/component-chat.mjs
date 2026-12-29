import assert from 'node:assert/strict';
import { eventually, showRightPanel } from '../harness.mjs';

/** Start with a placement in the chat tab, then switch to the shared design with nothing selected. */
export async function componentChat(win, name) {
  await win.locator('.rail-right [data-rail="ai"]').click();
  if (!(await win.locator('[role="tree"][aria-label="Layers"]').first().isVisible()))
    await win.locator('.rail [aria-label="Layers"]').click();
  await win.locator('[role="tree"][aria-label="Layers"] .list-item', { hasText: name }).first().click();
  await showRightPanel(win, 'inspect');
  const compSection = win.locator('#dock-panel-inspect [data-section="component"] .section-head', { hasText: 'Component' });
  if ((await compSection.getAttribute('aria-expanded')) === 'false') await compSection.click();
  await win
    .locator('#dock-panel-inspect [data-section="component"]')
    .getByRole('button', { name: 'Edit everywhere…', exact: true })
    .click();
  await win
    .getByRole('dialog')
    .getByRole('button', { name: /Edit (everywhere|design)/ })
    .click();
  await win.locator('.mode-band').waitFor();
  // Entering selects the whole design; Escape steps back to its overview, with nothing selected.
  await win.keyboard.press('Escape');
  await eventually(async () => assert.equal(await win.locator('.ov-selected').count(), 0, 'the overview has nothing selected'));
  await win.locator('.mode-band').waitFor();

  if ((await win.locator('.rail-right [data-rail="ai"]').getAttribute('aria-pressed')) !== 'true')
    await win.locator('.rail-right [data-rail="ai"]').click();
  await win.getByRole('textbox', { name: 'Message' }).waitFor();
  await eventually(async () => assert.ok((await win.locator('.composer .composer-target .chip.def').innerText()).includes(name)));
}
