import { readFileSync } from 'node:fs';
import { parse } from 'svelte/compiler';
import { expect, it } from 'vitest';
import { createStarterState } from '@catalogue/starters';
import { applyOperations } from '@pipeline/apply';
import { placementItems, repeatedPartList } from '@shared/item-styles';
import { selectedListText } from '@shared/list-text';
import type { ComponentDefinition, ElementRef, InstanceNode, ListItem, ProjectState } from '@shared/types';
import { pickedItemText } from '@agent/scope';
import { codePartTexts } from '../../src/main/codecheck';
import { call, finish, setup, useTempDirs } from './helpers/agent-harness';

useTempDirs();

/** Read Foundation's literal inline hooks independently of the permission check.
 * The editor selects the innermost declared part around each text. Exercise
 * both possible classes where a featured row has its own part. */
function markers(def: ComponentDefinition) {
  const source = def.source!;
  const result: { path: string; part: string }[] = [];
  type Attribute = { type: string; name: string; start: number; end: number };
  function visit(value: unknown, parts: string[]) {
    if (!value || typeof value !== 'object') return;
    const { attributes } = value as { attributes?: Attribute[] };
    if (Array.isArray(attributes)) {
      const attrs = attributes.filter((a) => a.type === 'Attribute');
      const get = (name: string) => {
        const attr = attrs.find((a) => a.name === name);
        return attr ? source.slice(attr.start, attr.end) : '';
      };
      const explicit = get('data-so-part').match(/['"]([\w-]+)['"]/u)?.[1];
      const classes = Array.from(get('class').matchAll(/so_o\?\.(\w+)/gu), (m) => m[1]);
      const here = (explicit ? [explicit] : classes).filter((p) => Object.hasOwn(def.parts, p));
      if (here.length) parts = here;
      const path = get('data-so-text').match(/so_text\?\.\(['"](\w+\.\w+)['"]/u)?.[1];
      if (path) for (const part of parts) if (part !== 'root') result.push({ part, path });
    }
    for (const [k, child] of Object.entries(value)) if (k !== 'parent' && k !== 'metadata') visit(child, parts);
  }
  visit(parse(source, { modern: true }).fragment, []);
  return result;
}

function click(state: ProjectState, partId: string, path: string, index: number) {
  const owner = { kind: 'page' as const, id: state.site.homePageId };
  const node = state.pages[owner.id].nodes.n_sample as InstanceNode;
  const def = state.components[node.definitionId];
  const row = placementItems(def, node, path.split('.')[0])[index];
  const selection: ElementRef = {
    owner,
    nodeId: def.parts[partId].nodeId,
    instancePath: [node.id],
    partId,
    ...(repeatedPartList(def, partId) ? { itemPath: [row.id] } : {})
  };
  return { selection, selectionLabel: def.parts[partId].label, selectionText: path + '#' + row.id };
}

it('accepts every plain list marker the composer sends on Foundation, limited to the selected cell', async () => {
  const pack = JSON.parse(readFileSync('resources/packs/foundation/pack.json', 'utf8')) as {
    components: { kind: string; id: string; componentId: string; source?: string }[];
  };
  const start = createStarterState('business', 'List text', false);
  const owner = { kind: 'page' as const, id: start.site.homePageId };
  let sent = 0;
  for (const { kind, id, source, componentId } of pack.components) {
    if (kind !== 'code' || !source?.includes('so_text') || id.includes('.shell.')) continue;
    const { state } = applyOperations(start, [{ type: 'node.insert', componentId, owner, parentId: null, newNodeId: 'n_sample' }]);
    const placement = state.pages[owner.id].nodes.n_sample as InstanceNode;
    const def = state.components[placement.definitionId];
    const read = await codePartTexts(def.source!);
    for (const { part, path } of markers(def)) {
      let seen = false;
      for (const index of placementItems(def, placement, path.split('.')[0]).keys()) {
        const { selection, selectionText } = click(state, part, path, index);
        const hit = selectedListText(state, selection, selectionText);
        if (!hit) continue;
        seen = true;
        const accepted = await pickedItemText(state, selection, selectionText, async () => read);
        expect(accepted, componentId + ' ' + part + ' ' + path).toMatchObject({
          itemId: hit.itemId,
          text: hit.text,
          texts: { paths: [path], pickedItem: hit.itemId }
        });
      }
      if (seen) sent++;
    }
  }
  expect(sent).toBeGreaterThanOrEqual(60);
}, 30000);

it('answers about one quote and shortens it without changing its neighbours', async () => {
  const text = 'We opened a fortnight early.';
  const { session, adapter, run } = await setup([
    () => finish('The first sentence is enough.'),
    () => [call('shorten', 'set_selected_text', { field: 'items.quote', text })],
    () => finish('I shortened the quote.')
  ]);
  const owner = { kind: 'page' as const, id: session.state.site.homePageId };
  const inserted = await session.apply(
    {
      operations: [
        {
          type: 'node.insert',
          componentId: 'testimonials.grid',
          owner,
          parentId: null,
          newNodeId: 'n_sample',
          props: {
            items: [
              { quote: 'Our shop opened early.', name: 'Mae', featured: true },
              { quote: 'We opened a fortnight early. Thanks for all your help.', name: 'Lee' }
            ]
          }
        }
      ]
    },
    { source: 'user', label: 'Add testimonials' }
  );
  expect(inserted.ok).toBe(true);
  const target = click(session.state, 'quote', 'items.quote', 1);
  const original = structuredClone(session.state);
  const reply = await run('Is this quote too long?', { ...target, mode: 'ask' });
  expect(adapter.requests).toHaveLength(1);
  expect(reply.result?.summary).toContain('first sentence');
  expect(session.state).toEqual(original);
  const edited = await run('Make this quote shorter.', { ...target, scope: 'selection' });
  expect(edited.result?.canUndo).toBe(true);
  const expected = structuredClone(original);
  ((expected.pages[owner.id].nodes.n_sample as InstanceNode).props.items as ListItem[])[1].quote = text;
  expect(session.state).toEqual(expected);
});

it('recognizes only the printed field in a keyed row under a conditional class', async () => {
  const source = `<script>let { items, so_o, so_text } = $props();</script>
 {#each items as row (row.id)}
   <p class={row.featured ? so_o?.lead : so_o?.body} data-so-text={so_text?.('items.quote', row.id)}>{row.quote}</p>
 {/each}`;
  for (const part of ['lead', 'body']) {
    expect((await codePartTexts(source))?.[part]).toEqual({ paths: [], perItem: [], parts: [], keep: [], itemMarkers: ['items.quote'] });
    for (const change of [
      source.replace('(row.id)', '(row.name)'),
      source.replace('row.id)}>', 'other.id)}>'),
      source.replace('{row.quote}', '{row.name}'),
      source.replace('{row.quote}', '{row.quote + row.name}'),
      source.replace('{row.quote}', '{@render prose(row.name)}'),
      source.replace('{row.quote}', '{#if row.name}{row.quote}{/if}'),
      source.replace('<p ', '<p {...other} '),
      source.replace('items.quote', 'other.quote')
    ])
      expect((await codePartTexts(change))?.[part]?.itemMarkers, change).toBeUndefined();
  }
});
