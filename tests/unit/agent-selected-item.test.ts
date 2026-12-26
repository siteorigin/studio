import { afterEach, expect, it } from 'vitest';
import type { ElementRef, InstanceNode } from '@shared/types';
import type { EditOperation } from '@shared/ops';
import { placementItems } from '@shared/item-styles';
import { authorityFor, checkAuthority, pickedItemText } from '@agent/scope';
import { selectedText, selectionTarget, selectionTools } from '@agent/selection';
import { codePartTexts } from '../../src/main/codecheck';
import { localReviewDetails } from '@agent/local-review';
import { selectedItemReply } from '@agent/local-items';
import { closeRigs, rig } from './helpers/agent-gateway';

afterEach(closeRigs);

it('reviews the actual changed field for contradictory, ambiguous and wider instructions', async () => {
  const { state, owner, nodeId, itemId } = await menu();
  const review = (request: string, field = 'price', value = '£500') =>
    localReviewDetails(state, [{ type: 'instance.setProp', owner, nodeId, prop: 'items', itemId, field, value }], request, itemId);
  for (const request of [
    'Change the selected price to “£500”.',
    'Use “£500” as the price for the selected chair.',
    'Set this price to £500',
    'Please replace this with "£500".'
  ])
    expect(review(request).items, request).toBeUndefined();
  expect(review('Rename this item to “Chair in oak”.', 'name', 'Chair in oak').items).toBeUndefined();
  for (const request of [
    'Make the price for the lamp “£500”.',
    'Use “£500” as the price for the selected lamp.',
    'Keep this chair at £980. Change the desk to “£500” instead.',
    'Show me how it would look as “£500” but make no changes.',
    'Set all the prices to “£500”.',
    'Do not set this price to “£500”.',
    'Change this price to “£590”.',
    'Can we agree on “£500” or “£650”?',
    'Set this price to “£500”. Then move the chair.',
    'Set the selected description to “£500”.'
  ])
    expect(review(request).items, request).toEqual([expect.stringMatching(/Chair.*Price.*£980.*£500/s)]);
  expect(review('Make this price “£500”. Leave the name alone.', 'name').items).toEqual([expect.stringMatching(/Chair.*Name.*£500/s)]);
});

// Menu items are grouped by category. A price has an inline text marker,
// but no per-item style target. The same price can occur on several rows.
async function menu() {
  const r = await rig();
  const owner = { kind: 'page' as const, id: r.session.state.site.homePageId };
  const nodeId = 'n_prices';
  const items = ['Desk', 'Chair', 'Lamp'].map((name) => ({ name, price: '£980', category: name === 'Lamp' ? 'Lighting' : 'Office' }));
  const input = { owner, newNodeId: nodeId, componentId: 'pricing.menu', props: { items } };
  expect((await r.call('studio_edit', { changes: [{ operation: 'node.insert', input }] })).body.status).toBe('applied');
  const state = structuredClone(r.session.state);
  const node = state.pages[owner.id].nodes[nodeId] as InstanceNode;
  const def = state.components[node.definitionId];
  const rows = placementItems(def, node, 'items');
  const itemId = rows[1].id;
  const selection: ElementRef = { owner, nodeId: def.parts.price.nodeId, instancePath: [nodeId], partId: 'price' };
  const bind = 'items.price#' + itemId;
  return { r, state, owner, nodeId, node, rows, def, selection, bind, itemId };
}

it('only preflights a clear destination outside the exact field clicked on the canvas', async () => {
  const { state, selection, bind, itemId } = await menu();
  const at = await pickedItemText(state, selection, bind, codePartTexts);
  const target = { ...selectionTarget(selection)!, itemId, texts: at!.texts };
  const check = (request: string) => selectedItemReply(state, target, request);
  for (const question of [
    'Set the selected price to “£85”.',
    'Set the price of this item to “£104”.',
    'Change the chair to “£90”.',
    'Change this to “Update all the prices”.',
    'Replace “£980” with “£850”.',
    'Would you change the category to “Tables”?',
    'Set the name to “Kitchen chair”?',
    'Show me how this would look as “£0” and update the item.',
    'Set each word of the description to “sale”.',
    'Set the price to “£500”. Keep the name alone.',
    'Use “£69” as the price for the selected chair.',
    'Change the selected price to “£80” or “£90”.',
    'Set the selected price to “Make no changes.”'
  ])
    expect(check(question), question).toBeUndefined();
  expect(check('Change the selected name to “A chair”.')?.summary).toContain('Select its name');
  expect(check('Please change the lamp to “£80”.')?.summary).toContain('different item');
  expect(check('Update every description to “For sale”.')?.summary).toContain('whole section');
  expect(check('Preview “Sold out” without saving anything.')).toMatchObject({ replacementDraft: 'Sold out' });
  expect(check('Preview “<script>” without saving anything.')?.replacementDraft).toBeUndefined();
  expect(selectedItemReply(state, { ...target, itemId: 'gone' }, 'Set this name to “Chair”.')).toBeUndefined();
  expect(selectedItemReply(state, { ...target, texts: undefined }, 'Set this name to “Chair”.')).toBeUndefined();
});

