import { describe, expect, it } from 'vitest';
import { createStarterState } from '@catalogue/starters';
import type { InstanceNode, ListItem, ProjectState } from '@shared/types';
import { listTitleEdit, wantsSelectedList } from '@agent/local-list-edit';
import { deviceProject, deviceRun } from './helpers/device-run';

function cards(state: ProjectState) {
  const page = state.pages[state.site.homePageId];
  const node = Object.values(page.nodes).find(
    (n) => n.kind === 'instance' && n.definitionId === 'foundation.features.grid'
  ) as InstanceNode;
  return {
    node,
    rows: node.props.items as ListItem[],
    context: { selection: { owner: { kind: 'page' as const, id: page.id }, nodeId: node.id, instancePath: [] }, selectionLabel: 'Services' }
  };
}

const start = () => createStarterState('business', 'Hendon Cycles', false);
const wrong = [[{ name: 'set_selected_text', args: { field: 'heading', text: 'Wheel repairs' } }]];

describe('an exact list edit with the whole section selected', () => {
  it('can change one title and add one card together without writing the words into the section heading', async () => {
    const session = await deviceProject(start());
    const before = structuredClone(session.state);
    const { rows, node, context } = cards(before);
    expect(rows).toHaveLength(3);
    const run = await deviceRun(
      session,
      'Please rename the second card to “Wheel repairs” and add a fourth card called “Fitting” with the description “Bring both shoes and your pedals.”',
      context,
      wrong,
      { answer: () => 'Keep the original' }
    );
    expect(run.inputs).toHaveLength(0);
    expect(run.questions).toEqual([]);
    expect(run.result).toMatchObject({ status: 'completed', canUndo: true });
    const saved = cards(session.state);
    expect(saved.rows).toHaveLength(4);
    expect(saved.rows.slice(0, 3)).toEqual([rows[0], { ...rows[1], title: 'Wheel repairs' }, rows[2]]);
    expect(saved.rows[3]).toMatchObject({ title: 'Fitting', description: 'Bring both shoes and your pedals.' });
    expect(saved.rows[3].id).toBeTruthy();
    expect(rows.some((r) => r.id === saved.rows[3].id)).toBe(false);
    expect(saved.node).toEqual({ ...node, props: { ...node.props, items: saved.rows } });
    expect((await run.undo()).ok).toBe(true);
    expect(session.state).toEqual(before);
  });

  it.each([false, true])('shows a proposed title and a duplicate before either change, accept %s', async (accept) => {
    const session = await deviceProject(start());
    const before = structuredClone(session.state);
    const { rows, context } = cards(before);
    const title = rows[1].title;
    const run = await deviceRun(
      session,
      'Rename the first card to "' + title + '" and add a new card about winter storage.',
      context,
      wrong,
      {
        answer: (choices) => (accept ? (choices.find((c) => c === 'Apply changes') ?? 'Keep the original') : 'Use your best judgement.')
      }
    );
    expect(run.inputs).toHaveLength(0);
    expect(run.questions).toHaveLength(1);
    expect(JSON.stringify(run.questions)).toContain('Winter storage');
    expect(JSON.stringify(run.questions)).toContain('same title');
    expect(JSON.stringify(run.questions)).toContain('no description');
    if (accept) {
      const now = cards(session.state).rows;
      expect(now.slice(0, 3)).toEqual([{ ...rows[0], title }, rows[1], rows[2]]);
      expect(now[3]).toMatchObject({ title: 'Winter storage', description: '' });
      expect(run.result.status).toBe('completed');
      expect((await run.undo()).ok).toBe(true);
    } else expect(run.result.status).toBe('no-changes');
    expect(session.state).toEqual(before);
  });

  it.each([
    'Rename the seventh card to “Wheel repairs”.',
    'Rename the last card to “Wheel repairs” and add a fifth card called “Cleaning”.'
  ])('holds all changes for a missing position, %s', async (request) => {
    const session = await deviceProject(start());
    const before = structuredClone(session.state);
    const run = await deviceRun(session, request, cards(before).context, wrong, { answer: () => 'Keep the original' });
    expect(run.inputs).toHaveLength(0);
    expect(run.result.status).toBe('no-changes');
    expect(session.state).toEqual(before);
  });

  it('offers list tools up front for a more involved request without attempting part of it', async () => {
    const session = await deviceProject(start());
    const before = structuredClone(session.state);
    const run = await deviceRun(
      session,
      'Rename the first card to “Workshop” and add a card with a picture next to it.',
      cards(before).context,
      [{ say: 'Which picture?' }]
    );
    expect(run.inputs[0].tools.map((t) => t.function.name)).toContain('edit_selected_list');
    expect(session.state).toEqual(before);
  });
});

