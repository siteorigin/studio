/**
 * The agent gateway (src/main/agent-gateway): what a connected agent's calls do to a real project session. The trials
 * are the ones its design was held to: the simplest edit, a preview the user decides on, shared content, somebody
 * editing the same thing meanwhile, and what isn't offered.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { InstanceNode, ProjectState } from '@shared/types';
import { closeRigs, findNode, hostingAnswers, rig, type Rig } from './helpers/agent-gateway';

afterEach(closeRigs);

const pageAt = (state: ProjectState, route: string) => Object.values(state.pages).find((p) => p.route === route)!;
const placed = (state: ProjectState, pageId: string, definitionId: string) =>
  findNode(state, pageId, (n) => n.definitionId === definitionId) as unknown as InstanceNode & { styles?: unknown; partStyles?: unknown };
/** Read again each time: an edit makes a new state. */
const hero = (r: Rig) => {
  const home = pageAt(r.session.state, '/');
  return { home, node: placed(r.session.state, home.id, 'foundation.hero.split') };
};
const setHeading = (r: Rig, text: string) => {
  const { home, node } = hero(r);
  return { operation: 'set_text', input: { target: { pageId: home.id, nodeId: node.id }, field: 'heading', text } };
};
const heading = (r: Rig) => (hero(r).node.props as { heading: string }).heading;
const stack = (r: Rig) => {
  const home = pageAt(r.session.state, '/');
  const grid = placed(r.session.state, home.id, 'foundation.features.grid');
  return {
    home,
    change: {
      operation: 'style_element',
      input: { target: { pageId: home.id, nodeId: grid.id, partId: 'grid' }, scope: 'phone', styles: [{ property: 'columns', value: 1 }] }
    }
  };
};

describe('where a change belongs', () => {
  it('traces a saved override across the phone boundary and on a proposal without changing the original', async () => {
    const r = await rig();
    const { change } = stack(r);
    const { target } = change.input;
    const edit = await r.call('studio_edit', { changes: [change] });
    expect(edit.body.status, JSON.stringify(edit.body)).toBe('applied');
    const styles = async (width: number, proposal?: string) =>
      (await r.call('studio_read', { operation: 'inspect_styles', input: { target, properties: ['columns'], width }, proposal })).body;
    const saved = { source: 'placement', scope: 'phone', property: 'columns', value: 1 };
    expect(await styles(767)).toMatchObject({ revision: r.session.revision, screen: 'phone', styles: { columns: { winning: [saved] } } });
    expect(await styles(768)).toMatchObject({
      screen: 'tablet',
      styles: { columns: { winning: [], other: [{ ...saved, reason: 'size' }] } }
    });
    const preview = await r.call('studio_edit', {
      mode: 'preview',
      changes: [{ ...change, input: { ...change.input, styles: [{ property: 'columns', value: 2 }] } }]
    });
    expect(preview.body.status).toBe('proposed');
    const proposed = await styles(390, preview.body.proposal as string);
    expect(proposed).toMatchObject({ saved: false, proposalVersion: 1, styles: { columns: { winning: [{ ...saved, value: 2 }] } } });
    expect(proposed).not.toHaveProperty('revision');
    expect(await styles(390)).toMatchObject({ styles: { columns: { winning: [saved] } } });
  });

  it('resolves style tokens and tells a wide desktop which size supplied the value', async () => {
    const r = await rig();
    const target = stack(r).change.input.target;
    const change = {
      operation: 'style_element',
      input: { target, scope: 'desktop', styles: [{ property: 'gap', value: { token: 'space.lg' } }] }
    };
    const preview = await r.call('studio_edit', { mode: 'preview', changes: [change] });
    expect(preview.body.status, JSON.stringify(preview.body)).toBe('proposed');
    const read = await r.call('studio_read', {
      operation: 'inspect_styles',
      input: { target, width: 1440, properties: ['gap'] },
      proposal: preview.body.proposal
    });
    expect(read.body).toMatchObject({
      screen: 'wide',
      styles: {
        gap: { winning: [{ source: 'placement', scope: 'desktop', value: { token: 'space.lg' }, tokenValue: expect.any(String) }] }
      }
    });
    const uses = await r.call('studio_read', {
      operation: 'find_references',
      input: { tokenId: 'space.lg' },
      proposal: preview.body.proposal
    });
    expect(uses.body.references).toContainEqual(expect.objectContaining({ kind: 'page', id: target.pageId }));
    for (const input of [
      { target, properties: ['noSuchStyle'] },
      { target: { ...target, partId: 'missing' }, properties: ['columns'] },
      { target: { ...target, itemId: 'missing' }, properties: ['columns'] }
    ])
      expect((await r.call('studio_read', { operation: 'inspect_styles', input })).isError).toBe(true);
  });

  it('names a linked preset underneath an element’s own rule', async () => {
    const r = await rig();
    const owner = { kind: 'page', id: hero(r).home.id };
    const target = { owner, nodeId: 'n_words' };
    const changes = [
      { operation: 'node.insert', input: { owner, newNodeId: target.nodeId, primitive: 'paragraph', text: 'Welcome' } },
      { operation: 'stylePreset.create', input: { presetId: 'sp_cardcard', name: 'Card', styles: { color: '#112233' } } },
      { operation: 'node.setStylePresets', input: { ...target, presetIds: ['sp_cardcard'] } },
      { operation: 'node.setStyle', input: { ...target, scope: 'phone', property: 'color', value: '#445566' } }
    ];
    const preview = await r.call('studio_edit', { mode: 'preview', changes });
    expect(preview.body.status, JSON.stringify(preview.body)).toBe('proposed');
    const { body } = await r.call('studio_read', {
      operation: 'inspect_styles',
      proposal: preview.body.proposal,
      input: { target, width: 390, properties: ['color'] }
    });
    expect(body.styles).toMatchObject({
      color: { winning: [{ source: 'node', value: '#445566' }], other: [{ source: 'preset', presetId: 'sp_cardcard', value: '#112233' }] }
    });
    const read = { operation: 'find_references', input: { presetId: 'sp_cardcard' } };
    expect((await r.call('studio_read', { ...read, proposal: preview.body.proposal })).body).toMatchObject({
      references: [{ target }],
      total: 1
    });
    expect((await r.call('studio_read', read)).isError).toBe(true);
  });

  it('names the actual element, sharing image and font family that use files, excluding their paths', async () => {
    const r = await rig();
    const { home, node } = hero(r);
    const owner = { kind: 'page' as const, id: home.id };
    const assetId = 'a_coast0001';
    const common = { bytes: 1000, createdAt: '2026-01-01T00:00:00Z' };
    const saved = await r.session.apply(
      {
        operations: [
          {
            type: 'asset.add',
            asset: {
              ...common,
              id: assetId,
              kind: 'image',
              name: 'Coast',
              file: 'static/assets/coast.png',
              mime: 'image/png',
              width: 100,
              height: 50,
              hash: 'h'
            }
          },
          {
            type: 'asset.add',
            asset: {
              ...common,
              id: 'a_brandfont',
              kind: 'font',
              name: 'Display 400',
              file: 'static/assets/brand.woff2',
              mime: 'font/woff2',
              font: { family: 'Brand Sans', weight: '400', style: 'normal' },
              hash: 'f'
            }
          },
          { type: 'instance.setProp', owner, nodeId: node.id, prop: 'image', value: { assetId, alt: 'Coast' } },
          { type: 'page.update', pageId: home.id, socialImage: assetId },
          { type: 'token.set', tokenId: 'font.body', value: "'Brand Sans', sans-serif" }
        ]
      },
      { label: 'Set a photo and font', source: 'user' }
    );
    expect(saved.error).toBeUndefined();
    const read = (input: object) => r.call('studio_read', { operation: 'find_references', input });
    const image = await read({ assetId, limit: 1 });
    expect(image.body).toMatchObject({ total: 2, nextOffset: 1, references: [{ count: 1, target: { owner, nodeId: node.id } }] });
    expect((await read({ assetId, offset: 1 })).body).toMatchObject({ references: [{ what: 'its sharing image', pageId: home.id }] });
    const font = await read({ assetId: 'a_brandfont' });
    expect(font.body).toMatchObject({ family: 'Brand Sans', references: [{ kind: 'token', tokenId: 'font.body' }] });
    expect(JSON.stringify([image.body, font.body])).not.toContain('static/assets');
    for (const bad of [{}, { tokenId: 'missing' }, { assetId: 'missing' }, { assetId, tokenId: 'font.body' }])
      expect((await read(bad)).isError).toBe(true);
  });

  it('lists component placements by stable ID in both the saved and proposed documents', async () => {
    const r = await rig();
    const { home, node } = hero(r);
    const input = { definitionId: node.definitionId, limit: 1 };
    const operation = 'find_references';
    const first = await r.call('studio_read', { operation, input });
    expect(first.body).toMatchObject({ references: [{ target: { owner: { kind: 'page', id: home.id }, nodeId: node.id } }] });
    const another = pageAt(r.session.state, '/about/');
    const change = {
      operation: 'node.insert',
      input: { owner: { kind: 'page', id: another.id }, newNodeId: 'n_onemore', definitionId: node.definitionId }
    };
    const preview = await r.call('studio_edit', { mode: 'preview', changes: [change] });
    expect(preview.body.status, JSON.stringify(preview.body)).toBe('proposed');
    const more = await r.call('studio_read', { operation, input, proposal: preview.body.proposal });
    expect(more.body).toMatchObject({ nextOffset: 1, total: Number(first.body.total) + 1 });
    const rest = await r.call('studio_read', {
      operation,
      input: { definitionId: node.definitionId, offset: 1 },
      proposal: preview.body.proposal
    });
    expect(rest.body.references).toContainEqual(
      expect.objectContaining({ target: { owner: { kind: 'page', id: another.id }, nodeId: 'n_onemore' } })
    );
    expect((await r.call('studio_read', { operation, input })).body).toEqual(first.body);
    expect((await r.call('studio_read', { operation, input: { definitionId: 'does.not.exist' } })).isError).toBe(true);
  });

  it('follows a nested component to the pages using its parent before and after a proposal', async () => {
    const r = await rig();
    const { home } = hero(r);
    const about = pageAt(r.session.state, '/about/');
    const definitionId = 'proj.badge-aaaaa';
    const outer = 'proj.card-bbbbb';
    const created = await r.session.apply(
      {
        operations: [
          { type: 'component.create', definitionId, name: 'Badge' },
          { type: 'component.create', definitionId: outer, name: 'Card' }
        ]
      },
      { label: 'Two components', source: 'user' }
    );
    expect(created.error).toBeUndefined();
    const root = (id: string) => r.session.state.components[id].tree!.rootIds[0];
    const owner = { kind: 'component' as const, id: outer };
    const placed = await r.session.apply(
      {
        operations: [
          { type: 'node.insert', owner, parentId: root(outer), newNodeId: 'n_inside', definitionId },
          { type: 'node.insert', owner: { kind: 'page', id: home.id }, definitionId: outer }
        ]
      },
      { label: 'Place the card', source: 'user' }
    );
    expect(placed.error).toBeUndefined();
    const change = {
      operation: 'node.setStyle',
      input: {
        owner: { kind: 'component', id: definitionId },
        nodeId: root(definitionId),
        scope: 'desktop',
        property: 'gap',
        value: '12px'
      }
    };
    const edit = await r.call('studio_edit', { mode: 'preview', changes: [change] });
    expect(edit.body, JSON.stringify(edit.body)).toMatchObject({ status: 'proposed', affected: { pageIds: [home.id] } });
    expect((await r.call('studio_edit', { changes: [change], onlyPages: [home.id] })).isError).toBe(true);
    const read = { operation: 'find_references', input: { definitionId } };
    expect((await r.call('studio_read', read)).body).toMatchObject({
      references: [{ target: { owner, nodeId: 'n_inside' } }],
      usedOn: { pageIds: [home.id] }
    });
    const next = await r.call('studio_edit', {
      mode: 'preview',
      changes: [{ operation: 'node.insert', input: { owner: { kind: 'page', id: about.id }, definitionId: outer } }]
    });
    expect(next.body.status).toBe('proposed');
    expect((await r.call('studio_read', { ...read, proposal: next.body.proposal })).body).toMatchObject({
      usedOn: { pageIds: [home.id, about.id] }
    });
    expect((await r.call('studio_read', read)).body).toMatchObject({ usedOn: { pageIds: [home.id] } });
  });
});

