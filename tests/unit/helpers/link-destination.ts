import type { Locator } from 'playwright';

/** The Inspector's destination control of the first link in `scope`: one button, named for where the link goes. */
export const destination = (scope: Locator): Locator => scope.locator('.insp-link-to > button').first();

/** What the control says the link goes to: its name, after the field's own. */
export const destinationShown = async (scope: Locator): Promise<string> =>
  ((await destination(scope).getAttribute('aria-label')) ?? '').replace(/^.*?: /, '');

/** Open the control and choose the row whose name starts with `name`: a page, or a kind of link. */
export async function chooseDestination(scope: Locator, name: string): Promise<void> {
  const button = destination(scope);
  if ((await button.getAttribute('aria-expanded')) !== 'true') await button.click();
  await scope
    .getByRole('option', { name: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`) })
    .first()
    .click();
}

/** The names of the kinds of link the open list offers, in order, without the pages. */
export async function destinationKinds(scope: Locator): Promise<string[]> {
  const button = destination(scope);
  if ((await button.getAttribute('aria-expanded')) !== 'true') await button.click();
  const names = await scope.locator('[role="group"]:not([aria-label="Pages"]) > [role="option"] .insp-page-title').allInnerTexts();
  await button.click();
  return names;
}
