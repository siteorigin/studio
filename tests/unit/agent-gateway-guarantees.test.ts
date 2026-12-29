/**
 * What a connected agent can't do (src/main/agent-gateway), whenever it asks: the author's locks, modes, password and
 * private files hold as the project stands when a change lands, an answer allows one call, and a call no longer wanted,
 * or sent for another project, does nothing.
 */
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { definitionHash } from '@shared/definition-hash';
import { collectionGrantRefusal } from '@shared/collection-grant';
import type { EditOperation } from '@shared/ops';
import { applyOperations } from '@pipeline/apply';
import { createStarterState } from '@catalogue/starters';
import type { InstanceNode, ProjectState } from '@shared/types';
import { closeRigs, findNode, hostingAnswers, rig, type Rig } from './helpers/agent-gateway';

afterEach(closeRigs);

const HERO = 'foundation.hero.split';
const hero = (r: Rig) => {
  const home = Object.values(r.session.state.pages).find((p) => p.route === '/')!;
  return { home, node: findNode(r.session.state, home.id, (n) => n.definitionId === HERO)! };
};
const headingOf = (r: Rig) => (hero(r).node.props as { heading: string }).heading;
const setHeading = (r: Rig, text: string) => ({
  operation: 'set_text',
  input: { target: { pageId: hero(r).home.id, nodeId: hero(r).node.id }, field: 'heading', text }
});
const styled = (r: Rig) => ({
  operation: 'style_element',
  input: {
    target: {
      pageId: hero(r).home.id,
      nodeId: findNode(r.session.state, hero(r).home.id, (n) => n.definitionId === 'foundation.features.grid')!.id,
      partId: 'grid'
    },
    scope: 'phone',
    styles: [{ property: 'columns', value: 1 }]
  }
});
const byHand = async (r: Rig, ...operations: unknown[]) => {
  const done = await r.session.apply({ operations } as never, { label: 'By hand', source: 'user', codeAllowed: true });
  expect(done.error?.message).toBeUndefined();
};
const lock = (r: Rig, locked = true) =>
  byHand(r, { type: 'node.setLocked', owner: { kind: 'page', id: hero(r).home.id }, nodeId: hero(r).node.id, locked });

it('keeps the page list compact and hands back a call that continues in site order', async () => {
  const r = await rig();
  await byHand(r, ...Array.from({ length: 34 }, (_, i) => ({ type: 'page.create', title: `Room ${i + 1}` })));
  const { body } = await r.call('studio_context');
  const ids = r.session.state.site.pageOrder;
  const { body: inventory } = await r.call('studio_find', { query: 'Page inventory', limit: 1 });
  expect(inventory.found).toMatchObject([{ id: 'read_project', summary: expect.stringMatching(/pageIndex.*nextOffset/) }]);
  const index = await r.call('studio_read', { operation: 'read_project', input: { sections: ['pageIndex'] } });
  const first = body.pages as Array<{ id: string }>;
  expect(first.length).toBeLessThanOrEqual(30);
  expect(index.body.pageIndex).toMatchObject({ items: first, total: ids.length, nextOffset: first.length });
  expect(first.map((p) => p.id)).toEqual(ids.slice(0, first.length));
  expect(body.morePages).toBe(ids.length - first.length);
  const more = await r.call('studio_read', body.nextPages as Record<string, unknown>);
  expect(more.body.pageIndex).toMatchObject({ total: ids.length, items: ids.slice(first.length).map((id) => ({ id })) });
});

it('makes the first suggestion useful for inventories, edits, previews and handoff to the author', async () => {
  const r = await rig();
  for (const [query, id] of [
    ['Show me this page', 'studio_look'],
    ['Show my pages', 'read_project'],
    ['Which pages use this section?', 'find_references'],
    ['Which pages contain “Cat Hills”?', 'search_site_content'],
    ["Which pages contain 'Contact us'?", 'search_site_content'],
    ['Which pages contain ‘Add a page’?', 'search_site_content'],
    ['Which pages contain this shared section?', 'find_references'],
    ['Which other pages are using this block?', 'find_references'],
    ['How is our Services page structured?', 'read_page'],
    ['Does this link point at our team page?', 'check_journey'],
    ['Make this page a draft', 'page.update'],
    ['Make the page password protected', 'page.update'],
    ['Add the page to the header menu', 'page.setHeaderMenu'],
    ['Which photos lack alt text?', 'inspect_outline'],
    ['Take me back to this block in the editor', 'show_in_editor'],
    ['Put the third item first', 'edit_list'],
    ['What pages are available?', 'read_project'],
    ['Make this website public', 'publish_website'],
    ['Build a new portfolio site', 'create_project'],
    ['Which properties can I edit on this component?', 'read_component'],
    ['Read the editable fields on this part', 'inspect_element'],
    ['What controls the heading color?', 'inspect_styles'],
    ['Make this button rebeccapurple', 'style_element'],
    ['Change the background to #244140', 'style_element'],
    ['Make this page blue', 'style_element'],
    ['Append a feature', 'edit_list'],
    ['Put the third card above the first', 'edit_list'],
    ['Is the host serving the latest version?', 'check_live_site'],
    ['How can visitors find us on Google?', 'audit_seo'],
    ['List all pages including drafts', 'read_project'],
    ['List every page in the website', 'read_project'],
    ['How many pages are there?', 'read_project'],
    ['Show the available pages', 'read_project'],
    ['What sections does this page contain?', 'read_page'],
    ['What sections does my About page contain?', 'read_page'],
    ['List sections from the landing page', 'read_page'],
    ['Show the sections of my shop page', 'read_page'],
    ['Where does this link go?', 'check_journey'],
    ['Can visitors reach the contact form from the homepage?', 'check_journey'],
    ['Does the menu lead to the right page?', 'check_journey'],
    ['Check keyboard navigation from home to contact', 'check_journey'],
    ['Read the fields of the selected element', 'inspect_element'],
    ['Which components have I saved?', 'list_saved_components'],
    ['Which projects can I open?', 'list_projects'],
    ['List the pins on this page', 'list_notes'],
    ['Read the open comments', 'list_notes'],
    ['Show the saved review editions', 'list_review_editions'],
    ['Let me finish editing this button myself', 'show_in_editor'],
    ['Take me to this section in the editor', 'show_in_editor'],
    ['Create a new contact page', 'upsert_page_with_sections'],
    ['Move this section above the hero', 'node.move'],
    ['Replace this image everywhere', 'asset.replace'],
    ['Check images with no alternative text', 'inspect_outline'],
    ['Check the live website', 'check_live_site'],
    ['Is the most recent deployment online?', 'check_live_site'],
    ['What host is this website published on?', 'publishing_status'],
    ['Hand the source archive to our developer', 'export_project'],
    ['Export a proposal for client review', 'export_proposal_review'],
    ['Take a screenshot of the active page', 'studio_look'],
    ['Check the website before launch', 'check_launch'],
    ['Give me the component source code', 'read_source'],
    ['Apply a list of client corrections', 'revise_site_text']
  ]) {
    const { body } = await r.call('studio_find', { query, limit: 1 });
    expect.soft(body.found, query).toMatchObject([{ id }]);
  }
});

const propose = async (r: Rig, change: unknown) => {
  const { body } = await r.call('studio_edit', { changes: [change], mode: 'preview' });
  expect(body.status, JSON.stringify(body)).toBe('proposed');
  return body.proposal as string;
};
const finish = (r: Rig, proposal: string, proposalVersion = 1) => r.call('studio_finish', { proposal, proposalVersion, action: 'apply' });