describe('the first encounter', () => {
  it('returns the current words and edits only the named part of a code component, even after deselection', async () => {
    const r = await rig();
    const { home, node } = hero(r);
    const editor = r.studio.editor;
    r.studio.editor = async (settings) => {
      const result = await editor(settings);
      if ('now' in result)
        result.now.selection = { owner: { kind: 'page', id: home.id }, instancePath: [node.id], nodeId: 'heading', partId: 'heading' };
      return result;
    };
    const { body } = await r.call('studio_context');
    const target = { owner: { kind: 'page', id: home.id }, nodeId: node.id, partId: 'heading' };
    expect(body.editor).toMatchObject({ selected: { target, text: { heading: heading(r) } } });
    expect(Object.keys((body.editor as { selected: { text: object } }).selected.text)).toEqual(['heading']);
    r.studio.editor = editor;
    const change = { operation: 'set_text', input: { target, field: 'heading', text: 'Good morning' } };
    const part = { ...target, partId: 'missing' };
    for (const bad of [
      { ...change, input: { ...change.input, target: part } },
      { ...change, input: { ...change.input, target: { ...target, partId: 'root', itemId: 'missing' } } },
      { ...change, input: { ...change.input, target: { ...target, itemId: 'missing' } } },
      { ...change, input: { ...change.input, field: 'primaryLabel' } },
      { operation: 'set_content', input: { target, props: { primaryLabel: 'Not the heading' } } }
    ]) {
      const refused = await r.call('studio_edit', { changes: [bad] });
      expect(refused, JSON.stringify(bad)).toMatchObject({ isError: true, body: { changed: false } });
      expect(hero(r).node).toEqual(node);
    }
    const edited = await r.call('studio_edit', { changes: [change] });
    expect(edited.body, JSON.stringify(edited.body)).toMatchObject({ status: 'applied' });
    expect(hero(r).node).toEqual({ ...node, props: { ...node.props, heading: 'Good morning' } });
  });

  it('can hand the element to the author and reports a refused preview control honestly', async () => {
    const r = await rig();
    const { node, home } = hero(r);
    const target = { owner: { kind: 'page', id: home.id }, nodeId: node.id, partId: 'heading' };
    const editor = r.studio.editor;
    const operation = 'show_in_editor';
    r.studio.editor = async (settings) => {
      const result = await editor(settings);
      if ('now' in result) {
        if (settings.scheme) result.refused.push({ setting: 'scheme', reason: 'Only one palette.' });
        if (settings.reveal) {
          expect(settings.reveal).toEqual({ owner: { kind: 'page', id: home.id }, nodeId: node.id, partId: 'heading' });
          result.now.panel = settings.panel ?? 'inspector';
          result.now.selection = { owner: { kind: 'page', id: home.id }, instancePath: [node.id], nodeId: 'heading', partId: 'heading' };
          result.changed.push('selection');
        }
      }
      return result;
    };
    const show = await r.call('studio_act', { operation, input: { target } });
    expect(show.body).toMatchObject({ status: 'done', shows: { selected: { target } } });
    const assistant = await r.call('studio_act', { operation, input: { target, panel: 'assistant' } });
    expect(assistant.body).toMatchObject({ status: 'done', shows: { panel: 'assistant', selected: { target } } });
    for (const input of [{ panel: 'assistant' }, { target, panel: 'assistant', message: 'Make this blue' }])
      expect((await r.call('studio_act', { operation, input })).isError).toBe(true);
    const refused = await r.call('studio_act', { operation, input: { scheme: 'dark' } });
    expect(refused).toMatchObject({ isError: true, body: { status: 'refused', message: 'Only one palette.' } });
    const some = await r.call('studio_act', { operation, input: { target, scheme: 'dark' } });
    expect(some.body).toMatchObject({ status: 'partial', changed: ['selection'], refused: [{ setting: 'scheme' }] });
    expect((await r.call('studio_act', { operation, input: { width: 400, viewport: 'phone' } })).isError).toBe(true);
  });

  it('says what is open, and what to do when nothing is', async () => {
    const r = await rig();
    const { body } = await r.call('studio_context');
    expect(body).toMatchObject({
      revision: r.session.revision,
      can: { edit: true, developerMode: false, contentModeOnly: false },
      project: { siteName: 'Coast' }
    });
    expect(body.pages).toHaveLength(3);
    r.settings.opening = null;
    const none = await r.call('studio_context');
    expect(none.isError).toBeUndefined();
    expect(none.body).toMatchObject({ project: null });
    expect(none.body.message).toMatch(/create_project/);
    const edit = await r.call('studio_edit', { changes: [{ operation: 'page.create', input: {} }] });
    expect(edit).toMatchObject({ isError: true, body: { message: expect.stringMatching(/No project is open/) } });
  });

  it('finds an embeddable map or video and checks the requested change without saving it', async () => {
    const r = await rig();
    const { home, node } = hero(r);
    const target = { pageId: home.id, nodeId: node.id };
    const revision = r.session.revision;
    const find = async (query: string) => {
      const { body } = await r.call('studio_find', { query, limit: 1 });
      return (body.found as { id: string }[])[0].id;
    };
    for (const [query, keyword, componentId] of [
      ['add a map', 'map', 'media.map'],
      ['embed a youtube video', 'youtube', 'media.video']
    ]) {
      const operation = await find(query);
      expect(operation).toBe('search_components');
      const { body } = await r.call('studio_read', { operation, input: { query: keyword } });
      expect((body.results as unknown[])[0]).toMatchObject({ componentId });
    }
    for (const [query, input] of [
      ['our phone number changed', { contactPhone: '+1 555 0199' }],
      ['cookie banner', { privacyConsent: true }],
      ['open the link in a new tab', { target, props: { primaryLink: { type: 'url', target: 'https://example.org/', newTab: true } } }],
      ['round the corners', { target, scope: 'base', styles: [{ property: 'radius', value: '12px' }] }],
      ['the text is too small on phones', { target, scope: 'phone', styles: [{ property: 'fontSize', value: '20px' }] }]
    ] as const) {
      const operation = await find(query);
      const { body } = await r.call('studio_edit', { mode: 'check', changes: [{ operation, input }] });
      expect(body, query).toMatchObject({ status: 'checked', saved: false });
      expect(body.changes, query).not.toHaveLength(0);
    }
    expect(r.session.revision).toBe(revision);
  });

  it('distinguishes a style rule from computed CSS, a responsive comparison or a picture', async () => {
    const r = await rig();
    for (const [query, id] of [
      ['show me a phone screenshot', 'studio_look'],
      ['which CSS rule gives this heading its color', 'inspect_styles'],
      ['which rule sets the font size on this page', 'inspect_styles'],
      ['why does this button look different on my phone', 'inspect_styles'],
      ['show style rules for this heading', 'inspect_styles'],
      ['compare computed heading color across breakpoints', 'compare_layout'],
      ['compare line height and letter spacing at four widths', 'compare_layout'],
      ['measure the font size of a heading on mobile and desktop', 'compare_layout'],
      ['compare font weight on phone and tablet', 'compare_layout'],
      ['compare the grid tracks before and after the edit', 'compare_layout'],
      ['what is the font family in the browser', 'inspect_layout'],
      ['read the generated stylesheet', 'read_generated_css'],
      ['compare the colours of these two screenshots', 'studio_look'],
      ['compare screenshots of this heading on mobile and desktop', 'studio_look'],
      ['compare the open menu on desktop and mobile', 'studio_look'],
      ['measure heading sizes at 390px and 1280px', 'compare_layout'],
      ['will this affect contrast on mobile and desktop?', 'check_responsive'],
      ['change the font size of a heading on mobile and desktop', 'style_element'],
      ['set the letter spacing on phones and tablets', 'style_element'],
      ['why did the font size change on mobile and desktop', 'inspect_styles'],
      ['what is the gap between cards on mobile and desktop', 'compare_layout']
    ]) {
      const { body } = await r.call('studio_find', { query, limit: 1 });
      expect.soft(body.found, query).toMatchObject([{ id }]);
    }
  });

  it('finds the direct visual tool by outcome even with other suggested operations', async () => {
    const r = await rig();
    for (const query of [
      'take a picture of this page',
      'can you give me a picture of our home page at 375px',
      'dark mode screenshot',
      'show me a wire frame of the mobile layout',
      'outline the edges of every section',
      'inspect the second price card in dark mode'
    ]) {
      const { body } = await r.call('studio_find', { query, limit: 3 });
      expect(body.found, query).toContainEqual(expect.objectContaining({ id: 'studio_look', direct: true }));
    }
  });

  it('refuses arguments that don’t fit, and names an unknown tool’s neighbours', async () => {
    const r = await rig();
    expect((await r.call('studio_edit', { changes: [] })).body.message).toMatch(/changes/);
    expect((await r.call('nothing')).body.message).toMatch(/studio_context/);
    expect((await r.call('studio_read', { operation: 'set_text' })).body.message).toMatch(/studio_edit/);
    expect((await r.call('studio_describe', { operations: ['studio_look'] })).body).toMatchObject({
      notFound: [{ why: expect.stringMatching(/call it directly/) }]
    });
  });
});

