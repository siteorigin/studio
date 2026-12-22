import { describe, expect, it } from 'vitest';
import { modelProfile } from '@agent/models';
import { offeredGroups, type ToolGroup } from '@agent/tool-groups';
import { asksToManagePages, MUTATING_TOOLS, toolDefinitions, toolsForRun } from '@agent/tools';
import type { CanonicalModelRequest, ModelCapabilities, ToolDefinition } from '@agent/types';
import type { ProjectState } from '@shared/types';
import { call, calls, finish, setup, useTempDirs } from './helpers/agent-harness';

useTempDirs();

const capabilities: Partial<ModelCapabilities> = { toolSelection: 'progressive', contextWindowTokens: 400_000 };
const frontier = { capabilities, codeEnabled: true };
const group = (id: string, ...groups: ToolGroup[]) => call(id, 'request_tools', { groups });
const names = (r: CanonicalModelRequest) => r.tools.map((t) => t.name);
const menu = (r: CanonicalModelRequest) => offeredGroups(r.tools.find((t) => t.name === 'request_tools'));
function operations(tools: ToolDefinition[]) {
  type Branch = { properties: { type: { const: string } } };
  const params = tools.find((t) => t.name === 'apply_operations')?.parameters;
  if (!params) return [];
  const { items } = (params.properties as { operations: { items: Branch & { oneOf?: Branch[]; anyOf?: Branch[] } } }).operations;
  return (items.oneOf ?? items.anyOf ?? [items]).map((b) => b.properties.type.const).sort();
}
function selection(state: ProjectState, part?: string) {
  const home = state.pages[state.site.homePageId];
  const n = home.nodes[home.rootIds[0]];
  if (n.kind !== 'instance') throw new Error('Expected hero');
  return {
    selection: {
      owner: { kind: 'page' as const, id: home.id },
      nodeId: part ? state.components[n.definitionId].parts[part].nodeId : n.id,
      instancePath: part ? [n.id] : [],
      ...(part ? { partId: part } : {})
    },
    selectionLabel: part ?? 'Split hero'
  };
}

