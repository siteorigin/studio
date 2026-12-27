import { afterEach, describe, expect, it } from 'vitest';
import { toRichText } from '@shared/richtext';
import { closeRigs, rig, type Rig } from './helpers/agent-gateway';

afterEach(closeRigs);

const revise = (r: Rig, items: object[], opts = {}) =>
  r.call('studio_edit', { changes: [{ operation: 'revise_site_text', input: { items } }], ...opts });

async function setup() {
  const r = await rig();
  const home = r.session.state.site.homePageId;
  const other = Object.keys(r.session.state.pages).find((id) => id !== home)!;
  const nodeId = 'n_revisions';
  const insert = (id: string, items: { question: string; answer: string }[]) => ({
    operation: 'node.insert',
    input: { owner: { kind: 'page', id }, componentId: 'faq.list', newNodeId: nodeId, props: { items } }
  });
  const result = await r.call('studio_edit', {
    changes: [
      insert(home, [
        { question: 'When is check-in?', answer: 'After 4 pm on Fridays' },
        { question: 'Is lunch available?', answer: 'Soup costs £12' },
        { question: 'Who can board?', answer: 'Bring a green pass' },
        { question: 'Can I rent a bike?', answer: 'Bikes cost £12.50' }
      ]),
      insert(other, [
        { question: 'How much is parking?', answer: 'Parking costs £12' },
        { question: 'Is the gate open?', answer: 'Bring a green pass' }
      ])
    ]
  });
  expect(result.body.status, JSON.stringify(result.body)).toBe('applied');
  const before = structuredClone(r.session.state);
  const values = (id: string, state = r.session.state) => {
    const section = state.pages[id].nodes[nodeId];
    if (section.kind !== 'instance') throw new Error(nodeId);
    return section.props.items as { id: string; question: string; answer: ReturnType<typeof toRichText> }[];
  };
  const apply = (draft: Record<string, unknown>) =>
    r.call('studio_finish', { action: 'apply', proposal: draft.proposal, proposalVersion: draft.proposalVersion });
  return { r, home, other, before, nodeId, values, apply };
}