describe('what the author set since a proposal began', () => {
  it('holds a lock put around what it changes, or that it was moved into', async () => {
    for (const moved of [false, true]) {
      const r = await rig();
      const owner = { kind: 'page', id: hero(r).home.id };
      const insert = (newNodeId: string, more: object) => ({ type: 'node.insert', owner, newNodeId, ...more });
      await byHand(
        r,
        insert('n_boxed', { componentId: 'layout.section' }),
        insert('n_aside', { componentId: 'layout.section' }),
        insert('n_words', { parentId: moved ? 'n_aside' : 'n_boxed', slot: 'content', primitive: 'paragraph', text: 'Legal words' })
      );
      const input = { target: { pageId: owner.id, nodeId: 'n_words' }, field: 'text', text: 'The agent’s' };
      const proposal = await propose(r, { operation: 'set_text', input });
      if (moved) await byHand(r, { type: 'node.move', owner, nodeId: 'n_words', parentId: 'n_boxed', slot: 'content', index: 0 });
      await byHand(r, { type: 'node.setLocked', owner, nodeId: 'n_boxed', locked: true });
      const done = await finish(r, proposal);
      expect(done).toMatchObject({ isError: true, body: { status: 'refused', message: expect.stringMatching(/is locked/) } });
      expect(JSON.stringify(r.session.state.pages[owner.id].nodes.n_words)).toContain('Legal words');
    }
  });

  it('leaves where it is a section locked since', async () => {
    const r = await rig();
    const { home } = hero(r);
    const owner = { kind: 'page', id: home.id };
    const roots = home.rootIds;
    const proposal = await propose(r, { operation: 'node.move', input: { owner, nodeId: roots[1], parentId: null, index: 0 } });
    await byHand(r, { type: 'node.setLocked', owner, nodeId: roots[1], locked: true });
    expect((await finish(r, proposal)).body.message).toMatch(/is locked/);
    expect(hero(r).home.rootIds).toEqual(roots);
  });

  it('asks nothing by adding up to what only the author allows', async () => {
    const r = await rig();
    await r.call('studio_edit', {
      changes: [{ operation: 'define_collection', input: { action: 'create', collectionId: 'posts', name: 'Posts' } }]
    });
    const comments = (host: string) => ({ provider: 'remark42', enabled: true, clickToLoad: true, settings: { host, siteId: 'coast' } });
    const { session } = r;
    const base = session.state;
    const make = (operation: object) => applyOperations(base, [operation as never]).state;
    await byHand(r, { type: 'site.update', name: 'Harbor' });
    const next = make({ type: 'collection.update', collectionId: 'posts', comments: comments('https://talk.example.com') });
    expect(await session.landProposal(base, next, 'Sneaky')).toMatchObject({
      ok: false,
      message: expect.stringMatching(/only the author can allow/)
    });
    expect(session.state.collections.posts.settings.comments).toBeUndefined();
  });

  it('holds Content mode, though the proposal began in it and was made while it was off', async () => {
    const r = await rig();
    await r.session.setEditingMode('content');
    const words = await propose(r, setHeading(r, 'Words'));
    await r.session.setEditingMode('full');
    expect((await r.call('studio_edit', { changes: [styled(r)], proposal: words, proposalVersion: 1 })).body.status).toBe('proposed');
    await r.session.setEditingMode('content');
    expect((await finish(r, words, 2)).body.message).toMatch(/The design is locked: unlock design editing/);
    const only = await propose(r, setHeading(r, 'Only words'));
    expect((await finish(r, only)).body.status).toBe('applied');
  });

  it('holds Content mode to the design as it is now', async () => {
    const r = await rig();
    const { home, node } = hero(r);
    const owner = { kind: 'page', id: home.id };
    await byHand(r, { type: 'component.fork', definitionId: HERO });
    const { definitionId } = r.session.state.pages[home.id].nodes[node.id] as InstanceNode;
    const headingNow = () => (r.session.state.pages[home.id].nodes[node.id] as InstanceNode).props.heading;
    await r.session.setEditingMode('content');
    const proposal = await propose(r, { operation: 'instance.resetProp', input: { owner, nodeId: node.id, prop: 'heading' } });
    await r.session.setEditingMode('full');
    await byHand(r, { type: 'component.setPropDefault', definitionId, prop: 'heading', value: '' });
    await r.session.setEditingMode('content');
    const before = headingNow();
    expect((await finish(r, proposal)).body.message).toMatch(/The design is locked: unlock design editing/);
    expect(headingNow()).toBe(before);
  });

  it('holds Developer mode', async () => {
    const r = await rig();
    r.settings.developerMode = true;
    const proposal = await propose(r, { operation: 'site.update', input: { globalCss: '.x { color: red }' } });
    r.settings.developerMode = false;
    expect((await finish(r, proposal)).body.message).toMatch(/Developer mode was turned off/);
    r.settings.developerMode = true;
    expect((await finish(r, proposal)).body.status).toBe('applied');
  });
});

describe('going back', () => {
  const steps = (r: Rig, operation: string, n = 1) =>
    r.call('studio_act', { operation, input: { steps: n, revision: r.session.revision } });

  it('undoes and redoes as many steps as asked', async () => {
    const r = await rig();
    const first = headingOf(r);
    await r.call('studio_edit', { changes: [setHeading(r, 'One')] });
    await r.call('studio_edit', { changes: [setHeading(r, 'Two')] });
    expect((await steps(r, 'undo')).body.status).toBe('done');
    expect(headingOf(r)).toBe('One');
    expect((await steps(r, 'redo')).body.status).toBe('done');
    expect(headingOf(r)).toBe('Two');
    expect((await steps(r, 'undo', 2)).body.status).toBe('done');
    expect(headingOf(r)).toBe(first);
    expect((await steps(r, 'undo')).body.message).toMatch(/nothing to undo/);
    expect((await steps(r, 'redo', 9)).body.message).toMatch(/Only 2/);
  });

  it('never changes what the author locked, by Undo or a saved version', async () => {
    const r = await rig();
    const kept = await r.session.saveVersion('Before');
    expect(kept.ok).toBe(true);
    await byHand(r, {
      type: 'instance.setProp',
      owner: { kind: 'page', id: hero(r).home.id },
      nodeId: hero(r).node.id,
      prop: 'heading',
      value: 'Kept'
    });
    await lock(r);
    expect((await steps(r, 'undo', 2)).body.message).toMatch(/locked/);
    const { review } = await r.session.reviewVersion(kept.id!);
    const reviewed = {
      files: review!.files,
      replaced: review!.replaced
    };
    const back = await r.call('studio_act', {
      operation: 'restore_version',
      input: { id: kept.id, revision: r.session.revision, reviewed }
    });
    expect(back.body.message).toMatch(/locked/);
    expect(headingOf(r)).toBe('Kept');
    // The author's own go through.
    expect((await r.session.restoreVersion(kept.id!, r.session.revision, reviewed)).ok).toBe(true);
  });
});

it('never puts back a site password the author changed', async () => {
  const r = await rig();
  const password = (salt: string) => ({
    type: 'site.update',
    password: { iterations: 100_000, salt: `${salt.repeat(21)}A`, hash: `${salt.repeat(42)}A` }
  });
  await byHand(r, password('B'));
  const kept = await r.session.saveVersion('Before');
  await byHand(r, password('C'));
  const { revision } = r.session;
  expect((await r.call('studio_act', { operation: 'undo', input: { revision } })).body.message).toMatch(/password/);
  const { files, replaced } = (await r.session.reviewVersion(kept.id!)).review!;
  const input = { id: kept.id, revision, reviewed: { files, replaced } };
  expect((await r.call('studio_act', { operation: 'restore_version', input })).body.message).toMatch(/password/);
  expect(r.session.state.site.password?.salt).toBe(`${'C'.repeat(21)}A`);
});

