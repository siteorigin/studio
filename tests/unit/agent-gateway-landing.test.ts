/** A draft may agree with the author everywhere it writes and still depend
 * on something the author changed. Check the actual result of finishing it. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { afterEach, expect, it } from 'vitest';
import { createStarterState } from '@catalogue/starters';
import { applyOperations } from '@pipeline/apply';
import type { EditOperation } from '@shared/ops';
import { closeRigs, rig, type Rig } from './helpers/agent-gateway';

afterEach(closeRigs);
const owner = (id: string) => ({ kind: 'page' as const, id });
const spare = 'pg_winter';
const page = { type: 'page.create', pageId: spare, title: 'Winter', route: '/winter/' } as const;

async function hand(r: Rig, ...operations: EditOperation[]) {
  const result = await r.session.apply({ operations }, { source: 'user', label: 'Edited by hand', codeAllowed: true });
  expect(result.ok, result.error?.message).toBe(true);
}

async function preview(r: Rig, operation: string, input: object, extend?: object) {
  const { body } = await r.call('studio_edit', { mode: 'preview', changes: [{ operation, input }], ...extend });
  expect(body.status, JSON.stringify(body)).toBe('proposed');
  return { proposal: body.proposal, proposalVersion: body.proposalVersion };
}

async function refused(r: Rig, draft: object, status = 'refused') {
  const state = structuredClone(r.session.state);
  const history = r.session.historyInfo();
  const { body, isError } = await r.call('studio_finish', { ...draft, action: 'apply' });
  expect(isError, JSON.stringify(body)).toBe(true);
  expect(body.status).toBe(status);
  expect(r.session.state).toEqual(state);
  expect(r.session.historyInfo()).toEqual(history);
  return body;
}

it.each([{ passwordProtected: true }, { draft: true }])('will not make a page Home after the author sets %j', async (update) => {
  const r = await rig();
  const pageId = r.session.state.site.pageOrder.at(-1)!;
  const draft = await preview(r, 'page.setHome', { pageId });
  await hand(r, { type: 'page.update', pageId, ...update });
  await refused(r, draft);
  expect(r.session.state.site.homePageId).not.toBe(pageId);
});

it('keeps the newer page when a pending removal now covers the author’s work', async () => {
  const r = await rig();
  await hand(r, page);
  const draft = await preview(r, 'page.remove', { pageId: spare });
  await hand(r, { type: 'page.update', pageId: spare, title: 'Winter opening times' });
  await refused(r, draft, 'conflict');
  expect(r.session.state.pages[spare].title).toBe('Winter opening times');
});

it('refuses a button that would link to a page removed since review', async () => {
  const r = await rig();
  await hand(r, page);
  const home = r.session.state.pages[r.session.state.site.homePageId];
  const [nodeId, prop] = Object.values(home.nodes).flatMap((n) =>
    n.kind === 'instance'
      ? Object.entries(n.props)
          .filter(([, v]) => v && typeof v === 'object' && 'type' in v && v.type === 'page')
          .map(([name]) => [n.id, name])
      : []
  )[0];
  const draft = await preview(r, 'instance.setProp', { owner: owner(home.id), nodeId, prop, value: { type: 'page', target: spare } });
  await hand(r, { type: 'page.remove', pageId: spare });
  await refused(r, draft);
});

it('refuses moves that would detach both containers from the page', async () => {
  const r = await rig();
  const at = owner(r.session.state.site.pageOrder.at(-1)!);
  for (const id of ['n_left', 'n_right'])
    await hand(
      r,
      { type: 'node.insert', owner: at, parentId: null, primitive: 'container', newNodeId: id + 'outer' },
      { type: 'node.insert', owner: at, parentId: id + 'outer', primitive: 'container', newNodeId: id },
      { type: 'node.insert', owner: at, parentId: id, primitive: 'paragraph', text: 'Keep ' + id }
    );
  const draft = await preview(r, 'node.move', { owner: at, nodeId: 'n_left', parentId: 'n_right', index: 0 });
  await hand(r, { type: 'node.move', owner: at, nodeId: 'n_right', parentId: 'n_left', index: 0 });
  await refused(r, draft);
});

it('never applies a slot conversion that would empty a new placement', async () => {
  const r = await rig();
  const [, first, second] = r.session.state.site.pageOrder;
  const at = owner(first);
  await hand(
    r,
    { type: 'node.insert', owner: at, parentId: null, primitive: 'stack', newNodeId: 'n_card' },
    { type: 'node.insert', owner: at, parentId: 'n_card', primitive: 'container', newNodeId: 'n_content' },
    { type: 'node.insert', owner: at, parentId: 'n_content', primitive: 'paragraph', text: 'Firing every Thursday' }
  );
  await hand(r, { type: 'component.createFromNode', owner: at, nodeId: 'n_card', name: 'Firing card' });
  const def = Object.values(r.session.state.components).find((d) => d.name === 'Firing card')!;
  const root = def.tree!.nodes[def.tree!.rootIds[0]];
  if (!('children' in root) || !root.children) throw Error('Expected the card stack');
  const draft = await preview(r, 'component.containerToSlot', {
    definitionId: def.id,
    nodeId: root.children[0],
    slot: 'details',
    label: 'Details',
    keep: 'placements'
  });
  await hand(r, { type: 'node.insert', owner: owner(second), parentId: null, definitionId: def.id });
  await refused(r, draft);
});

it.each(['icon', 'sharing'])('retains an image newly used for %s', async (use) => {
  const state = createStarterState('business', 'Days', false);
  const assetId = 'as_square';
  const file = 'static/assets/square.png';
  const bytes = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  state.assets.assets[assetId] = {
    id: assetId,
    file,
    bytes: bytes.length,
    kind: 'image',
    width: 512,
    height: 512,
    name: 'Square',
    mime: 'image/png',
    hash: 'as_square',
    createdAt: '2026-01-01T00:00:00.000Z'
  };
  const r = await rig({ state });
  const path = join(r.session.dir, file);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, bytes);
  const draft = await preview(r, 'asset.remove', { assetId });
  await hand(
    r,
    use === 'icon'
      ? { type: 'site.update', favicon: assetId }
      : { type: 'page.update', pageId: state.site.pageOrder[1], socialImage: assetId }
  );
  await refused(r, draft);
});

const notice = 'code.notice-abcde',
  badge = 'code.badge-fghij';
const componentSource = (name: string, extra = '', use = '') => `<script>
${extra}  let { title, class: klass = '' } = $props();
</script>
<div class={klass}><h2 data-so-prop="title">{title}</h2><p>${name}</p>${use}</div>
`;
async function components() {
  const start = createStarterState('business', 'Hours', false);
  const at = owner(start.site.pageOrder[1]);
  const create = (definitionId: string, name: string): EditOperation => ({
    type: 'component.createCode',
    definitionId,
    name,
    source: componentSource(name),
    properties: { title: { type: 'string', label: 'Title', default: 'Hello' } }
  });
  const { state } = applyOperations(start, [
    create(badge, 'Badge'),
    create(notice, 'Notice'),
    { type: 'node.insert', owner: at, parentId: null, definitionId: notice, newNodeId: 'n_notice' }
  ]);
  const r = await rig({ state });
  r.settings.developerMode = true;
  return { r, at };
}

it('protects a new import of the component the agent was removing', async () => {
  const { r } = await components();
  const draft = await preview(r, 'component.remove', { definitionId: badge });
  await hand(r, {
    type: 'component.updateSource',
    definitionId: notice,
    source: componentSource('Notice', "  import Badge from './Badge-fghij.svelte';\n", '<Badge />')
  });
  await refused(r, draft);
});

it('keeps the words typed while the property’s name was under review', async () => {
  const { r, at } = await components();
  const read = (await r.call('studio_read', { operation: 'read_source', input: { definitionId: notice } })).body;
  const draft = await preview(r, 'apply_source_patch', {
    definitionId: notice,
    expectedHash: read.hash,
    expectedPropertiesHash: read.propertiesHash,
    edits: [
      { find: '{ title,', replace: '{ heading,' },
      { find: 'data-so-prop="title">{title}', replace: 'data-so-prop="heading">{heading}' }
    ],
    properties: { heading: { type: 'string', label: 'Heading', default: 'Hello' } },
    renames: [{ from: 'title', to: 'heading' }]
  });
  await hand(r, { type: 'instance.setProp', owner: at, nodeId: 'n_notice', prop: 'title', value: 'Closed on Tuesdays' });
  await refused(r, draft);
});

it('retains a new text override when a proposal changes its type to number', async () => {
  const { r, at } = await components();
  const draft = await preview(r, 'component.setPropSchema', {
    definitionId: notice,
    prop: 'title',
    schema: { type: 'number', label: 'Days', default: 3 }
  });
  await hand(r, { type: 'node.insert', owner: at, parentId: null, definitionId: notice, props: { title: 'A fortnight' } });
  await refused(r, draft);
});

it('checks what all the steps together mean for visitor consent, even with no intervening edit', async () => {
  const r = await rig();
  const integrations = { googleAnalytics: { measurementId: 'G-SUMMER1234' } };
  await hand(r, { type: 'site.update', integrations, privacyConsent: true });
  const turnOff = { privacyConsent: false };
  const change = await r.call('studio_edit', { changes: [{ operation: 'site.update', input: turnOff }] });
  expect(change.isError).toBe(true);
  expect(r.asked).toHaveLength(1);
  const start = await preview(r, 'site.update', { integrations: { googleAnalytics: null } });
  const middle = await preview(r, 'site.update', turnOff, start);
  const last = await preview(r, 'site.update', { integrations }, middle);
  const result = await refused(r, last);
  expect(result.message).toMatch(/author/);
  expect(r.session.state.site.privacyConsent).toBe(true);
});

it('lands an independent multi-step insertion with its previewed IDs and a single undo step', async () => {
  const r = await rig();
  const at = owner(r.session.state.site.homePageId);
  const first = await preview(r, 'node.insert', { owner: at, parentId: null, primitive: 'stack', newNodeId: 'n_wrap' });
  const draft = await preview(r, 'node.insert', { owner: at, parentId: 'n_wrap', primitive: 'paragraph', text: 'Tuesday sessions' }, first);
  const other = r.session.state.site.pageOrder[1];
  await hand(r, { type: 'page.update', pageId: other, title: 'Handmade pots' });
  const before = structuredClone(r.session.state);
  const done = await r.call('studio_finish', { ...draft, action: 'apply' });
  expect(done.body.status, JSON.stringify(done.body)).toBe('applied');
  expect(r.session.state.pages[at.id].nodes.n_wrap).toBeDefined();
  await r.session.undo();
  expect(r.session.state).toEqual(before);
});

it('asks once before a live batch of steps would stop asking visitors, and puts all of them back on refusal', async () => {
  const r = await rig();
  const integrations = { googleAnalytics: { measurementId: 'G-SUMMER1234' } };
  await hand(r, { type: 'site.update', integrations, privacyConsent: true });
  const state = structuredClone(r.session.state);
  const history = r.session.historyInfo().entries;
  const changed = await r.call('studio_edit', {
    changes: [
      { operation: 'site.update', input: { integrations: { googleAnalytics: null } } },
      { operation: 'site.update', input: { privacyConsent: false } },
      { operation: 'site.update', input: { integrations } }
    ]
  });
  expect(changed.isError, JSON.stringify(changed.body)).toBe(true);
  expect(r.asked).toHaveLength(1);
  expect(JSON.stringify(r.asked[0])).toMatch(/Google Analytics/);
  expect(r.session.state).toEqual(state);
  expect(r.session.historyInfo().entries).toEqual(history);
  expect(r.session.activeRun).toBeFalsy();
});