describe('matching one complete instruction to a current list', () => {
  const state = start();
  const { rows, node, context } = cards(state);
  const authority = { kind: 'selection' as const, owner: context.selection.owner, nodeId: node.id, label: 'Services' };
  const request = 'Rename the last card to “Restoration”';
  const plan = (message: string) => listTitleEdit(state, authority, message);

  it('keeps an approved title from being applied to a newer list', async () => {
    const session = await deviceProject(start());
    const before = structuredClone(session.state);
    const run = await deviceRun(session, request + ' and add a card about restoration.', cards(before).context, wrong, {
      answer: () => {
        session.revision++;
        return 'Apply changes';
      }
    });
    expect(run.inputs).toHaveLength(0);
    expect(run.questions).toHaveLength(1);
    expect(run.result).toMatchObject({ status: 'no-changes', summary: expect.stringContaining('list changed') });
    expect(session.state).toEqual(before);
    expect(session.activeRun?.id).toBeUndefined();
  });

  it.each([
    ' and add a card about shipping.',
    ' and append a card named “Wheel building”.',
    '. Add a fourth card called “Paint and add trim”.',
    ', and then add a card with the title “Repairs”.'
  ])('identifies an append without copying an existing row, %s', (suffix) => {
    const result = plan(request + suffix);
    expect(result?.operations).toHaveLength(2);
    expect(result?.operations?.[1]).toMatchObject({ type: 'instance.listInsert', index: rows.length, item: { description: '' } });
    if (suffix.includes('about')) expect(result?.confirm).toBe(true);
  });

  it.each([
    'Do not ' + request,
    'Should we ' + request + '?',
    'If this is the third card, ' + request,
    request + ' and change the section heading.',
    request + ' and add a row called “Extra”.',
    request + ' and add a fourth card about shipping and delete a plan.',
    request + ' unless that changes the first one.',
    'Show me how to ' + request + '.',
    'Can you ' + request + '?',
    'Change the third card to "Spokes".',
    'Rename the current card to "Spokes".',
    'Rename the second card to "".',
    'Rename the last row to "Spokes".',
    'Name the card “One” and add a label “Two”.',
    'Say "' + request + '"',
    request + ' and add a card called "Open" with the price "$999".',
    'Instead of calling it “Selling”, ' + request + '.',
    'Rename the first card to “Sale”. Do not make the change.'
  ])('leaves advice, mixed requests and ambiguous targets to the assistant, %s', (text) => expect(plan(text)).toBeUndefined());

  it('resolves by the schema title field and preserves the ID, including for a list inherited from the definition', () => {
    const state2 = structuredClone(state);
    const { node } = cards(state2);
    delete node.props.items;
    const list = state2.components[node.definitionId].properties.items;
    if (list.type !== 'list') throw Error('Missing list');
    list.itemLabel = 'Course';
    list.titleField = 'description';
    expect(wantsSelectedList(state2, authority, 'Rename the last course to “Workshops”.')).toBe(true);
    expect(wantsSelectedList(state2, authority, 'Set the heading to “Rename the last course”.')).toBe(false);
    expect(listTitleEdit(state2, authority, 'Rename the last course to “New programme”.')?.operations).toEqual([
      {
        type: 'instance.setProp',
        owner: context.selection.owner,
        nodeId: node.id,
        prop: 'items',
        itemId: list.default.at(-1)!.id,
        value: { description: 'New programme' }
      }
    ]);
    expect(node.props.items).toBeUndefined();
  });

  it('requires one whole manual list and unique live IDs', () => {
    expect(plan(request)?.operations).toHaveLength(1);
    expect(listTitleEdit(state, { ...authority, others: ['other'] }, request)).toBeUndefined();
    for (const issue of ['competing list', 'feed', 'linked', 'missing field', 'locked', 'duplicate ID', 'formatted', 'wrong default']) {
      const copy = structuredClone(state);
      const { node, rows } = cards(copy);
      const props = copy.components[node.definitionId].properties;
      const list = props.items;
      if (list.type !== 'list' || list.fields.title.type !== 'string') throw Error('Missing card list');
      if (issue === 'competing list') props.more = structuredClone(list);
      if (issue === 'feed') list.feed = 'entries';
      if (issue === 'linked') node.listSources = { items: {} as never };
      if (issue === 'missing field') delete list.titleField;
      if (issue === 'locked') node.locked = true;
      if (issue === 'duplicate ID') rows[2].id = rows[1].id;
      if (issue === 'formatted') list.fields.title.format = 'date';
      if (issue === 'wrong default') list.fields.price = { type: 'string', label: 'Price', default: '$3' };
      expect(listTitleEdit(copy, authority, request + ' and add a new card called “Wheels”.'), issue).toBeUndefined();
    }
  });
});