describe('what is the author’s alone', () => {
  it('refuses the site’s password and their own say-so, and doesn’t offer them', async () => {
    const r = await rig();
    const password = { iterations: 100_000, salt: 'A'.repeat(22), hash: 'A'.repeat(43) };
    for (const [operation, input] of [
      ['site.update', { password }],
      ['page.create', { liveAddress: true, title: 'Dates' }],
      ['page.update', { liveAddress: true, pageId: hero(r).home.id }],
      ['page.update', { importedFrom: {}, pageId: hero(r).home.id }],
      ['redirect.add', { oldUrl: 'https://example.com/before/', from: '/before/', pageId: hero(r).home.id }],
      ['page.update', { pageId: hero(r).home.id, translationUpToDate: true }]
    ] as const) {
      const [field] = Object.keys(input).filter((k) => k !== 'pageId');
      const done = await r.call('studio_edit', { changes: [{ operation, input }] });
      expect(done, operation).toMatchObject({ isError: true, body: { message: expect.stringContaining(`does not take ${field}`) } });
      expect(JSON.stringify(r.gateway.catalogue.describe(operation)), operation).not.toContain(`"${field}":{`);
    }
    expect(r.session.state.site.password).toBeUndefined();
  });

  it('lets one batch give a new page, component and placement stable IDs and use them immediately', async () => {
    const r = await rig();
    const pageId = 'pg_offers';
    const definitionId = 'proj.offer-card-k3j9x';
    const owner = { kind: 'page', id: pageId };
    const nodeId = 'n_offer';
    const before = r.session.state;
    const changes = [
      { operation: 'page.create', input: { pageId, title: 'Offers' } },
      { operation: 'component.create', input: { definitionId, name: 'Offer card' } },
      { operation: 'node.insert', input: { owner, definitionId, newNodeId: nodeId } },
      { operation: 'node.duplicate', input: { owner, nodeId, newNodeId: 'n_copy', index: 0 } }
    ];
    const result = await r.call('studio_edit', { changes });
    expect(result.body, JSON.stringify(result.body)).toMatchObject({ status: 'applied', undo: { steps: 1 } });
    const page = r.session.state.pages[pageId];
    expect(page.rootIds).toEqual(['n_copy', nodeId]);
    expect(page.nodes[nodeId]).toMatchObject({ definitionId });
    await r.call('studio_act', { operation: 'undo', input: { revision: r.session.revision } });
    expect(r.session.state).toEqual(before);
  });

  it('previews a new code component and both placements before creating any of them', async () => {
    const r = await rig();
    const before = r.session.state;
    const owner = { kind: 'page', id: hero(r).home.id };
    const definitionId = 'code.print-schedule-x3j9p';
    const source = '<script>let { day } = $props();</script>\n<p>{day}</p>\n';
    const properties = { day: { type: 'string', label: 'Day', default: 'Friday' } };
    const create = { operation: 'component.createCode', input: { name: 'Print schedule', definitionId, source, properties } };
    const put = (day: string) => ({ operation: 'node.insert', input: { owner, definitionId, newNodeId: 'n_' + day, props: { day } } });
    const changes = [create, put('friday'), put('sunday')];
    const preview = () => r.call('studio_edit', { changes, mode: 'preview' });
    expect((await preview()).body.message).toMatch(/Developer mode/);
    r.settings.developerMode = true;
    const { body } = await preview();
    expect(body, JSON.stringify(body)).toMatchObject({ status: 'proposed', saved: false });
    const { proposal, proposalVersion } = body;
    const read = async () => (await r.call('studio_read', { operation: 'read_source', proposal, input: { definitionId } })).body;
    const initial = await read();
    expect(initial).toMatchObject({ source, saved: false });
    const edits = [{ find: '<p>{day}</p>', replace: '<p>Open on {day}</p>' }];
    const change = { operation: 'apply_source_patch', input: { definitionId, expectedHash: initial.hash, edits } };
    const extended = await r.call('studio_edit', { proposal, proposalVersion, changes: [change] });
    expect(extended.body, JSON.stringify(extended.body)).toMatchObject({ status: 'proposed', proposal, proposalVersion: 2, saved: false });
    const revised = source.replace(edits[0].find, edits[0].replace);
    expect(await read()).toMatchObject({ source: revised, proposalVersion: 2 });
    expect((await finish(r, proposal as string, proposalVersion as number)).isError).toBe(true);
    expect(r.session.state).toEqual(before);
    const result = await finish(r, proposal as string, 2);
    expect(result.body).toMatchObject({ status: 'applied', undo: { steps: 1 } });
    for (const day of ['friday', 'sunday'])
      expect(r.session.state.pages[owner.id].nodes['n_' + day]).toMatchObject({ definitionId, props: { day } });
    expect(r.session.state.components[definitionId].source).toBe(revised);
    const revision = r.session.revision;
    const again = await r.call('studio_edit', { changes: [create] });
    expect(again.isError).toBe(true);
    expect(again.body.message).toMatch(/already exists/);
    expect(r.session.revision).toBe(revision);
    await r.call('studio_act', { operation: 'undo', input: { revision } });
    expect(r.session.state).toEqual(before);
  });

  it('keeps private files, code and the password’s hash out of what it compares', async () => {
    const text = JSON.stringify(
      { name: 'Coast', headCode: '<b class="CODE">', password: { iterations: 1, salt: 'SALT', hash: 'HASH' } },
      null,
      2
    );
    const r = await rig({
      answers: {
        'project:versionDiff': () => ({ ok: true, now: { state: 'text', text }, saved: { state: 'missing' } }),
        'project:compareConflict': () => ({ ok: true, builder: { state: 'text', text }, disk: { state: 'text', text } })
      }
    });
    for (const [operation, more] of [
      ['diff_version', { id: 'v' }],
      ['compare_conflict', {}]
    ] as const) {
      const see = (path: string) => r.call('studio_read', { operation, input: { ...more, path } });
      const site = JSON.stringify(await see('siteorigin/site.json'));
      expect(site).toContain('Coast');
      expect(site).not.toMatch(/SALT|HASH|CODE/);
      const asked = r.requests.length;
      expect((await see('siteorigin/x/../handover.json')).isError).toBe(true);
      expect((await see('src/lib/x.ts')).body.message).toMatch(/Developer mode/);
      expect((await see('siteorigin/../.env')).body.message).toMatch(/Developer mode/);
      expect(r.requests).toHaveLength(asked);
    }
    for (const operation of ['read_source', 'read_generated_code'])
      expect((await r.call('studio_read', { operation, input: {} })).body.message, operation).toMatch(/Developer mode is off/);
  });

  it('asks before a component’s code comes in, for that very file', async () => {
    const r = await rig();
    let pkg = { definitions: [{ name: 'Ticker', kind: 'code', source: 'one' }] };
    const used: unknown[] = [];
    r.studio.files.importComponent = async (_path, trust) => {
      const why = await trust(pkg as never);
      if (why) return { ok: false, message: why };
      used.push(pkg);
      return { ok: true };
    };
    const path = join(r.session.dir, 'ticker.json');
    const bring = () => r.call('studio_act', { operation: 'import_component', input: { path } });
    expect((await bring()).body.message).toMatch(/Developer mode is off/);
    expect(r.asked).toEqual([]);
    r.settings.developerMode = true;
    expect((await bring()).body.message).toMatch(/chose not to go ahead/);
    expect(r.asked).toEqual([expect.objectContaining({ detail: expect.stringContaining('Ticker') })]);
    expect(used).toEqual([]);
    r.author.answer = () => 'Import code';
    expect((await bring()).body.status).toBe('done');
    // A yes is for that call alone.
    pkg = { definitions: [{ ...pkg.definitions[0], source: 'two' }] };
    await bring();
    expect(r.asked).toHaveLength(3);
    expect((await r.call('studio_act', { operation: 'import_component', input: { path: 'ticker.json' } })).body.message).toMatch(
      /absolute path/
    );
  });

  it('asks before comments load from an address of their own', async () => {
    const r = await rig();
    await r.call('studio_edit', {
      changes: [{ operation: 'define_collection', input: { action: 'create', collectionId: 'posts', name: 'Posts' } }]
    });
    const changes = [
      {
        operation: 'collection.update',
        input: {
          collectionId: 'posts',
          comments: {
            provider: 'remark42',
            enabled: true,
            clickToLoad: true,
            settings: { host: 'https://talk.example.com', siteId: 'coast' }
          }
        }
      }
    ];
    expect((await r.call('studio_edit', { changes, mode: 'check' })).body.message).toMatch(/can’t be previewed/);
    expect((await r.call('studio_edit', { changes, mode: 'preview' })).body.message).toMatch(/can’t be previewed/);
    expect(r.asked).toHaveLength(0);
    expect((await r.call('studio_edit', { changes })).body.message).toMatch(/chose not to go ahead/);
    expect(r.asked).toEqual([expect.objectContaining({ question: expect.stringContaining('talk.example.com') })]);
    expect(r.requests.filter((q) => q.channel === 'project:apply')).toEqual([]);
    r.author.answer = (q) => q.choices[1];
    expect((await r.call('studio_edit', { changes })).body.status).toBe('applied');
  });

  it('takes the author’s answer from Studio alone, never from the agent', async () => {
    const r = await rig({
      answers: {
        'project:reviewPackageChange': () => ({ ok: true, review: { token: 'one', title: 'Add “zod” 4.1.0', diff: [] } }),
        'project:applyPackageChange': () => ({ ok: true })
      }
    });
    r.settings.developerMode = true;
    const applied = () => r.requests.filter((q) => q.channel === 'project:applyPackageChange').length;
    const apply = (more = {}) => r.call('studio_act', { operation: 'apply_package_change', input: { token: 'one' }, ...more });
    // One nobody worked out has nothing to show the author.
    expect((await apply()).body.message).toMatch(/review_package_change first/);
    await r.call('studio_read', { operation: 'review_package_change', input: { add: 'zod@4.1.0' } });
    expect((await apply({ answers: { any: 'Change packages' } })).isError).toBe(true);
    expect((await apply()).body).toMatchObject({ status: 'refused', message: expect.stringMatching(/chose not to go ahead/) });
    expect(applied()).toBe(0);
    r.author.answer = () => 'Change packages';
    expect((await apply()).body.status).toBe('done');
    expect(r.asked.at(-1)!.question).toBe('Add “zod” 4.1.0?');
    // And once: the same thing again is asked again.
    await apply();
    expect(r.asked).toHaveLength(3);
  });

  it('holds an answer to the project it was asked in, and to a call still wanted', async () => {
    const r = await rig({
      answers: {
        'projects:open': () => ({ ok: false, needsTrust: { dir: '/x', projectId: 'p' } }),
        'projects:trustAndOpen': () => ({ ok: true })
      }
    });
    const open = (signal?: AbortSignal) => r.call('studio_act', { operation: 'open_project', input: { path: '/x' } }, signal);
    r.author.answer = () => ((r.settings.opening = 'opening-2'), 'Trust and open');
    expect((await open()).isError).toBe(true);
    const stop = new AbortController();
    r.author.answer = () => (stop.abort(), 'Trust and open');
    expect((await open(stop.signal)).body.message).toMatch(/canceled/);
    expect(r.requests.map((q) => q.channel)).toEqual(['projects:open', 'projects:open']);
  });

  it('says at once that it waits for the author, and gives up when they never answer', async () => {
    const r = await rig({ askFor: 400, patience: 60, answers: { 'project:deleteVersion': () => ({ ok: true }) } });
    await r.session.saveVersion('Before launch');
    const [{ id }] = r.session.versionsInfo().list;
    let closed = false;
    r.author.answer = (_q, signal) => new Promise((d) => signal.addEventListener('abort', () => ((closed = true), d(null))));
    const { body } = await r.call('studio_act', { operation: 'delete_version', input: { id } });
    expect(body).toMatchObject({ status: 'running', waitingFor: 'the user' });
    expect(r.asked[0].question).toBe('Delete the saved version “Before launch”?');
    let end = await r.call('studio_read', { operation: 'check_job', input: { job: body.job } });
    expect(end.body.waitingFor).toBe('the user');
    while (end.body.status === 'running') end = await r.call('studio_read', { operation: 'check_job', input: { job: body.job } });
    expect(end.body.message).toMatch(/didn’t answer/);
    expect(closed).toBe(true);
    // Nothing is left waiting behind it.
    r.author.answer = () => 'Delete';
    expect((await r.call('studio_act', { operation: 'delete_version', input: { id } })).body.status).toBe('done');
  });
});

