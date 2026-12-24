// Opening an older conversation puts the design it left on the canvas (#5170). This holds what the author is told of it
// in the app: the conversation list says so beforehand, a notice and the status bar say whose design is shown, and
// Publish changes opens the Publish dialog instead of sending it. Back at the design worked on, one click publishes.
// A scripted model drives the app's real adapter and orchestrator, and a fake Netlify stands in for the host.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { Session } from '../driver/session.ts';
import { eventually, scratch, step, withTimeout } from './harness.mjs';

const { WORK, SHOTS, cleanup } = scratch('older-chat-publish');
const session = new Session({ parentDir: WORK });
let passed = false;
let n = 0;
const ok = async (op, args, extra = {}) => {
  const reply = await session.call({ v: 1, id: `r${++n}`, op, ...(args ? { args } : {}), ...extra });
  assert.equal(reply.ok, true, `${op}: ${JSON.stringify(reply.error ?? {})}`);
  return reply.result;
};
const page = () => session.app.windows().find((w) => w.url().startsWith('app://editor/')) ?? session.page;
const TEAL = '#0f766e';
const CORAL = '#e8590c';

/** A whole-site request in the conversation shown, whose scripted answer changes the brand colour. */
async function recolor(text, brandColor) {
  await page().locator('.composer .scope-chip').click();
  await page()
    .getByRole('menuitemradio', { name: /^Whole site/ })
    .click();
  await ok('assistant.script', {
    steps: [
      { tool: 'request_tools', args: { groups: ['brand'] }, status: 'Getting the brand tool' },
      { tool: 'update_site_brand', args: { brandColor }, status: 'Changing the brand colour' },
      { tool: 'finish', args: { message: `The brand colour is ${brandColor} now.` } }
    ]
  });
  const box = page().getByRole('textbox', { name: 'Message', exact: true });
  await box.fill(text);
  const after = (await ok('assistant.observe', {})).next;
  await box.press('Enter');
  const run = await eventually(async () => {
    const { entries } = await ok('assistant.observe', { after });
    const started = entries.find((e) => e.type === 'run.started' && e.request.text === text);
    assert.ok(started, `a run started for "${text}"`);
    return started;
  }, 15000);
  assert.equal((await ok('assistant.wait', { runId: run.runId }, { timeoutMs: 30000 })).run.status, 'completed');
  await eventually(async () => assert.equal(await siteColor(), brandColor));
  return run.conversationId;
}
const siteColor = () =>
  page().evaluate(async () => {
    const { tokens } = (await window.builder.project.snapshot()).state;
    const brand = tokens.overrides['color.brand'];
    return typeof brand === 'string' ? brand : JSON.stringify(brand);
  });
const switcher = () => page().getByRole('dialog', { name: 'Conversations and branches' });
const deploys = () => session.app.evaluate(() => globalThis.__fakeNetlify.deploys);

