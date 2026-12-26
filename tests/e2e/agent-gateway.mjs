// An outside AI agent working in SiteOrigin Studio (src/main/agent-gateway): the official MCP SDK's client starts the
// bridge exactly as Settings says to, and drives the built app through it. The trials are the ones the design was held
// to: connect only once allowed; the simplest edit as one Undo; the pricing-page trial (stack the cards on phones, see
// it, decide) with the project untouched until applied; the author editing the same thing meanwhile; shared content; a
// check before launch; and the app closed and opened again under a connected agent.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { answerChoosers, chooseMenu, choosersShown, eventually, launch, scratch, step } from './harness.mjs';

const { WORK, cleanup } = scratch('agent-gateway');
const SHOTS = process.env.SHOTS;
let passed = false;
let app;
let win;
let client;

const start = async () => {
  ({ app, win } = await launch(WORK));
};
const call = async (name, args = {}) => {
  const r = await client.callTool({ name, arguments: args }, undefined, { timeout: 300_000 });
  return { body: JSON.parse(r.content[0].text), images: r.content.filter((c) => c.type === 'image'), isError: !!r.isError };
};
const ok = async (name, args) => {
  const r = await call(name, args);
  assert.ok(!r.isError, `${name} ${JSON.stringify(args)}: ${JSON.stringify(r.body)}`);
  return r;
};
const save = (name, image) => {
  if (!SHOTS) return;
  mkdirSync(SHOTS, { recursive: true });
  writeFileSync(join(SHOTS, name), Buffer.from(image.data, 'base64'));
};