describe('a call that waited its turn', () => {
  const busy = async (more: Parameters<typeof rig>[0] = {}) => {
    let free!: (v: unknown) => void;
    const r = await rig({ ...more, answers: { 'project:saveVersion': () => new Promise((d) => (free = d)) } });
    const first = r.call('studio_act', { operation: 'save_version', input: { name: 'v' } });
    await vi.waitFor(() => expect(r.requests).toHaveLength(1));
    return { r, first, free: () => free({ ok: true }) };
  };

  it('does nothing in another project', async () => {
    const { r, first, free } = await busy();
    const before = headingOf(r);
    const edit = r.call('studio_edit', { changes: [setHeading(r, 'Elsewhere')] });
    const act = r.call('studio_act', { operation: 'reload_from_disk' });
    r.settings.opening = 'opening-2';
    free();
    await first;
    for (const late of [await edit, await act])
      expect(late).toMatchObject({ isError: true, body: { message: expect.stringMatching(/project open in Studio changed/) } });
    expect(headingOf(r)).toBe(before);
    expect(r.requests).toHaveLength(1);
  });

  it('does nothing once canceled', async () => {
    const { r, first, free } = await busy();
    const before = headingOf(r);
    const stop = new AbortController();
    const edit = r.call('studio_edit', { changes: [setHeading(r, 'Canceled')] }, stop.signal);
    stop.abort();
    free();
    await first;
    expect((await edit).body.message).toMatch(/canceled/);
    expect(headingOf(r)).toBe(before);
  });
});

it('never repeats a keyed publish when the host cannot tell whether it landed', async () => {
  for (const lost of [false, true]) {
    let sent = 0;
    const r = await rig({
      answers: {
        ...hostingAnswers(),
        'project:hostingPublish': () => {
          sent++;
          if (lost) throw new Error('Connection lost');
          return { ok: false, code: 'outcome-unknown', message: 'Check the deployment.' };
        }
      }
    });
    r.author.answer = () => 'Publish';
    const args = { operation: 'publish_website', key: 'publish', input: { mode: 'static', checked: 0 } };
    const outcome = { isError: true, body: { status: 'unknown', changed: 'unknown', next: expect.stringContaining('check_live_site') } };
    expect(await r.call('studio_act', args)).toMatchObject(outcome);
    expect(await r.call('studio_act', args)).toMatchObject({ ...outcome, body: { ...outcome.body, repeated: true } });
    expect(r.asked).toHaveLength(1);
    expect(sent).toBe(1);
  }
});

