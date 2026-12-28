import { describe, expect, it } from 'vitest';
import type { InstanceNode, ListItem, ProjectState } from '@shared/types';
import type { CanonicalModelRequest } from '@agent/types';
import { installComponent, makeInstance } from '@engine/install';
import { createStarterState } from '@catalogue/starters';
import { captionInsteadOfAlt } from '@agent/alt-text';
import { buttonRequest } from '@agent/selection';
import { describeSelection } from '@agent/context';
import { offeredGroups } from '@agent/tool-groups';
import { call, calls, finish, setup, useTempDirs } from './helpers/agent-harness';

useTempDirs();

const compact = { capabilities: { toolSelection: 'compact' as const } };

function hero(s: ProjectState, partId?: string) {
  const home = s.pages[s.site.homePageId];
  const node = home.nodes[home.rootIds[0]];
  if (node.kind !== 'instance') throw new Error('Expected a hero');
  return {
    selection: {
      owner: { kind: 'page' as const, id: home.id },
      instancePath: partId ? [node.id] : [],
      nodeId: partId ? s.components[node.definitionId].parts[partId].nodeId : node.id,
      ...(partId ? { partId } : {})
    },
    selectionLabel: partId ?? 'Hero'
  };
}

function props(s: ProjectState) {
  const home = s.pages[s.site.homePageId];
  const node = home.nodes[home.rootIds[0]];
  if (node.kind !== 'instance') throw new Error('Expected a hero');
  return node.props;
}

const tools = (r: CanonicalModelRequest) => r.tools.map((t) => t.name);
const schema = (r: CanonicalModelRequest, name: string) => r.tools.find((t) => t.name === name)?.parameters;
const write = (id: string, field: string, text: string) => call(id, 'set_selected_text', { field, text });

