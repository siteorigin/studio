/** Real chat orchestration, MCP and disk changes, one project and one undo history. Only the model and desktop are stand-ins. */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, expect, it } from 'vitest';
import { call, finish, setupInSession } from './helpers/agent-harness';
import { closeRigs, rig } from './helpers/agent-gateway';

afterEach(closeRigs);

async function connected() {
  const r = await rig();
  const { state } = r.session;
  const home = state.pages[state.site.homePageId];
  const node = home.nodes[home.rootIds[0]];
  if (node.kind !== 'instance') throw new Error('No hero');
  const owner = { kind: 'page' as const, id: home.id };
  const selection = { owner, instancePath: [node.id], nodeId: state.components[node.definitionId].parts.heading.nodeId, partId: 'heading' };
  const current = await r.studio.editor({ report: true });
  if (!('now' in current)) throw new Error('No canvas');
  r.studio.editor = async () => ({ ...current, now: { ...current.now, selection } });
  const target = { owner, nodeId: node.id, partId: 'heading' };
  const set = (text: string) => ({ operation: 'set_text', input: { target, field: 'heading', text } });
  const props = () => {
    const hero = r.session.state.pages[home.id].nodes[node.id];
    if (hero.kind !== 'instance') throw new Error('No hero');
    return hero.props;
  };
  const chat = (text: string, during?: () => Promise<void>) => {
    const env = setupInSession(
      r.session,
      [
        async () => {
          await during?.();
          return [call('write', 'set_selected_text', { field: 'heading', text })];
        },
        () => finish('Updated the heading.')
      ],
      { capabilities: { toolSelection: 'compact', contextWindowTokens: 16384 } }
    );
    return { env, run: () => env.run(`Change this heading to "${text}".`, { selection, selectionLabel: 'Heading' }) };
  };
  return { r, home, node, target, props, set, chat };
}

it('hands a selected part between the compact assistant and MCP, keeping the local call small and both changes undoable', async () => {
  const { r, target, props, set, chat } = await connected();
  const original = structuredClone(props());
  const first = 'Bespoke kitchens in Bath';
  const second = 'Handmade kitchens in Bath';
  const external = await r.call('studio_edit', { changes: [set(first)] });
  expect(external.body.status).toBe('applied');
  const { env, run } = chat(second);
  expect((await run()).result).toMatchObject({ status: 'completed', canUndo: true });
  const request = env.adapter.requests[0];
  expect(request.tools.map((t) => t.name)).not.toContain('apply_operations');
  expect(request.tools.find((t) => t.name === 'set_selected_text')?.parameters).toMatchObject({
    properties: { field: { enum: ['heading'] }, text: { type: 'string' } },
    required: ['field', 'text'],
    additionalProperties: false
  });
  expect(JSON.stringify(request.items)).toContain(first);
  expect(props()).toEqual({ ...original, heading: second });
  expect((await r.call('studio_context')).body).toMatchObject({
    can: { edit: true },
    editor: { selected: { target, text: { heading: second } } }
  });
  await r.session.undo();
  expect(props()).toEqual({ ...original, heading: first });
  await r.session.undo();
  expect(props()).toEqual(original);
});

it('blocks an outside write while chat owns the edit, and detects an overlapping proposal after chat finishes', async () => {
  const { r, node, props, set, chat } = await connected();
  const original = structuredClone(props());
  const { body } = await r.call('studio_edit', { changes: [set('Outside suggestion')], mode: 'preview' });
  const apply = () => r.call('studio_finish', { proposal: body.proposal, proposalVersion: body.proposalVersion, action: 'apply' });
  const activity: unknown[] = [];
  const inside = chat('Oak cabinets in Bath', async () => {
    activity.push((await r.call('studio_context')).body.can, await apply(), structuredClone(props()));
  });
  expect((await inside.run()).result).toMatchObject({ status: 'completed' });
  expect(activity).toEqual([
    expect.objectContaining({ edit: false, busy: expect.any(String) }),
    expect.objectContaining({ isError: true }),
    original
  ]);
  expect(await apply()).toMatchObject({ isError: true, body: { status: 'conflict', changed: false, conflicts: [{ nodeId: node.id }] } });
  expect(props()).toEqual({ ...original, heading: 'Oak cabinets in Bath' });
});

it('keeps an open code review across its own file notifications and protects an overlapping outside edit', async () => {
  const { r, props, set } = await connected();
  r.settings.developerMode = true;
  const original = structuredClone(props());
  const create = (name: string) => ({ operation: 'component.createCode', input: { name, source: '<p>£72 monthly</p>\n' } });
  const created = await r.call('studio_edit', { changes: [create('Rates'), create('Banner')] });
  expect(created.body.status).toBe('applied');
  const component = Object.values(r.session.state.components).find((c) => c.name === 'Rates')!;
  const input = { definitionId: component.id };
  const read = (proposal?: unknown) => r.call('studio_read', { operation: 'read_source', input, proposal });
  const initial = (await read()).body;
  const patch = {
    operation: 'apply_source_patch',
    input: { ...input, expectedHash: initial.hash, edits: [{ find: '£72', replace: '£70' }] }
  };
  const { body } = await r.call('studio_edit', { mode: 'preview', changes: [patch, set('Membership for £70')] });
  expect(body.status).toBe('proposed');
  const { proposal, proposalVersion } = body;
  expect(await r.session.reloadFromDisk()).toMatchObject({ ok: true });
  const review = (await read(proposal)).body;
  expect(review).toMatchObject({ source: '<p>£70 monthly</p>\n', fromRevision: initial.revision, saved: false });
  expect(review).not.toHaveProperty('stale');
  expect((await read()).body).toMatchObject({ revision: initial.revision, source: initial.source });

  const outside = '<p>£65 monthly</p>\n';
  writeFileSync(join(r.session.dir, component.sourcePath!), outside);
  expect(await r.session.reloadFromDisk()).toMatchObject({ ok: true });
  expect((await read(proposal)).body.stale).toBeTruthy();
  expect(await r.call('studio_finish', { proposal, proposalVersion, action: 'apply' })).toMatchObject({
    isError: true,
    body: { status: 'conflict', changed: false }
  });
  expect((await read()).body.source).toBe(outside);
  expect(props()).toEqual(original);
});

it('merges an unrelated style proposal after chat, retaining separate undo steps', async () => {
  const { r, home, props, chat } = await connected();
  const grid = Object.values(home.nodes).find((n) => n.kind === 'instance' && n.definitionId === 'foundation.features.grid')!;
  const change = {
    operation: 'style_element',
    input: { target: { pageId: home.id, nodeId: grid.id, partId: 'grid' }, scope: 'phone', styles: [{ property: 'columns', value: 1 }] }
  };
  const proposal = await r.call('studio_edit', { mode: 'preview', changes: [change], onlyPages: [home.id] });
  expect(proposal.body.status).toBe('proposed');
  const inside = chat('Studio visits in Bath');
  expect((await inside.run()).result).toMatchObject({ status: 'completed' });
  const before = r.session.state;
  const applied = await r.call('studio_finish', {
    proposal: proposal.body.proposal,
    proposalVersion: proposal.body.proposalVersion,
    action: 'apply'
  });
  expect(applied.body.status).toBe('applied');
  expect(props().heading).toBe('Studio visits in Bath');
  expect(r.session.state.pages[home.id].nodes[grid.id]).not.toEqual(grid);
  await r.session.undo();
  expect(r.session.state).toEqual(before);
});