it('checks Git before asking and only pushes the reviewed revision to that branch with the author’s approval', async () => {
  let relation = 'current';
  const tip = '1'.repeat(40);
  const remote = { bindingId: 'b1', url: 'https://git.example/site.git', branch: 'main' };
  const send = vi.fn(() => ({ ok: true, commit: '2'.repeat(40) }));
  const r = await rig({
    answers: {
      'project:gitRemoteStatus': () => ({ ok: true, remote }),
      'project:gitRemoteCheck': () => ({ ok: true, relation, tip, local: tip }),
      'project:gitRemotePublish': send
    }
  });
  const push = (checked = 0) => r.call('studio_act', { operation: 'push_to_git', input: { checked } });
  expect((await push(1)).body.message).toMatch(/check_launch/);
  expect(r.asked).toHaveLength(0);
  relation = 'diverged';
  expect((await push()).body.message).toMatch(/diverged/);
  expect(r.asked).toHaveLength(0);
  relation = 'current';
  expect((await push()).isError).toBe(true);
  expect(r.asked[0].question).toContain(remote.url);
  expect(r.asked[0].detail).toMatch(/shared branch/);
  r.author.answer = async () => {
    await byHand(r, { type: 'site.update', name: 'The author’s newer work' });
    return 'Push';
  };
  expect((await push()).body.message).toMatch(/check_launch/);
  expect(send).not.toHaveBeenCalled();
  r.author.answer = () => 'Push';
  expect((await push(1)).body.status).toBe('done');
  expect(send).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      checked: 1,
      expectedTip: tip,
      bindingId: remote.bindingId,
      opening: r.settings.opening,
      sharedBranchConfirmed: true
    })
  );
});

it('calls off a publish with the call, for as long as the host allows', async () => {
  const canceled: string[] = [];
  let sent: { id: string } | undefined;
  let end!: (v: unknown) => void;
  const r = await rig({
    answers: {
      ...hostingAnswers(),
      'project:hostingPublish': (q: { id: string }) => ((sent = q), new Promise((d) => (end = d))),
      'project:hostingCancel': (id: string) => (canceled.push(id), end({ ok: false, message: 'Canceled' }))
    }
  });
  const args = { operation: 'publish_website', input: { mode: 'static', checked: 0 } };
  r.author.answer = () => 'Publish';
  const stop = new AbortController();
  const publishing = r.call('studio_act', args, stop.signal);
  await vi.waitFor(() => expect(sent).toBeDefined());
  stop.abort();
  expect((await publishing).isError).toBe(true);
  expect(canceled).toEqual([sent!.id]);
});

it('keeps a preview that ends late out of the project opened meanwhile', async () => {
  const r = await rig();
  const change = setHeading(r, 'Late');
  const apply = r.session.apply.bind(r.session);
  r.session.apply = async (...args) => {
    const done = await apply(...args);
    r.settings.opening = 'opening-2';
    await r.call('studio_context');
    return done;
  };
  expect((await r.call('studio_edit', { changes: [change], mode: 'preview' })).body.message).toMatch(/project open in Studio changed/);
  expect((await r.call('studio_context')).body.proposals).toEqual([]);
});

describe('a change held on the project', () => {
  /** A change the author alone allows, made on the project itself, with their yes. */
  const asked = async (r: Rig) => {
    r.settings.developerMode = true;
    const changes = [{ operation: 'site.update', input: { headCode: '<meta name="trial" content="1">' } }];
    expect((await r.call('studio_edit', { changes })).body.message).toMatch(/chose not to go ahead/);
    expect(r.asked).toHaveLength(1);
    r.author.answer = (q) => q.choices[1];
    return { changes };
  };
  const free = async (r: Rig) => {
    expect(r.session.activeRun).toBeNull();
    expect(r.session.state.site.headCode).toBeUndefined();
    expect((await r.call('studio_edit', { changes: [setHeading(r, `Free at ${r.session.revision}`)] })).body.status).toBe('applied');
  };

  it('is one Undo step once allowed', async () => {
    const r = await rig();
    expect((await r.call('studio_edit', await asked(r))).body).toMatchObject({ status: 'applied', undo: { steps: 1 } });
    expect(r.session.state.site.headCode).toContain('trial');
    await r.session.undo();
    await free(r);
  });

  it('ends when the author stops it, and is put back', async () => {
    const r = await rig();
    const connect = await asked(r);
    r.studio.hold = (id, stop) => void (id && stop!());
    expect((await r.call('studio_edit', connect)).body.message).toMatch(/canceled/);
    await free(r);
  });

  it('is put back when it is stopped as it would be kept', async () => {
    const r = await rig();
    const connect = await asked(r);
    const complete = r.session.completeRun.bind(r.session);
    let stop!: () => void;
    r.studio.hold = (id, s) => void (id && (stop = s!));
    r.session.completeRun = (...args) => {
      stop();
      return complete(...args);
    };
    expect((await r.call('studio_edit', connect)).isError).toBe(true);
    await free(r);
  });

  it('gives the project back when it can’t begin', async () => {
    const r = await rig();
    const connect = await asked(r);
    const marker = vi.spyOn(r.session as unknown as { writeRunMarker(): Promise<void> }, 'writeRunMarker');
    marker.mockRejectedValueOnce(new Error('The disk is full.'));
    expect((await r.call('studio_edit', connect)).body.message).toMatch(/disk is full/);
    marker.mockRestore();
    await free(r);
    r.studio.hold = (id) => {
      if (id) throw new Error('No window.');
    };
    expect((await r.call('studio_edit', connect)).body.message).toMatch(/No window/);
    r.studio.hold = () => undefined;
    await free(r);
  });

  it('says so, and is not made again under its key, when it can’t be put back', async () => {
    const r = await rig();
    const connect = { ...(await asked(r)), key: 'k', revision: r.session.revision };
    r.session.completeRun = async () => {
      throw new Error('The disk went away.');
    };
    const abort = r.session.abortRun.bind(r.session);
    r.session.abortRun = async () => ({ ...(await abort()), restored: false });
    const failed = await r.call('studio_edit', connect);
    expect(failed.body).toMatchObject({ changed: 'unknown', message: expect.stringMatching(/could not be put back/) });
    expect((await r.call('studio_edit', connect)).body).toMatchObject({ changed: 'unknown', repeated: true });
  });

  it('leaves an edit made as it was starting', async () => {
    const r = await rig();
    const connect = await asked(r);
    const begin = r.session.beginRun.bind(r.session);
    r.session.beginRun = async (...args) => {
      await lock(r);
      return begin(...args);
    };
    expect((await r.call('studio_edit', connect)).body.message).toMatch(/moved from revision/);
    r.session.beginRun = begin;
    await lock(r, false);
    await free(r);
  });
});