describe('a small edit', () => {
  it('fixes a heading in one call, one Undo step', async () => {
    const r = await rig();
    const before = heading(r);
    const { body, isError } = await r.call('studio_edit', {
      changes: [setHeading(r, 'Calm spaces for everyday life')],
      label: 'Fix the heading'
    });
    expect(isError).toBeUndefined();
    expect(body).toMatchObject({
      status: 'applied',
      saved: true,
      revision: r.session.revision,
      undo: { steps: 1 },
      checked: { newProblems: [] }
    });
    expect((body.affected as { pages: string[] }).pages).toEqual([expect.stringMatching(/^Home/)]);
    expect(heading(r)).toBe('Calm spaces for everyday life');
    expect(r.session.historyInfo().undoLabel).toBe('Fix the heading');
    await r.session.undo();
    expect(heading(r)).toBe(before);
  });

  it('keeps several changes as one step, or none of them', async () => {
    const r = await rig();
    const steps = r.session.historyInfo().entries.length;
    const { home } = hero(r);
    const both = await r.call('studio_edit', {
      changes: [setHeading(r, 'One'), { operation: 'page.update', input: { pageId: home.id, title: 'Welcome' } }]
    });
    expect(both.body.status).toBe('applied');
    expect(r.session.historyInfo().entries).toHaveLength(steps + 1);
    const revision = r.session.revision;
    const broken = await r.call('studio_edit', {
      changes: [setHeading(r, 'Two'), { operation: 'node.remove', input: { owner: { kind: 'page', id: home.id }, nodeId: 'n_missing' } }]
    });
    expect(broken).toMatchObject({ isError: true, body: { status: 'refused', failedStep: 2, changed: false } });
    expect(r.session.revision).toBe(revision);
    expect(heading(r)).toBe('One');
  });

  it('changes nothing twice for the same key, and refuses the key for another call', async () => {
    const r = await rig();
    const args = { changes: [setHeading(r, 'Once')], key: 'k1' };
    const [a, b] = await Promise.all([r.call('studio_edit', args), r.call('studio_edit', args)]);
    expect(a.body.status).toBe('applied');
    expect(b.body).toMatchObject({ status: 'applied', repeated: true, revision: a.body.revision });
    expect(r.session.historyInfo().entries.filter((e) => e.source === 'ai')).toHaveLength(1);
    expect((await r.call('studio_edit', { ...args, changes: [setHeading(r, 'Twice')] })).isError).toBe(true);
    expect(heading(r)).toBe('Once');
  });

  it('lets a refused call be sent again under its key', async () => {
    const r = await rig();
    const bad = await r.call('studio_edit', { changes: [{ operation: 'set_text', input: {} }], key: 'k' });
    expect(bad.isError).toBe(true);
    expect((await r.call('studio_edit', { changes: [setHeading(r, 'Now')], key: 'k' })).body.status).toBe('applied');
  });
});

describe('the design test: stack the cards on phones, show me before I decide', () => {
  it('proposes, shows, leaves the project alone, and lands as one step once decided', async () => {
    const r = await rig();
    const revision = r.session.revision;
    const saved = JSON.stringify(r.session.state.pages);
    const { home, change } = stack(r);
    const { body } = await r.call('studio_edit', {
      changes: [change],
      mode: 'preview',
      onlyPages: [home.id],
      label: 'Stack the cards on phones'
    });
    expect(body).toMatchObject({ status: 'proposed', saved: false, affected: { pages: [expect.stringMatching(/^Home/)] } });
    expect(r.session.revision).toBe(revision);
    expect(JSON.stringify(r.session.state.pages)).toBe(saved);

    const look = await r.call('studio_look', { pageId: home.id, proposal: body.proposal, compare: true, widths: [390] });
    expect(look.body).toMatchObject({ saved: false, comparedWithRevision: revision, views: [{ width: 390, compared: { changed: true } }] });
    expect(look.images?.map((i) => i.label)).toEqual([expect.stringMatching(/^Proposed/), expect.stringMatching(/^Before/)]);
    // Another page is as it was.
    const about = await r.call('studio_look', { pageId: pageAt(r.session.state, '/about/').id, proposal: body.proposal, widths: [390] });
    expect(about.isError).toBeUndefined();

    const done = await r.call('studio_finish', { proposalVersion: 1, proposal: body.proposal, action: 'apply' });
    expect(done.body).toMatchObject({ status: 'applied', undo: { steps: 1 } });
    expect(JSON.stringify(placed(r.session.state, home.id, 'foundation.features.grid'))).toContain('phone');
    await r.session.undo();
    expect(r.session.state.pages).toEqual(JSON.parse(saved));
    expect((await r.call('studio_finish', { proposalVersion: 1, proposal: body.proposal, action: 'apply' })).isError).toBe(true);
  });

  it('says a page looks identical when the proposal leaves it alone', async () => {
    const r = await rig();
    const { body } = await r.call('studio_edit', {
      changes: [{ operation: 'site.update', input: { name: 'Coastline' } }],
      mode: 'preview'
    });
    expect(body.status, JSON.stringify(body)).toBe('proposed');
    const look = await r.call('studio_look', { proposal: body.proposal, compare: true, widths: [1280] });
    expect(look.body).toMatchObject({ views: [{ compared: 'identical' }] });
  });

  it('adds to an open proposal, puts a failed addition back, and discards', async () => {
    const r = await rig();
    const first = await r.call('studio_edit', { changes: [setHeading(r, 'Draft one')], mode: 'preview' });
    const proposal = first.body.proposal as string;
    const failed = await r.call('studio_edit', {
      changes: [
        setHeading(r, 'Half added'),
        { operation: 'set_text', input: { target: { pageId: 'nope', nodeId: 'n' }, field: 'heading', text: 'x' } }
      ],
      proposal,
      proposalVersion: 1
    });
    expect(failed).toMatchObject({ isError: true, body: { failedStep: 2 } });
    const still = await r.call('studio_read', { operation: 'read_page', input: { pageId: hero(r).home.id }, proposal });
    expect(JSON.stringify(still.body)).toContain('Draft one');
    expect(JSON.stringify(still.body)).not.toContain('Half added');
    expect((await r.call('studio_edit', { changes: [setHeading(r, 'Draft two')], proposal, proposalVersion: 1 })).body).toMatchObject({
      status: 'proposed',
      proposal
    });
    const read = await r.call('studio_read', { operation: 'read_page', input: { pageId: hero(r).home.id }, proposal });
    expect(JSON.stringify(read.body)).toContain('Draft two');
    expect(read.body).toMatchObject({ proposalVersion: 2, saved: false });
    expect(read.body).not.toHaveProperty('revision');
    const stale = await r.call('studio_finish', { proposal, proposalVersion: 1, action: 'apply' });
    expect(stale).toMatchObject({ isError: true, body: { message: expect.stringContaining('version 2') } });
    expect(heading(r)).not.toContain('Draft');
    expect((await r.call('studio_finish', { proposal, proposalVersion: 2, action: 'discard' })).body.status).toBe('discarded');
    expect((await r.call('studio_context')).body.proposals).toEqual([]);
  });
});

