/**
 * The agent gateway (src/main/agent-gateway): what a connected agent's calls do to a real project session. The trials
 * are the ones its design was held to: the simplest edit, a preview the user decides on, shared content, somebody
 * editing the same thing meanwhile, and what isn't offered.
 */
import { afterEach, describe, expect, it } from 'vitest';
import type { InstanceNode, ProjectState } from '@shared/types';
import { closeRigs, findNode, rig, type Rig } from './helpers/agent-gateway';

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

describe('the first encounter', () => {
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

    const done = await r.call('studio_finish', { proposal: body.proposal, action: 'apply' });
    expect(done.body).toMatchObject({ status: 'applied', undo: { steps: 1 } });
    expect(JSON.stringify(placed(r.session.state, home.id, 'foundation.features.grid'))).toContain('phone');
    await r.session.undo();
    expect(r.session.state.pages).toEqual(JSON.parse(saved));
    expect((await r.call('studio_finish', { proposal: body.proposal, action: 'apply' })).isError).toBe(true);
  });

  it('says a page looks identical when the proposal leaves it alone', async () => {
    const r = await rig();
    const { body } = await r.call('studio_edit', {
      changes: [{ operation: 'site.update', input: { patch: { name: 'Coastline' } } }],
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
      proposal
    });
    expect(failed).toMatchObject({ isError: true, body: { failedStep: 2 } });
    const still = await r.call('studio_read', { operation: 'read_page', input: { pageId: hero(r).home.id }, proposal });
    expect(JSON.stringify(still.body)).toContain('Draft one');
    expect(JSON.stringify(still.body)).not.toContain('Half added');
    expect((await r.call('studio_edit', { changes: [setHeading(r, 'Draft two')], proposal })).body).toMatchObject({
      status: 'proposed',
      proposal
    });
    const read = await r.call('studio_read', { operation: 'read_page', input: { pageId: hero(r).home.id }, proposal });
    expect(JSON.stringify(read.body)).toContain('Draft two');
    expect(heading(r)).not.toContain('Draft');
    expect((await r.call('studio_finish', { proposal, action: 'discard' })).body.status).toBe('discarded');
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

describe('somebody else edits meanwhile', () => {
  const byHand = async (r: Rig, operations: unknown[]) => {
    const done = await r.session.apply({ operations } as never, { label: 'By hand', source: 'user' });
    expect(done.error?.message).toBeUndefined();
  };
  const handHeading = (r: Rig, value: string) => {
    const { home, node } = hero(r);
    return byHand(r, [{ type: 'instance.setProp', owner: { kind: 'page', id: home.id }, nodeId: node.id, prop: 'heading', value }]);
  };

  it('keeps the newer work and names the element both changed', async () => {
    const r = await rig();
    const { body } = await r.call('studio_edit', { changes: [setHeading(r, 'The agent’s')], mode: 'preview' });
    await handHeading(r, 'The author’s');
    const done = await r.call('studio_finish', { proposal: body.proposal, action: 'apply' });
    expect(done).toMatchObject({ isError: true, body: { status: 'conflict', changed: false, conflicts: [{ nodeId: hero(r).node.id }] } });
    expect(heading(r)).toBe('The author’s');
  });

  it('keeps both when they changed different things', async () => {
    const r = await rig();
    const { change } = stack(r);
    const { body } = await r.call('studio_edit', { changes: [change], mode: 'preview' });
    await handHeading(r, 'The author’s');
    const done = await r.call('studio_finish', { proposal: body.proposal, action: 'apply' });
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
    expect((await r.call('studio_finish', { proposal: body.proposal, action: 'apply' })).isError).toBe(true);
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
  it('creates a collection and an entry as the editor does, and offers no preview of them', async () => {
    const r = await rig();
    const input = { collectionId: 'posts', name: 'Posts', kind: 'editorial' };
    const preview = await r.call('studio_edit', { changes: [{ operation: 'collection.create', input }], mode: 'preview' });
    expect(preview.body.message).toMatch(/can’t be previewed/);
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
  const binding = { ok: true, binding: { id: 'b1', provider: 'netlify', siteName: 'coast-site', mode: 'static' } };

  it('publishes only what was checked, once the user has said so', async () => {
    const published: unknown[] = [];
    const r = await rig({
      answers: {
        'project:hostingBinding': () => binding,
        'project:hostingPublish': (q: unknown) => (published.push(q), { ok: true, url: 'https://coast.example' })
      }
    });
    const args = { operation: 'publish_website', input: { mode: 'static', checked: 0 } };
    const asked = await r.call('studio_act', args);
    expect(asked.body).toMatchObject({
      status: 'needs_decision',
      changed: false,
      decision: { question: expect.stringMatching(/coast-site at netlify/), choices: ['Publish', 'Cancel'] }
    });
    expect(published).toEqual([]);
    const id = (asked.body.decision as { id: string }).id;
    expect((await r.call('studio_act', { ...args, answers: { [id]: 'Cancel' } })).body.message).toMatch(/not to go ahead/);
    expect(published).toEqual([]);
    // Agreeing to one revision is no agreement to another.
    expect((await r.call('studio_act', { ...args, input: { mode: 'static', checked: 1 }, answers: { [id]: 'Publish' } })).body.status).toBe(
      'needs_decision'
    );
    expect((await r.call('studio_act', { ...args, answers: { [id]: 'Publish' } })).body).toMatchObject({
      status: 'done',
      url: 'https://coast.example'
    });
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
    expect((await r.call('studio_act', { operation: 'open_project', input: { path: '/x' } })).body.status).toBe('needs_decision');
    expect(r.requests.map((q) => q.channel)).toEqual(['projects:open']);
  });

  it('checks for launch without publishing anything', async () => {
    const r = await rig();
    const { body } = await r.call('studio_read', { operation: 'check_launch' });
    expect(body).toMatchObject({ published: false, revision: r.session.revision, pages: { published: 3 } });
    expect(JSON.stringify(body.notChecked)).toMatch(/live website/);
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
    expect((await ask()).body.status).toBe('running');
    finish({ ok: true, id: 'v1' });
    await expect.poll(async () => (await ask()).body).toMatchObject({ status: 'done', id: 'v1' });
  });
});
