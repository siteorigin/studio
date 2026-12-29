/** The author is the only one who can approve changes that need a decision.
 * Every refusal below must leave the saved project in its original state. */
import { afterEach, expect, it, vi } from 'vitest';
import { closeRigs, rig, type Rig } from './helpers/agent-gateway';

afterEach(async () => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  await closeRigs();
});

const home = (r: Rig) => r.session.state.pages[r.session.state.site.homePageId];
const head = { operation: 'site.update', input: { headCode: '<meta name="trial" content="studio">' } };
const setTitle = (r: Rig, title: string) => ({ operation: 'page.update', input: { pageId: home(r).id, title } });
const act = (r: Rig, operation: string, input: unknown) => r.call('studio_act', { operation, input });
const tick = () => new Promise<void>((resolve) => setImmediate(resolve));

it.each(['decline', 'developer off', 'turned off at start', 'page limit'] as const)('holds a head code change on %s', async (reason) => {
  const r = await rig();
  r.settings.developerMode = reason !== 'developer off';
  r.author.answer = (q) => q.choices[reason === 'decline' ? 0 : 1];
  if (reason === 'turned off at start') {
    const begin = r.session.beginRun.bind(r.session);
    vi.spyOn(r.session, 'beginRun').mockImplementation((...args) => {
      r.settings.developerMode = false;
      return begin(...args);
    });
  }
  const before = structuredClone(r.session.state);
  const change = await r.call('studio_edit', { changes: [head], ...(reason === 'page limit' ? { onlyPages: [home(r).id] } : {}) });
  expect(change.isError, JSON.stringify(change.body)).toBe(true);
  expect(r.session.state).toEqual(before);
  expect(r.session.historyInfo().canUndo).toBe(false);
  if (reason === 'developer off') expect(r.asked).toHaveLength(0);
  if (reason === 'page limit') expect(change.body.message).toContain('onlyPages');
  if (reason === 'decline') expect(r.asked.at(-1)?.choices[0]).toBe('Keep it as it is');
});

it('asks separately about head code and a new search service in the same batch and rolls both back', async () => {
  const r = await rig();
  r.settings.developerMode = true;
  r.author.answer = (q) => q.choices[r.asked.length === 1 ? 1 : 0];
  const before = structuredClone(r.session.state);
  const search = { provider: 'searchsocket', endpoint: 'https://search.example.org/query' };
  const change = await r.call('studio_edit', { changes: [head, { operation: 'update_site_seo', input: { search } }] });
  expect(r.asked).toHaveLength(2);
  expect(r.asked[0].question).not.toBe(r.asked[1].question);
  expect(change.isError, JSON.stringify(change.body)).toBe(true);
  expect(r.session.state).toEqual(before);
  expect(r.session.historyInfo().canUndo).toBe(false);
});

it('refuses removal of a shared header root and the fields reserved for the author', async () => {
  const r = await rig();
  const before = structuredClone(r.session.state);
  const owner = { kind: 'shell', id: 'header' };
  const nodeId = before.site.shell.header!.rootIds[0];
  const result = await r.call('studio_edit', { changes: [{ operation: 'node.remove', input: { owner, nodeId } }] });
  expect(result.isError, JSON.stringify(result.body)).toBe(true);
  for (const [operation, input] of [
    ['asset.remove', { assetId: 'as_x', fontUses: 'replace' }],
    ['asset.update', { assetId: 'as_x', altSuggestionUnchecked: false }],
    [
      'instance.swapComponent',
      { owner: { kind: 'page', id: home(r).id }, nodeId: home(r).rootIds[0], definitionId: 'contact.details', allowDrops: true }
    ]
  ] as const) {
    const reply = await r.call('studio_edit', { changes: [{ operation, input }] });
    expect(reply.isError).toBe(true);
    expect(JSON.stringify(reply.body)).toMatch(/does not take/);
  }
  expect(r.asked).toHaveLength(0);
  expect(r.session.state).toEqual(before);
});

it('keeps the first twelve proposals open, then admits another when one is discarded', async () => {
  const r = await rig();
  const draft = (i: number) => r.call('studio_edit', { mode: 'preview', changes: [setTitle(r, 'Morning ' + i)] });
  const ids = new Set<string>();
  let first;
  for (let i = 1; i <= 12; i++) {
    const { body } = await draft(i);
    expect(body.status).toBe('proposed');
    ids.add(String(body.proposal));
    first ??= body;
  }
  expect(ids.size).toBe(12);
  const blocked = await draft(13);
  expect(blocked.isError, JSON.stringify(blocked.body)).toBe(true);
  expect(blocked.body.message).toMatch(/proposal/i);
  const dropped = await r.call('studio_finish', { proposal: first!.proposal, proposalVersion: first!.proposalVersion, action: 'discard' });
  expect(dropped.isError).toBeFalsy();
  expect((await draft(13)).body.status).toBe('proposed');
  expect(r.session.historyInfo().canUndo).toBe(false);
});