describe('shared content', () => {
  const footer = (r: Rig) => ({
    operation: 'set_text',
    input: {
      target: { owner: { kind: 'shell', id: 'footer' }, nodeId: r.session.state.site.shell.footer.rootIds[0] },
      field: 'tagline',
      text: 'Quiet rooms.'
    }
  });

  it('names every page an edit to the footer reaches, before it is saved', async () => {
    const r = await rig();
    const { body } = await r.call('studio_edit', { changes: [footer(r)], mode: 'preview' });
    expect(body).toMatchObject({ status: 'proposed', affected: { pages: 'All 3 pages', documents: ['site settings, header and footer'] } });
  });

  it('distinguishes the only stored SEO fields from the pages that can repeat them', async () => {
    const r = await rig();
    const pageId = pageAt(r.session.state, '/about/').id;
    const change = { operation: 'update_page_seo', input: { pageId, description: 'Visit us on Friday.' } };
    const first = await r.call('studio_edit', { changes: [change], mode: 'preview' });
    const evidence = { pageId, route: '/about/', fields: ['description'] };
    expect(first.body).toMatchObject({ status: 'proposed', affected: { pages: 'All 3 pages', onlyPageSeo: evidence } });
    const applied = await r.call('studio_finish', {
      proposal: first.body.proposal,
      proposalVersion: first.body.proposalVersion,
      action: 'apply'
    });
    expect(applied.body).toMatchObject({ status: 'applied', affected: { onlyPageSeo: evidence } });
    const next = { ...change, input: { pageId, description: 'Open every Friday.', seoTitle: 'Book a visit' } };
    const alone = await r.call('studio_edit', { changes: [next], mode: 'preview' });
    expect(alone.body).toMatchObject({ affected: { onlyPageSeo: { ...evidence, fields: ['description', 'title'] } } });
    for (const extra of [{ operation: 'page.update', input: { pageId, title: 'Visits' } }, footer(r)]) {
      const batch = await r.call('studio_edit', { changes: [next, extra], mode: 'preview' });
      expect(batch.body.status).toBe('proposed');
      expect(batch.body.affected).not.toHaveProperty('onlyPageSeo');
    }
    const restricted = await r.call('studio_edit', { changes: [next], onlyPages: [pageId] });
    expect(restricted.isError).toBe(true);
  });

  it('names only pages that show the footer and rechecks its reach when applied', async () => {
    const r = await rig();
    const pageId = pageAt(r.session.state, '/about/').id;
    const hide = await r.call('studio_edit', { changes: [{ operation: 'page.update', input: { pageId, showFooter: false } }] });
    expect(hide.body.status).toBe('applied');
    const preview = await r.call('studio_edit', { changes: [footer(r)], mode: 'preview' });
    const visible = r.session.state.site.pageOrder.filter((id) => id !== pageId);
    expect(preview.body.affected).toMatchObject({
      pageIds: visible,
      pages: visible.map((id) => r.session.state.pages[id].title + ' (' + id + ')')
    });
    const back = await r.call('studio_edit', { changes: [{ operation: 'page.update', input: { pageId, showFooter: true } }] });
    expect(back.body.status).toBe('applied');
    const landed = await r.call('studio_finish', { action: 'apply', proposal: preview.body.proposal, proposalVersion: 1 });
    expect(landed.body).toMatchObject({ status: 'applied', affected: { pages: 'All 3 pages', pageIds: r.session.state.site.pageOrder } });
  });

  it('refuses what reaches past onlyPages', async () => {
    const r = await rig();
    const about = pageAt(r.session.state, '/about/').id;
    const revision = r.session.revision;
    const shared = await r.call('studio_edit', { changes: [footer(r)], onlyPages: [about] });
    expect(shared.body.message).toMatch(/header and footer/);
    const other = await r.call('studio_edit', { changes: [setHeading(r, 'x')], onlyPages: [about] });
    expect(other.body.message).toMatch(/would also change Home/);
    expect((await r.call('studio_edit', { changes: [setHeading(r, 'x')], onlyPages: ['pg_none'] })).body.message).toMatch(/pg_none/);
    expect(r.session.revision).toBe(revision);
  });
});

describe('a brief receipt for a reviewed proposal', () => {
  const apply = (r: Rig, { proposal, proposalVersion }: Record<string, unknown>, brief?: boolean) =>
    r.call('studio_finish', { proposal, proposalVersion, action: 'apply', ...(brief !== undefined ? { brief } : {}) });

  it('confirms the exact applied version, preserves Undo and avoids repeating the reviewed impact', async () => {
    const r = await rig();
    const before = r.session.state;
    const first = (await r.call('studio_edit', { mode: 'preview', changes: [setHeading(r, 'New Saturday classes')] })).body;
    const next = (
      await r.call('studio_edit', {
        proposal: first.proposal,
        proposalVersion: first.proposalVersion,
        changes: [setHeading(r, 'Saturday pottery for beginners')]
      })
    ).body;
    expect(next.status).toBe('proposed');
    expect((await apply(r, first, true)).isError).toBe(true);
    expect(r.session.state).toEqual(before);
    const saved = (await apply(r, next, true)).body;
    expect(saved).toMatchObject({
      status: 'applied',
      saved: true,
      projectId: next.projectId,
      proposal: next.proposal,
      proposalVersion: next.proposalVersion,
      asPreviewed: true,
      label: next.label,
      fromRevision: next.fromRevision,
      revision: r.session.revision,
      undo: { steps: 1, historyEntry: expect.any(String) }
    });
    for (const key of ['changes', 'affected', 'checked', 'notChecked']) {
      expect(next).toHaveProperty(key);
      expect(saved).not.toHaveProperty(key);
    }
    expect(heading(r)).toBe('Saturday pottery for beginners');
    await r.session.undo();
    expect(r.session.state).toEqual(before);
  });

  it('returns the usual report by default', async () => {
    const r = await rig();
    const draft = (await r.call('studio_edit', { mode: 'preview', changes: [setHeading(r, 'Summer workshops')] })).body;
    const saved = (await apply(r, draft)).body;
    expect(saved.status).toBe('applied');
    expect(saved.asPreviewed).toBeUndefined();
    for (const key of ['changes', 'affected', 'checked', 'notChecked']) expect(saved[key]).toEqual(draft[key]);
  });

  it('retains warnings and unverified checks, even when the proposal version matches', async () => {
    const r = await rig();
    const { home, node } = hero(r);
    const draft = (
      await r.call('studio_edit', {
        mode: 'preview',
        changes: [{ operation: 'node.remove', input: { owner: { kind: 'page', id: home.id }, nodeId: node.id } }]
      })
    ).body;
    expect(draft.checked).toMatchObject({ newProblems: expect.arrayContaining([expect.objectContaining({ severity: 'warning' })]) });
    const saved = (await apply(r, draft, true)).body;
    expect(saved).toMatchObject({ status: 'applied', checked: draft.checked, notChecked: draft.notChecked, changes: draft.changes });
    expect(saved.asPreviewed).toBeUndefined();
  });

  it('reports new warnings found while saving even if no other edit landed', async () => {
    const r = await rig();
    const before = r.session.state;
    const draft = (await r.call('studio_edit', { mode: 'preview', changes: [setHeading(r, 'Open workshops')] })).body;
    expect(draft.checked).toMatchObject({ newProblems: [] });
    const message = 'A linked image is no longer available.';
    const diagnostics = r.session.documentDiagnostics.bind(r.session);
    vi.spyOn(r.session, 'documentDiagnostics').mockImplementation((state, pages) => {
      const found = diagnostics(state, pages);
      return state === before ? found : [...found, { severity: 'warning', code: 'IMAGE_UNAVAILABLE', message }];
    });
    const saved = (await apply(r, draft, true)).body;
    expect(saved).toMatchObject({ status: 'applied', checked: { newProblems: [{ message }] }, affected: draft.affected });
    expect(saved.merged).toBeUndefined();
    expect(saved.asPreviewed).toBeUndefined();
  });

  it('replays the original short receipt on a keyed retry without applying another change', async () => {
    const r = await rig();
    const { proposal, proposalVersion } = (await r.call('studio_edit', { mode: 'preview', changes: [setHeading(r, 'Make a bowl')] })).body;
    const request = { proposal, proposalVersion, action: 'apply', brief: true, key: 'approved-bowl-label' };
    const saved = await r.call('studio_finish', request);
    expect(saved.body).toMatchObject({ status: 'applied', asPreviewed: true, proposal, proposalVersion });
    expect((await r.call('studio_finish', request)).body).toEqual({ ...saved.body, repeated: true });
    expect((await r.call('studio_finish', { ...request, brief: false })).isError).toBe(true);
    expect(r.session.revision).toBe(saved.body.revision);
    await r.session.undo();
    expect(heading(r)).not.toBe('Make a bowl');
  });

  it('returns the full impact after an incomplete render', async () => {
    const r = await rig();
    const draft = (await r.call('studio_edit', { mode: 'preview', changes: [setHeading(r, 'Summer workshops')], render: ['/'] })).body;
    expect(draft.rendered).toMatchObject({ complete: false });
    const saved = (await apply(r, draft, true)).body;
    expect(saved).toMatchObject({ status: 'applied', checked: draft.checked, affected: draft.affected });
    expect(saved.asPreviewed).toBeUndefined();
  });

  it('keeps the merge report and any conflicts in full', async () => {
    const r = await rig();
    const draft = (await r.call('studio_edit', { mode: 'preview', changes: [setHeading(r, 'Clay and glaze')] })).body;
    const other = (await r.call('studio_edit', { mode: 'preview', changes: [setHeading(r, 'Clay and slip')] })).body;
    await r.session.apply(
      { operations: [{ type: 'page.create', pageId: 'pg_class', title: 'Saturday', route: '/saturday/' }] },
      { label: 'Saturday', source: 'user' }
    );
    const saved = (await apply(r, draft, true)).body;
    expect(saved).toMatchObject({ status: 'applied', merged: expect.any(String), affected: draft.affected, changes: draft.changes });
    expect(saved.asPreviewed).toBeUndefined();
    const stopped = await apply(r, other, true);
    expect(stopped).toMatchObject({
      isError: true,
      body: { status: 'conflict', changed: false, conflicts: expect.any(Array), proposal: other.proposal }
    });
    expect(stopped.body.asPreviewed).toBeUndefined();
    expect(heading(r)).toBe('Clay and glaze');
    expect(r.session.state.pages.pg_class.route).toBe('/saturday/');
  });
});