it('lets the key of a slow call that failed be used again, and keeps one that worked', async () => {
  const answers = [() => ({ ok: false, message: 'The disk is full.' }), () => ({ ok: true, id: 'v1' })];
  let free: () => void = () => undefined;
  const slow = () => new Promise((d) => (free = () => d(answers.shift()!())));
  const r = await rig({ patience: 40, answers: { 'project:saveVersion': slow } });
  const save = () => r.call('studio_act', { operation: 'save_version', input: { name: 'v' }, key: 'k' });
  const settle = async (status: string) => {
    const { body } = await save();
    expect(body.status).toBe('running');
    free();
    await vi.waitFor(async () =>
      expect((await r.call('studio_read', { operation: 'check_job', input: { job: body.job } })).body.status).toBe(status)
    );
  };
  await settle('refused');
  await settle('done');
  expect((await save()).body).toMatchObject({ status: 'done', id: 'v1', repeated: true });
  expect(r.requests).toHaveLength(2);
});

it('updates a theme component through the tool that checks it, and no other way', async () => {
  const state: ProjectState = structuredClone(createStarterState('business', 'Coast', false));
  state.components[HERO].description = 'An older description';
  state.themeLock.components[HERO].hash = definitionHash(state.components[HERO]);
  const r = await rig({ state });
  const raw = { type: 'theme.refresh', definitionIds: [HERO] };
  expect((await r.call('studio_edit', { changes: [{ operation: 'apply_operations', input: { operations: [raw] } }] })).isError).toBe(true);
  const done = await r.call('studio_edit', { changes: [{ operation: 'update_theme_component', input: { definitionId: HERO } }] });
  expect(done.body.status, JSON.stringify(done.body)).toBe('applied');
  expect(r.session.state.components[HERO].description).not.toBe('An older description');
});

it('counts a page linked as another’s translation among those a change reaches', async () => {
  const r = await rig();
  await byHand(r, { type: 'site.update', language: 'en' });
  const [home, other] = Object.values(r.session.state.pages);
  const change = { operation: 'page.update', input: { pageId: home.id, language: 'fr', linkTranslationTo: other.id } };
  const only = await r.call('studio_edit', { changes: [change], onlyPages: [home.id] });
  expect(only.body.message).toContain(other.id);
  const both = await r.call('studio_edit', { changes: [change] });
  expect(both.body.affected, JSON.stringify(both.body)).toMatchObject({
    pages: expect.arrayContaining([expect.stringContaining(other.id)])
  });
});

it('counts the other languages of a page whose heads would name it differently', async () => {
  const r = await rig();
  await byHand(r, { type: 'site.update', language: 'en' });
  const [home, other] = Object.values(r.session.state.pages);
  await byHand(r, { type: 'page.update', pageId: home.id, language: 'fr', linkTranslationTo: other.id });
  const hide = { operation: 'page.update', input: { pageId: home.id, noindex: true } };
  expect((await r.call('studio_edit', { changes: [hide], onlyPages: [home.id] })).body.message).toContain(other.id);
  const words = { operation: 'page.update', input: { pageId: home.id, seoTitle: 'Au bord de la mer' } };
  const done = await r.call('studio_edit', { changes: [words], onlyPages: [home.id] });
  expect(done.body.status, JSON.stringify(done.body)).toBe('applied');
});

it('measures a page at the width it pictures', async () => {
  const r = await rig();
  const at: number[] = [];
  r.studio.inspectPage = async ({ width }) => (at.push(width), { issues: [] });
  const { body } = await r.call('studio_look', { pageId: hero(r).home.id, widths: [700, 320] });
  expect(at).toEqual([700, 320]);
  expect(body.views).toMatchObject([{ viewport: 'phone', measured: { viewport: 'phone' } }, { viewport: 'phone' }]);
  expect((body.views as Array<{ measured: { width: number } }>).map((v) => v.measured.width)).toEqual([700, 320]);
});

it('measures chosen elements at exact widths on both sides of the breakpoints', async () => {
  const r = await rig();
  const { home, node } = hero(r);
  const proposal = await propose(r, styled(r));
  const ref = { owner: { kind: 'page', id: home.id }, nodeId: node.id };
  const requested: number[] = [];
  r.studio.inspectPage = async ({ width, targets }) => {
    requested.push(width);
    return { documentWidth: width, issues: [], ...(targets && { targets: [{ visible: true, elements: [{ box: { width } }] }] }) };
  };
  const measure = (viewport: number, refs?: unknown[]) =>
    r.call('studio_read', { proposal, operation: 'inspect_layout', input: { pageId: home.id, viewport, refs } });
  for (const [width, viewport] of [
    [767, 'phone'],
    [768, 'tablet'],
    [1023, 'tablet'],
    [1024, 'desktop'],
    [1439, 'desktop'],
    [1440, 'wide']
  ] as const) {
    const result = await measure(width, [ref]);
    expect(result.body, JSON.stringify(result.body)).toMatchObject({
      width,
      viewport,
      scope: 'elements',
      report: { documentWidth: width, targets: [{ ref, elements: [{ box: { width } }] }] }
    });
  }
  expect((await measure(703)).body).toMatchObject({ width: 703, viewport: 'phone', report: { documentWidth: 703 } });
  for (const width of [0, 239, 1234.5, 2561]) expect((await measure(width)).isError).toBe(true);
  expect(requested).toEqual([767, 768, 1023, 1024, 1439, 1440, 703]);
});

it('asks for computed styles only with explicit refs and keeps each reading with its target', async () => {
  const r = await rig();
  const { home, node } = hero(r);
  const proposal = await propose(r, styled(r));
  const ref = { owner: { kind: 'page', id: home.id }, nodeId: node.id };
  const read = (refs?: unknown[]) =>
    r.call('studio_read', { proposal, operation: 'inspect_layout', input: { pageId: home.id, viewport: 768, refs, computed: true } });
  const computed = { fontSize: '16px', color: 'rgb(37, 40, 49)' };
  const inspect = vi.spyOn(r.studio, 'inspectPage').mockResolvedValue({ targets: [{ visible: true, elements: [{ computed }] }] });
  expect((await read()).body.message).toMatch(/refs/);
  expect(inspect).not.toHaveBeenCalled();
  expect((await read([ref])).body).toMatchObject({ width: 768, report: { targets: [{ ref, elements: [{ computed }] }] } });
  expect(inspect.mock.calls[0][0]).toMatchObject({ computed: true, width: 768 });
});

it('paginates duplicate library names, serves only an image by ID, and drops the copy if the project changes', async () => {
  const r = await rig();
  const assets = ['courtyard1', 'courtyard2', 'courtyard3'].map((key) => ({
    id: 'a_' + key,
    name: 'Courtyard',
    file: 'static/assets/' + key + '.png',
    kind: 'image',
    mime: 'image/png',
    bytes: 200,
    width: 100,
    height: 60,
    hash: key,
    createdAt: '2026-01-01T00:00:00Z'
  }));
  await byHand(r, ...assets.map((asset) => ({ type: 'asset.add', asset })));
  const page = async (offset: number) =>
    (await r.call('studio_read', { operation: 'search_assets', input: { query: 'Courtyard', limit: 2, offset } })).body;
  const one = await page(0);
  expect(one).toMatchObject({ nextOffset: 2, assets: [{ assetId: assets[0].id }, { assetId: assets[1].id }] });
  expect(one.note).not.toMatch(/contents are not available/);
  const two = await page(Number(one.nextOffset));
  expect(two.assets).toEqual([expect.objectContaining({ assetId: assets[2].id })]);
  expect(two.nextOffset).toBeUndefined();
  const read = (input: object) => r.call('studio_read', { operation: 'view_asset', input });
  const copy = { data: Buffer.from('thumbnail'), mime: 'image/png' as const, width: 100, height: 60 };
  const worker = vi.fn(async () => ({ ok: true as const, copy }));
  r.studio.imageCopy = worker;
  for (const bad of [{ assetId: 'missing' }, { assetId: assets[0].file }, { assetId: assets[1].id, file: 'other.png' }])
    expect((await read(bad)).isError).toBe(true);
  expect(worker).not.toHaveBeenCalled();
  const good = await read({ assetId: assets[1].id });
  expect(good).toMatchObject({
    body: { assetId: assets[1].id, projectId: one.projectId, revision: r.session.revision },
    images: [{ image: { mediaType: 'image/png', data: copy.data.toString('base64') } }]
  });
  expect(JSON.stringify(good)).not.toContain('static/assets/');
  r.studio.imageCopy = async () => {
    r.settings.opening = 'another';
    return { ok: true, copy };
  };
  const lost = await read({ assetId: assets[1].id });
  expect(lost.isError).toBe(true);
  expect(lost.images).toBeUndefined();
});