it('does not save a canceled change while it waits for the project write queue', async () => {
  const r = await rig();
  const before = structuredClone(r.session.state);
  const land = vi.spyOn(r.session, 'landProposal');
  const stop = new AbortController();
  let release!: () => void;
  const lock = r.session.exclusive(() => new Promise<void>((ready) => (release = ready)));
  const edit = r.call('studio_edit', { changes: [setTitle(r, 'Unsaved')] }, stop.signal);
  try {
    await vi.waitFor(() => expect(land).toHaveBeenCalledOnce(), { timeout: 5000 });
    stop.abort();
  } finally {
    release();
    await lock;
  }
  const reply = await edit;
  expect(reply.isError, JSON.stringify(reply.body)).toBe(true);
  expect(r.session.state).toEqual(before);
  expect(r.session.historyInfo().canUndo).toBe(false);
});

it('starts the next action only after the previous one ends', async () => {
  let release!: () => void;
  const held = new Promise<void>((ready) => (release = ready));
  const r = await rig({
    answers: {
      'project:saveVersion': async () => {
        await held;
        return { ok: true };
      }
    }
  });
  const first = act(r, 'save_version', { name: 'Morning' });
  await vi.waitFor(() => expect(r.requests).toHaveLength(1));
  const second = act(r, 'save_version', { name: 'Evening' });
  await tick();
  const before = r.requests.length;
  release();
  const results = await Promise.all([first, second]);
  expect(before).toBe(1);
  expect(results.map((x) => x.body.status)).toEqual(['done', 'done']);
  expect(r.requests.map((x) => x.args[0])).toEqual(['Morning', 'Evening']);
});

it('tells the client a decision is pending without spending the full wait budget', async () => {
  const r = await rig({ patience: 40_000, answers: { 'project:deleteVersion': () => ({ ok: true }) } });
  const { id } = await r.session.saveVersion('Before the move');
  let decline!: (v: null) => void;
  r.author.answer = () => new Promise((resolve) => (decline = resolve));
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  const asked = act(r, 'delete_version', { id });
  let pending = false;
  void asked.then(({ body }) => {
    pending = body.waitingFor === 'the user';
  });
  await vi.advanceTimersByTimeAsync(2000);
  decline(null);
  const wasWaiting = pending;
  const reply = await asked;
  vi.useRealTimers();
  expect(wasWaiting).toBe(true);
  expect(reply.body).toMatchObject({ status: 'running', waitingFor: 'the user' });
  const done = await r.call('studio_read', { operation: 'check_job', input: { job: reply.body.job } });
  expect(done.isError).toBe(true);
  expect(r.requests).toEqual([]);
});

it('checks a change that would remove an image without asking the author or writing it', async () => {
  const r = await rig();
  const asset = {
    id: 'a_highlands',
    name: 'Footpath',
    file: 'static/assets/path-highlands.png',
    mime: 'image/png',
    bytes: 1000,
    width: 1200,
    height: 800,
    hash: 'a_highlands',
    kind: 'image' as const,
    createdAt: '2026-01-01T00:00:00Z'
  };
  const node = Object.values(home(r).nodes).find((n) => 'definitionId' in n && n.definitionId === 'foundation.hero.split')!;
  const target = { owner: { kind: 'page' as const, id: home(r).id }, nodeId: node.id, prop: 'image' };
  const placed = await r.session.apply(
    {
      operations: [
        { type: 'asset.add', asset },
        { type: 'instance.setProp', ...target, value: { assetId: asset.id, alt: 'Footpath' } }
      ]
    },
    { source: 'user', label: 'Set the cover photo' }
  );
  expect(placed.ok, placed.error?.message).toBe(true);
  const before = structuredClone(r.session.state);
  const result = await r.call('studio_edit', {
    mode: 'check',
    changes: [
      { operation: 'instance.setProp', input: { ...target, value: { assetId: null, alt: '' } } },
      { operation: 'asset.remove', input: { assetId: asset.id } }
    ]
  });
  expect(result.isError, JSON.stringify(result.body)).toBe(true);
  expect(r.asked).toEqual([]);
  expect(r.session.state).toEqual(before);
});