describe('somebody else edits meanwhile', () => {
  const byHand = async (r: Rig, operations: unknown[]) => {
    const done = await r.session.apply({ operations } as never, { label: 'By hand', source: 'user' });
    expect(done.error?.message).toBeUndefined();
  };
  const handHeading = (r: Rig, value: string) => {
    const { home, node } = hero(r);
    return byHand(r, [{ type: 'instance.setProp', owner: { kind: 'page', id: home.id }, nodeId: node.id, prop: 'heading', value }]);
  };

  it('keeps the author’s page when the agent adds a different one, including through Undo', async () => {
    const r = await rig();
    const created = await r.call('studio_edit', {
      mode: 'preview',
      changes: [{ operation: 'page.create', input: { pageId: 'pg_workshop', title: 'Workshop', route: '/workshop/' } }]
    });
    expect(created.body.status, JSON.stringify(created.body)).toBe('proposed');
    await byHand(r, [{ type: 'page.create', pageId: 'pg_team', title: 'Team', route: '/team/' }]);
    const live = r.session.state;
    const done = await r.call('studio_finish', { proposalVersion: 1, proposal: created.body.proposal, action: 'apply' });
    expect(done.body, JSON.stringify(done.body)).toMatchObject({ status: 'applied', merged: expect.any(String) });
    expect(r.session.state.site.pageOrder).toEqual([...live.site.pageOrder, 'pg_workshop']);
    expect(r.session.state.pages.pg_team).toEqual(live.pages.pg_team);
    expect(r.session.state.pages.pg_workshop.route).toBe('/workshop/');
    await r.session.undo();
    expect(r.session.state).toEqual(live);
  });

  it.each([undefined, 0])('keeps two independent sections on one page at index %s and undoes just the proposed section', async (index) => {
    const r = await rig();
    const { home } = hero(r);
    const input = (newNodeId: string) => ({
      owner: { kind: 'page', id: home.id },
      definitionId: 'foundation.hero.split',
      newNodeId,
      ...(index === undefined ? {} : { index })
    });
    const proposal = await r.call('studio_edit', { mode: 'preview', changes: [{ operation: 'node.insert', input: input('n_agent') }] });
    expect(proposal.body.status, JSON.stringify(proposal.body)).toBe('proposed');
    await byHand(r, [{ type: 'node.insert', ...input('n_author') }]);
    const live = r.session.state;
    const done = await r.call('studio_finish', { proposalVersion: 1, proposal: proposal.body.proposal, action: 'apply' });
    expect(done.body, JSON.stringify(done.body)).toMatchObject({ status: 'applied', merged: expect.any(String) });
    const roots = [...live.pages[home.id].rootIds];
    roots.splice(index ?? roots.length, 0, 'n_agent');
    expect(r.session.state.pages[home.id].rootIds).toEqual(roots);
    expect(r.session.state.pages[home.id].nodes.n_author).toEqual(live.pages[home.id].nodes.n_author);
    await r.session.undo();
    expect(r.session.state).toEqual(live);
  });

  it('does not move a proposed section past an intervening addition to meet a fixed index', async () => {
    const r = await rig();
    const { home } = hero(r);
    const owner = { kind: 'page', id: home.id };
    const input = { owner, definitionId: 'foundation.hero.split', newNodeId: 'n_agent', index: 2 };
    const { body } = await r.call('studio_edit', { changes: [{ operation: 'node.insert', input }], mode: 'preview' });
    expect(body.status).toBe('proposed');
    await byHand(r, [{ type: 'node.insert', ...input, newNodeId: 'n_author', index: 0 }]);
    const live = r.session.state;
    expect((await r.call('studio_finish', { proposalVersion: 1, proposal: body.proposal, action: 'apply' })).isError).toBe(true);
    expect(r.session.state).toBe(live);
  });

  const topics = (label: string | null) => ({ topics: { label: 'Topics', terms: label ? { lighting: { label } } : {} } });
  const startNews = () => ({
    type: 'collection.create',
    collectionId: 'news',
    name: 'Studio news',
    kind: 'structured',
    hasBody: true,
    taxonomies: topics('Lighting')
  });
  const newsItem = () => ({
    collectionId: 'news',
    entryId: 'en_spring',
    title: 'Spring workshop',
    terms: { topics: ['lighting'] },
    body: [{ type: 'p', spans: [{ text: 'The spring workshop starts on Saturday.' }] }]
  });
  it.each(['renamed', 'removed', 'disabled'])('keeps a proposed post unsaved when its category or text has been %s', async (change) => {
    const r = await rig();
    await byHand(r, [startNews()]);
    const { body } = await r.call('studio_edit', { mode: 'preview', changes: [{ operation: 'entry.create', input: newsItem() }] });
    expect(body.status, JSON.stringify(body)).toBe('proposed');
    await byHand(r, [
      {
        type: 'collection.update',
        collectionId: 'news',
        ...(change === 'disabled' ? { hasBody: false } : { taxonomies: topics(change === 'removed' ? null : 'Ceramics') })
      }
    ]);
    const live = r.session.state;
    const finish = await r.call('studio_finish', { proposalVersion: 1, proposal: body.proposal, action: 'apply' });
    expect(finish, JSON.stringify(finish.body)).toMatchObject({ isError: true, body: { changed: false } });
    expect(r.session.state).toBe(live);
    expect(r.session.state.collections.news.entries).toEqual({});
  });
  it('allows a post in a different category and preserves both labels', async () => {
    const r = await rig();
    const topicsWithFurniture = (label: string) => ({
      topics: { label: 'Topics', terms: { lighting: { label }, furniture: { label: 'Furniture' } } }
    });
    await byHand(r, [{ ...startNews(), taxonomies: topicsWithFurniture('Lighting') }]);
    const { body } = await r.call('studio_edit', {
      mode: 'preview',
      changes: [{ operation: 'entry.create', input: { ...newsItem(), terms: { topics: ['furniture'] } } }]
    });
    expect(body.status).toBe('proposed');
    await byHand(r, [{ type: 'collection.update', collectionId: 'news', taxonomies: topicsWithFurniture('Ceramics') }]);
    const finish = await r.call('studio_finish', { proposalVersion: 1, proposal: body.proposal, action: 'apply' });
    expect(finish.body, JSON.stringify(finish.body)).toMatchObject({ status: 'applied', merged: expect.any(String) });
    expect(r.session.state.collections.news.settings.taxonomies).toEqual(topicsWithFurniture('Ceramics'));
    expect(r.session.state.collections.news.entries.en_spring.terms).toEqual({ topics: ['furniture'] });
  });

  it('keeps the old category name for a new post added while a rename was pending', async () => {
    const r = await rig();
    await byHand(r, [startNews()]);
    const { body } = await r.call('studio_edit', {
      mode: 'preview',
      changes: [{ operation: 'collection.update', input: { collectionId: 'news', taxonomies: topics('Ceramics') } }]
    });
    expect(body.status, JSON.stringify(body)).toBe('proposed');
    await byHand(r, [{ type: 'entry.create', ...newsItem() }]);
    const live = r.session.state;
    const finish = await r.call('studio_finish', { proposalVersion: 1, proposal: body.proposal, action: 'apply' });
    expect(finish, JSON.stringify(finish.body)).toMatchObject({ isError: true, body: { changed: false } });
    expect(r.session.state).toBe(live);
  });

  it('keeps the newer work and names the element both changed', async () => {
    const r = await rig();
    const { body } = await r.call('studio_edit', { changes: [setHeading(r, 'The agent’s')], mode: 'preview' });
    await handHeading(r, 'The author’s');
    const done = await r.call('studio_finish', { proposalVersion: 1, proposal: body.proposal, action: 'apply' });
    expect(done).toMatchObject({ isError: true, body: { status: 'conflict', changed: false, conflicts: [{ nodeId: hero(r).node.id }] } });
    expect(heading(r)).toBe('The author’s');
  });

  it('keeps both when they changed different things', async () => {
    const r = await rig();
    const { change } = stack(r);
    const { body } = await r.call('studio_edit', { changes: [change], mode: 'preview' });
    await handHeading(r, 'The author’s');
    const done = await r.call('studio_finish', { proposalVersion: 1, proposal: body.proposal, action: 'apply' });
    expect(done.body).toMatchObject({ status: 'applied', merged: expect.any(String) });
    expect(heading(r)).toBe('The author’s');
    await r.session.undo();
    expect(heading(r)).toBe('The author’s');
  });

  it('holds an edit to the revision it says it read', async () => {
    const r = await rig();
    await r.call('studio_context');
    const read = r.session.revision;
    await handHeading(r, 'The author’s');
    expect((await r.call('studio_edit', { changes: [setHeading(r, 'Over it')], revision: read })).body.status).toBe('conflict');
    expect((await r.call('studio_edit', { changes: [setHeading(r, 'Over it')], revision: 9999 })).body.message).toMatch(/isn’t one/);
    expect(heading(r)).toBe('The author’s');
    expect((await r.call('studio_edit', { changes: [setHeading(r, 'After reading')], revision: r.session.revision })).body.status).toBe(
      'applied'
    );
  });

  it('drops proposals with the project they were made in', async () => {
    const r = await rig();
    const { body } = await r.call('studio_edit', { changes: [setHeading(r, 'x')], mode: 'preview' });
    r.settings.opening = 'opening-2';
    expect((await r.call('studio_finish', { proposalVersion: 1, proposal: body.proposal, action: 'apply' })).isError).toBe(true);
    expect(heading(r)).not.toBe('x');
  });
});

