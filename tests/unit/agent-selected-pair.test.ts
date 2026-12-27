/** The user can ask for two visible fields of one selected plan. */
import { expect, it, vi } from 'vitest';
import { createStarterState } from '@catalogue/starters';
import { placementItems } from '@shared/item-styles';
import { applyOperations } from '@pipeline/apply';
import type { InstanceNode, ElementRef } from '@shared/types';
import { authorityFor, checkAuthority, pickedItemText } from '@agent/scope';
import { selectedText, selectionTarget, selectionTools } from '@agent/selection';
import { codePartTexts } from '../../src/main/codecheck';
import { call, finish, setupInSession } from './helpers/agent-harness';
import { deviceProject, deviceRun } from './helpers/device-run';

const request = 'Rename this plan to Basic and change its price to £20';
function plans() {
  const base = createStarterState('blank', 'Consulting', false);
  const owner = { kind: 'page' as const, id: base.site.homePageId };
  const nodeId = 'n_prices';
  const { state } = applyOperations(base, [
    { type: 'node.insert', owner, componentId: 'pricing.plans', parentId: null, newNodeId: nodeId }
  ]);
  const node = state.pages[owner.id].nodes[nodeId] as InstanceNode;
  const def = state.components[node.definitionId];
  const rows = placementItems(def, node, 'plans');
  const itemId = rows[1].id;
  const selection: ElementRef = { owner, instancePath: [nodeId], nodeId: def.parts.plan.nodeId, partId: 'plan', itemPath: [itemId] };
  const bind = 'plans.name#' + itemId;
  const context = { scope: 'selection' as const, selection, selectionText: bind, selectionLabel: 'Plan' };
  const operation = { type: 'instance.setProp' as const, owner, nodeId, prop: 'plans', itemId, value: { name: 'Basic', price: '£20' } };
  return { state, selection, bind, itemId, context, operation, rows, def };
}

it('lets a hosted assistant set two requested properties of a clicked plan in one operation and Undo', async () => {
  const { state, context, operation } = plans();
  const session = await deviceProject(state);
  const before = structuredClone(session.state);
  const host = setupInSession(session, [
    () => [
      call('edit', 'apply_operations', {
        operations: [operation],
        expectedRevision: session.revision,
        summary: 'Update the plan and its price'
      })
    ],
    () => finish('Changed the plan and price.')
  ]);
  try {
    const { runId, result } = await host.run(request, context);
    expect(result).toMatchObject({ status: 'completed', canUndo: true });
    expect(session.state).toEqual(applyOperations(before, [operation]).state);
    expect((await host.orch.undoTurn(runId)).ok).toBe(true);
    expect(session.state).toEqual(before);
  } finally {
    await host.orch.close();
  }
});

it('drops a queued pair if the author withdraws it before save', async () => {
  const { state, context, operation } = plans();
  const session = await deviceProject(state);
  const before = structuredClone(session.state);
  const host = setupInSession(session, [
    () => [call('edit', 'apply_operations', { operations: [operation], expectedRevision: session.revision, summary: 'Reprice' })],
    () => finish('Kept the plan unchanged.')
  ]);
  const original = session.apply.bind(session);
  let withdrawn = false;
  vi.spyOn(session, 'apply').mockImplementationOnce((...args) => {
    withdrawn = host.orch.steer(host.orch.runId!, 'Cancel the change and keep the original.').ok;
    return original(...args);
  });
  try {
    const { result } = await host.run(request, context);
    expect(withdrawn).toBe(true);
    expect(session.state).toEqual(before);
    expect(result?.canUndo).toBe(false);
  } finally {
    await host.orch.close();
  }
});

it('also runs the paired update from a compact hosted menu', async () => {
  const { state, context, operation } = plans();
  const session = await deviceProject(state);
  const before = structuredClone(session.state);
  const host = setupInSession(
    session,
    [
      () => [call('edit', 'edit_selected_list', { action: 'update', prop: 'plans', fields: operation.value })],
      () => finish('Changed the plan.')
    ],
    { capabilities: { contextWindowTokens: 32000, toolSelection: 'compact', prompt: 'minimal' } }
  );
  try {
    const { runId, result } = await host.run(request, context);
    expect(host.adapter.requests[0].tools.map((tool) => tool.name)).toContain('edit_selected_list');
    expect(result).toMatchObject({ status: 'completed', canUndo: true });
    expect(session.state).toEqual(applyOperations(before, [operation]).state);
    expect((await host.orch.undoTurn(runId)).ok).toBe(true);
    expect(session.state).toEqual(before);
  } finally {
    await host.orch.close();
  }
});