const target = { provider: 'netlify', accountId: 'a_coast', kind: 'site', siteId: 'h_coast', siteName: 'Coast', mode: 'static' };
const listed = {
  ok: true,
  connectionId: 'hc_' + '1'.repeat(24),
  accounts: [{ id: target.accountId, name: 'Coast Group' }],
  sites: [{ id: target.siteId, name: target.siteName, accountId: target.accountId, kind: 'site', url: 'https://coast.example' }]
};

it.each([
  ['dismiss_conflict', { path: 'siteorigin/site.json', choice: 'restore' }, 'project:resolveConflict'],
  ['create_hosting_site', { provider: 'netlify', accountId: 'a_coast', name: 'Coast' }, 'project:hostingCreateSite'],
  ['choose_publishing_target', target, 'project:hostingSetBinding'],
  ['roll_back_publish', { bindingId: 'b_coast', deployId: 'd_last', expectedLive: 'd_now' }, 'project:hostingRollback'],
  ['add_domain', { bindingId: 'b_coast', name: 'coast.example' }, 'project:hostingAddDomain']
] as const)('calls %s only after a positive choice in Studio', async (operation, input, channel) => {
  const change = vi.fn(() => ({ ok: true }));
  const r = await rig({
    answers: {
      'project:hostingListSites': () => listed,
      'project:hostingDeployments': () => ({ ok: true, deployments: [{ deployId: 'd_last' }] }),
      [channel]: change
    }
  });
  const ask = () => act(r, operation, input);
  expect((await ask()).isError).toBe(true);
  expect(r.asked).toHaveLength(1);
  expect(change).not.toHaveBeenCalled();
  r.author.answer = () => 'Cancel';
  expect((await ask()).isError).toBe(true);
  expect(change).not.toHaveBeenCalled();
  r.author.answer = (q) => q.choices[0];
  const result = await ask();
  expect(r.asked).toHaveLength(3);
  expect(result.body.status, JSON.stringify(result.body)).toBe('done');
  expect(change).toHaveBeenCalledOnce();
});

it('shows the name, site ID and account the host gave, and fixes the connection when binding the target', async () => {
  const choose = vi.fn((_: unknown) => ({ ok: true }));
  const r = await rig({
    answers: {
      'project:hostingListSites': () => listed,
      'project:hostingSetBinding': choose
    }
  });
  r.author.answer = (q) => q.choices[0];
  for (const different of [{ accountId: 'wrong' }, { siteId: 'not-listed' }, { kind: 'worker' }, { siteName: 'Unrelated' }]) {
    const invalid = await act(r, 'choose_publishing_target', { ...target, ...different });
    expect(invalid.isError, JSON.stringify(different)).toBe(true);
    expect(r.asked).toHaveLength(0);
    expect(choose).not.toHaveBeenCalled();
  }
  const ok = await act(r, 'choose_publishing_target', target);
  expect(ok.body.status).toBe('done');
  expect(choose.mock.calls[0][0]).toEqual({ ...target, accountName: 'Coast Group', connectionId: listed.connectionId });
  expect(r.asked[0].question).toContain('Coast');
  for (const value of ['Coast Group', 'a_coast', 'h_coast', 'https://coast.example']) expect(r.asked[0].detail).toContain(value);
});

it('shows the actual account and host ID again even if a stored display name is obsolete', async () => {
  const r = await rig({
    answers: {
      'project:hostingBinding': () => ({
        ok: true,
        binding: { ...target, id: 'b_coast', connectionId: listed.connectionId, siteName: 'Old name' }
      }),
      'project:hostingListSites': () => listed
    }
  });
  const reply = await act(r, 'publish_website', { mode: 'static', checked: r.session.revision });
  expect(reply.isError).toBe(true);
  expect(r.asked).toHaveLength(1);
  expect(r.asked[0].question).toContain('Coast');
  expect(r.asked[0].question).not.toContain('Old name');
  for (const value of ['a_coast', 'h_coast', 'https://coast.example']) expect(r.asked[0].detail).toContain(value);
  expect(r.requests.map((r) => r.channel)).not.toContain('project:hostingPublish');
});

it.each([
  ['remove', 'every placement'],
  ['convert', 'code component'],
  ['keep', 'outside Studio'],
  ['restore', 'Studio’s copy']
])('explains the consequence of choosing %s for a conflict', async (choice, consequence) => {
  const r = await rig();
  r.settings.developerMode = true;
  expect((await act(r, 'dismiss_conflict', { path: 'siteorigin/components/photo.json', choice })).isError).toBe(true);
  expect(r.asked).toHaveLength(1);
  expect(r.asked[0].question).toContain('siteorigin/components/photo.json');
  expect(r.asked[0].detail).toContain(consequence);
  expect(r.requests).toEqual([]);
});