describe('Native student component tools', () => {
  const options = {
    capabilities: { toolCalling: 'native', toolSelection: 'compact', prompt: 'minimal', contextWindowTokens: 262_144 }
  } as const;
  const create = 'upsert_managed_component';
  const params = (req: CanonicalModelRequest) => req.tools.find((tool) => tool.name === create)!.parameters.properties;
  const design = {
    name: 'Studio notice',
    nodes: [
      { kind: 'element', id: 'box', tag: 'div', children: ['title', 'notes'] },
      { kind: 'text', id: 'title', tag: 'h2', text: 'Studio opening times' },
      { kind: 'slot', id: 'notes', slot: 'notes' }
    ],
    slots: [{ name: 'notes', label: 'Notes', primitives: ['text', 'link'], max: 2 }]
  };

  it.each([true, false])(
    'keeps whole-component creation small and makes each additional operation reachable (Developer mode %s)',
    async (codeEnabled) => {
      const env = await setup(
        [
          () => [group('a', 'advanced_styles')],
          () => [group('b', 'structure', 'components')],
          () => [group('c', 'checks', 'assets', ...(codeEnabled ? ['component_source' as const] : []))],
          () => finish('Here are some ideas.')
        ],
        { ...options, codeEnabled }
      );
      await env.run('What would a new component look like?', { task: 'component' });
      const [first, style, structure, last] = env.adapter.requests;
      expect(JSON.stringify(first.tools).length).toBeLessThan(24000);
      expect(names(first)).toEqual(expect.arrayContaining([create, 'inspect_component', 'read_component', 'request_tools']));
      expect(names(first)).not.toContain('apply_operations');
      expect(names(first)).not.toContain('read_source');
      expect(names(first)).not.toContain('read_page');
      expect(names(first)).not.toContain('read_project');
      expect(menu(first)).toEqual(
        expect.arrayContaining(['component_details', 'components', 'checks', 'assets', 'advanced_styles', 'structure'])
      );
      expect(menu(first).includes('component_source')).toBe(codeEnabled);
      expect(menu(first)).not.toContain('shop');
      expect(menu(first)).not.toContain('page_options');
      expect(params(first)).toHaveProperty('parts');
      expect(params(first)).not.toHaveProperty('definitionId');
      expect(params(first)).not.toHaveProperty('slots');
      expect(operations(style.tools)).toContain('node.setStyle');
      expect(operations(style.tools)).not.toContain('node.insert');
      expect(operations(structure.tools)).toContain('node.insert');
      expect(operations(structure.tools)).toContain('component.setVariant');
      expect(operations(structure.tools).includes('component.createCode')).toBe(codeEnabled);
      expect(names(last).includes('read_source')).toBe(codeEnabled);
      expect(names(last)).toEqual(expect.arrayContaining(['validate_project', 'search_assets', 'read_project', 'read_page']));
      expect(menu(last)).not.toContain('checks');
      expect(menu(last)).toContain('component_details');
    }
  );

  it('opens nested design fields separately from component creation on a site', async () => {
    const env = await setup(
      [() => [group('a', 'components')], () => [group('b', 'component_details')], () => finish('Here are the choices.')],
      options
    );
    await env.run('Which designs are available?', { scope: 'site' });
    const [first, basic, full] = env.adapter.requests;
    expect(menu(first)).not.toContain('component_details');
    expect(names(first)).not.toContain(create);
    expect(menu(basic)).toContain('component_details');
    expect(params(basic)).not.toHaveProperty('variantAxes');
    const component = basic.tools.find((t) => t.name === create)!;
    for (const text of [component.description, component.brief]) {
      expect(text).toMatch(/layout.+stack.+row.+grid/);
      expect(text).toContain('marginBlockStart');
      expect(text).toContain('defaults');
    }
    expect(component.description).toContain('rejected component call');
    expect(params(full)).toHaveProperty('variantAxes');
    expect(params(full)).toHaveProperty('definitionId');
    expect(menu(full)).not.toContain('component_details');
    expect(names(full)).not.toContain('read_source');
  });

  it('only applies a slotted design after its group opens, even on a repair in the turn that requests it', async () => {
    const env = await setup(
      [
        () => [call('guess', create, design)],
        () => [calls(['more', 'request_tools', { groups: ['component_details'] }], ['retry', create, { name: design.name, repair: true }])],
        () => [call('ready', create, design)],
        () => finish('Added the notice.')
      ],
      options
    );
    const { result } = await env.run('Create a notice with room for notes.', { task: 'component' });
    const [first, hidden, opened, done] = env.adapter.requests;
    for (const request of [hidden, opened]) {
      expect(request.items.at(-1)).toMatchObject({
        kind: 'tool_result',
        isError: true,
        content: expect.stringContaining('component_details')
      });
    }
    expect(params(first)).not.toHaveProperty('slots');
    expect(params(hidden)).not.toHaveProperty('slots');
    expect(params(opened)).toHaveProperty('slots');
    expect(done.items.at(-1)).toMatchObject({ kind: 'tool_result', isError: false });
    expect(result).toMatchObject({ status: 'completed', canUndo: true });
    expect(Object.values(env.session.state.components).filter((d) => d.name === design.name)).toHaveLength(1);
    expect(env.session.revision).toBe(1);
  });
});