describe('Small model selection tools', () => {
  it('only narrows a new button request for an empty slot, one destination and no other action', () => {
    const state = createStarterState('business', 'Test', false);
    const about = Object.values(state.pages).find((p) => p.route === '/about/')!;
    const contact = Object.values(state.pages).find((p) => p.route === '/contact/')!;
    const selected = hero(state).selection;
    const request = 'Add a “Read more” button below the introduction and link it to About.';
    const match = { field: 'primaryLabel', label: 'Read more', route: about.route };
    for (const name of ['primary', 'secondary']) {
      Object.assign(props(state), { [name + 'Label']: 'Keep', [name + 'Link']: { type: 'page', target: contact.id } });
    }
    const offer = (text = request) => buttonRequest(state, selected, text);
    expect(offer()).toBeUndefined();
    props(state).primaryLabel = '';
    expect(offer()).toBeUndefined();
    props(state).primaryLink = { type: 'none', target: '' };
    expect(offer()).toEqual(match);
    expect(offer('Add a button labeled “Read more” that opens the About page!')).toEqual(match);
    expect(offer(request + ' Leave the rest unchanged.')).toEqual(match);
    expect(buttonRequest(state, { ...selected, partId: 'heading' }, request)).toBeUndefined();
    expect(offer('Please do not ' + request)).toBeUndefined();
    expect(offer(request + ' Change the heading.')).toBeUndefined();
    expect(offer(request + ' Keep the heading and change the color.')).toBeUndefined();
    expect(offer(request + ' Leave the heading. Also add a caption.')).toBeUndefined();
    expect(offer(request.replace('About', 'a new page'))).toBeUndefined();
    contact.title = about.title;
    expect(offer()).toBeUndefined();
    contact.draft = true;
    expect(offer()).toEqual(match);
    about.draft = true;
    expect(offer()).toBeUndefined();
  });

  it('saves a new button and page together, refusing a missing or unrelated destination', async () => {
    const env = await setup(
      [
        () => [write('label', 'primaryLabel', 'See our work')],
        () => [call('missing', 'set_selected_button', { field: 'primaryLabel', label: 'See our work', page: '/missing/' })],
        () => [call('other', 'set_selected_button', { field: 'heading', label: 'See our work', page: '/about/' })],
        () => [call('pair', 'set_selected_button', { field: 'primaryLabel', label: 'See our work', page: '/about/' })],
        () => finish('The new button opens About.')
      ],
      { ...compact, prepare: (s) => Object.assign(props(s), { primaryLabel: '', primaryLink: { type: 'none', target: '' } }) }
    );
    const before = structuredClone(env.session.state);
    const about = Object.values(before.pages).find((p) => p.route === '/about/')!;
    const { result, runId } = await env.run('Add a “See our work” button that opens About.', hero(before));
    expect(schema(env.adapter.requests[0], 'set_selected_button')).toMatchObject({
      properties: { page: { enum: expect.arrayContaining(['/about/']) } }
    });
    for (const req of env.adapter.requests.slice(1, 4)) expect(req.items.at(-1)).toMatchObject({ kind: 'tool_result', isError: true });
    expect(result?.status).toBe('completed');
    expect(props(env.session.state)).toEqual({
      ...props(before),
      primaryLabel: 'See our work',
      primaryLink: { type: 'page', target: about.id }
    });
    expect(env.session.revision).toBe(1);
    expect(await env.orch.undoTurn(runId)).toEqual({ ok: true });
    expect(env.session.state).toEqual(before);
  });

  it('changes one rich paragraph while preserving other blocks, links and formatting through Undo', async () => {
    const nodeId = 'n_paragraph';
    const env = await setup([() => [write('p', 'paragraph1', 'A different opening.')], () => finish('Updated the first paragraph.')], {
      ...compact,
      prepare: (s) => {
        const home = s.pages[s.site.homePageId];
        home.rootIds.push(nodeId);
        home.nodes[nodeId] = {
          id: nodeId,
          kind: 'text',
          rich: true,
          tag: 'div',
          text: [
            { type: 'p', spans: [{ text: 'First.', em: true }] },
            { type: 'p', spans: [{ text: 'Return ' }, { text: 'home', link: { type: 'page', target: home.id } }] },
            { type: 'p', spans: [{ text: 'Last.', strong: true }] }
          ]
        };
      }
    });
    const before = structuredClone(env.session.state);
    const owner = { kind: 'page' as const, id: before.site.homePageId };
    const { result, runId } = await env.run('Replace the first paragraph with “A different opening.”', {
      selectionLabel: 'Introduction',
      selection: { owner, nodeId, instancePath: [] }
    });
    expect(schema(env.adapter.requests[0], 'set_selected_text')).toMatchObject({
      properties: { field: { enum: ['paragraph1', 'paragraph3'] } }
    });
    expect(result?.status).toBe('completed');
    const expected = structuredClone(before);
    const n = expected.pages[owner.id].nodes[nodeId];
    if (n.kind !== 'text' || !Array.isArray(n.text) || n.text[0].type !== 'p') throw Error('Expected rich text');
    n.text[0].spans[0].text = 'A different opening.';
    expect(env.session.state).toEqual(expected);
    expect(await env.orch.undoTurn(runId)).toEqual({ ok: true });
    expect(env.session.state).toEqual(before);
  });

  it('styles a selected layout and a uniquely named child without touching another section or breakpoint', async () => {
    const style = (id: string, args: object) => call(id, 'set_selected_style', args);
    const env = await setup(
      [
        () => [style('no', { child: 'Elsewhere', property: 'color', value: 'red' })],
        () => [style('duplicate', { child: 'Repeated', property: 'color', value: 'blue' })],
        () => [
          calls(
            ['surface', 'set_selected_style', { property: 'background', value: '#eeeedd' }],
            ['ink', 'set_selected_style', { property: 'color', value: '#113322' }]
          )
        ],
        () => [style('phone', { child: 'Pictures', scope: 'phone', property: 'gridTemplate', value: '1fr' })],
        () => [style('order', { child: 'Second', scope: 'phone', property: 'order', value: '1' })],
        () => finish('Changed the colors and stacked the pictures on phones.')
      ],
      {
        ...compact,
        prepare: (s) => {
          const page = s.pages[s.site.homePageId];
          page.rootIds.push('n_layout', 'n_elsewhere');
          for (const [key, name, children] of [
            ['n_layout', 'Section', ['n_grid']],
            ['n_grid', 'Pictures', ['n_one', 'n_two', 'n_three']],
            ['n_one', 'Repeated', []],
            ['n_two', 'Second', []],
            ['n_three', 'Repeated', []],
            ['n_elsewhere', 'Elsewhere', []]
          ] as [string, string, string[]][])
            page.nodes[key] = { kind: 'element', tag: 'div', id: key, name, children };
        }
      }
    );
    const before = structuredClone(env.session.state);
    const owner = { kind: 'page' as const, id: before.site.homePageId };
    const { result } = await env.run('Change the colors, stack Pictures and move Second on phones.', {
      selectionLabel: 'Section',
      selection: { owner, nodeId: 'n_layout', instancePath: [] }
    });
    const first = env.adapter.requests[0];
    expect(schema(first, 'set_selected_style')).toMatchObject({ properties: { child: { enum: ['Pictures', 'Second'] } } });
    expect(tools(first)).not.toContain('apply_operations');
    expect(offeredGroups(first.tools.find((t) => t.name === 'request_tools'))).toContain('structure');
    expect(result?.status).toBe('completed');
    const expected = structuredClone(before);
    const nodes = expected.pages[owner.id].nodes;
    Object.assign(nodes.n_layout, { styles: { base: { background: '#eeeedd', color: '#113322' } } });
    Object.assign(nodes.n_grid, { styles: { phone: { gridTemplate: '1fr' } } });
    Object.assign(nodes.n_two, { styles: { phone: { order: 1 } } });
    expect(env.session.state).toEqual(expected);
  });

  it('keeps a quoted alt assignment out of the visible caption, including on a whole hero', async () => {
    const alt = 'A narrow doorway with a lit window';
    const env = await setup(
      [
        () => [write('caption', 'caption', alt)],
        () => [write('image', 'image.alt', alt)],
        () => finish('Changed only the image description.')
      ],
      {
        ...compact,
        prepare: (s) => {
          Object.assign(s, createStarterState('business', 'Test', true));
          const home = s.pages[s.site.homePageId];
          const shot = makeInstance(s.components[installComponent(s, 'hero.screenshot')], {
            image: props(s).image,
            caption: 'Earlier caption'
          });
          home.nodes[shot.id] = shot;
          home.rootIds.push(shot.id);
        }
      }
    );
    const before = structuredClone(env.session.state);
    const page = before.pages[before.site.homePageId];
    const hero = page.nodes[page.rootIds.at(-1)!] as InstanceNode;
    const owner = { kind: 'page' as const, id: page.id };
    const { result, runId } = await env.run(`Change the Alt text of this image to “${alt}”. Leave the caption alone.`, {
      pageId: page.id,
      pageTitle: page.title,
      selectionLabel: 'First section',
      selection: { owner, nodeId: hero.id, instancePath: [] }
    });
    expect(env.adapter.requests[1].items.at(-1)).toMatchObject({
      kind: 'tool_result',
      isError: true,
      content: expect.stringContaining('as a caption')
    });
    expect(result?.status).toBe('completed');
    const expected = structuredClone(before);
    const after = expected.pages[page.id].nodes[hero.id] as InstanceNode;
    after.props.image = { ...(hero.props.image as object), alt };
    expect(env.session.state).toEqual(expected);
    expect(env.session.revision).toBe(1);
    expect(await env.orch.undoTurn(runId)).toEqual({ ok: true });
    expect(env.session.state).toEqual(before);
    const wrong = [{ type: 'instance.setProp' as const, owner, nodeId: hero.id, prop: 'caption', value: alt }];
    expect(captionInsteadOfAlt(`Use “${alt}” as alternative text.`, wrong)).toBe(true);
    for (const text of [
      `Set the caption to “${alt}”, leaving Alt text alone.`,
      `Set both the caption and the alt text to “${alt}”.`,
      `Set the alt text to “${alt}” and use it as the caption.`,
      `Keep the alt text but change the caption to “${alt}”.`
    ])
      expect(captionInsteadOfAlt(text, wrong)).toBe(false);
  });

  it('edits the selected picture’s alternative text without touching its file, caption or other fields', async () => {
    const alt = 'A lamp on an oak writing desk';
    const env = await setup([() => [write('a', 'image.alt', alt)], () => finish('Changed the alt text.')], {
      ...compact,
      prepare: (s) => Object.assign(s, createStarterState('business', 'Test', true))
    });
    const before = structuredClone(props(env.session.state));
    const { result } = await env.run(`Change only this photo’s alt text to "${alt}".`, hero(env.session.state, 'media'));
    expect(schema(env.adapter.requests[0], 'set_selected_text')).toMatchObject({ properties: { field: { enum: ['image.alt'] } } });
    expect(result?.status).toBe('completed');
    expect(props(env.session.state)).toEqual({ ...before, image: { ...(before.image as object), alt } });
    expect(env.session.revision).toBe(1);
  });

  it('gives a selected heading one text field, conceals sibling copy and makes one undoable edit', async () => {
    const env = await setup([() => [write('a', 'heading', 'Rooms with character')], () => finish('Updated the heading.')], compact);
    const before = structuredClone(props(env.session.state));
    const { result } = await env.run('Change this heading to "Rooms with character".', hero(env.session.state, 'heading'));
    const first = env.adapter.requests[0];
    expect(schema(first, 'set_selected_text')).toMatchObject({
      properties: { field: { enum: ['heading'] }, text: { type: 'string' } },
      required: ['field', 'text'],
      additionalProperties: false
    });
    expect(tools(first)).toContain('set_selected_style');
    expect(tools(first)).not.toContain('style_selected_element');
    expect(tools(first)).not.toContain('update_selected_props');
    expect(tools(first)).not.toContain('apply_operations');
    expect(first.system).not.toMatch(/update_selected_props|edit_selected_list|edit_selected_table|style_selected_element/);
    expect(first.system).toMatch(/set_selected_text/);
    expect(JSON.stringify(first.items)).toContain(before.heading);
    expect(JSON.stringify(first.items)).not.toContain(before.primaryLabel);
    expect(props(env.session.state)).toEqual({ ...before, heading: 'Rooms with character' });
    expect(result).toMatchObject({ status: 'completed', canUndo: true });
    expect(env.session.revision).toBe(1);
  });

  it('can look up images once it asks for the hero’s other fields', async () => {
    const env = await setup(
      [() => [call('a', 'request_tools', { groups: ['selection_fields'] })], () => finish('Here are some ideas.')],
      compact
    );
    await env.run('What can we do with this hero?', hero(env.session.state));
    const menu = offeredGroups(env.adapter.requests[0].tools.find((t) => t.name === 'request_tools'));
    expect(menu).toContain('selection_fields');
    expect(menu).not.toContain('assets');
    expect(tools(env.adapter.requests[1])).toContain('search_assets');
  });

  it('refuses off-part and non-text fields even when native calls ignore their schema', async () => {
    const env = await setup(
      [
        () => [write('a', 'primaryLabel', 'A surprise')],
        () => [write('b', 'headingLevel', 'h3')],
        () => [write('c', 'heading', 'Part only')],
        () => finish('Updated the heading.')
      ],
      compact
    );
    const before = structuredClone(props(env.session.state));
    const { result } = await env.run('Edit only this heading.', hero(env.session.state, 'heading'));
    for (const req of env.adapter.requests.slice(1, 3)) expect(req.items.at(-1)).toMatchObject({ kind: 'tool_result', isError: true });
    expect(result?.status).toBe('completed');
    expect(props(env.session.state)).toEqual({ ...before, heading: 'Part only' });
    expect(env.session.revision).toBe(1);
  });

  it('keeps ordinary text edits flat and offers links and variants only when the run asks', async () => {
    const env = await setup(
      [
        () => [write('a', 'primaryLabel', 'Book now')],
        () => [call('b', 'request_tools', { groups: ['selection_fields'] })],
        () => [call('c', 'update_selected_props', { props: { headingLevel: 'h2' } })],
        () => finish('Updated the button and heading level.')
      ],
      compact
    );
    const before = structuredClone(props(env.session.state));
    const { result } = await env.run('Rename the button and set the title to H2.', hero(env.session.state));
    const [first, , more] = env.adapter.requests;
    expect(schema(first, 'set_selected_text')).toMatchObject({
      properties: { field: { enum: expect.arrayContaining(['heading', 'primaryLabel']) } }
    });
    expect(JSON.stringify(schema(first, 'set_selected_text'))).not.toMatch(/headingLevel|primaryLink/);
    expect(JSON.stringify(schema(first, 'request_tools'))).toContain('selection_fields');
    expect(tools(first)).not.toContain('update_selected_props');
    expect(tools(more)).toContain('update_selected_props');
    expect(JSON.stringify(schema(more, 'request_tools'))).not.toContain('selection_fields');
    expect(JSON.stringify(more.items)).toContain('primaryLink');
    expect(result?.status).toBe('completed');
    expect(props(env.session.state)).toEqual({ ...before, primaryLabel: 'Book now', headingLevel: 'h2' });
  });

  it('changes one repeated title with no item IDs to copy and offers only that item on expansion', async () => {
    const env = await setup(
      [
        () => [write('a', 'items.title', 'Second card')],
        () => [call('b', 'request_tools', { groups: ['selection_fields'] })],
        () => finish('Updated the title.')
      ],
      compact
    );
    const s = env.session.state;
    const home = s.pages[s.site.homePageId];
    const grid = Object.values(home.nodes).find(
      (n): n is InstanceNode => n.kind === 'instance' && n.definitionId === 'foundation.features.grid'
    )!;
    const before = structuredClone(grid.props.items as ListItem[]);
    const { result } = await env.run('Change the card title to "Second card".', {
      selection: {
        owner: { kind: 'page', id: home.id },
        instancePath: [grid.id],
        itemPath: [before[1].id],
        nodeId: s.components[grid.definitionId].parts.cardTitle.nodeId,
        partId: 'cardTitle'
      },
      selectionLabel: 'Card title'
    });
    const [first, , more] = env.adapter.requests;
    expect(schema(first, 'set_selected_text')).toMatchObject({ properties: { field: { enum: ['items.title'] } } });
    expect(JSON.stringify(first.items)).toContain(before[1].title);
    expect(JSON.stringify(first.items)).not.toContain(before[0].title);
    expect(schema(more, 'edit_selected_list')).toMatchObject({
      properties: { action: { enum: ['update'] }, itemId: { enum: [before[1].id] }, fields: { properties: { title: { type: 'string' } } } }
    });
    const list = schema(more, 'edit_selected_list')?.properties as { fields: { properties: object } };
    expect(Object.keys(list.fields.properties)).toEqual(['title']);
    expect(list).not.toHaveProperty('index');
    const after = env.session.state.pages[home.id].nodes[grid.id] as InstanceNode;
    expect(after.props.items).toEqual(before.map((item, i) => (i === 1 ? { ...item, title: 'Second card' } : item)));
    expect(result?.status).toBe('completed');
    expect(env.session.revision).toBe(1);
  });

  it('identifies the part that owns the compact selection styles', () => {
    const state = createStarterState('business', 'Workshop', false);
    const page = state.pages[state.site.homePageId];
    const node = page.nodes[page.rootIds[0]] as InstanceNode;
    const textFields = { heading: 'Heading' };
    const read = (part?: string) => describeSelection(state, hero(state, part).selection, { textFields });
    expect(read()).toEqual({ text: textFields });
    node.overrides = { root: { phone: { paddingBlock: '18px' } }, heading: { tablet: { fontSize: '29px' } } };
    expect(read()).toEqual({ partId: 'root', text: textFields, styles: { phone: { paddingBlock: '18px' } } });
    expect(read('heading')).toEqual({ partId: 'heading', text: textFields, styles: { tablet: { fontSize: '29px' } } });
  });

  it.each([
    { part: undefined, scope: 'phone', property: 'paddingBlock', value: '24px' },
    { part: 'heading', scope: 'tablet', property: 'fontSize', value: '29px' }
  ] as const)('uses a single assignment on a selected component for $property at $scope', async ({ part, scope, property, value }) => {
    const env = await setup(
      [() => [call('a', 'set_selected_style', { scope, property, value })], () => finish('Edited that width.')],
      compact
    );
    const before = structuredClone(env.session.state);
    const target = hero(before, part);
    const { result } = await env.run('Change just the ' + property + ' to ' + value + ' at ' + scope + ' width.', target);
    const [first] = env.adapter.requests;
    const provided = schema(first, 'set_selected_style');
    expect(provided).toMatchObject({
      properties: { scope: { enum: expect.arrayContaining(['base', 'phone', 'tablet', 'desktop', 'wide']) } }
    });
    expect(tools(first)).not.toContain('style_selected_element');
    expect(result?.status).toBe('completed');
    expect(env.session.revision).toBe(1);
    const home = before.pages[before.site.homePageId];
    const selected = home.nodes[home.rootIds[0]] as InstanceNode;
    selected.overrides ??= {};
    const layers = selected.overrides[part ?? 'root'] ?? {};
    selected.overrides[part ?? 'root'] = { ...layers, [scope]: { ...layers[scope], [property]: value } };
    expect(env.session.state).toEqual(before);
  });

  it('keeps the words when styling and opens responsive controls on request', async () => {
    const env = await setup(
      [
        () => [call('a', 'set_selected_style', { property: 'color', value: 'red' })],
        () => [call('b', 'request_tools', { groups: ['advanced_styles'] })],
        () => [call('c', 'style_selected_element', { scope: 'phone', styles: [{ property: 'fontSize', value: '36px' }] })],
        () => finish('Changed the color and mobile size.')
      ],
      compact
    );
    const before = structuredClone(props(env.session.state));
    const { result } = await env.run('Make this red and 36px on phones.', hero(env.session.state, 'heading'));
    const [first, , more] = env.adapter.requests;
    expect(JSON.stringify(schema(first, 'request_tools'))).toContain('advanced_styles');
    expect(tools(more)).toContain('style_selected_element');
    expect(props(env.session.state)).toEqual(before);
    const s = env.session.state;
    const home = s.pages[s.site.homePageId];
    expect((home.nodes[home.rootIds[0]] as InstanceNode).overrides).toMatchObject({
      heading: { base: { color: 'red' }, phone: { fontSize: '36px' } }
    });
    expect(result?.status).toBe('completed');
  });

  it('withholds both styles in Content mode and refuses a guessed style call without changing the design', async () => {
    const env = await setup(
      [
        () => [call('a', 'set_selected_style', { property: 'color', value: 'red' })],
        () => [write('b', 'heading', 'Good design')],
        () => finish('Changed only the heading.')
      ],
      {
        ...compact,
        prepare: (s) => {
          s.manifest = { ...s.manifest, editingMode: 'content' };
        }
      }
    );
    const expected = structuredClone(env.session.state);
    props(expected).heading = 'Good design';
    await env.run('Change the heading and make it red.', hero(env.session.state, 'heading'));
    const [first, second] = env.adapter.requests;
    expect(tools(first)).not.toContain('set_selected_style');
    expect(tools(first)).not.toContain('style_selected_element');
    expect(JSON.stringify(schema(first, 'request_tools'))).not.toContain('advanced_styles');
    expect(second.items.at(-1)).toMatchObject({ kind: 'tool_result', isError: true });
    expect(env.session.state).toEqual(expected);
  });

  it.each([
    'How is this section set up? Explain only.',
    'Please do not edit the site. Is the title too small?',
    'Why does the image overflow? Don’t change anything.'
  ])('opens an explicitly read-only request without editing tools even when sent in Edit, %s', async (text) => {
    const env = await setup(
      [
        () => [call('n', 'set_selected_style', { property: 'paddingBlock', value: '24px', scope: 'phone' })],
        () => finish('I can explain this setting.')
      ],
      compact
    );
    const before = structuredClone(env.session.state);
    const { result } = await env.run(text, { ...hero(before), mode: 'edit', scope: 'selection' });
    expect(env.adapter.requests.length).toBeGreaterThan(0);
    for (const request of env.adapter.requests) {
      expect(tools(request)).not.toContain('set_selected_style');
      expect(tools(request)).not.toContain('style_selected_element');
      expect(tools(request)).not.toContain('set_selected_text');
      expect(JSON.stringify(schema(request, 'request_tools')) ?? '').not.toContain('advanced_styles');
    }
    expect(result?.canUndo).toBe(false);
    expect(env.session.revision).toBe(0);
    expect(env.session.state).toEqual(before);
  });
  it.each([
    'Set the heading to “Explain only.”',
    'Change the heading. Do not edit the picture.',
    'Set “Explain only.” on the heading. Do not change “the old price”.'
  ])('retains editing for supplied copy or instructions to protect a different part, %s', async (text) => {
    const env = await setup([() => [write('title', 'heading', 'Explain only.')], () => finish('Set the heading.')], compact);
    await env.run(text, { ...hero(env.session.state), mode: 'edit', scope: 'selection' });
    expect(tools(env.adapter.requests[0])).toContain('set_selected_text');
    expect(props(env.session.state).heading).toBe('Explain only.');
  });

  it('does not offer a text mutation in Ask mode', async () => {
    const env = await setup([() => finish('It is a heading.')], compact);
    await env.run('What is that?', { ...hero(env.session.state, 'heading'), mode: 'ask' });
    expect(tools(env.adapter.requests[0])).not.toContain('set_selected_text');
    expect(JSON.stringify(schema(env.adapter.requests[0], 'request_tools'))).not.toContain('selection_fields');
  });
});
describe('paired selection edits across model menus', () => {
  function fixture(s: ProjectState) {
    const page = s.pages[s.site.homePageId];
    page.rootIds.push('n_wrap');
    page.nodes.n_wrap = { id: 'n_wrap', name: 'Panel', kind: 'element', tag: 'section', children: ['n_cards'] };
    page.nodes.n_cards = {
      id: 'n_cards',
      name: 'Pair',
      kind: 'element',
      tag: 'div',
      children: ['n_one', 'n_two', 'n_three', 'n_four'],
      styles: { base: { layout: 'grid', gridTemplate: '1fr 2fr' } }
    };
    for (const [i, id] of page.nodes.n_cards.children.entries())
      page.nodes[id] = { id, name: ['Large', 'Small', 'Long', 'Short'][i], kind: 'text', tag: 'p', text: 'Line ' + i };
  }
  const target = (state: ProjectState) => ({
    selectionLabel: 'Panel',
    selection: { owner: { kind: 'page' as const, id: state.site.homePageId }, nodeId: 'n_wrap', instancePath: [] }
  });
  const surface = { background: '#f6f5ed', color: '#231121' };
  const order = ['Large', 'Long', 'Small', 'Short'];

  it.each(['compact', 'progressive', 'all'] as const)(
    'commits paired colors and visual grid order in the %s menu',
    async (toolSelection) => {
      const env = await setup(
        [
          () => [call('wrong', 'stack_selected_grid', { scope: 'phone', order: ['Large', 'Large', 'Small', 'Short'] })],
          () => [call('colors', 'set_selected_colors', surface)],
          () => [call('grid', 'stack_selected_grid', { scope: 'phone', order })],
          () => finish('Set the two colors and changed the phone layout.')
        ],
        { capabilities: { toolSelection }, prepare: fixture }
      );
      const before = structuredClone(env.session.state);
      const { result, runId } = await env.run(
        'Give this panel a light background and dark text. Place each explanation after its example on phones.',
        target(before)
      );
      const first = env.adapter.requests[0];
      expect(tools(first)).toEqual(expect.arrayContaining(['set_selected_colors', 'stack_selected_grid']));
      expect(schema(first, 'stack_selected_grid')).toMatchObject({
        properties: { order: { minItems: 4, maxItems: 4, items: { enum: ['Large', 'Small', 'Long', 'Short'] } } }
      });
      expect(env.adapter.requests[1].items.at(-1)).toMatchObject({ kind: 'tool_result', isError: true });
      expect(result).toMatchObject({ status: 'completed', visualOrder: true, canUndo: true });
      expect(env.session.revision).toBe(2);
      const expected = structuredClone(before);
      const nodes = expected.pages[expected.site.homePageId].nodes;
      nodes.n_wrap.styles = { base: surface };
      nodes.n_cards.styles!.phone = { gridTemplate: '1fr' };
      for (const [i, id] of ['n_one', 'n_three', 'n_two', 'n_four'].entries()) nodes[id].styles = { phone: { order: i + 1 } };
      expect(env.session.state).toEqual(expected);
      expect(await env.orch.undoTurn(runId)).toEqual({ ok: true });
      expect(env.session.state).toEqual(before);
    }
  );

  it('refuses two references to one child even when the model mixes IDs and names', async () => {
    const env = await setup(
      [
        () => [call('duplicate', 'stack_selected_grid', { scope: 'phone', order: ['Large', 'n_one', 'Small', 'Short'] })],
        () => finish('The proposed order named one layer twice.')
      ],
      { ...compact, prepare: fixture }
    );
    const before = structuredClone(env.session.state);
    await env.run('Stack these cards on phones.', target(before));
    expect(tools(env.adapter.requests[0])).toContain('stack_selected_grid');
    expect(env.adapter.requests[1].items.at(-1)).toMatchObject({ kind: 'tool_result', isError: true });
    expect(env.session.revision).toBe(0);
    expect(env.session.state).toEqual(before);
  });

  it('does not offer ambiguous layer names that match a sibling ID', async () => {
    const env = await setup([() => finish('Two layers share the same reference.')], {
      ...compact,
      prepare: (s) => {
        fixture(s);
        s.pages[s.site.homePageId].nodes.n_two.name = 'n_one';
      }
    });
    const before = structuredClone(env.session.state);
    await env.run('Stack these cards on phones.', target(before));
    expect(tools(env.adapter.requests[0])).not.toContain('stack_selected_grid');
    expect(env.session.state).toEqual(before);
  });

  it('fits twelve children within Order limits without changing source order or other sizes', async () => {
    const names = [...order, ...Array.from({ length: 8 }, (_, i) => 'Card ' + i)];
    const env = await setup(
      [() => [call('grid', 'stack_selected_grid', { scope: 'phone', order: names })], () => finish('Cards are stacked at phone width.')],
      {
        ...compact,
        prepare: (s) => {
          fixture(s);
          const page = s.pages[s.site.homePageId];
          const grid = page.nodes.n_cards;
          if (grid.kind !== 'element') throw Error('Expected grid');
          for (const name of names.slice(4)) {
            const id = 'n_card' + grid.children.length;
            grid.children.push(id);
            page.nodes[id] = { id, name, kind: 'text', tag: 'p', text: name };
          }
        }
      }
    );
    const before = structuredClone(env.session.state);
    const { result, runId } = await env.run('Stack the cards on phones.', target(before));
    expect(result).toMatchObject({ status: 'completed', visualOrder: true, canUndo: true });
    const expected = structuredClone(before);
    const nodes = expected.pages[before.site.homePageId].nodes;
    nodes.n_cards.styles!.phone = { gridTemplate: '1fr' };
    for (const [i, name] of names.entries()) Object.values(nodes).find((n) => n.name === name)!.styles = { phone: { order: i - 1 } };
    expect(env.session.state).toEqual(expected);
    expect(await env.orch.undoTurn(runId)).toEqual({ ok: true });
    expect(env.session.state).toEqual(before);
  });

  it.each(['progressive', 'all'] as const)(
    'offers the destination action for a whole component in the %s menu without hiding its other fields',
    async (toolSelection) => {
      const env = await setup(
        [
          () => [call('go', 'set_selected_button', { field: 'primaryLabel', label: 'Our work', page: '/about/' })],
          () => finish('The button opens About.')
        ],
        {
          capabilities: { toolSelection },
          prepare: (s) => {
            Object.assign(props(s), { primaryLabel: '', primaryLink: { type: 'none', target: '' } });
            Object.values(s.pages).find((p) => p.route === '/contact/')!.draft = true;
          }
        }
      );
      const before = structuredClone(env.session.state);
      const { result, runId } = await env.run('Add an Our work button to About.', hero(before));
      const first = env.adapter.requests[0];
      expect(tools(first)).toEqual(expect.arrayContaining(['set_selected_button', 'update_selected_props']));
      expect(schema(first, 'set_selected_button')).toMatchObject({
        properties: { page: { enum: expect.not.arrayContaining(['/contact/']) } }
      });
      expect(result?.status).toBe('completed');
      expect(props(env.session.state)).toEqual({
        ...props(before),
        primaryLabel: 'Our work',
        primaryLink: { type: 'page', target: Object.values(before.pages).find((p) => p.route === '/about/')!.id }
      });
      expect(await env.orch.undoTurn(runId)).toEqual({ ok: true });
      expect(env.session.state).toEqual(before);
    }
  );

  it('never infers a stacking menu for a named-area grid or a locked or spanning child', async () => {
    for (const variation of ['areas', 'child', 'span']) {
      const env = await setup([() => finish('The grid has explicit placement.')], {
        ...compact,
        prepare: (s) => {
          fixture(s);
          const nodes = s.pages[s.site.homePageId].nodes;
          if (variation === 'areas') nodes.n_cards.styles!.base!.gridTemplateAreas = '"left right" "more end"';
          if (variation === 'child') nodes.n_two.locked = true;
          if (variation === 'span') nodes.n_two.styles = { base: { rowSpan: '2' } };
        }
      });
      await env.run('Does this grid use simple rows?', target(env.session.state));
      expect(tools(env.adapter.requests[0])).not.toContain('stack_selected_grid');
      expect(env.session.revision).toBe(0);
    }
  });

  it('refuses both colors for an invalid pair and withholds design edits in Content mode', async () => {
    const env = await setup(
      [
        () => [call('bad', 'set_selected_colors', { ...surface, background: 'linear-gradient(red, blue)' })],
        () => finish('Please choose a solid color.')
      ],
      { ...compact, prepare: fixture }
    );
    const before = structuredClone(env.session.state);
    await env.run('Try setting two colors.', target(before));
    expect(env.adapter.requests[1].items.at(-1)).toMatchObject({ kind: 'tool_result', isError: true });
    expect(env.session.state).toEqual(before);
    const restricted = await setup([() => finish('Select Design to change the layout.')], {
      ...compact,
      prepare: (s) => {
        fixture(s);
        s.manifest.editingMode = 'content';
      }
    });
    await restricted.run('Set a solid background and stack the grid.', target(restricted.session.state));
    for (const name of ['stack_selected_grid', 'set_selected_colors', 'set_selected_style'])
      expect(tools(restricted.adapter.requests[0])).not.toContain(name);
  });
});