it('passes the clicked row to an external editor, including when all prices read alike', async () => {
  const { r, owner, nodeId, selection, bind, itemId, state } = await menu();
  const editor = r.studio.editor;
  let selectionText: string | undefined = bind;
  r.studio.editor = async (...args) => {
    const answer = await editor(...args);
    if ('now' in answer) Object.assign(answer.now, { selection, selectionText });
    return answer;
  };
  const current = async () => ((await r.call('studio_context')).body.editor as { selected: unknown }).selected;
  const selected = (await current()) as { target: unknown; item: { prop: string; field: string } };
  const target = { owner, nodeId, itemId };
  expect(selected).toMatchObject({
    target,
    item: { prop: 'items', field: 'price', text: '£980' },
    next: expect.stringContaining('edit_list')
  });
  const input = { target: selected.target, prop: selected.item.prop, action: 'update', fields: { [selected.item.field]: '£1,040' } };
  const result = await r.call('studio_edit', { changes: [{ operation: 'edit_list', input }] });
  expect(result.body.status).toBe('applied');
  const expected = structuredClone(state);
  const node = expected.pages[owner.id].nodes[nodeId] as InstanceNode;
  (node.props.items as Array<{ price: string }>)[1].price = '£1,040';
  expect(r.session.state).toEqual(expected);
  expect(await current()).toMatchObject({ item: { text: '£1,040' } });
  await r.call('studio_act', { operation: 'undo', input: { revision: result.body.revision } });
  expect(r.session.state).toEqual(state);
  selectionText = undefined;
  expect(await current()).not.toHaveProperty('item');
  selectionText = 'items.price#removed';
  expect(await current()).not.toHaveProperty('target');
});

it('limits chat to the single plain field the owner clicked, including after a reorder', async () => {
  const { state, owner, nodeId, selection, bind, itemId, rows, node, def } = await menu();
  const at = await pickedItemText(state, selection, bind, codePartTexts);
  expect(at?.itemId).toBe(itemId);
  const texts = at!.texts;
  const target = { ...selectionTarget(selection)!, itemId, texts };
  const limit = authorityFor(selection, 'Prices', null, state);
  if (limit.kind !== 'selection' || !limit.part) throw new Error('Expected the price part');
  Object.assign(limit.part, { itemId, texts });
  expect(selectedText(state, target)).toEqual({ 'items.price': '£980' });
  expect(selectionTools(state, target, { simpleText: true, compact: true })?.map((t) => t.name)).toEqual(['set_selected_text']);
  const set = { type: 'instance.setProp', owner, nodeId, prop: 'items', itemId, value: { price: '£1,040' } } as const;
  const check = (op: EditOperation) => checkAuthority(state, [op], limit);
  expect(check(set)).toBeNull();
  expect(check({ ...set, itemId: rows[0].id })).toBeTruthy();
  expect(check({ ...set, value: { price: '£1,040', name: 'Different' } })).toBeTruthy();
  expect(check({ ...set, itemId: undefined, value: [] })).toBeTruthy();
  expect(check({ type: 'node.resetStyles', owner, nodeId, partId: 'price' })).toBeTruthy();
  expect(check({ type: 'instance.listRemove', owner, nodeId, prop: 'items', itemId })).toBeTruthy();
  node.props.items = [rows[1], rows[0], rows[2]];
  expect(selectedText(state, target)).toEqual({ 'items.price': '£980' });
  def.source += '\n';
  expect(check(set)).toBeTruthy();
});