describe('Frontier tool disclosure', () => {
  it('uses progressive tools on both frontier providers', () => {
    for (const provider of ['openai', 'anthropic'] as const)
      expect(modelProfile(provider)).toEqual({ prompt: 'full', toolSelection: 'progressive' });
  });

  it('starts a heading edit with its own tools, keeps the full styles one request away and avoids unrelated instructions', async () => {
    const env = await setup(
      [
        () => [group('a', 'advanced_styles')],
        () => [call('b', 'update_selected_props', { props: { heading: 'Simply beautiful' } })],
        () => finish('Changed the heading.')
      ],
      frontier
    );
    const { result } = await env.run('Change this to "Simply beautiful".', selection(env.session.state, 'heading'));
    const [first, more] = env.adapter.requests;
    expect(names(first)).toEqual(
      expect.arrayContaining(['update_selected_props', 'style_selected_element', 'request_wider_scope', 'request_tools'])
    );
    expect(names(first)).toHaveLength(new Set(names(first)).size);
    expect(names(first).length).toBeLessThanOrEqual(7);
    expect(names(first).join(' ')).not.toMatch(/apply_operations|step_history|read_source|audit_|inspect_layout|upsert_/);
    expect(menu(first)).toContain('advanced_styles');
    expect(menu(first)).not.toContain('structure');
    expect(menu(first)).toContain('selection_fields');
    expect(menu(first)).not.toContain('site_settings');
    expect(first.system).not.toMatch(/update_site_brand|edit_selected_list|node\.insert|component\.createCode|upsert_page_with_sections/);
    expect(first.system.length).toBeLessThan(3600);
    expect(first.system).toContain('Label missing facts on the page');
    expect(first.system).toContain('only for pages and widths verified after the last relevant edit');
    expect(first.system).toContain('report remaining warnings accurately');
    expect(first.system).toContain('These edits stay in the project. Never claim they are live on the web.');
    expect(first.system).toContain('Omit internal IDs, token keys and tool names unless asked.');
    expect(JSON.stringify(first.tools).length).toBeLessThan(17500);
    expect(menu(more)).not.toContain('advanced_styles');
    expect(operations(more.tools)).toEqual(['node.resetStyles', 'node.setHoverPreset', 'node.setStyle']);
    expect(JSON.stringify(more.tools.find((t) => t.name === 'style_selected_element')?.parameters)).toContain('backdropBlur');
    expect(result?.status).toBe('completed');
  });

  it('keeps edits to a single bound word field inside its part even with the whole menu open', async () => {
    const env = await setup([(req) => [group('more', ...menu(req))], () => finish('Here are some ideas.')], frontier);
    await env.run('What would you improve?', selection(env.session.state, 'heading'));
    const more = env.adapter.requests[1];
    expect(names(more)).not.toContain('apply_source_patch');
    expect(operations(more.tools)).toEqual([
      'instance.resetProp',
      'instance.setProp',
      'node.resetStyles',
      'node.setHoverPreset',
      'node.setStyle'
    ]);
  });

  it('keeps existing source separate from creating and designing a component', async () => {
    for (const codeEnabled of [false, true]) {
      const env = await setup(
        [
          () => [group('new', 'components')],
          (req) => (menu(req).includes('component_source') ? [group('existing', 'component_source')] : finish('Here are my ideas.')),
          () => finish('Here are my ideas.')
        ],
        { ...frontier, codeEnabled }
      );
      await env.run('What would fit here?', { scope: 'site' });
      const [, create, edit] = env.adapter.requests;
      expect(names(create)).toContain('upsert_managed_component');
      expect(names(create)).not.toContain('read_source');
      expect(names(create)).not.toContain('apply_source_patch');
      expect(menu(create).includes('component_source')).toBe(codeEnabled);
      if (codeEnabled) {
        expect(names(edit)).toEqual(expect.arrayContaining(['read_source', 'apply_source_patch']));
        expect(menu(edit)).not.toContain('component_source');
      } else expect(edit).toBeUndefined();
    }
  });

  it('checks new pages on both phone and desktop after the last edit, before and after disclosing the checks', async () => {
    const env = await setup([() => [group('verify', 'checks')], () => finish('Ready.')], frontier);
    await env.run('Create a page.', { scope: 'site' });
    const [first, opened] = env.adapter.requests;
    expect(names(first)).not.toContain('inspect_layout');
    expect(first.system).toMatch(/new page.*request the checks group.*phone and desktop/);
    expect(names(opened)).toContain('inspect_layout');
    expect(opened.system).toMatch(/inspect_layout.*last layout edit.*phone and desktop/);
    for (const request of [first, opened]) expect(request.system).toContain('every requested width');
  });

  it('makes all authorized site tools and operations reachable, including with Developer mode off', async () => {
    for (const codeEnabled of [false, true]) {
      const env = await setup(
        [
          (req) => [group('more', ...menu(req))],
          // A site without a collection can name new entries and layouts once it has the tool to define one.
          (req) => [group('new-collections', ...menu(req))],
          () => finish('Here are some suggestions.')
        ],
        {
          ...frontier,
          codeEnabled
        }
      );
      await env.run('What would you improve?', { scope: 'site' });
      const [first, withSchema, more] = env.adapter.requests;
      expect(menu(withSchema).sort()).toEqual(['collection_entries', 'collection_layouts']);
      expect(names(first)).toEqual(
        expect.arrayContaining([
          'read_project',
          'read_page',
          'read_component',
          'apply_operations',
          'upsert_page_with_sections',
          'request_tools'
        ])
      );
      expect(names(first).join(' ')).not.toMatch(
        /audit_|define_collection|upsert_managed_component|edit_collection_layout|update_site_brand|step_history|apply_source_patch/
      );
      expect(first.system.length).toBeLessThan(6000);
      expect(operations(first.tools)).toContain('instance.setProp');
      expect(operations(first.tools)).not.toContain('node.insert');
      expect(menu(first)).toEqual(
        expect.arrayContaining([
          'brand',
          'components',
          'structure',
          'advanced_styles',
          'page_manage',
          'seo',
          'site_settings',
          'assets',
          'section_details'
        ])
      );
      const reference = toolsForRun({
        state: env.session.state,
        selection: null,
        capabilities: { toolCalling: 'native', contextWindowTokens: 400_000 },
        codeEnabled,
        definitionOps: true
      });
      expect(names(more)).toEqual(expect.arrayContaining(reference.tools.map((t) => t.name)));
      expect(operations(more.tools)).toEqual(operations(toolDefinitions({ codeEnabled, definitionOps: true })));
      expect(names(more).includes('apply_source_patch')).toBe(codeEnabled);
      expect(menu(more)).toEqual([]);
      expect(more.items.at(-1)).toMatchObject({ kind: 'tool_result', isError: false });
    }
  });

  it('separates a page action from a change on that page', () => {
    for (const text of ['Rename the Services page', 'Reorder pages', 'Set About as the homepage', 'Switch the home page to About'])
      expect(asksToManagePages(text), text).toBe(true);
    for (const text of [
      'Make the heading bigger on the home page',
      'Delete this image from the page',
      'Fix copy for the Services page',
      'Set the home page title',
      'Set the heading on the home page to Welcome'
    ])
      expect(asksToManagePages(text), text).toBe(false);
  });

  it('keeps page management and bulk replacement out of an edit to the home page search description', async () => {
    const env = await setup([() => [group('more', 'find_replace', 'page_manage')], () => finish('Here are some suggestions.')], frontier);
    await env.run('Improve the home page search title and search description.', { scope: 'site' });
    const [first, more] = env.adapter.requests;
    expect(names(first)).toContain('update_page_seo');
    expect(names(first).join(' ')).not.toMatch(/replace_site_text|search_site_content|manage_pages|delete_page/);
    expect(operations(first.tools).join(' ')).not.toMatch(/page\.setHome|page\.reorder/);
    expect(menu(first)).toEqual(expect.arrayContaining(['find_replace', 'page_manage']));
    expect(names(more)).toEqual(expect.arrayContaining(['replace_site_text', 'search_site_content']));
    expect(operations(more.tools)).toEqual(expect.arrayContaining(['page.setHome', 'page.reorder']));
  });

  it('still opens the requested groups for a homepage switch and a separate search for words', async () => {
    const env = await setup([() => finish('Here are the choices.')], frontier);
    await env.run('Make About the home page. Search for “limited offer” and change the search title.', { scope: 'site' });
    const [first] = env.adapter.requests;
    expect(names(first)).toEqual(expect.arrayContaining(['search_site_content', 'update_page_seo']));
    expect(operations(first.tools)).toEqual(expect.arrayContaining(['page.setHome', 'page.reorder']));
  });

  it('never opens unrelated operations when a single domain is requested, even for a request in another language', async () => {
    const env = await setup(
      [() => [group('a', 'advanced_styles')], () => [group('b', 'structure')], () => finish('Voici mes suggestions.')],
      frontier
    );
    await env.run('Que changeriez-vous ici ?', { scope: 'page' });
    const [first, style, tree] = env.adapter.requests;
    expect(operations(first.tools)).not.toContain('node.setStyle');
    expect(operations(style.tools)).toContain('node.setStyle');
    expect(operations(style.tools)).not.toContain('node.insert');
    expect(operations(tree.tools)).toEqual(expect.arrayContaining(['node.insert', 'node.setStyle']));
    for (const r of env.adapter.requests) {
      expect(operations(r.tools).join(' ')).not.toMatch(/site\.update|component\.createCode|asset\.remove|page\.create/);
      expect(names(r)).not.toContain('update_site_brand');
      expect(menu(r)).not.toContain('site_settings');
    }
  });

  it('rejects a guessed operation until the next step after disclosure, then applies the identical batch', async () => {
    const batch = (s: ProjectState) => ({
      expectedRevision: 0,
      scope: { kind: 'site', targetIds: [] },
      operations: [
        {
          type: 'node.rename',
          owner: { kind: 'page', id: s.site.homePageId },
          nodeId: s.pages[s.site.homePageId].rootIds[0],
          name: 'Introduction'
        }
      ]
    });
    const env = await setup(
      [
        () => [calls(['a', 'request_tools', { groups: ['structure'] }], ['b', 'apply_operations', batch(env.session.state)])],
        () => [call('c', 'apply_operations', batch(env.session.state))],
        () => finish('Renamed the first layer.')
      ],
      frontier
    );
    const { result } = await env.run('Use Introduction as its label.', { scope: 'site' });
    const last = env.adapter.requests[1].items.at(-1);
    expect(last).toMatchObject({ kind: 'tool_result', isError: true });
    if (last?.kind === 'tool_result') expect(last.content).toMatch(/request_tools.*structure/);
    expect(env.session.revision).toBe(1);
    expect(result?.status).toBe('completed');
  });

  it('never puts documentation in an edit or opens any project view when asking for product advice', async () => {
    for (const text of ['How can I change my theme?', 'How can I try a design without losing mine?']) {
      const env = await setup([() => [call('help', 'ask_siteorigin_help', {})]], {
        help: async () => ({ answer: 'See the manual.', sources: [] }),
        capabilities: { toolSelection: 'progressive' }
      });
      const { result } = await env.run(text, { mode: 'ask' });
      expect(result).toMatchObject({ status: 'no-changes', summary: 'See the manual.' });
      expect(env.adapter.requests).toHaveLength(1);
      expect(env.events.filter((e) => e.kind === 'open-editor')).toEqual([]);
      expect(env.session.revision).toBe(0);
    }
  });

  it('can disclose audits in Ask mode without ever offering mutations', async () => {
    const env = await setup([(req) => [group('a', ...menu(req))], () => finish('Here are my suggestions.')], frontier);
    await env.run('What should I check?', { mode: 'ask' });
    const [first, more] = env.adapter.requests;
    expect(names(first)).not.toContain('audit_seo');
    expect(names(first)).not.toContain('audit_performance');
    expect(names(more)).toEqual(expect.arrayContaining(['audit_seo', 'audit_performance', 'inspect_layout', 'validate_project']));
    for (const req of [first, more]) expect(names(req).filter((n) => MUTATING_TOOLS.has(n as never))).toEqual([]);
    expect(first.system).toMatch(/read.only/i);
    expect(first.system).toContain('Omit internal IDs, token keys and tool names unless asked.');
    for (const step of [first, more]) expect(step.system).not.toMatch(/after structural edits|successful edit|after layout edits/);
  });

  it.each([
    ['progressive', 'full'],
    ['progressive', 'minimal'],
    ['compact', 'full']
  ] as const)('hands off once for %s questions with a %s prompt', async (toolSelection, prompt) => {
    const env = await setup([() => [call('help', 'ask_siteorigin_help', {})]], {
      capabilities: { toolSelection, prompt },
      help: async () => ({ answer: 'See the review sheet documentation.', sources: [{ ref: 'editing.sharing' }] })
    });
    const { result } = await env.run('How do review sheets work? Can I share a site without drafts?', { mode: 'ask' });
    const [first] = env.adapter.requests;
    expect(names(first).filter((n) => n.includes('help'))).toEqual(['ask_siteorigin_help']);
    expect(first.system).toContain('ask_siteorigin_help');
    expect(first.system).not.toMatch(/static, read-only set|Published content only|collection-scoped visitor search/);
    expect(env.adapter.requests).toHaveLength(1);
    expect(result?.helpSources).toEqual([{ ref: 'editing.sharing' }]);
    expect(env.session.revision).toBe(0);
  });
});
