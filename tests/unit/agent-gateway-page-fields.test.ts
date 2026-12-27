import { afterEach, expect, it } from 'vitest';
import { closeRigs, rig, type Rig } from './helpers/agent-gateway';

afterEach(closeRigs);

const change = (rows: object[], reviewShared = false) => ({ operation: 'edit_page_fields', input: { rows, reviewShared } });
const preview = (r: Rig, rows: object[], opts = {}) => r.call('studio_edit', { changes: [change(rows)], ...opts });
const section = { pageId: '/classes', componentId: 'faq.list' };
const which = (value: string) => ({ list: 'items', field: 'question', value });
const changeTime = { ...section, item: which('Start time?'), fields: { question: 'Start at nine?' } };
const changePlace = { ...section, props: { heading: 'Saturday on the farm' } };

async function setup() {
  const r = await rig();
  const result = await r.call('studio_edit', {
    changes: [
      {
        operation: 'upsert_page_with_sections',
        input: {
          title: 'Classes',
          slug: 'classes',
          sections: [
            {
              componentId: 'faq.list',
              props: {
                heading: 'Saturday',
                items: ['Start time?', 'Dress code?', 'Dress code?'].map((question, i) => ({ question, answer: 'Group ' + (i + 1) }))
              }
            }
          ]
        }
      }
    ]
  });
  expect(result.body.status).toBe('applied');
  const before = structuredClone(r.session.state);
  const page = Object.values(before.pages).find((p) => p.route === '/classes/')!;
  const node = page.nodes[page.rootIds[0]];
  if (node.kind !== 'instance') throw Error('Missing FAQ');
  const items = node.props.items as { id: string; question: string }[];
  const extend = ({ proposal, proposalVersion }: Record<string, unknown>) => ({ proposal, proposalVersion });
  return { r, before, page, node, items, extend };
}

it('checks mixed rows at one revision, proposes, applies and undoes them in one edit', async () => {
  const { r, before, page, node, items, extend } = await setup();
  const rows = [
    changeTime,
    { ...changeTime, pageId: page.id, fields: { answer: 'Please arrive at 8:45.' } },
    { ...changePlace, pageId: '/classes/' },
    { ...section, partId: 'root', scope: 'phone', styles: { paddingBlock: { token: 'space.lg' } } }
  ];
  const check = await preview(r, rows, { mode: 'check' });
  expect(check.body, JSON.stringify(check.body)).toMatchObject({
    status: 'checked',
    saved: false,
    affected: { pageIds: [page.id] },
    checked: { structure: 'passed', newProblems: [] }
  });
  expect((await r.call('studio_context')).body.proposals).toEqual([]);
  const draft = await preview(r, rows, { render: [page.id] });
  expect(draft.body.rendered).toMatchObject({ pages: [{ page: page.id, widths: [390, 834, 1280] }] });
  expect(draft.body, JSON.stringify(draft.body)).toMatchObject({
    status: 'proposed',
    saved: false,
    onlyPages: [page.id],
    changes: check.body.changes
  });
  expect(draft.body).not.toHaveProperty('results');
  expect(r.session.state).toEqual(before);
  const applied = await r.call('studio_finish', { action: 'apply', ...extend(draft.body) });
  expect(applied.body.status).toBe('applied');
  const live = r.session.state.pages[page.id].nodes[node.id];
  if (live.kind !== 'instance') throw Error('Missing FAQ');
  expect(live.props.heading).toBe('Saturday on the farm');
  const updated = live.props.items as typeof items;
  expect(updated[0]).toMatchObject({ id: items[0].id, question: 'Start at nine?' });
  expect(JSON.stringify(updated[0])).toContain('Please arrive at 8:45.');
  expect(updated.slice(1)).toEqual(items.slice(1));
  expect(JSON.stringify(live)).toContain('space.lg');
  await r.call('studio_act', { operation: 'undo', input: { revision: applied.body.revision } });
  expect(r.session.state).toEqual(before);
});