it.each([true, false])('reviews the exact pair on device as a single edit, preserving unrelated values, accept %s', async (accept) => {
  const { state, context, operation } = plans();
  const session = await deviceProject(state);
  const before = structuredClone(session.state);
  const run = await deviceRun(session, 'Please rename this plan to “Basic” and set its price to “£20”.', context, [{ say: 'No change.' }], {
    answer: (choices) => (accept ? choices[1] : choices[0])
  });
  expect(run.inputs).toHaveLength(0);
  expect(run.questions).toEqual([{ text: 'Change just this item?', detail: expect.stringMatching(/Basic[\s\S]+£20/) }]);
  if (!accept) {
    expect(run.result.status).toBe('no-changes');
    expect(session.state).toEqual(before);
    return;
  }
  expect(run.result).toMatchObject({ status: 'completed', canUndo: true });
  expect(session.state).toEqual(applyOperations(before, [operation]).state);
  expect((await run.undo()).ok).toBe(true);
  expect(session.state).toEqual(before);
});

it('exposes just the verified fields on the same row and requires the requested values together', async () => {
  const { state, selection, bind, itemId, operation, rows, def } = plans();
  const hit = await pickedItemText(state, selection, bind, codePartTexts, request);
  const texts = hit!.texts;
  const target = { ...selectionTarget(selection)!, itemId, texts };
  expect(selectedText(state, target)).toEqual({ 'plans.name': rows[1].name, 'plans.price': rows[1].price });
  const tools = selectionTools(state, target, { compact: true, simpleText: true });
  expect(tools?.map((t) => t.name)).toEqual(['edit_selected_list']);
  const schema = tools![0].parameters as { properties: { fields: { properties: object; required: string[] } } };
  expect(Object.keys(schema.properties.fields.properties).sort()).toEqual(['name', 'price']);
  expect(schema.properties.fields.required.toSorted()).toEqual(['name', 'price']);
  const limit = authorityFor(selection, 'Plan', null, state);
  if (limit.kind !== 'selection' || !limit.part) throw Error('expected selected plan');
  Object.assign(limit.part, { itemId, texts });
  const check = (op: typeof operation | (Omit<typeof operation, 'value'> & { value: unknown })) => checkAuthority(state, [op], limit);
  expect(check(operation)).toBeNull();
  expect(check({ ...operation, itemId: rows[0].id })).toBeTruthy();
  expect(check({ ...operation, value: { name: 'Basic' } })).toBeTruthy();
  expect(check({ ...operation, value: { ...operation.value, period: 'per class' } })).toBeTruthy();
  expect(check({ ...operation, value: { ...operation.value, price: '£40' } })).toBeTruthy();
  def.source += '\n';
  expect(check(operation)).toBeTruthy();
});

it('keeps a single field for advice, deferred edits, another row, unrelated text and unverified siblings', async () => {
  const { state, selection, bind } = plans();
  const all = await codePartTexts(state.components['foundation.pricing.plans'].source!);
  if (!all) throw Error('missing parts');
  const read = async () => all;
  for (const text of [
    undefined,
    'Rename this plan to Basic.',
    'Set the price to £20.',
    'Do not ' + request,
    'Should we ' + request + '?',
    request + ' tomorrow',
    request + ' but leave it as it is.',
    request + ' and rename all the others.',
    request.replace('this', 'another'),
    request.replace('its', 'the next plan’s'),
    'Rename this plan to “Basic and change its price to £20”.'
  ]) {
    expect((await pickedItemText(state, selection, bind, read, text))?.texts.paths, text).toEqual(['plans.name']);
  }
  const part = all.plan;
  const limited = async () => ({ plan: { ...part, paths: ['plans.name'], itemMarkers: ['plans.name'] } });
  expect((await pickedItemText(state, selection, bind, limited, request))?.texts.paths).toEqual(['plans.name']);
});