describe('limits', () => {
  it('explains what isn’t offered and what to use', async () => {
    const r = await rig();
    const lock = await r.call('studio_edit', { changes: [{ operation: 'node.setLocked', input: {} }] });
    expect(lock.body.message).toMatch(/Ask them to lock or unlock/);
    const add = await r.call('studio_edit', { changes: [{ operation: 'asset.add', input: {} }] });
    expect(add.body.message).toMatch(/import_files/);
    const nothing = await r.call('studio_edit', { changes: [{ operation: 'make_coffee', input: {} }] });
    expect(nothing.body.message).toMatch(/no operation called make_coffee/);
  });

  it('can’t smuggle a withheld operation through apply_operations', async () => {
    const r = await rig();
    const { home, node } = hero(r);
    const sneaky = await r.call('studio_edit', {
      changes: [
        {
          operation: 'apply_operations',
          input: { operations: [{ type: 'node.setLocked', owner: { kind: 'page', id: home.id }, nodeId: node.id, locked: true }] }
        }
      ]
    });
    expect(sneaky.isError).toBe(true);
    const asset = await r.call('studio_edit', {
      changes: [
        {
          operation: 'apply_operations',
          input: {
            operations: [
              {
                type: 'asset.add',
                asset: {
                  id: 'a_x',
                  name: 'x',
                  file: 'static/assets/x.png',
                  mime: 'image/png',
                  bytes: 1,
                  hash: 'x',
                  kind: 'image',
                  createdAt: ''
                }
              }
            ]
          }
        }
      ]
    });
    expect(asset.isError).toBe(true);
    expect(r.session.historyInfo().entries.filter((e) => e.source === 'ai')).toHaveLength(0);
  });

  it('leaves an element the author locked as it is', async () => {
    const r = await rig();
    const { home, node } = hero(r);
    const before = heading(r);
    const locked = await r.session.apply(
      { operations: [{ type: 'node.setLocked', owner: { kind: 'page', id: home.id }, nodeId: node.id, locked: true }] } as never,
      { label: 'Lock', source: 'user' }
    );
    expect(locked.error).toBeUndefined();
    for (const mode of ['apply', 'preview']) {
      const refused = await r.call('studio_edit', { changes: [setHeading(r, 'Changed')], mode });
      expect(refused).toMatchObject({ isError: true, body: { message: expect.stringMatching(/lock/i) } });
    }
    expect(heading(r)).toBe(before);
  });

  it('shows valid, reusable examples of IDs a batch can choose', async () => {
    const r = await rig();
    for (const [operation, field, example] of [
      ['page.create', 'pageId', 'pg_weekend'],
      ['node.insert', 'newNodeId', 'n_schedule'],
      ['node.duplicate', 'newNodeId', 'n_schedule'],
      ['shell.localize', 'newNodeIds', 'n_schedule'],
      ['entry.create', 'entryId', 'en_workshop']
    ]) {
      const { body } = await r.call('studio_describe', { operations: [operation] });
      expect(body.operations).toMatchObject([{ input: { properties: { [field]: { description: expect.stringContaining(example) } } } }]);
    }
  });

  it('offers the canvas and runtime contract when the caller asks to write a code component', async () => {
    const r = await rig();
    r.settings.developerMode = true;
    const { body } = await r.call('studio_describe', { operations: ['component.createCode'] });
    for (const part of [
      'Svelte 5 runes',
      '$props()',
      'onMount or $effect',
      'download={filename}',
      "so_text?.('items.title', item.id)",
      "from '../runtime/Image.svelte'",
      "from '../runtime/Link.svelte'",
      'prefers-reduced-motion',
      'node.insert',
      'studio_look',
      'apply_source_patch'
    ])
      expect(body.operations).toMatchObject([{ input: { properties: { source: { description: expect.stringContaining(part) } } } }]);
    expect(JSON.stringify((await r.call('studio_context')).body)).not.toContain('so_text');
  });

  it('keeps code behind Developer mode', async () => {
    const r = await rig();
    expect((await r.call('studio_read', { operation: 'list_code_files' })).body.message).toMatch(/Developer mode is off/);
    r.settings.developerMode = true;
    expect((await r.call('studio_read', { operation: 'list_code_files' })).body.message).toMatch(
      /Not answered in this test: project:codeFiles/
    );
  });

  it('holds to Content mode', async () => {
    const r = await rig();
    expect((await r.session.setEditingMode('content')).ok).toBe(true);
    expect((await r.call('studio_context')).body).toMatchObject({ can: { contentModeOnly: true } });
    expect((await r.call('studio_edit', { changes: [stack(r).change] })).isError).toBe(true);
    expect((await r.call('studio_edit', { changes: [setHeading(r, 'Words are fine')] })).body.status).toBe('applied');
  });
});

describe('changes made on the project itself', () => {
  it('shows a draft by its stable entry ID and follows it across a change of address', async () => {
    const r = await rig();
    const collectionId = 'news';
    const made = await r.call('studio_edit', {
      changes: [
        { operation: 'collection.create', input: { collectionId, name: 'News', kind: 'editorial' } },
        { operation: 'entry.create', input: { collectionId, title: 'Open day', draft: true } }
      ]
    });
    expect(made.body.status).toBe('applied');
    const entryId = Object.keys(r.session.state.collections.news.entries)[0];
    const look = (pageId: string, more = {}) => r.call('studio_look', { pageId, widths: [390], ...more });
    const draft = await look(entryId);
    expect(draft.body, JSON.stringify(draft.body)).toMatchObject({ page: { id: entryId, title: 'Open day', collectionId, draft: true } });
    expect(draft.images).toHaveLength(1);
    expect((await look('/news/open-day/')).isError).toBe(true);
    const measured = await r.call('studio_read', { operation: 'inspect_layout', input: { pageId: entryId, viewport: 'phone' } });
    expect(measured.body).toMatchObject({ pageId: entryId, report: { issues: [] } });
    const changed = await r.call('studio_edit', {
      changes: [{ operation: 'entry.update', input: { collectionId, entryId, slug: 'visit', draft: false } }],
      mode: 'preview'
    });
    const proposal = changed.body.proposal;
    const moved = await look('/news/visit/', { proposal, compare: true });
    expect(moved.body, JSON.stringify(moved.body)).toMatchObject({
      page: { id: entryId, route: '/news/visit/' },
      views: [{ compared: 'identical' }]
    });
    const index = await look('/news/', { proposal });
    expect(index.body, JSON.stringify(index.body)).toMatchObject({ page: { collectionId, route: '/news/' } });
    expect(index.images).toHaveLength(1);
    expect((await look('/news/page/9/', { proposal })).isError).toBe(true);
    expect((await look('https://example.com/')).isError).toBe(true);
    expect((await look('/')).body).toMatchObject({ page: { id: hero(r).home.id } });
  });

  it('previews a collection and an entry together with page edits, then allows discarding all of them', async () => {
    const r = await rig();
    const { session } = r;
    const before = session.state;
    const input = { collectionId: 'posts', name: 'Posts', kind: 'editorial' };
    const changes = [
      { operation: 'collection.create', input },
      { operation: 'entry.create', input: { collectionId: 'posts', title: 'Open day' } },
      { operation: 'node.insert', input: { owner: { kind: 'page', id: hero(r).home.id }, primitive: 'paragraph', text: 'New dates' } },
      setHeading(r, 'News')
    ];
    const preview = await r.call('studio_edit', { changes, mode: 'preview' });
    expect(preview.body, JSON.stringify(preview.body)).toMatchObject({ status: 'proposed', saved: false });
    const { proposal, proposalVersion } = preview.body;
    const read = await r.call('studio_read', { operation: 'list_collection_entries', input: { collectionId: 'posts' }, proposal });
    expect(read.isError, JSON.stringify(read.body)).toBeFalsy();
    expect(JSON.stringify(read.body)).toContain('Open day');
    expect(session.state).toBe(before);
    expect((await r.call('studio_finish', { proposal, proposalVersion, action: 'discard' })).body.status).toBe('discarded');
    expect(session.state).toBe(before);
    const error = await r.call('studio_edit', {
      changes: [...changes, { operation: 'entry.create', input: { collectionId: 'absent', title: 'No' } }]
    });
    expect(error).toMatchObject({ isError: true, body: { changed: false } });
    expect(session.state).toBe(before);
    const applied = await r.call('studio_edit', { changes });
    expect(applied.body).toMatchObject({ status: 'applied', undo: { steps: 1 } });
    expect(heading(r)).toBe('News');
    expect(Object.values(session.state.collections.posts.entries)[0].title).toBe('Open day');
    await session.undo();
    expect(session.state.pages).toEqual(before.pages);
    expect(session.state.collections).toEqual(before.collections);
  });

  it('creates a collection with the writing tool and undoes a raw removal', async () => {
    const r = await rig();
    const made = await r.call('studio_edit', {
      changes: [{ operation: 'define_collection', input: { action: 'create', collectionId: 'posts', name: 'Posts' } }]
    });
    expect(made.body.status, JSON.stringify(made.body)).toBe('applied');
    expect(r.session.state.collections.posts).toBeDefined();
    const removed = await r.call('studio_edit', { changes: [{ operation: 'collection.remove', input: { collectionId: 'posts' } }] });
    expect(removed.body, JSON.stringify(removed.body)).toMatchObject({ status: 'applied' });
    await r.session.undo();
    expect(r.session.state.collections.posts).toBeDefined();
  });

  it('puts back everything when a held change fails', async () => {
    const r = await rig();
    const before = r.session.state;
    const held: Array<string | null> = [];
    r.studio.hold = (id) => void held.push(id);
    const failed = await r.call('studio_edit', {
      changes: [setHeading(r, 'Half'), { operation: 'import_remote_image', input: { url: 'https://example.com/a.png' } }]
    });
    expect(failed.isError).toBe(true);
    expect(heading(r)).toBe(
      (Object.values(before.pages)[0] as never as { nodes: Record<string, { props: { heading: string } }> }).nodes[hero(r).node.id].props
        .heading
    );
    expect(r.session.activeRun).toBeNull();
    expect(held).toEqual([expect.any(String), null]);
    expect((await r.call('studio_edit', { changes: [setHeading(r, 'Free again')] })).body.status).toBe('applied');
  });
});