describe('client text revisions', () => {
  it('prepares several page edits together, checking and undoing exactly the reviewed set', async () => {
    const { r, home, other, before, nodeId, values, apply } = await setup();
    const items = [
      { from: 'After 4 pm', to: 'After 5 pm' },
      { from: 'Bring a green pass', to: 'Bring a signed pass', page: '/' },
      { from: 'Parking costs £12', to: 'Parking is free', page: other }
    ];
    const check = await revise(r, items, { mode: 'check' });
    expect(check.body, JSON.stringify(check.body)).toMatchObject({
      status: 'checked',
      saved: false,
      revisions: [
        { row: 1, pageId: home, nodeId, itemId: values(home)[0].id, field: 'answer', from: 'After 4 pm', to: 'After 5 pm' },
        { row: 2, pageId: home, nodeId, itemId: values(home)[2].id, field: 'answer' },
        { row: 3, pageId: other, nodeId, itemId: values(other)[0].id, field: 'answer' }
      ]
    });
    expect((await r.call('studio_context')).body.proposals).toEqual([]);
    const { body } = await revise(r, items);
    expect(body).toMatchObject({ status: 'proposed', saved: false, revisions: check.body.revisions });
    expect(body).not.toHaveProperty('results');
    expect(r.session.state).toEqual(before);
    expect((await apply(body)).body.status).toBe('applied');
    const expected = structuredClone(before);
    values(home, expected)[0].answer = toRichText('After 5 pm on Fridays');
    values(home, expected)[2].answer = toRichText('Bring a signed pass');
    values(other, expected)[0].answer = toRichText('Parking is free');
    expect(r.session.state).toEqual(expected);
    await r.session.undo();
    expect(r.session.state).toEqual(before);
  });

  it('finds every unresolved row before making a proposal and rechecks the selected match', async () => {
    const { r, other, before, values, apply } = await setup();
    const unique = { from: 'Soup costs £12', to: 'Lunch costs £15' };
    const duplicate = { from: 'green pass', to: 'summer pass' };
    const review = await revise(r, [unique, duplicate, { from: 'Closed today', to: 'Open from ten' }]);
    expect(review.body).toMatchObject({
      status: 'needs_input',
      saved: false,
      unresolved: [
        { row: 2, reason: 'ambiguous', total: 2 },
        { row: 3, reason: 'missing' }
      ]
    });
    const [{ choices }] = review.body.unresolved as { choices: { pageId: string; matchId: string }[] }[];
    const matchId = choices.find((x) => x.pageId === other)!.matchId;
    expect(choices).toHaveLength(2);
    expect((await r.call('studio_context')).body.proposals).toEqual([]);
    expect((await revise(r, [{ ...unique, matchId }])).body.status).toBe('needs_input');
    expect((await revise(r, [{ ...duplicate, matchId, page: '/' }])).body.status).toBe('needs_input');
    const { body } = await revise(r, [unique, { ...duplicate, matchId }]);
    expect(body.status).toBe('proposed');
    expect(r.session.state).toEqual(before);
    expect((await apply(body)).body.status).toBe('applied');
    const expected = structuredClone(before);
    values(other, expected)[1].answer = toRichText('Bring a summer pass');
    values(expected.site.homePageId, expected)[1].answer = toRichText('Lunch costs £15');
    expect(r.session.state).toEqual(expected);
  });

  it('uses a sibling phrase only inside the same list item, even with repeated questions', async () => {
    const { r, before, values, home, other, apply } = await setup();
    const repeated = { from: 'green pass', to: 'blue pass' };
    const item = { ...repeated, beside: 'Who can board?' };
    expect((await revise(r, [{ ...item, page: other }])).body.status).toBe('needs_input');
    expect((await revise(r, [{ ...repeated, beside: 'After 4 pm' }])).body.status).toBe('needs_input');
    const { body } = await revise(r, [item, { from: 'Who can board?', to: 'Which passengers can board?' }]);
    expect(body).toMatchObject({
      status: 'proposed',
      revisions: [
        { row: 1, beside: 'Who can board?', itemId: values(home)[2].id },
        { row: 2, itemId: values(home)[2].id }
      ]
    });
    expect((await apply(body)).body.status).toBe('applied');
    const expected = structuredClone(before);
    values(home, expected)[2].answer = toRichText('Bring a blue pass');
    values(home, expected)[2].question = 'Which passengers can board?';
    expect(r.session.state).toEqual(expected);
  });

  it('keeps every row number and count when many fields need decisions', async () => {
    const { r, home, before } = await setup();
    const nodeId = 'n_classes';
    const questions = Array.from({ length: 15 }, (_, i) => ({
      question: 'Saturday classes in the gallery at the north end of the station, session ' + (i + 1),
      answer: 'The ticket costs £13 for each visitor, including the return trip home.'
    }));
    const insert = await r.call('studio_edit', {
      changes: [
        {
          operation: 'node.insert',
          input: { owner: { kind: 'page', id: home }, componentId: 'faq.list', newNodeId: nodeId, props: { items: questions } }
        }
      ]
    });
    expect(insert.body.status).toBe('applied');
    const { body } = await revise(
      r,
      Array.from({ length: 12 }, (_, i) => ({ from: '£13', to: '£' + (14 + i) }))
    );
    expect(body).toMatchObject({
      status: 'needs_input',
      unresolved: Array.from({ length: 12 }, (_, i) => ({ row: i + 1, total: 15, reason: 'ambiguous' }))
    });
    expect(body.truncated).toBeUndefined();
    expect((await r.call('studio_context')).body.proposals).toEqual([]);
    await r.session.undo();
    expect(r.session.state).toEqual(before);
  });

  it('cannot spend a client revision on the label of a button the visitor never sees', async () => {
    const r = await rig();
    const page = Object.values(r.session.state.pages).find((p) => p.route === '/contact/')!;
    const contact = Object.values(page.nodes).find(
      (n) => n.kind === 'instance' && r.session.state.components[n.definitionId].componentId === 'contact.details'
    )!;
    const set = (prop: string, value: unknown) => ({
      operation: 'instance.setProp',
      input: { owner: { kind: 'page', id: page.id }, nodeId: contact.id, prop, value }
    });
    const from = 'Ask at the hilltop kiosk';
    expect(
      (await r.call('studio_edit', { changes: [set('actionLink', { type: 'none', target: '' }), set('actionLabel', from)] })).body.status
    ).toBe('applied');
    const changes = [{ from, to: 'Reserve a seat at the hilltop kiosk' }];
    expect((await revise(r, changes)).body).toMatchObject({ status: 'needs_input', unresolved: [{ row: 1, reason: 'missing' }] });
    expect((await r.call('studio_context')).body.proposals).toEqual([]);
    expect(
      (await r.call('studio_edit', { changes: [set('actionLink', { type: 'url', target: 'https://example.org/reserve/' })] })).body.status
    ).toBe('applied');
    expect((await revise(r, changes)).body).toMatchObject({
      status: 'proposed',
      revisions: [{ row: 1, pageId: page.id, nodeId: contact.id, prop: 'actionLabel' }]
    });
  });

  it('resolves against one snapshot even when a replacement introduces another row’s words', async () => {
    const { r, before, home, values, apply } = await setup();
    const items = [
      { from: 'When is check-in?', to: 'Who can board?' },
      { from: 'Who can board?', to: 'Who can enter?' }
    ];
    const { body } = await revise(r, items);
    expect(body.status).toBe('proposed');
    expect((await apply(body)).body.status).toBe('applied');
    const expected = structuredClone(before);
    values(home, expected)[0].question = 'Who can board?';
    values(home, expected)[2].question = 'Who can enter?';
    expect(r.session.state).toEqual(expected);
  });

  it('rejects collisions, stale requests, out-of-scope pages, direct application and partial prices', async () => {
    const { r, home, before, other } = await setup();
    const row = { from: 'After 4 pm', to: 'After 5 pm' };
    const duplicate = await revise(r, [row, { from: 'Fridays', to: 'Thursdays' }]);
    expect(duplicate.body).toMatchObject({
      status: 'needs_input',
      unresolved: [
        { row: 1, reason: 'conflict' },
        { row: 2, reason: 'conflict' }
      ]
    });
    expect((await revise(r, [{ from: 'Bikes cost £12', to: 'Bikes cost £15' }])).body.status).toBe('needs_input');
    expect((await revise(r, [{ ...row, page: '/missing/' }])).body.status).toBe('needs_input');
    expect((await revise(r, [row], { mode: 'apply' })).isError).toBe(true);
    expect((await revise(r, [row], { onlyPages: [other] })).isError).toBe(true);
    expect((await revise(r, [row], { onlyPages: [home], revision: r.session.revision - 1 })).isError).toBe(true);
    expect((await r.call('studio_context')).body.proposals).toEqual([]);
    expect(r.session.state).toEqual(before);
  });
});
