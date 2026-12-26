/**
 * What a connected agent can't do (src/main/agent-gateway), whenever it asks: the author's locks, modes, password and
 * private files hold as the project stands when a change lands, an answer allows one call, and a call no longer wanted,
 * or sent for another project, does nothing.
 */
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { definitionHash } from '@shared/definition-hash';
import { applyOperations } from '@pipeline/apply';
import { createStarterState } from '@catalogue/starters';
import type { InstanceNode, ProjectState } from '@shared/types';
import { closeRigs, findNode, rig, type Rig } from './helpers/agent-gateway';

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
const propose = async (r: Rig, change: unknown) => {
  const { body } = await r.call('studio_edit', { changes: [change], mode: 'preview' });
  expect(body.status, JSON.stringify(body)).toBe('proposed');
  return body.proposal as string;
};
const finish = (r: Rig, proposal: string) => r.call('studio_finish', { proposal, action: 'apply' });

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
    expect((await r.call('studio_edit', { changes: [styled(r)], proposal: words })).body.status).toBe('proposed');
    await r.session.setEditingMode('content');
    expect((await finish(r, words)).body.message).toMatch(/Content mode/);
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
    expect((await finish(r, proposal)).body.message).toMatch(/Content mode/);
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
      ['page.update', { pageId: hero(r).home.id, translationUpToDate: true }]
    ] as const) {
      const [field] = Object.keys(input).filter((k) => k !== 'pageId');
      const done = await r.call('studio_edit', { changes: [{ operation, input }] });
      expect(done, operation).toMatchObject({ isError: true, body: { message: expect.stringContaining(`does not take ${field}`) } });
      expect(JSON.stringify(r.gateway.catalogue.describe(operation)), operation).not.toContain(`"${field}":{`);
    }
    expect(r.session.state.site.password).toBeUndefined();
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

it('calls off a publish with the call, for as long as the host allows', async () => {
  const canceled: string[] = [];
  let sent: { id: string } | undefined;
  let end!: (v: unknown) => void;
  const r = await rig({
    answers: {
      'project:hostingBinding': () => ({ ok: true, binding: { id: 'b1', provider: 'netlify', siteName: 'coast', mode: 'static' } }),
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
    const connect = { ...(await asked(r)), key: 'k' };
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
  r.studio.runHost = ((run) => (session) => ({
    ...run(session),
    inspectLayout: async (_p: string, w: number) => (at.push(w), { issues: [] })
  }))(r.studio.runHost) as typeof r.studio.runHost;
  const { body } = await r.call('studio_look', { pageId: hero(r).home.id, widths: [700, 320] });
  expect(at).toEqual([700, 320]);
  expect((body.views as Array<{ measured: { width: number } }>).map((v) => v.measured.width)).toEqual([700, 320]);
});