describe('acting beyond an edit', () => {
  it('publishes only what was checked, once the user has said so', async () => {
    const published: unknown[] = [];
    const r = await rig({
      answers: {
        ...hostingAnswers('coast-site'),
        'project:hostingPublish': (q: unknown) => (published.push(q), { ok: true, url: 'https://coast.example' })
      }
    });
    const args = { operation: 'publish_website', input: { mode: 'static', checked: 0 } };
    expect((await r.call('studio_act', args)).body.message).toMatch(/chose not to go ahead/);
    expect(r.asked).toEqual([
      expect.objectContaining({ question: expect.stringMatching(/coast-site at netlify/), choices: ['Publish', 'Cancel'] })
    ]);
    expect(published).toEqual([]);
    r.author.answer = () => 'Publish';
    expect((await r.call('studio_act', args)).body).toMatchObject({ status: 'done', url: 'https://coast.example' });
    expect(published).toEqual([expect.objectContaining({ bindingId: 'b1', checked: 0 })]);
  });

  it('asks before trusting a project’s code', async () => {
    const r = await rig({
      answers: {
        'projects:open': () => ({ ok: false, needsTrust: { dir: '/x', projectId: 'p' } }),
        'projects:trustAndOpen': () => ({ ok: true })
      }
    });
    r.settings.opening = null;
    expect((await r.call('studio_act', { operation: 'open_project', input: { path: '/x' } })).body.message).toMatch(
      /chose not to go ahead/
    );
    expect(r.asked[0].question).toContain('/x');
    expect(r.requests.map((q) => q.channel)).toEqual(['projects:open']);
  });

  it.each(['list_history', 'list_versions', 'check_launch'])(
    'identifies the saved project and revision on %s across reopen',
    async (operation) => {
      const r = await rig();
      const read = async () => (await r.call('studio_read', { operation })).body;
      const first = (await r.call('studio_context')).body;
      expect(await read()).toMatchObject({ projectId: first.projectId, revision: r.session.revision });
      r.settings.opening = 'opened-again';
      const next = await read();
      expect(next).toMatchObject({ projectId: (await r.call('studio_context')).body.projectId, revision: r.session.revision });
      expect(next.projectId).not.toBe(first.projectId);
    }
  );

  it('checks for launch without publishing anything', async () => {
    const r = await rig();
    const { body } = await r.call('studio_read', { operation: 'check_launch' });
    expect(body).toMatchObject({ published: false, revision: r.session.revision, pages: { published: 3 } });
    expect(JSON.stringify(body).match(/"projectId":/g)).toHaveLength(1);
    expect(JSON.stringify(body.notChecked)).toMatch(/live website/);
    expect(r.requests).toEqual([]);
  });

  it('samples article and archive layouts and names the addresses a launch check left out', async () => {
    const r = await rig();
    const collectionId = 'notes';
    const made = await r.call('studio_edit', {
      changes: [
        { operation: 'collection.create', input: { collectionId, name: 'Notes', kind: 'editorial', pageSize: 1 } },
        ...['first', 'second', 'secret'].map((slug) => ({
          operation: 'entry.create',
          input: { collectionId, entryId: 'en_' + slug, title: slug, slug, draft: slug === 'secret' }
        }))
      ]
    });
    expect(made.body.status, JSON.stringify(made.body)).toBe('applied');
    const check = async (pages?: string[]) =>
      (await r.call('studio_read', { operation: 'check_launch', input: pages ? { pages } : {} })).body;
    const sample = await check();
    expect(sample).toMatchObject({ published: false, pages: { published: 3 }, entries: { published: 2, drafts: ['secret'] }, archives: 2 });
    const layout = sample.layout as Array<{ pageId: string; report: unknown }>;
    expect(layout).toHaveLength(12);
    expect(layout.every((v) => !!v.report)).toBe(true);
    const ids = new Set(layout.map((v) => v.pageId));
    expect(ids.has('en_secret')).toBe(false);
    expect(ids.has('/notes/')).toBe(true);
    expect(ids.has('en_first') || ids.has('en_second')).toBe(true);
    for (const [id, route] of [
      ['en_first', '/notes/first/'],
      ['en_second', '/notes/second/'],
      ['/notes/page/2/', '/notes/page/2/']
    ]) {
      if (!ids.has(id)) expect(JSON.stringify(sample.notChecked)).toContain(route);
    }
    const chosen = await check(['/notes/page/2', 'en_first', '/notes/first/']);
    expect(chosen.layout).toMatchObject([
      { pageId: '/notes/page/2/', viewport: 'phone', report: { issues: [] } },
      { pageId: '/notes/page/2/', viewport: 'desktop', report: { issues: [] } },
      { pageId: 'en_first', viewport: 'phone', report: { issues: [] } },
      { pageId: 'en_first', viewport: 'desktop', report: { issues: [] } }
    ]);
    expect(JSON.stringify(chosen.notChecked)).toContain('/notes/second/');
    expect(await check(['/notes/secret/'])).toMatchObject({ status: 'refused', published: false });
    expect(await check(['/notes/page/3/'])).toMatchObject({ status: 'refused', published: false });
    expect(r.requests).toEqual([]);
  });

  it('reports a refusal as one', async () => {
    const r = await rig({ answers: { 'project:saveVersion': () => ({ ok: false, message: 'The disk is full.' }) } });
    expect(await r.call('studio_act', { operation: 'save_version', input: { name: 'v' } })).toMatchObject({
      isError: true,
      body: { status: 'refused', message: 'The disk is full.' }
    });
  });
});

describe('a long call', () => {
  it('answers with a job, and gives its result when asked', async () => {
    let finish!: (v: unknown) => void;
    const r = await rig({ patience: 60, answers: { 'project:saveVersion': () => new Promise((d) => (finish = d)) } });
    const started = await r.call('studio_act', { operation: 'save_version', input: { name: 'v' } });
    expect(started.body.status).toBe('running');
    const ask = () => r.call('studio_read', { operation: 'check_job', input: { job: started.body.job } });
    expect((await ask()).body).toMatchObject({ status: 'running', job: started.body.job });
    finish({ ok: true, id: 'v1' });
    await expect.poll(async () => (await ask()).body).toMatchObject({ status: 'done', id: 'v1' });
    // Asking again after a reopen returns the original receipt. It
    // cannot supply a fresh project ID for an old operation.
    const receipt = (await ask()).body;
    expect(receipt.projectId).toBe((await r.call('studio_context')).body.projectId);
    r.settings.opening = 'opened-again';
    expect((await r.call('studio_context')).body.projectId).not.toBe(receipt.projectId);
    expect((await ask()).body).toEqual(receipt);
  });
});

describe('what the agent actually reviewed', () => {
  it('binds edits and project actions to the opening that supplied the target, even at the same revision', async () => {
    const r = await rig();
    const { projectId, revision } = (await r.call('studio_context')).body;
    const send = (tool: string, args: object) => r.gateway.call(tool, args, new AbortController().signal);
    const changes = [setHeading(r, 'Wrong project')];
    r.settings.opening = 'opened-again';
    const edit = await send('studio_edit', { projectId, revision, changes });
    expect(edit).toMatchObject({ isError: true, body: { changed: false, message: expect.stringContaining('studio_context') } });
    const act = await send('studio_act', { projectId, operation: 'save_version', input: { name: 'Wrong project' } });
    expect(act.isError).toBe(true);
    expect(r.requests).toHaveLength(0);
    const now = (await r.call('studio_context')).body;
    expect(now.projectId).not.toBe(projectId);
    expect((await send('studio_edit', { changes, revision })).isError).toBe(true);
    expect((await send('studio_edit', { changes, projectId: now.projectId })).isError).toBe(true);
    expect(r.session.revision).toBe(revision);
  });

  it('rejects a misplaced part and a mistyped scope before running a batch', async () => {
    const r = await rig();
    const { change } = stack(r);
    const revision = r.session.revision;
    for (const extra of [{ partId: 'button' }, { scpoe: 'desktop' }]) {
      const reply = await r.call('studio_edit', {
        changes: [setHeading(r, 'Should not apply'), { ...change, input: { ...change.input, ...extra } }]
      });
      expect(reply).toMatchObject({
        isError: true,
        body: { failedStep: 2, changed: false, message: expect.stringContaining(Object.keys(extra)[0]) }
      });
    }
    expect(r.session.revision).toBe(revision);
  });

  it('keeps a page limit on later changes to the same proposal', async () => {
    const r = await rig();
    const { home } = hero(r);
    const { body } = await r.call('studio_edit', { changes: [setHeading(r, 'Just here')], mode: 'preview', onlyPages: [home.id] });
    const other = pageAt(r.session.state, '/about/');
    const changes = [{ operation: 'page.update', input: { pageId: other.id, seoTitle: 'Elsewhere' } }];
    for (const onlyPages of [undefined, [home.id, other.id]]) {
      const more = await r.call('studio_edit', { changes, proposal: body.proposal, proposalVersion: 1, onlyPages });
      expect(more).toMatchObject({ isError: true, body: { message: expect.stringContaining(other.id) } });
    }
    expect((await r.call('studio_finish', { proposalVersion: 1, proposal: body.proposal, action: 'apply' })).body.status).toBe('applied');
    expect(r.session.state.pages[other.id]).toEqual(other);
  });

  it('does not mix an older page list with a newer revision while waiting for the canvas', async () => {
    const r = await rig();
    const editor = r.studio.editor;
    const { home } = hero(r);
    r.studio.editor = async (...args) => {
      await r.session.apply(
        { operations: [{ type: 'page.update', pageId: home.id, title: 'Renamed' }] },
        { label: 'Rename', source: 'user' }
      );
      return editor(...args);
    };
    const { body } = await r.call('studio_context');
    expect(body.revision).toBe(r.session.revision);
    expect(body.pages).toContainEqual(expect.objectContaining({ id: home.id, title: 'Renamed' }));
  });

  it('stops a launch check if Studio switches projects during an inspection', async () => {
    const r = await rig();
    r.studio.compile = async () => {
      r.settings.opening = 'another-opening';
      return [];
    };
    const check = await r.call('studio_read', { operation: 'check_launch' });
    expect(check).toMatchObject({ isError: true, body: { message: expect.stringContaining('studio_context') } });
  });
});

