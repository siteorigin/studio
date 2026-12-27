import { afterEach, expect, it } from 'vitest';
import { closeRigs, rig } from './helpers/agent-gateway';
import { createStarterState } from '@catalogue/starters';

afterEach(closeRigs);

it('walks a large list without relying on a complete element description and confirms a duplicate by ID in a proposal', async () => {
  const { call, session } = await rig();
  const items = Array.from({ length: 16 }, (_, i) => ({
    question: i === 14 ? 'Room 2' : 'Room ' + i,
    answer: 'Find the studio through the north gate. '.repeat(53)
  }));
  const built = await call('studio_edit', {
    changes: [
      {
        operation: 'upsert_page_with_sections',
        input: { title: 'Rooms', slug: 'rooms', sections: [{ componentId: 'faq.list', props: { heading: 'Studios', items } }] }
      }
    ]
  });
  expect(built.body.status, JSON.stringify(built.body).slice(0, 210)).toBe('applied');
  const before = session.state;
  const page = Object.values(before.pages).find((p) => p.route === '/rooms/')!;
  const node = page.nodes[page.rootIds[0]];
  if (node.kind !== 'instance') throw Error('expected an FAQ');
  const rows = node.props.items as { id: string; question: string }[];
  const details = await call('studio_read', {
    operation: 'inspect_element',
    input: { owner: { kind: 'page', id: page.id }, nodeId: node.id }
  });
  expect(JSON.stringify(details.body)).not.toContain('Room 15');
  const section = { pageId: '/rooms', componentId: 'faq.list', nodeId: node.id };
  const find = async (value?: string, offset = 0, proposal?: unknown) =>
    (
      await call('studio_read', {
        operation: 'find_section',
        input: { ...section, item: { list: 'items', field: 'question', value }, offset },
        proposal
      })
    ).body;
  const first = await find();
  expect(first).toMatchObject({ status: 'choose_item', nextOffset: 8, moreItems: 8 });
  expect(first.items).toEqual(rows.slice(0, 8).map((i, index) => ({ id: i.id, label: i.question, index })));
  expect((await find(undefined, 8)).items).toEqual(rows.slice(8).map((i, index) => ({ id: i.id, label: i.question, index: index + 8 })));
  const ambiguous = await find('Room 2');
  expect(ambiguous.items).toEqual([2, 14].map((index) => ({ id: rows[index].id, index, label: 'Room 2' })));
  const byId = await find(rows[14].id);
  expect(byId).toMatchObject({ status: 'matched', target: { nodeId: node.id, itemId: rows[14].id, pageId: page.id } });
  const draft = await call('studio_edit', {
    mode: 'preview',
    changes: [
      { operation: 'edit_list', input: { target: byId.target, action: 'update', prop: 'items', fields: { question: 'East studio' } } }
    ]
  });
  expect(draft.body.status).toBe('proposed');
  expect(await find('East studio', 0, draft.body.proposal)).toMatchObject({ status: 'matched', target: byId.target });
  expect(await find('Room 2', 0, draft.body.proposal)).toMatchObject({ status: 'matched', target: { itemId: rows[2].id } });
  expect(await find('Room 15')).toMatchObject({ status: 'matched', target: { itemId: rows[15].id } });
  expect(await find('East studio')).toMatchObject({ status: 'refused' });
  expect(session.state).toBe(before);
});

it('offers sections in page order and checks a full heading and the component type even with an explicit ID', async () => {
  const state = createStarterState('business', 'Workshops', false);
  const page = state.pages[state.site.homePageId];
  const hero = Object.values(page.nodes).find((n) => n.kind === 'instance' && n.definitionId === 'foundation.hero.split');
  if (!hero || hero.kind !== 'instance') throw Error('missing hero');
  for (let n = 1; n <= 9; n++) {
    const id = 'n_course' + n;
    page.rootIds.unshift(id);
    page.nodes[id] = {
      ...structuredClone(hero),
      id,
      props: { ...structuredClone(hero.props), heading: n === 1 ? 'Course 1 ' + '🎨'.repeat(180) : 'Course ' + n, headingLevel: 'h2' }
    };
  }
  const { call } = await rig({ state });
  const read = async (input: object) =>
    (await call('studio_read', { operation: 'find_section', input: { pageId: page.id, componentId: 'hero.split', ...input } })).body;
  const first = await read({});
  expect(first).toMatchObject({ status: 'choose', nextOffset: 8, moreSections: 2 });
  expect((first.sections as { node: string }[]).map((s) => s.node)).toEqual(page.rootIds.slice(0, 8));
  const [last] = (await read({ offset: 8 })).sections as { node: string; heading: string }[];
  expect(last.node).toBe('n_course1');
  expect(Array.from(last.heading)).toHaveLength(100);
  expect(last.heading.endsWith('…')).toBe(true);
  expect(await read({ nodeId: last.node, equals: { field: 'heading', value: last.heading } })).toMatchObject({ status: 'refused' });
  expect(await read({ nodeId: last.node, componentId: 'faq.list' })).toMatchObject({ status: 'refused' });
  expect(await read({ equals: { field: 'heading', value: 'Course 6' } })).toMatchObject({
    status: 'matched',
    target: { nodeId: 'n_course6' }
  });
});