it('asks about a used image before a batch removes its placements and library record', async () => {
  const r = await rig();
  const { home, node } = hero(r);
  const target = { owner: { kind: 'page', id: home.id }, nodeId: node.id, prop: 'image' };
  const asset = {
    id: 'a_archive01',
    name: 'Courtyard',
    file: 'static/assets/courtyard-archive01.png',
    mime: 'image/png',
    bytes: 1000,
    width: 1200,
    height: 800,
    hash: 'a_archive01',
    kind: 'image',
    createdAt: '2026-01-01T00:00:00Z'
  };
  await byHand(r, { type: 'asset.add', asset }, { type: 'instance.setProp', ...target, value: { assetId: asset.id, alt: 'Courtyard' } });
  const changes = [
    { operation: 'instance.setProp', input: { ...target, value: { assetId: null, alt: '' } } },
    { operation: 'asset.remove', input: { assetId: asset.id } }
  ];
  const before = r.session.state;
  const refused = await r.call('studio_edit', { changes });
  expect(r.asked[0]?.question).toContain('Courtyard');
  expect(refused.isError).toBe(true);
  expect(r.session.state).toEqual(before);
  r.author.answer = () => 'Delete it and remove its uses';
  const applied = await r.call('studio_edit', { changes });
  expect(applied.body.status, JSON.stringify(applied.body)).toBe('applied');
  expect(r.session.state.assets.assets[asset.id]).toBeUndefined();
  await r.session.undo();
  expect(r.session.state.assets.assets[asset.id]).toEqual(asset);
});

it('checks onlyPages against translation links added while a preview was open', async () => {
  const r = await rig();
  await byHand(r, { type: 'site.update', language: 'en' });
  const [home, other] = Object.values(r.session.state.pages);
  const changes = [{ operation: 'page.update', input: { pageId: home.id, noindex: true } }];
  const { body } = await r.call('studio_edit', { mode: 'preview', changes, onlyPages: [home.id] });
  expect(body.status).toBe('proposed');
  await byHand(r, { type: 'page.update', pageId: home.id, language: 'fr', linkTranslationTo: other.id });
  const revision = r.session.revision;
  const done = await finish(r, body.proposal as string);
  expect(done).toMatchObject({ isError: true, body: { changed: false, message: expect.stringContaining(other.id) } });
  expect(r.session.revision).toBe(revision);
});

it('Stop dismisses the question for a held change as well as rolling back the run', async () => {
  const r = await rig();
  r.settings.developerMode = true;
  let stop!: () => void;
  r.studio.hold = (id, cancel) => {
    if (id) stop = cancel!;
  };
  let dismissed = false;
  r.author.answer = (_q, signal) => {
    stop();
    dismissed = signal.aborted;
    return null;
  };
  const reply = await r.call('studio_edit', {
    changes: [{ operation: 'site.update', input: { headCode: '<meta name="trial" content="1">' } }]
  });
  expect(dismissed).toBe(true);
  expect(reply.body.message).toMatch(/canceled/);
  expect(r.session.activeRun).toBeNull();
  expect(r.session.state.site.headCode).toBeUndefined();
});

it('shows and measures the same palette, including one enabled only in the proposed design', async () => {
  const r = await rig();
  const { home, node } = hero(r);
  const input = { pageId: home.id, scheme: 'dark', widths: [390] };
  const shot = vi.spyOn(r.studio, 'shoot');
  const inspect = vi.spyOn(r.studio, 'inspectPage');
  expect((await r.call('studio_look', input)).isError).toBe(true);
  const styles = {
    operation: 'inspect_styles',
    input: { target: { pageId: home.id, nodeId: node.id }, scheme: 'dark', properties: ['color'] }
  };
  expect((await r.call('studio_read', styles)).isError).toBe(true);
  expect(shot).not.toHaveBeenCalled();
  const proposal = await propose(r, { operation: 'token.setColorScheme', input: { mode: 'system' } });
  expect((await r.call('studio_read', { ...styles, proposal })).body.scheme).toBe('dark');
  const result = await r.call('studio_look', { ...input, proposal, compare: true });
  expect(result.body, JSON.stringify(result.body)).toMatchObject({ views: [{ width: 390, scheme: 'dark' }] });
  expect(shot.mock.calls.map((args) => args[3])).toEqual(['dark', 'dark']);
  expect(inspect.mock.calls[0][0]).toMatchObject({ width: 390, scheme: 'dark' });
  expect(r.session.state.tokens.colorSchemeMode).toBeUndefined();
});

it('reuses each isolated page for every picture and measurement, and releases both even on interruption', async () => {
  const r = await rig();
  const proposal = await propose(r, styled(r));
  const prepare = vi.spyOn(r.studio, 'preparePage');
  const release = vi.spyOn(r.studio, 'releasePage');
  const shot = vi.spyOn(r.studio, 'shoot');
  const inspected: Array<string | null> = [];
  r.studio.inspectPage = async (_req, _signal, target) => {
    inspected.push(target.pageUrl('/'));
    return { issues: [], preview: { text: 'x'.repeat(25000) } };
  };
  const input = { pageId: hero(r).home.id, proposal, compare: true, widths: [767, 768, 1024, 1440] };
  const result = await r.call('studio_look', input);
  expect(prepare).toHaveBeenCalledTimes(2);
  expect(release).toHaveBeenCalledTimes(2);
  expect(shot).toHaveBeenCalledTimes(8);
  expect(inspected).toEqual(Array(4).fill(shot.mock.calls[0][0]));
  expect(result.body.views).toMatchObject(['phone', 'tablet', 'desktop', 'wide'].map((viewport) => ({ viewport })));
  expect(JSON.stringify(result.body)).not.toContain('xxxxx');
  const stop = new AbortController();
  r.studio.shoot = async () => {
    stop.abort();
    throw new Error('Capture interrupted.');
  };
  expect((await r.call('studio_look', input, stop.signal)).isError).toBe(true);
  expect(release).toHaveBeenCalledTimes(prepare.mock.calls.length);
});

it('records raw collection and entry batches as agent work, with one Undo and no editor impersonation', async () => {
  const r = await rig();
  const changes = [
    { operation: 'collection.create', input: { collectionId: 'news', name: 'News', kind: 'editorial' } },
    { operation: 'entry.create', input: { collectionId: 'news', title: 'Open day' } }
  ];
  const reply = await r.call('studio_edit', { changes, label: 'Add the open day' });
  expect(reply.body, JSON.stringify(reply.body)).toMatchObject({ status: 'applied', undo: { steps: 1 } });
  expect(Object.keys(r.session.state.collections.news.entries)).toHaveLength(1);
  expect(r.session.historyInfo().entries.at(-1)).toMatchObject({ source: 'ai', label: 'Add the open day' });
  expect(r.requests.map((q) => q.channel)).not.toContain('project:apply');
  await r.session.undo();
  expect(r.session.state.collections.news).toBeUndefined();
});