try {
  await start();

  step('Settings lets agents connect, and gives the setup');
  await chooseMenu(app, process.platform === 'darwin' ? ['SiteOrigin Studio', 'Settings…'] : ['File', 'Settings…']);
  await win.getByRole('dialog').locator('.settings-body').getByRole('tab').first().waitFor();
  const toggle = win.locator('#settings-agent-access');
  assert.equal(await toggle.getAttribute('aria-checked').then((v) => v ?? 'false'), 'false', 'off by default');
  const file = join(WORK, 'userdata', 'agent-gateway.json');
  const setup = JSON.parse(await win.evaluate(async () => (await window.builder.app.agentAccess()).config)).mcpServers['siteorigin-studio'];
  const transport = new StdioClientTransport({ command: setup.command, args: setup.args, env: setup.env, stderr: 'inherit' });
  client = new Client({ name: 'Trial agent', version: '1.0.0' });
  await client.connect(transport);
  const { tools } = await client.listTools();
  assert.equal(tools.length, 8);
  const off = await call('studio_context');
  assert.equal(off.isError, true);
  assert.match(off.body.message, /Let AI agents on this computer connect/);

  await toggle.click();
  await eventually(() => assert.ok(JSON.parse(readFileSync(file, 'utf8')).socket));
  if (process.platform !== 'win32') assert.equal(statSync(file).mode & 0o777, 0o600);

  step('the same agent connects without being restarted, and Settings names it');
  const welcome = await ok('studio_context');
  assert.equal(welcome.body.project, null);
  await win.getByTestId('agent-status').getByText('Connected: Trial agent.').waitFor();
  if (SHOTS) {
    mkdirSync(SHOTS, { recursive: true });
    await win.getByTestId('agent-status').scrollIntoViewIfNeeded();
    await win.screenshot({ path: join(SHOTS, 'settings.png') });
  }
  await win.keyboard.press('Escape');

  step('it makes a website');
  const found = await ok('studio_find', { query: 'make a new website' });
  assert.equal(found.body.found[0].id, 'create_project');
  const made = await ok('studio_act', {
    operation: 'create_project',
    input: { name: 'Coast', parentDir: WORK, starter: 'business' }
  });
  console.log(JSON.stringify(made.body).slice(0, 600));
  let job = made.body;
  while (job.status === 'running') job = (await ok('studio_read', { operation: 'check_job', input: { job: job.job } })).body;
  const context = (await ok('studio_context')).body;
  assert.equal(context.pages.length, 3);
  const home = context.pages.find((p) => p.route === '/');

  step('the simplest edit: one call, one Undo');
  const read = async () => win.evaluate(async (id) => (await window.builder.project.snapshot()).state.pages[id], home.id);
  const heroOf = (page) => Object.values(page.nodes).find((n) => n.definitionId === 'foundation.hero.split');
  const before = heroOf(await read());
  const target = { pageId: home.id, nodeId: before.id };
  const t0 = Date.now();
  const edit = await ok('studio_edit', {
    changes: [{ operation: 'set_text', input: { target, field: 'heading', text: 'Calm rooms by the sea' } }],
    label: 'Fix the heading'
  });
  console.log(`${Date.now() - t0} ms`, JSON.stringify(edit.body));
  assert.equal(edit.body.status, 'applied');
  assert.equal(heroOf(await read()).props.heading, 'Calm rooms by the sea');
  await ok('studio_act', { operation: 'undo', input: { revision: edit.body.revision } });
  assert.equal(heroOf(await read()).props.heading, before.props.heading);

  step('stack the cards on phones, shown before it is decided');
  const page = await read();
  const saved = JSON.stringify(page);
  const grid = Object.values(page.nodes).find((n) => n.definitionId === 'foundation.features.grid');
  const proposed = await ok('studio_edit', {
    changes: [
      {
        operation: 'style_element',
        input: { target: { pageId: home.id, nodeId: grid.id, partId: 'grid' }, scope: 'phone', styles: [{ property: 'columns', value: 2 }] }
      }
    ],
    mode: 'preview',
    onlyPages: [home.id]
  });
  console.log(JSON.stringify(proposed.body));
  const { proposal } = proposed.body;
  let look;
  await eventually(
    async () => {
      look = await call('studio_look', { pageId: home.id, proposal, compare: true, widths: [390, 1280] });
      assert.ok(!look.isError && look.images.length, JSON.stringify(look.body));
    },
    120_000,
    1000
  );
  console.log(JSON.stringify(look.body));
  look.images.forEach((image, i) => save(`look-${i}.jpg`, image));
  assert.equal(look.body.views[0].compared.changed, true, 'the phone changed');
  assert.equal(look.body.views[1].compared, 'identical', 'the desktop did not');
  assert.equal(JSON.stringify(await read()), saved, 'the project is untouched');
  assert.equal((await ok('studio_finish', { proposal, action: 'apply' })).body.status, 'applied');
  assert.notEqual(JSON.stringify(await read()), saved);

  step('the author changes the same heading meanwhile, and keeps their words');
  const second = await ok('studio_edit', {
    changes: [{ operation: 'set_text', input: { target, field: 'heading', text: 'The agent’s words' } }],
    mode: 'preview'
  });
  await win.evaluate(
    ([id, nodeId]) =>
      window.builder.project.apply(
        { operations: [{ type: 'instance.setProp', owner: { kind: 'page', id }, nodeId, prop: 'heading', value: 'The author’s words' }] },
        { label: 'Edit heading' }
      ),
    [home.id, before.id]
  );
  const conflict = await call('studio_finish', { proposal: second.body.proposal, action: 'apply' });
  assert.equal(conflict.body.status, 'conflict', JSON.stringify(conflict.body));
  assert.equal(heroOf(await read()).props.heading, 'The author’s words');

  step('content every page shares says so first');
  const site = await win.evaluate(async () => (await window.builder.project.snapshot()).state.site);
  const footer = await ok('studio_edit', {
    changes: [
      {
        operation: 'set_text',
        input: {
          target: { owner: { kind: 'shell', id: 'footer' }, nodeId: site.shell.footer.rootIds[0] },
          field: 'tagline',
          text: 'Quiet rooms.'
        }
      }
    ],
    mode: 'preview'
  });
  assert.equal(footer.body.affected.pages, 'All 3 pages');
  await ok('studio_finish', { proposal: footer.body.proposal, action: 'discard' });

  step('a change on the project itself, a reach into the editor, and a check before launch');
  const post = await ok('studio_edit', {
    changes: [{ operation: 'define_collection', input: { action: 'create', collectionId: 'news', name: 'News' } }]
  });
  assert.equal(post.body.status, 'applied', JSON.stringify(post.body));
  assert.ok(await win.evaluate(async () => !!(await window.builder.project.snapshot()).state.collections.news), 'the collection is there');
  const about = context.pages.find((p) => p.route === '/about/');
  await ok('studio_act', { operation: 'show_in_editor', input: { pageId: about.id } });
  await eventually(async () => assert.equal((await ok('studio_context')).body.editor.page.id, about.id));
  const launchCheck = await ok('studio_read', { operation: 'check_launch' });
  assert.equal(launchCheck.body.published, false);
  const dest = join(WORK, 'site.zip');
  let zip = (await ok('studio_act', { operation: 'export_website', input: { path: dest, format: 'zip' } })).body;
  while (zip.status === 'running') zip = (await ok('studio_read', { operation: 'check_job', input: { job: zip.job } })).body;
  assert.ok(existsSync(dest), JSON.stringify(zip));

  step('Studio asks the author itself before anything is deleted for good');
  await ok('studio_act', { operation: 'save_version', input: { name: 'Before launch' } });
  const versions = () => win.evaluate(async () => (await window.builder.project.snapshot()).versions.list);
  const [version] = await versions();
  const remove = async () => {
    let r = await call('studio_act', { operation: 'delete_version', input: { id: version.id } });
    while (r.body.status === 'running') r = await call('studio_read', { operation: 'check_job', input: { job: r.body.job } });
    return r;
  };
  assert.match((await remove()).body.message, /chose not to go ahead/, 'closing the question is a no');
  assert.ok((await versions()).some((v) => v.id === version.id));
  await answerChoosers(app, [{ dialog: 'message', button: 'Delete' }]);
  const removed = await remove();
  assert.equal(removed.body.status, 'done', JSON.stringify(removed.body));
  assert.ok(!(await versions()).some((v) => v.id === version.id));
  const questions = (await choosersShown(app)).filter((q) => q.message === 'Delete the saved version “Before launch”?');
  assert.deepEqual(
    questions.map((q) => q.outcome),
    ['unanswered', 'chosen']
  );
  assert.match(questions[0].detail, /An AI agent connected/);

  step('the app is closed and opened again under the agent');
  await app.close();
  const left = JSON.parse(readFileSync(file, 'utf8'));
  assert.deepEqual([left.allowed, left.socket, left.token], [true, null, null], 'nothing is left to connect to');
  const closed = await call('studio_context');
  assert.equal(closed.isError, true);
  assert.match(closed.body.message, /isn’t running/);
  await start();
  await eventually(async () => assert.equal((await ok('studio_context')).body.project, null), 30_000);

  step('turned off, agents are disconnected at once');
  await win.evaluate(() => window.builder.app.setSettings({ agentAccess: false }));
  const barred = await call('studio_context');
  assert.match(barred.body.message, /Let AI agents on this computer connect/);
  passed = true;
  console.log('\nagent gateway: OK');
} finally {
  await client?.close().catch(() => undefined);
  await app?.close().catch(() => undefined);
  if (passed) cleanup();
}
