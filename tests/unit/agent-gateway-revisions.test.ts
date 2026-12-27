import { afterEach, describe, expect, it } from 'vitest';
import { createStarterState } from '@catalogue/starters';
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

  it('reports exactly which occurrence will change, including surrounding words in the same field', async () => {
    const { r, home, values, apply } = await setup();
    const entry = { from: 'pm', to: 'o’clock' };
    const { body } = await revise(r, [entry]);
    expect(body).toMatchObject({
      status: 'proposed',
      revisions: [{ row: 1, from: 'pm', to: entry.to, before: 'After 4 ', after: ' on Fridays' }]
    });
    expect((await apply(body)).body.status).toBe('applied');
    expect(values(home)[0].answer).toEqual(toRichText('After 4 o’clock on Fridays'));
  });

  it('keeps the whole list back for a new number or address with an old contact link', async () => {
    const state = createStarterState('business', 'Bookshop', false);
    const home = state.pages[state.site.homePageId];
    home.nodes.n_call = {
      id: 'n_call',
      kind: 'link',
      appearance: 'primary',
      label: 'Call (555) 010-0142',
      link: { type: 'tel', target: '+15550100142' }
    };
    home.nodes.n_mail = {
      id: 'n_mail',
      kind: 'text',
      rich: true,
      tag: 'p',
      text: [
        {
          type: 'p',
          spans: [{ text: 'Write to ' }, { text: 'desk@arts.example', link: { type: 'email', target: 'desk@arts.example?subject=Class' } }]
        }
      ]
    };
    home.rootIds.push('n_call', 'n_mail');
    const r = await rig({ state });
    const before = structuredClone(r.session.state);
    const items = [
      { from: '(555) 010-0142', to: '+1 202 555 0138' },
      { from: 'desk@arts.example', to: 'tickets@arts.example' }
    ];
    expect((await revise(r, items)).body).toMatchObject({
      status: 'needs_input',
      saved: false,
      unresolved: [
        { row: 1, reason: 'contact' },
        { row: 2, reason: 'contact' }
      ]
    });
    expect((await r.call('studio_context')).body.proposals).toEqual([]);
    expect(r.session.state).toEqual(before);
    const reformatted = await revise(r, [
      { from: '(555) 010-0142', to: '+1 555 010 0142' },
      { from: 'Write to', to: 'Email' }
    ]);
    expect(reformatted.body).toMatchObject({ status: 'proposed', saved: false });
  });

  it('treats dates, localised prices and significant spaces as written', async () => {
    const state = createStarterState('business', 'Paper', false);
    const home = state.pages[state.site.homePageId];
    const cases = ['Dates 2027-11-18', 'R1\u202f250 for the course', 'Reserve  two seats', 'Costs £75 per day', 'Visit ١٢:٣٠'];
    for (const [i, text] of cases.entries()) {
      const id = 'n_sample' + i;
      home.nodes[id] = { id, kind: 'text', tag: 'p', text };
      home.rootIds.push(id);
    }
    const r = await rig({ state });
    const items = [
      { from: '2027', to: '2028' },
      { from: 'R1', to: 'R2' },
      { from: 'Reserve two seats', to: 'Reserve both seats' },
      { from: '75', to: '£82' },
      { from: '١٢', to: '١١' }
    ];
    const reply = await revise(r, items);
    expect(reply.body).toMatchObject({ status: 'needs_input', unresolved: items.map((_, i) => ({ row: i + 1, reason: 'partial' })) });
    expect((await r.call('studio_context')).body.proposals).toEqual([]);
    const proposal = await revise(r, [
      { from: '2027-11-18', to: '2028-11-18' },
      { from: 'R1\u202f250', to: 'R1\u202f300' },
      { from: 'Reserve  two seats', to: 'Reserve both seats' },
      { from: '£75', to: '£82' },
      { from: '١٢:٣٠', to: '١١:٣٠' }
    ]);
    expect(proposal.body).toMatchObject({ status: 'proposed', saved: false });
    expect(proposal.body.revisions).toHaveLength(5);
  });

  it('verifies the exact replacement even if part of it also occurs before the original phrase', async () => {
    const state = createStarterState('business', 'Coast', false);
    const home = state.pages[state.site.homePageId];
    home.nodes.n_art = { id: 'n_art', kind: 'text', tag: 'p', text: 'art art turquoise' };
    home.rootIds.push('n_art');
    const r = await rig({ state });
    const { body } = await revise(r, [{ from: 'turquoise', to: 'art art art' }]);
    expect(body.status, JSON.stringify(body).slice(0, 300)).toBe('proposed');
    const { proposal, proposalVersion } = body;
    expect((await r.call('studio_finish', { action: 'apply', proposal, proposalVersion })).body.status).toBe('applied');
    expect(r.session.state.pages[home.id].nodes.n_art).toMatchObject({ text: 'art art art art art' });
  });

  it('never retains a proposal if any row of the review would be cut off', async () => {
    const { r, home } = await setup();
    const items = Array.from({ length: 12 }, (_, i) => ({
      from: 'Studio ' + i + ' ' + '\\'.repeat(183),
      to: 'Class ' + i + ' ' + '\\'.repeat(589),
      beside: 'Choose ' + i + ' ' + '\\'.repeat(184)
    }));
    const input = {
      owner: { kind: 'page', id: home },
      componentId: 'faq.list',
      newNodeId: 'n_long',
      props: { items: items.map(({ from, beside }) => ({ question: beside, answer: toRichText(from) })) }
    };
    expect((await r.call('studio_edit', { changes: [{ operation: 'node.insert', input }] })).body.status).toBe('applied');
    const before = structuredClone(r.session.state);
    for (const mode of ['check', 'preview']) {
      const reply = await revise(r, items, { mode });
      expect(reply, JSON.stringify(reply.body).slice(0, 225)).toMatchObject({
        isError: true,
        body: { changed: false, message: expect.stringContaining('shorter') }
      });
      expect(reply.body.truncated).toBeUndefined();
    }
    expect((await r.call('studio_context')).body.proposals).toEqual([]);
    expect(r.session.state).toEqual(before);
    const { body: short } = await revise(r, items.slice(0, 3));
    expect(short.status).toBe('proposed');
    const { body: separate } = await revise(r, [{ from: 'After 4 pm', to: 'After 6 pm' }]);
    expect(separate.status).toBe('proposed');
    const { proposal, proposalVersion } = separate;
    const tooLong = await revise(r, items, { proposal, proposalVersion });
    expect(tooLong).toMatchObject({ isError: true, body: { changed: false, message: expect.stringContaining('shorter') } });
    // The failed extension must not replace the earlier proposal or change its version.
    const extend = await revise(r, [{ from: 'After 6 pm', to: 'After 8 pm' }], { proposal, proposalVersion });
    expect(extend.body).toMatchObject({ status: 'proposed', proposal, proposalVersion: Number(proposalVersion) + 1 });
    expect(r.session.state).toEqual(before);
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

it.each(['R120', 'R140'])('resolves the full label Yoga before looking for the old price (%s)', async (price) => {
  const r = await rig();
  const owner = { kind: 'page' as const, id: r.session.state.site.homePageId };
  const items = [
    { question: 'Yoga', answer: price },
    { question: 'Hot Yoga', answer: 'R120' },
    { question: 'Stretch and balance', answer: 'R140' }
  ];
  const nodeId = 'n_schedule';
  const made = await r.call('studio_edit', {
    changes: [{ operation: 'node.insert', input: { owner, componentId: 'faq.list', newNodeId: nodeId, props: { items } } }]
  });
  expect(made.body.status).toBe('applied');
  const before = structuredClone(r.session.state);
  const node = before.pages[owner.id].nodes[nodeId];
  if (node.kind !== 'instance') throw Error('Expected FAQ');
  const values = node.props.items as { id: string; question: string; answer: ReturnType<typeof toRichText> }[];
  const item = { from: 'R120', to: 'R130', beside: 'Yoga' };
  const reply = await revise(r, [item]);
  if (price === 'R140') {
    expect(reply.body.status, JSON.stringify(reply.body)).toBe('needs_input');
    expect((await r.call('studio_context')).body.proposals).toEqual([]);
  } else {
    expect(reply.body).toMatchObject({ status: 'proposed', revisions: [{ itemId: values[0].id }] });
    const saved = await r.call('studio_finish', {
      proposal: reply.body.proposal,
      proposalVersion: reply.body.proposalVersion,
      action: 'apply'
    });
    expect(saved.body.status).toBe('applied');
    values[0].answer = toRichText('R130');
  }
  expect(r.session.state).toEqual(before);
  const partial = await revise(r, [{ from: 'R120', to: 'R130', beside: 'Hot' }]);
  expect(partial.body.status).toBe('needs_input');
  expect(JSON.stringify(partial.body)).toMatch(/label/);
});
it('keeps contractions and prices with apostrophes intact', async () => {
  const state = createStarterState('business', 'Film', false);
  const page = state.pages[state.site.homePageId];
  const cases = [
    ["You can't enter.", 'You can', 'You will'],
    ['Guests don’t pay.', 'don', 'did'],
    ["Fees CHF 10'000 per year", 'CHF 10', 'CHF 8'],
    ['CHF 12’345 on credit', '345', '200'],
    ['L’atelier reste ouvert.', 'atelier', 'école']
  ];
  cases.forEach(([text], i) => {
    const id = 'n_line' + i;
    page.nodes[id] = { kind: 'text', id, tag: 'p', text };
    page.rootIds.push(id);
  });
  const r = await rig({ state });
  const results = await revise(
    r,
    cases.map(([, from, to]) => ({ from, to }))
  );
  expect(results.body).toMatchObject({ status: 'needs_input', unresolved: cases.map((_, i) => ({ row: i + 1, reason: 'partial' })) });
  expect((await r.call('studio_context')).body.proposals).toEqual([]);
  const whole = await revise(r, [
    { from: "You can't", to: 'You may' },
    { from: "CHF 10'000", to: "CHF 12'000" }
  ]);
  expect(whole.body.status).toBe('proposed');
});
it('never leaves a displayed web address pointing elsewhere, even in a styled link', async () => {
  const state = createStarterState('business', 'Film', false);
  const page = state.pages[state.site.homePageId];
  page.nodes.n_booking = {
    kind: 'link',
    id: 'n_booking',
    appearance: 'primary',
    label: 'Visit example.org/book',
    link: { type: 'url', target: 'https://example.org/book' }
  };
  const link = { type: 'url' as const, target: 'https://gallery.example/info' };
  page.nodes.n_gallery = {
    kind: 'text',
    id: 'n_gallery',
    rich: true,
    tag: 'p',
    text: [{ type: 'p', spans: [{ text: 'Brochure at ' }, { text: 'https://gallery.example/info', link }] }]
  };
  page.rootIds.push('n_booking', 'n_gallery');
  const r = await rig({ state });
  for (const [from, to] of [
    ['example.org/book', 'reserve.example.org/book'],
    ['https://gallery.example/info', 'https://museum.example/program'],
    ['info', 'prices']
  ]) {
    const blocked = await revise(r, [{ from, to }]);
    expect(blocked.body, JSON.stringify(blocked.body)).toMatchObject({
      status: 'needs_input',
      unresolved: [{ row: 1, reason: 'contact' }]
    });
  }
  expect((await r.call('studio_context')).body.proposals).toEqual([]);
  expect(
    (
      await revise(r, [
        { from: 'Visit', to: 'Book through' },
        { from: 'Brochure', to: 'Guide' }
      ])
    ).body.status
  ).toBe('proposed');
});

it('changes whole client phrases in unspaced scripts without touching the words on either side', async () => {
  const state = createStarterState('business', 'Studio', false);
  const page = state.pages[state.site.homePageId];
  const lines = [
    ['星期六北京开课。', '北京', '上海', '北'],
    ['毎週月曜日は休みです。', '月曜日', '水曜日', '曜日'],
    ['เราเปิดร้านทุกเช้าที่เชียงใหม่', 'เชียงใหม่', 'กรุงเทพฯ', 'เชียง'],
    ['東京駅で陶芸教室を開きます。', '陶芸教室', '書道教室', '芸教室']
  ];
  lines.forEach(([text], i) => {
    const id = 'n_phrase' + i;
    page.nodes[id] = { kind: 'text', id, tag: 'p', text };
    page.rootIds.push(id);
  });
  const r = await rig({ state });
  const partial = await revise(
    r,
    lines.map(([, , to, from]) => ({ from, to }))
  );
  expect(partial.body).toMatchObject({ status: 'needs_input', unresolved: lines.map((_, i) => ({ row: i + 1, reason: 'missing' })) });
  const full = await revise(
    r,
    lines.map(([, from, to]) => ({ from, to }))
  );
  expect(full.body.status, JSON.stringify(full.body)).toBe('proposed');
  expect(r.session.state).toEqual(state);
  const result = await r.call('studio_finish', {
    action: 'apply',
    proposal: full.body.proposal,
    proposalVersion: full.body.proposalVersion
  });
  expect(result.body.status).toBe('applied');
  const expected = structuredClone(state);
  lines.forEach(([text, from, to], i) => {
    const node = expected.pages[page.id].nodes['n_phrase' + i];
    if (node.kind !== 'text') throw new Error('Expected text');
    node.text = text.replace(from, to);
  });
  expect(r.session.state).toEqual(expected);
  await r.session.undo();
  expect(r.session.state).toEqual(state);
});

it('preserves mixed emphasis when a client supplies the whole phrase around an edit', async () => {
  const state = createStarterState('business', 'Clay classes', false);
  const page = state.pages[state.site.homePageId];
  const link = { type: 'url' as const, target: 'https://example.org/workshops' };
  const facts = [
    {
      from: 'Hot green tea',
      to: 'Fresh mint tea',
      before: [{ text: 'Try Hot ' }, { text: 'green', strong: true }, { text: ' tea today.' }],
      after: [{ text: 'Try Fresh ' }, { text: 'mint', strong: true }, { text: ' tea today.' }]
    },
    {
      from: 'Monday classes',
      to: 'Tuesday workshops',
      before: [{ text: 'Monday', em: true, link }, { text: ' classes', link }, { text: ' for adults.' }],
      after: [{ text: 'Tuesday', em: true, link }, { text: ' workshops', link }, { text: ' for adults.' }]
    },
    {
      from: 'Open on Saturday afternoons',
      to: 'We open on Saturday afternoons',
      before: [{ text: 'Open on ' }, { text: 'Saturday', strong: true }, { text: ' afternoons.' }],
      after: [{ text: 'We open on ' }, { text: 'Saturday', strong: true }, { text: ' afternoons.' }]
    }
  ];
  for (const [index, line] of facts.entries()) {
    const id = 'n_mark' + index;
    page.nodes[id] = { kind: 'text', id, tag: 'p', rich: true, text: [{ type: 'p', spans: line.before }] };
    page.rootIds.push(id);
  }
  const r = await rig({ state });
  const before = structuredClone(r.session.state);
  const full = await revise(
    r,
    facts.map(({ from, to }) => ({ from, to }))
  );
  expect(full.body.status, JSON.stringify(full.body)).toBe('proposed');
  const result = await r.call('studio_finish', {
    action: 'apply',
    proposal: full.body.proposal,
    proposalVersion: full.body.proposalVersion
  });
  expect(result.body.status).toBe('applied');
  const expected = structuredClone(before);
  for (const [index, line] of facts.entries()) {
    const node = expected.pages[page.id].nodes['n_mark' + index];
    if (node.kind !== 'text') throw new Error('Expected paragraph');
    node.text = [{ type: 'p', spans: line.after }];
  }
  expect(r.session.state).toEqual(expected);
  await r.session.undo();
  expect(r.session.state).toEqual(before);
});

it('keeps the whole client list out of the proposal when formatting is ambiguous', async () => {
  const state = createStarterState('business', 'Green clay', false);
  const page = state.pages[state.site.homePageId];
  page.nodes.n_styled = {
    kind: 'text',
    id: 'n_styled',
    tag: 'p',
    rich: true,
    text: [{ type: 'p', spans: [{ text: 'Green ', em: true }, { text: 'market', strong: true }, { text: ' pass' }] }]
  };
  page.nodes.n_other = { kind: 'text', id: 'n_other', tag: 'p', text: 'Pick a date' };
  page.rootIds.push('n_styled', 'n_other');
  const r = await rig({ state });
  const before = r.session.state;
  const answer = await revise(r, [
    { from: 'Pick a date', to: 'Choose a time' },
    { from: 'Green market pass', to: 'Tickets' }
  ]);
  expect(answer.body).toMatchObject({
    status: 'needs_input',
    unresolved: [{ row: 2, reason: 'blocked', message: expect.stringMatching(/formatting/) }]
  });
  expect((await r.call('studio_context')).body.proposals).toEqual([]);
  expect(r.session.state).toBe(before);
});

it('labels matching draft pages and hidden layers before choosing and when reviewing the result', async () => {
  const state = createStarterState('business', 'The Hall', false);
  const home = state.pages[state.site.homePageId];
  const draft = structuredClone(home);
  draft.id = 'pg_inprogress';
  draft.route = '/in-progress/';
  draft.draft = true;
  draft.title = 'More events';
  draft.nodes = {};
  draft.rootIds = [];
  state.pages[draft.id] = draft;
  state.site.pageOrder.push(draft.id);
  const from = 'Opening night at the hall';
  const to = 'Meet the artists';
  for (const [index, page] of [home, draft, home].entries()) {
    const id = 'n_event' + index;
    page.nodes[id] = { id, kind: 'text', tag: 'p', text: from, ...(index === 2 ? { styles: { base: { hidden: true } } } : {}) };
    page.rootIds.push(id);
  }
  const r = await rig({ state });
  const { body } = await revise(r, [{ from, to }]);
  expect(body).toMatchObject({ status: 'needs_input', unresolved: [{ reason: 'ambiguous', total: 3 }] });
  const [{ choices }] = body.unresolved as Array<{ choices: Array<{ matchId: string; nodeId: string; draft?: true; hidden?: true }> }>;
  expect(choices.find((c) => c.nodeId === 'n_event0')).not.toHaveProperty('hidden');
  for (const [nodeId, flag] of [
    ['n_event1', 'draft'],
    ['n_event2', 'hidden']
  ]) {
    const selected = choices.find((c) => c.nodeId === nodeId);
    expect(selected).toMatchObject({ [flag]: true });
    const preview = await revise(r, [{ from, to, matchId: selected!.matchId }]);
    expect(preview.body).toMatchObject({ status: 'proposed', revisions: [{ nodeId, [flag]: true }] });
  }
});