it('resolves every row before editing, reports all missing or ambiguous rows and accepts an item ID', async () => {
  const { r, before, items } = await setup();
  const duplicate = { ...changeTime, item: which('Dress code?') };
  const result = await preview(r, [
    changePlace,
    duplicate,
    { ...changeTime, item: which('Start at nine?') },
    { ...changePlace, pageId: 'classes' },
    { ...changePlace, pageId: '/classes//' }
  ]);
  expect(result.body).toMatchObject({
    status: 'needs_input',
    saved: false,
    changed: false,
    unresolved: [
      { row: 2, items: items.slice(1).map(({ id }) => ({ id })) },
      { row: 3, message: expect.any(String) },
      { row: 4, message: expect.any(String) },
      { row: 5, message: expect.any(String) }
    ]
  });
  expect(r.session.state).toEqual(before);
  expect((await r.call('studio_context')).body.proposals).toEqual([]);
  expect((await preview(r, [changePlace, { ...changeTime, item: which(items[2].id) }])).body.status).toBe('proposed');
});

it('refuses competing writes using the same paths as prepared lists', async () => {
  const { r, page, items } = await setup();
  for (const conflict of [
    { ...changeTime, item: which(items[0].id), pageId: page.id },
    { ...section, props: { items: [{ question: 'Anywhere?', answer: 'Outside.' }] } }
  ])
    expect((await preview(r, [changeTime, conflict])).body).toMatchObject({
      status: 'refused',
      changed: false,
      message: expect.stringContaining('Rows 1 and 2')
    });
  expect((await r.call('studio_context')).body.proposals).toEqual([]);
});

it('requires explicit shared review for metadata and respects any narrower instruction even then', async () => {
  const { r, before, page } = await setup();
  const rows = [{ pageId: '/', seo: { description: 'Meet the teaching team.' } }, changePlace];
  expect((await preview(r, rows)).body.status).toBe('refused');
  const proposal = { changes: [change(rows, true)] };
  expect((await r.call('studio_edit', { ...proposal, onlyPages: [page.id] })).body.status).toBe('refused');
  const draft = await r.call('studio_edit', proposal);
  expect(draft.body, JSON.stringify(draft.body)).toMatchObject({
    status: 'proposed',
    saved: false,
    affected: { scope: expect.any(String) }
  });
  expect(r.session.state).toEqual(before);
});

it('keeps branches independent and checks both base revision and proposal version before resolving from a draft', async () => {
  const { r, before, page, extend } = await setup();
  const prior = await preview(r, [changePlace]);
  expect(prior.body.status).toBe('proposed');
  const row = { ...changeTime, equals: { field: 'heading', value: changePlace.props.heading } };
  expect((await preview(r, [row])).body.status).toBe('needs_input');
  const fresh = await preview(r, [row], extend(prior.body));
  expect(fresh.body).toMatchObject({ status: 'proposed', proposal: prior.body.proposal, proposalVersion: 2 });
  expect((await preview(r, [row], extend(prior.body))).body.status).toBe('refused');
  expect(r.session.state).toEqual(before);
  const old = r.session.revision;
  expect(
    (await r.call('studio_edit', { changes: [{ operation: 'page.update', input: { pageId: page.id, title: 'Weekend workshops' } }] })).body
      .status
  ).toBe('applied');
  for (const opts of [{ revision: old }, extend(fresh.body)])
    expect((await preview(r, [changePlace], opts)).body).toMatchObject({ status: 'refused', changed: false });
});

it('refuses an unreviewed save, a mixed operation, unexpected keys and a failed field without creating a draft', async () => {
  const { r, before, page } = await setup();
  for (const args of [
    { mode: 'apply', changes: [change([changeTime])] },
    { changes: [change([changeTime]), { operation: 'page.update', input: { pageId: page.id, title: 'New' } }] },
    { changes: [change([changeTime, { ...changePlace, prop: 'unrelated' }])] },
    { changes: [change([changeTime, { ...section, props: { unknownProperty: 'typo' } }])] },
    { changes: [change([{ ...changePlace, props: {} }])] },
    { changes: [change([{ pageId: '/', seo: { pageId: page.id, seoTitle: 'Another page' } }], true)] },
    { changes: [change([changePlace])], onlyPages: [before.site.homePageId] }
  ])
    expect((await r.call('studio_edit', args)).isError, JSON.stringify(args)).toBe(true);
  expect(r.session.state).toEqual(before);
  expect((await r.call('studio_context')).body.proposals).toEqual([]);
});