describe('discovering and checking what can actually run', () => {
  it('can browse a whole area, with counts that respect the requested effect', async () => {
    const r = await rig();
    const { body } = await r.call('studio_find', { query: '', effect: 'edit' });
    const areas = body.areas as Array<{ area: string; operations: number }>;
    const page = areas.find((a) => a.area === 'page')!;
    const edits = r.gateway.catalogue.all().filter((e) => e.area === 'page' && e.effect === 'edit');
    expect(page.operations).toBe(edits.length);
    const found: string[] = [];
    let offset: number | undefined = 0;
    do {
      const result = await r.call('studio_find', { query: '', effect: 'edit', area: 'page', limit: 5, offset });
      expect(result.isError).toBeUndefined();
      for (const op of result.body.found as Array<{ id: string; previewable: boolean }>) {
        expect(op.previewable).toBe(!r.gateway.catalogue.get(op.id)?.liveOnly);
        found.push(op.id);
      }
      offset = result.body.nextOffset as number | undefined;
      if (offset !== undefined) expect(offset).toBe(found.length);
    } while (offset !== undefined);
    expect(found).toEqual(edits.map((e) => e.id));
    const look = await r.call('studio_find', { query: 'studio_look', limit: 1 });
    expect(look.body.next).toMatch(/call studio_look/i);
  });

  it('says what launch checks missed and does not attribute saved measurements to a proposal', async () => {
    const r = await rig();
    const check = await r.call('studio_read', { operation: 'check_launch' });
    expect(check.body.project).toMatchObject({ profile: 'project' });
    expect(check.body.notChecked).toContainEqual(expect.stringMatching(/speed/));
    expect(JSON.stringify(check.body.speed)).not.toContain('cannot export');
    const typo = await r.call('studio_read', { operation: 'check_launch', input: { pages: ['pg_missing'] } });
    expect(typo).toMatchObject({ isError: true, body: { published: false } });
    const { body } = await r.call('studio_edit', { mode: 'preview', changes: [setHeading(r, 'New copy')] });
    const speed = await r.call('studio_read', { operation: 'audit_performance', proposal: body.proposal });
    expect(speed).toMatchObject({ isError: true, body: { message: expect.stringContaining('proposal') } });
  });

  it('refuses an obsolete publish before asking, or if an edit lands while the author answers', async () => {
    const r = await rig({
      answers: { ...hostingAnswers() }
    });
    const publish = () => r.call('studio_act', { operation: 'publish_website', input: { mode: 'static', checked: 0 } });
    r.author.answer = async () => {
      const { home } = hero(r);
      await r.session.apply(
        { operations: [{ type: 'page.update', pageId: home.id, title: 'New title' }] },
        { label: 'Rename', source: 'user' }
      );
      return 'Publish';
    };
    for (let i = 0; i < 2; i++) {
      const result = await publish();
      expect(result).toMatchObject({ isError: true, body: { message: expect.stringContaining('check_launch') } });
    }
    expect(r.asked).toHaveLength(1);
    expect(r.requests.map((q) => q.channel)).not.toContain('project:hostingPublish');
  });
});

it('never runs a keyed action again after its full result has aged out', async () => {
  const r = await rig({ answers: { 'project:saveVersion': () => ({ ok: true, id: 'v' }) } });
  const save = (key: string) => r.call('studio_act', { key, operation: 'save_version', input: { name: key } });
  for (let i = 0; i < 205; i++) expect((await save('version-' + i)).body.status).toBe('done');
  const retry = await save('version-0');
  expect(retry).toMatchObject({ isError: true, body: { changed: 'unknown', repeated: true } });
  expect(r.requests).toHaveLength(205);
});

it('reserves space for pending keys without losing old receipts when the connection fills up', async () => {
  let finish!: () => void;
  const saved = new Promise((resolve) => {
    finish = () => resolve({ ok: true, id: 'one' });
  });
  const r = await rig({ answers: { 'project:saveVersion': () => saved } });
  const retired = (r.gateway as unknown as { retired: Set<string> }).retired;
  for (let i = 1; i < 10000; i++) retired.add('past-' + i);
  const save = (key: string) => r.call('studio_act', { operation: 'save_version', key, input: { name: key } });
  const last = save('last');
  const same = save('last');
  const next = save('extra');
  await vi.waitFor(() => expect(r.requests).toHaveLength(1));
  finish();
  expect((await last).body).toMatchObject({ status: 'done', id: 'one' });
  expect((await same).body).toMatchObject({ status: 'done', repeated: true });
  expect(await next).toMatchObject({ isError: true, body: { status: 'refused', message: expect.stringMatching(/keys/) } });
  expect((await save('last')).body).toMatchObject({ repeated: true });
  expect((await save('past-1')).body).toMatchObject({ changed: 'unknown', repeated: true });
  expect(r.requests).toHaveLength(1);
});

describe('disposable edit checks', () => {
  it('reports the same scope on repeat checks without advertising temporary page and entry IDs', async () => {
    const r = await rig();
    const before = r.session.state;
    const changes = [
      { operation: 'page.create', input: { route: '/classes/', title: 'Classes', draft: true } },
      { operation: 'collection.create', input: { collectionId: 'calendar', name: 'Calendar', kind: 'editorial' } },
      { operation: 'entry.create', input: { collectionId: 'calendar', title: 'New dates', draft: true } }
    ];
    const first = await r.call('studio_edit', { changes, mode: 'check' });
    expect(first.body, JSON.stringify(first.body)).toMatchObject({
      status: 'checked',
      affected: {
        createdPages: [{ title: 'Classes', route: '/classes/', draft: true }],
        documents: expect.arrayContaining(['“Calendar” collection, new entry “New dates”'])
      }
    });
    const second = await r.call('studio_edit', { changes, mode: 'check' });
    expect(second.body.affected).toEqual(first.body.affected);
    expect((first.body.affected as { pageIds: string[] }).pageIds.every((id) => Object.hasOwn(before.pages, id))).toBe(true);
    expect((await r.call('studio_context')).body.proposals).toEqual([]);
    const preview = await r.call('studio_edit', { changes, mode: 'preview' });
    expect(preview.body.status).toBe('proposed');
    expect((preview.body.affected as { pageIds: string[] }).pageIds.filter((id) => !Object.hasOwn(before.pages, id))).toHaveLength(1);
    expect(r.session.state).toBe(before);
  });

  it('reports the same structural and scope evidence as a preview without opening a proposal or changing history', async () => {
    const r = await rig();
    const { change, home } = stack(r);
    const { revision, state } = r.session;
    const before = r.session.historyInfo();
    const batch = { changes: [change, setHeading(r, 'A different heading')], onlyPages: [home.id] };
    const verified = await r.call('studio_edit', { ...batch, mode: 'check' });
    expect(verified.body, JSON.stringify(verified.body)).toMatchObject({
      status: 'checked',
      saved: false,
      revision,
      checked: { structure: 'passed', newProblems: [] },
      affected: { pageIds: [home.id] }
    });
    expect(verified.body).not.toHaveProperty('proposal');
    expect((await r.call('studio_context')).body.proposals).toEqual([]);
    expect(r.session.state).toEqual(state);
    expect(r.session.historyInfo()).toEqual(before);
    expect(r.session.revision).toBe(revision);
    const p = await r.call('studio_edit', { ...batch, mode: 'preview' });
    expect(p.body).toMatchObject({ status: 'proposed', checked: verified.body.checked, affected: verified.body.affected });
    const again = await r.call('studio_edit', {
      mode: 'check',
      proposal: p.body.proposal,
      proposalVersion: p.body.proposalVersion,
      changes: [change]
    });
    expect(again.isError).toBe(true);
    expect((await r.call('studio_context')).body.proposals).toMatchObject([
      { id: p.body.proposal, proposalVersion: p.body.proposalVersion }
    ]);
  });

  it('refuses stale, out-of-scope and invalid checks, including an attempted action or draft', async () => {
    const r = await rig();
    const valid = setHeading(r, 'New visitor information');
    const before = heading(r);
    const rev = r.session.revision;
    for (const batch of [
      { revision: rev + 1, changes: [valid] },
      { projectId: 'different', changes: [valid] },
      { changes: [valid], onlyPages: ['another'] },
      { changes: [valid, { operation: 'set_text', input: {} }] },
      { changes: [{ operation: 'open_project', input: {} }] },
      { changes: [{ operation: 'draft_site_copy', input: {} }] }
    ]) {
      expect((await r.call('studio_edit', { mode: 'check', ...batch })).isError).toBe(true);
      expect(heading(r)).toBe(before);
      expect(r.session.revision).toBe(rev);
      expect((await r.call('studio_context')).body.proposals).toEqual([]);
    }
    expect(r.asked).toEqual([]);
    expect(r.requests.filter((q) => q.channel === 'project:apply')).toEqual([]);
  });
});

it('identifies the project opening on proposed content, pictures and completed edits', async () => {
  const r = await rig();
  const { projectId } = (await r.call('studio_context')).body;
  const { home } = hero(r);
  const changes = [setHeading(r, 'A morning of wheel throwing')];
  const apply = (mode: string) => r.call('studio_edit', { mode, changes });
  const first = await apply('preview');
  const { proposal, proposalVersion } = first.body;
  const page = await r.call('studio_read', { operation: 'read_page', proposal, input: { pageId: home.id } });
  const picture = await r.call('studio_look', { proposal, widths: [390], pageId: home.id, measure: false });
  const discard = await r.call('studio_finish', { proposal, proposalVersion, action: 'discard' });
  const next = await apply('preview');
  const land = await r.call('studio_finish', { proposal: next.body.proposal, proposalVersion: next.body.proposalVersion, action: 'apply' });
  const same = await apply('apply');
  expect([first, page, picture, discard, next, land, same].map((x) => x.body.projectId)).toEqual(Array(7).fill(projectId));
  expect(same.body.status).toBe('unchanged');
  expect(heading(r)).toBe('A morning of wheel throwing');
});