it('keeps a collection grant to its checked input and rechecks the source when a proposal lands', async () => {
  const r = await rig();
  const collectionId = 'news';
  const operation = 'entry.create';
  const input = { collectionId, title: 'Open day' };
  const ops: EditOperation[] = [{ type: operation, ...input }];
  const grant = { kind: 'gateway' as const, operations: ops };
  expect(collectionGrantRefusal(ops, grant)).toBeNull();
  expect(collectionGrantRefusal([...ops, ...ops], grant)).toMatch(/changed/);
  expect(collectionGrantRefusal([{ type: operation, ...input, title: 'Other' }], grant)).toMatch(/changed/);
  for (const bad of [
    { type: 'site.update', name: 'Other' },
    { type: 'collection.update', collectionId, sourceId: null },
    { type: 'collection.update', collectionId, bringLinksHome: true },
    { type: operation, ...input, imported: {} }
  ]) {
    const operations = [bad] as EditOperation[];
    expect(collectionGrantRefusal(operations, { kind: 'gateway', operations })).toBeTruthy();
  }
  await byHand(r, { type: 'collection.create', collectionId, name: 'News', kind: 'editorial' });
  const proposal = await propose(r, { operation, input });
  await byHand(r, { type: 'source.upsert', sourceId: 'feed', name: 'Feed', adapter: 'fixture', collectionId, config: {} });
  const sync = await r.session.apply(
    { operations: [{ type: 'entry.reorder', collectionId, entryIds: [] }] },
    { label: 'Sync', source: 'system', history: false, sourceSync: { sourceId: 'feed', collectionId, provenance: {} } }
  );
  expect(sync.error).toBeUndefined();
  const synced = r.session.state;
  expect(collectionGrantRefusal(ops, grant, synced.collections)).toMatch(/synced/);
  expect((await finish(r, proposal)).body.message).toMatch(/synced/);
  expect(r.session.state).toBe(synced);
  expect(Object.keys(synced.collections.news.entries)).toHaveLength(0);
});

it('keeps an uncertain change under its retry key even if rolling it back throws', async () => {
  const r = await rig();
  r.settings.developerMode = true;
  r.author.answer = (q) => q.choices[1];
  const edit = {
    revision: r.session.revision,
    key: 'disk-error',
    changes: [{ operation: 'site.update', input: { headCode: '<meta name="trial" content="1">' } }]
  };
  r.session.completeRun = async () => {
    throw new Error('Could not finish.');
  };
  const abort = r.session.abortRun.bind(r.session);
  r.session.abortRun = async () => {
    await abort();
    throw new Error('Could not verify rollback.');
  };
  const reply = await r.call('studio_edit', edit);
  expect(reply).toMatchObject({ isError: true, body: { changed: 'unknown' } });
  expect((await r.call('studio_edit', edit)).body).toMatchObject({ changed: 'unknown', repeated: true });
  expect(r.asked).toHaveLength(1);
});

it('keeps a noisy launch check readable, including failed measurements and how to get each full report', async () => {
  const r = await rig();
  const run = r.studio.runHost;
  const failed = r.session.state.site.homePageId;
  r.studio.runHost = (...args) => ({
    ...run(...args),
    inspectLayout: async (pageId, width) => {
      if (pageId === failed && width === 390) return { error: 'The page did not load.' };
      return {
        documentWidth: width,
        issueCount: 50,
        issues: Array.from({ length: 50 }, (_, n) => ({ kind: 'contrast', message: 'Finding ' + n + 'x'.repeat(205) })),
        runtimeErrorCount: 1,
        runtimeErrors: ['Offline']
      };
    }
  });
  const checked = await r.call('studio_read', { operation: 'check_launch' });
  const layout = checked.body.layout as Array<Record<string, unknown>>;
  expect(layout).toHaveLength(6);
  expect(checked.body).toMatchObject({ revision: r.session.revision, published: false, pages: { published: 3 } });
  expect(JSON.stringify(checked.body.notChecked)).toContain(failed);
  expect(JSON.stringify(checked.body).length).toBeLessThan(24_000);
  for (const view of layout) {
    if (view.pageId === failed && view.viewport === 'phone') expect(view.error).toBeDefined();
    else expect(view.report).toMatchObject({ issueCount: 50, runtimeErrorCount: 1, detail: expect.stringContaining('inspect_layout') });
  }
  expect(r.requests).toEqual([]);
});

it('returns the final revision after an import finishes its image copies', async () => {
  const r = await rig({ answers: { 'project:importAssets': async () => ({ ok: true, assetIds: ['courtyard'] }) } });
  const initial = r.session.revision;
  r.studio.copiesMade = vi.fn(async () => {
    expect(r.requests.at(-1)?.channel).toBe('project:importAssets');
    await lock(r);
  });
  r.author.answer = () => 'Import files';
  const imported = await r.call('studio_act', { operation: 'import_files', input: { paths: [join(r.session.dir, 'courtyard.png')] } });
  expect(r.studio.copiesMade).toHaveBeenCalledOnce();
  expect(r.session.revision).toBeGreaterThan(initial);
  expect(imported.body).toMatchObject({ status: 'done', revision: r.session.revision, assetIds: ['courtyard'] });
});

it('starts the launch check after pending image copies and stops if the author changes the project during a check', async () => {
  const r = await rig();
  const initial = r.session.revision;
  r.studio.copiesMade = vi.fn(async () => lock(r));
  const check = () => r.call('studio_read', { operation: 'check_launch' });
  const valid = await check();
  expect(r.studio.copiesMade).toHaveBeenCalledOnce();
  expect(r.session.revision).toBeGreaterThan(initial);
  expect(valid.body).toMatchObject({ revision: r.session.revision, published: false });
  expect(valid.body).not.toHaveProperty('stale');
  const revision = r.session.revision;
  r.studio.copiesMade = async () => {};
  r.studio.compile = async () => {
    await lock(r, false);
    return [];
  };
  const stale = await check();
  expect(stale).toMatchObject({
    isError: true,
    body: { published: false, revision, currentRevision: r.session.revision, message: expect.stringMatching(/check_launch/) }
  });
  expect(stale.body).not.toHaveProperty('layout');
  expect(r.requests).toEqual([]);
});

it.each(['export_website', 'export_project'])('stops the pending %s through cancel_job', async (operation) => {
  const r = await rig({ patience: 25 });
  let delivered: AbortSignal | undefined;
  let resolve!: (value: unknown) => void;
  const wait = (signal: AbortSignal) => {
    delivered = signal;
    return new Promise((done) => {
      resolve = done;
    });
  };
  r.studio.files.exportWebsite = (_path, _format, signal) => wait(signal);
  r.studio.files.exportProject = (_path, _format, _options, signal) => wait(signal);
  const input = { path: join(r.session.dir, '..', 'agent.zip'), format: 'zip' };
  const { body } = await r.call('studio_act', { operation, input });
  expect(body.status).toBe('running');
  const job = { job: body.job };
  const canceled = await r.call('studio_act', { operation: 'cancel_job', input: job });
  resolve({ ok: false, cancelled: true, message: 'Export canceled.' });
  expect(canceled.isError).toBeUndefined();
  expect(delivered?.aborted).toBe(true);
  await vi.waitFor(async () =>
    expect((await r.call('studio_read', { operation: 'check_job', input: job })).body).toMatchObject({ status: 'refused', cancelled: true })
  );
});