it('declines missing, redirected, unverified, stale and collection-backed text markers', async () => {
  const { state, selection, bind, node, rows, def } = await menu();
  const read = (ref: ElementRef, marker = bind) => pickedItemText(state, ref, marker, codePartTexts);
  for (const marker of ['', 'price', 'items.name#' + rows[1].id, 'items.price#gone', 'items.price', '__proto__.price#x'])
    expect(await read(selection, marker)).toBeUndefined();
  expect(await read({ ...selection, partId: 'name' })).toBeUndefined();
  expect(await read({ ...selection, instancePath: [] })).toBeUndefined();
  expect(await read({ ...selection, itemPath: [rows[0].id] })).toBeUndefined();
  expect(await read({ ...selection, instancePath: [...selection.instancePath, 'nested'] })).toBeUndefined();
  expect(await pickedItemText(state, selection, bind, async () => null)).toBeUndefined();
  node.listSources = { items: { collectionId: 'posts' } } as never;
  expect(await read(selection)).toBeUndefined();
  delete node.listSources;
  def.source = def.source!.replace('{item.price}</bdi>', '{item.name}</bdi>');
  expect(await read(selection)).toBeUndefined();
});

it('keeps a clicked contact value apart from its label on a styleable list row', async () => {
  const r = await rig();
  const owner = { kind: 'page' as const, id: r.session.state.site.homePageId };
  const nodeId = 'n_methods';
  const items = ['Small groups', 'Large groups'].map((label) => ({ label, value: 'Email us first.' }));
  const input = { owner, newNodeId: nodeId, componentId: 'contact.details', props: { items } };
  expect((await r.call('studio_edit', { changes: [{ operation: 'node.insert', input }] })).body.status).toBe('applied');
  const state = structuredClone(r.session.state);
  const node = state.pages[owner.id].nodes[nodeId] as InstanceNode;
  const def = state.components[node.definitionId];
  const rows = placementItems(def, node, 'items');
  const itemId = rows[1].id;
  const ref: ElementRef = { owner, nodeId: def.parts.method.nodeId, instancePath: [nodeId], partId: 'method', itemPath: [itemId] };
  const bind = 'items.value#' + itemId;
  const read = (selection: ElementRef, marker = bind) => pickedItemText(state, selection, marker, codePartTexts);
  const hit = await read(ref);
  expect(hit?.field).toBe('value');
  const editor = r.studio.editor;
  r.studio.editor = async (...args) => {
    const answer = await editor(...args);
    if ('now' in answer) Object.assign(answer.now, { selection: ref, selectionText: bind });
    return answer;
  };
  expect((await r.call('studio_context')).body.editor).toMatchObject({
    selected: { target: { owner, nodeId, itemId }, item: { prop: 'items', field: 'value', text: 'Email us first.' } }
  });
  const target = { ...selectionTarget(ref)!, texts: hit!.texts };
  expect(selectedText(state, target)).toEqual({ 'items.value': 'Email us first.' });
  const tools = selectionTools(state, target);
  expect(tools?.map((t) => t.name)).toContain('style_selected_element');
  expect(selectionTools(state, target, { compact: true })?.map((t) => t.name)).toContain('set_selected_style');
  expect(tools?.map((t) => t.name)).not.toContain('edit_selected_list');
  const limit = authorityFor(ref, 'Contact method', null, state);
  if (limit.kind !== 'selection' || !limit.part) throw new Error('Expected one method');
  limit.part.texts = hit!.texts;
  const update = { type: 'instance.setProp', owner, nodeId, prop: 'items', itemId, value: { value: 'Phone first.' } } as const;
  const style = { type: 'node.resetStyles', owner, nodeId, partId: 'method', itemId } as const;
  const check = (op: EditOperation) => checkAuthority(state, [op], limit);
  expect(check(update)).toBeNull();
  expect(check({ ...update, value: { label: 'Phone first.' } })).toBeTruthy();
  expect(check({ ...update, itemId: rows[0].id })).toBeTruthy();
  expect(check(style)).toBeNull();
  expect(check({ ...style, itemId: rows[0].id })).toBeTruthy();
  expect(check({ ...style, itemId: undefined })).toBeTruthy();
  expect(await read({ ...ref, itemPath: [] })).toBeUndefined();
  expect(await read({ ...ref, itemPath: [rows[0].id] })).toBeUndefined();
  expect(await read({ ...ref, itemPath: [rows[0].id, itemId] })).toBeUndefined();
  expect(await read(ref, 'items.value#' + rows[0].id)).toBeUndefined();
  node.props.items = [rows[1], rows[0]];
  expect((await read(ref))?.itemId).toBe(itemId);
  expect((await read(ref, 'items.label#' + itemId))?.field).toBe('label');
});