try {
  await session.start({ fixture: 'business-v1' });
  await page().locator('.rail-right [data-rail="ai"]').click();

  step('a site with a host to publish to and its address set, before either conversation');
  await session.app.evaluate(() => {
    const hook = globalThis[Symbol.for('siteorigin.hostingTestHook')];
    const host = (globalThis.__fakeNetlify = { deploys: 0, live: null });
    hook.smokeFetch(async () => new Response('<!doctype html><title>Site</title>', { headers: { 'content-type': 'text/html' } }));
    const account = { id: 'acc-1', name: 'Harbour Lane' };
    const sites = [{ id: 'site-1', name: 'harbour', accountId: 'acc-1', kind: 'site', url: 'https://harbour.netlify.app/' }];
    hook.use('netlify', {
      capabilities: { targets: { site: { modes: ['static'], env: false, domains: false } } },
      verifyToken: async () => ({ accounts: [account], user: 'Sam Example' }),
      listSites: async () => ({ accounts: [account], sites, user: 'Sam Example' }),
      createSite: async () => sites[0],
      liveDeployment: async () => host.live,
      deployFiles: async () => (host.live = { deployId: `dep-${++host.deploys}`, deployedAt: new Date().toISOString(), url: sites[0].url })
    });
  });
  await page().evaluate(async () => {
    const { project } = window.builder;
    await project.hostingConnect('netlify', 'netlify-e2e-token-0123456789');
    await project.hostingSetBinding({
      provider: 'netlify',
      accountId: 'acc-1',
      kind: 'site',
      siteId: 'site-1',
      siteName: 'harbour',
      mode: 'static'
    });
    await project.apply({ operations: [{ type: 'site.update', baseUrl: 'https://harbour.netlify.app' }] }, { label: 'Author edit' });
  });

  step('two conversations each change the site');
  const older = await recolor('Make the brand colour deep teal', TEAL);
  await page().locator('#editor-ai').getByRole('button', { name: 'New conversation' }).click();
  const newer = await recolor('Make the brand colour coral', CORAL);
  assert.notEqual(older, newer);
  const button = page().getByTestId('publish-button');
  await eventually(async () => assert.equal(await button.getAttribute('data-one-click'), 'true'));

  step('the design worked on goes live first');
  const dialog = page().getByRole('dialog', { name: 'Publish your website' });
  const live = (count) =>
    withTimeout(
      eventually(async () => assert.equal(await deploys(), count), 240000, 500),
      250000,
      `Publish ${count}`
    );
  await button.click();
  await live(1);
  await eventually(async () => assert.match(await page().getByTestId('publish-popover').innerText(), /Your changes are live/), 30000);
  await page().keyboard.press('Escape');

  step('the conversation list says beforehand that opening the older one changes the canvas');
  await page().getByRole('button', { name: 'Conversations and branches' }).click();
  await switcher().waitFor();
  await page().screenshot({ path: join(SHOTS, 'older-chat-list.png') });
  assert.match(await switcher().innerText(), /puts its design on the canvas/);
  await switcher().locator(`[data-branch-row="${older}"]`).click();
  await eventually(async () => assert.equal(await siteColor(), TEAL, 'the design it left is on the site'));

  step('opened, the status bar says whose design is shown, and the notice stays');
  await page()
    .getByText(/Design from/)
    .first()
    .waitFor();
  const notice = page().getByText(/The canvas now shows the design this chat left/);
  await notice.waitFor();
  await page().waitForTimeout(500);
  await page().screenshot({ path: join(SHOTS, 'older-chat-opened.png') });

  step('Publish changes opens the Publish dialog and sends nothing');
  await button.click();
  await dialog.getByText(/Publishing the design from the chat “Make the brand colour deep teal”/).waitFor();
  await page().screenshot({ path: join(SHOTS, 'older-chat-publish.png') });
  assert.equal(await deploys(), 1, 'nothing more was sent');
  await page().locator('.modal-foot').getByRole('button', { name: 'Close' }).click();
  await dialog.waitFor({ state: 'hidden' });

  step('back at the design worked on, changed since, one click publishes it');
  await page().getByRole('button', { name: 'Conversations and branches' }).click();
  await switcher().locator(`[data-branch-row="${newer}"]`).click();
  await eventually(async () => assert.equal(await siteColor(), CORAL));
  await page().evaluate(() =>
    window.builder.project.apply({ operations: [{ type: 'site.update', name: 'Harbour Lane' }] }, { label: 'Author edit' })
  );
  await eventually(async () => assert.equal((await button.innerText()).trim(), 'Publish changes'));
  await button.click();
  await live(2);
  assert.equal(await dialog.count(), 0, 'the dialog never opened');
  assert.deepEqual(session.pageErrors, [], 'no page errors');
  assert.equal((await ok('session.close')).ended, 'quit');
  passed = true;
  console.log('\nolder-chat-publish: all checks passed');
} finally {
  await session.close({ failed: !passed }).catch(() => undefined);
  if (passed) cleanup();
}
