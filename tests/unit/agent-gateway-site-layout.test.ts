import { afterEach, expect, it, vi } from 'vitest';
import { readMomentsFrom } from '../../src/shared/generation-day';
import { closeRigs, rig, type Rig } from './helpers/agent-gateway';

afterEach(closeRigs);
const count = { checked: 10, failed: 0, unverified: 0 };
const checks = { contrast: count, overlaps: count, clippedText: count, tapTargets: count };
const clean = { checks, issues: [] };
const ref = { owner: { kind: 'shell', id: 'header' }, nodeId: 'nav', partId: 'link' };
const warning = { kind: 'small-tap-target', ref, text: 'Menu', message: 'Menu is 25 px wide' };
const phone = { issues: [warning], checks: { ...checks, tapTargets: { ...count, failed: 1 } } };
const read = (r: Rig, input: unknown = {}, proposal?: unknown, signal?: AbortSignal) =>
  r.call('studio_read', { operation: 'review_site_layout', input, proposal }, signal);
const preview = async (r: Rig, changes: unknown[] = [{ operation: 'site.update', input: { name: 'Coastline' } }]) => {
  const made = await r.call('studio_edit', { mode: 'preview', changes });
  expect(made.body.status, JSON.stringify(made.body)).toBe('proposed');
  return made.body.proposal;
};

it('checks every published page, archive and article in order once, without rendering drafts or changing the site', async () => {
  const r = await rig();
  const collectionId = 'notes';
  const made = await r.call('studio_edit', {
    changes: [
      { operation: 'collection.create', input: { collectionId, name: 'Notes', kind: 'editorial', pageSize: 1 } },
      ...['first', 'second', 'secret'].map((slug) => ({
        operation: 'entry.create',
        input: { collectionId, entryId: 'en_' + slug, title: slug, slug, draft: slug === 'secret' }
      })),
      { operation: 'page.create', input: { pageId: 'pg_held', route: '/hidden/', title: 'Hold', draft: true } }
    ]
  });
  expect(made.body.status, JSON.stringify(made.body)).toBe('applied');
  const state = r.session.state;
  const mounts = vi.spyOn(r.studio, 'preparePage');
  const release = vi.spyOn(r.studio, 'releasePage');
  const measurements: number[] = [];
  r.studio.inspectPage = async (req) => {
    measurements.push(req.width);
    return clean;
  };
  const first = await read(r);
  expect(first.body).toMatchObject({
    revision: r.session.revision,
    total: 7,
    offset: 0,
    remaining: 1,
    next: { cursor: expect.any(String) },
    batchComplete: true,
    review: false,
    widths: [390, 834, 1280]
  });
  expect(first.body.pages).toHaveLength(6);
  const last = await read(r, first.body.next);
  expect(last.body).toMatchObject({ total: 7, offset: 6, remaining: 0, batchComplete: true, review: false });
  expect(last.body.next).toBeUndefined();
  const pages = (first.body.pages as object[]).concat(last.body.pages as object[]) as { route: string; pageId: string }[];
  expect(pages.map((p) => p.route).sort()).toEqual(
    [
      ...state.site.pageOrder.filter((id) => !state.pages[id].draft).map((id) => state.pages[id].route),
      '/notes/',
      '/notes/first/',
      '/notes/second/',
      '/notes/page/2/'
    ].sort()
  );
  expect(mounts.mock.calls.map((c) => c[1])).toEqual(pages.map((p) => p.pageId));
  expect(measurements).toEqual(Array(7).fill([390, 834, 1280]).flat());
  expect(release).toHaveBeenCalledTimes(7);
  expect(r.session.state).toBe(state);
  expect(r.requests).toEqual([]);
});

it('reports a repeated header issue once with every affected page and exact target', async () => {
  const r = await rig();
  r.studio.inspectPage = async (req) => (req.width === 390 ? phone : clean);
  const { body } = await read(r);
  expect(body).toMatchObject({
    total: 3,
    batchComplete: true,
    review: true,
    examples: [{ kind: warning.kind, target: ref, pages: [1, 2, 3], widths: [390], message: warning.message }]
  });
  expect(body.pages).toMatchObject(Array(3).fill({ findings: 1 }));
  expect(body.next).toBeUndefined();
});

it('keeps different occurrences distinct and sends bounded examples with exact omitted counts', async () => {
  const r = await rig();
  r.studio.inspectPage = async (req) => ({
    checks,
    issues: Array.from({ length: 16 }, (_, i) => ({
      kind: 'text-overflow',
      message: 'wide'.repeat(800) + i,
      ref: { ...ref, owner: { kind: 'page', id: req.pageId }, nodeId: 'ref' + i }
    }))
  });
  const { body } = await read(r);
  expect(body).toMatchObject({ batchComplete: true, review: true, pages: Array(3).fill({ findings: 16 }) });
  expect(body.leftOut).toBeUndefined();
  const examples = body.examples as { pages: number[] }[];
  expect(examples.length).toBeGreaterThan(0);
  expect(examples.length).toBeLessThan(48);
  expect(examples.every((entry) => entry.pages.length === 1)).toBe(true);
  for (const [i, page] of (body.pages as { more?: number }[]).entries()) {
    const shown = examples.filter((entry) => entry.pages.includes(i + 1)).length;
    expect(shown).toBeGreaterThan(0);
    expect(shown + (page.more ?? 0)).toBe(16);
  }
});

it('rejects stale continuations before rendering if a saved revision, proposal, scope or editor opening changed', async () => {
  const r = await rig();
  const mount = vi.spyOn(r.studio, 'preparePage');
  r.studio.inspectPage = async () => clean;
  const one = await preview(r);
  const two = await preview(r);
  const first = await read(r, { limit: 1 }, one);
  const next = first.body.next as Record<string, unknown>;
  expect(next).toMatchObject({ limit: 1, cursor: expect.any(String) });
  expect((await read(r, next, one)).body).toMatchObject({ offset: 1, total: 3 });
  mount.mockClear();
  for (const bad of [
    await read(r, next),
    await read(r, next, two),
    await read(r, { ...next, limit: 2 }, one),
    await read(r, { ...next, cursor: String(next.cursor).replace(/^1\./, '2.') }, one),
    await read(r, { ...next, compare: 'saved' }, one),
    await read(r, { ...next, cursor: '1.invalid' }, one)
  ])
    expect(bad.isError).toBe(true);
  expect(mount).not.toHaveBeenCalled();
  const extended = await r.call('studio_edit', {
    proposal: one,
    proposalVersion: 1,
    changes: [{ operation: 'site.update', input: { name: 'Kit' } }]
  });
  expect(extended.body.proposalVersion).toBe(2);
  expect((await read(r, next, one)).isError).toBe(true);
  const saved = (await read(r, { limit: 1 })).body.next;
  const edit = await r.call('studio_edit', { changes: [{ operation: 'site.update', input: { name: 'Coast A' } }] });
  expect(edit.body.status).toBe('applied');
  expect((await read(r, saved)).isError).toBe(true);
  const newer = (await read(r, { limit: 1 })).body.next;
  r.settings.opening = 'opening-2';
  expect((await read(r, newer)).isError).toBe(true);
});

it('compares only fully measured widths, keeps failures explicit and reports fewer checks even when a warning disappears', async () => {
  const r = await rig();
  const before = r.session.state;
  const [first, second, third] = before.site.pageOrder;
  const proposal = await preview(r);
  r.studio.inspectPage = async ({ pageId, width }, _signal, target) => {
    if (width !== 390) return clean;
    if (target.state() === before) return phone;
    if (pageId === first) return { checks: { ...checks, tapTargets: { ...count, checked: 9 } }, issues: [] };
    if (pageId === second) throw new Error('Phone view unavailable');
    if (pageId === third) return { ...phone, issues: [{ ...warning, message: 'Menu is 30 px wide' }] };
    return clean;
  };
  const { body } = await read(r, { compare: 'saved' }, proposal);
  expect(body).toMatchObject({
    proposal,
    proposalVersion: 1,
    comparedWithRevision: r.session.revision,
    review: true,
    batchComplete: false,
    pages: [
      { pageId: first, removed: 1, fewerChecks: [{ width: 390, checks: ['tapTargets'] }] },
      { pageId: second, removed: 0, gaps: [{ width: 390 }] },
      { pageId: third, changed: 1 }
    ]
  });
  expect(body.examples).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ op: 'removed', pages: [1], kind: warning.kind }),
      expect.objectContaining({ op: 'changed', pages: [3], kind: warning.kind, message: 'Menu is 30 px wide', before: warning.message })
    ])
  );
  expect(r.session.state).toBe(before);
});

it('shows changes to the set of published routes, keeps an identity through a move and never compares a replacement at the same address', async () => {
  const r = await rig();
  r.studio.inspectPage = async () => clean;
  const created = await r.call('studio_edit', {
    changes: [{ operation: 'page.create', input: { pageId: 'pg_prior', title: 'Before', route: '/first/' } }]
  });
  expect(created.body.status).toBe('applied');
  const moved = r.session.state.site.pageOrder[1];
  const from = r.session.state.pages[moved].route;
  const proposal = await preview(r, [
    { operation: 'page.update', input: { pageId: moved, route: '/moved/' } },
    { operation: 'page.update', input: { pageId: 'pg_prior', draft: true } },
    { operation: 'page.create', input: { pageId: 'pg_next', title: 'New page', route: from } }
  ]);
  const mount = vi.spyOn(r.studio, 'preparePage');
  const { body } = await read(r, { compare: 'saved' }, proposal);
  expect(body).toMatchObject({ batchComplete: true, total: 5, review: true });
  expect(body.pages).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ pageId: moved, route: '/moved/', was: from }),
      expect.objectContaining({ pageId: 'pg_prior', publication: 'left' }),
      expect.objectContaining({ pageId: 'pg_next', publication: 'entered', route: from, findings: 0 })
    ])
  );
  expect(mount.mock.calls.filter((c) => c[1] === 'pg_prior')).toHaveLength(0);
  expect(mount.mock.calls.filter((c) => c[1] === 'pg_next')).toHaveLength(1);
  expect(mount.mock.calls.filter((c) => c[1] === moved)).toHaveLength(2);
});

it('holds back unreported contrast, script failures and omitted issues and retains the other page results', async () => {
  const r = await rig();
  const [first, second] = r.session.state.site.pageOrder;
  r.studio.inspectPage = async ({ width, pageId }) => {
    if (width !== 390) return clean;
    if (pageId === first) return { checks: { ...checks, contrast: { ...count, unverified: 2 } }, issues: [] };
    if (pageId === second) return { ...clean, runtimeErrorCount: 1 };
    return { ...clean, issueCount: 100 };
  };
  const { body } = await read(r);
  expect(body).toMatchObject({
    batchComplete: false,
    review: true,
    pages: [
      { gaps: [{ width: 390, unlistedContrast: 2 }] },
      { gaps: [{ width: 390, runtimeErrors: 1 }] },
      { gaps: [{ width: 390, omittedIssues: 100 }] }
    ]
  });
  expect(body.examples).toEqual([]);
});

it('never starts for an invalid request and stops at the current page on cancellation', async () => {
  const r = await rig();
  const mount = vi.spyOn(r.studio, 'preparePage');
  const release = vi.spyOn(r.studio, 'releasePage');
  for (const args of [
    { limit: 0 },
    { limit: 7 },
    { compare: 'saved' },
    { scheme: 'dark' },
    { offset: 2 },
    { unpublished: true },
    { cursor: '4.foo' }
  ])
    expect((await read(r, args)).isError).toBe(true);
  expect(mount).not.toHaveBeenCalled();
  const stop = new AbortController();
  r.studio.inspectPage = async () => {
    stop.abort();
    return clean;
  };
  const result = await read(r, {}, undefined, stop.signal);
  expect(result.isError).toBe(true);
  expect(mount).toHaveBeenCalledTimes(1);
  await vi.waitFor(() => expect(release).toHaveBeenCalledTimes(1));
});
it('keeps the continuation and incomplete phone evidence when several comparisons return long diagnostics', async () => {
  const r = await rig();
  const proposal = await preview(r);
  r.studio.inspectPage = async () => ({ error: 'Measurement aborted. ' + 'profile '.repeat(5000) });
  const { body } = await read(r, { limit: 2, compare: 'saved' }, proposal);
  expect(body.leftOut).toBeUndefined();
  expect(body).toMatchObject({ batchComplete: false, review: true, remaining: 1, next: { limit: 2, compare: 'saved' } });
  const page = (body.pages as object[])[0];
  expect(page).toMatchObject({
    gaps: expect.arrayContaining([
      {
        width: 390,
        before: { error: expect.stringContaining('Measurement aborted') },
        after: { error: expect.stringContaining('Measurement aborted') }
      }
    ])
  });
  expect(JSON.stringify(body).length).toBeLessThan(4000);
});

it('shows the width that really changed when the same warning was present at all sizes', async () => {
  const r = await rig();
  const before = r.session.state;
  const proposal = await preview(r);
  r.studio.inspectPage = async ({ width }, _s, target) => ({
    checks,
    issues: [{ kind: 'text-overflow', ref, message: width === 1280 && target.state() !== before ? '15 px outside' : '10 px outside' }]
  });
  const { body } = await read(r, { compare: 'saved' }, proposal);
  expect(body.examples).toMatchObject([{ op: 'changed', pages: [1, 2, 3], at: 1280, message: '15 px outside', before: '10 px outside' }]);
});

it('restarts when a scheduled entry joins the published site without a project edit', async () => {
  const r = await rig();
  let now = Date.parse('2034-12-18T10:00:00Z');
  const due = now + 20_000;
  readMomentsFrom(() => now);
  try {
    const created = await r.call('studio_edit', {
      changes: [
        { operation: 'collection.create', input: { collectionId: 'notes', name: 'Notes', kind: 'editorial' } },
        {
          operation: 'entry.create',
          input: {
            collectionId: 'notes',
            entryId: 'en_later',
            title: 'Next term',
            slug: 'upcoming',
            draft: false,
            publishAt: new Date(due).toISOString()
          }
        }
      ]
    });
    expect(created.body.status, JSON.stringify(created.body)).toBe('applied');
    const revision = r.session.revision;
    r.studio.inspectPage = async () => clean;
    const saved = await read(r, { limit: 1 });
    expect(saved.body.next).toBeDefined();
    r.studio.inspectPage = async () => {
      now = due + 1;
      return clean;
    };
    const changed = await read(r, saved.body.next);
    expect(changed.isError).toBe(true);
    expect(changed.body.message).toMatch(/start review_site_layout again/i);
    expect((await read(r, saved.body.next)).isError).toBe(true);
    const all = await read(r);
    expect(all.body.pages).toContainEqual(expect.objectContaining({ pageId: 'en_later' }));
    expect(r.session.revision).toBe(revision);
  } finally {
    readMomentsFrom(null);
  }
});
it('can include full measurements from the same render, including exact proposal changes and all their widths', async () => {
  const r = await rig();
  const base = r.session.state;
  const id = base.site.homePageId;
  const proposal = await preview(r);
  const first = base.site.pageOrder.indexOf(id);
  const calls = vi.fn();
  r.studio.inspectPage = async ({ width, pageId }, _s, target) => {
    calls(width, pageId);
    if (pageId !== id) return clean;
    const prior = target.state() === base;
    const issue = {
      kind: 'text-overflow',
      ref: { ...ref, owner: { kind: 'page', id } },
      message: 'Label extends by ' + (width === 834 && !prior ? 43 : 22) + ' pixels'
    };
    return { ...clean, issues: [issue] };
  };
  for (const compare of [undefined, 'saved']) {
    calls.mockClear();
    const { body } = await read(r, { details: true, compare }, proposal);
    expect(calls).toHaveBeenCalledTimes(compare ? 18 : 9);
    expect(body.examples).toBeUndefined();
    expect(body.batchComplete).toBe(true);
    const page = (body.pages as { details?: object[] }[])[first];
    const single = await r.call('studio_read', { operation: 'check_responsive', proposal, input: { pageId: id, compare } });
    expect(page.details).toHaveLength(1);
    expect(page.details).toEqual(compare ? single.body.changes : single.body.findings);
    expect(page).not.toHaveProperty('nextOffset');
  }
});

it('fits whole rows in a bounded reply, and nextOffset recovers the rest for each affected page', async () => {
  const r = await rig();
  const long = Array.from({ length: 19 }, (_, i) => ({
    kind: 'text-overflow',
    ref: { ...ref, nodeId: 'ref' + i },
    message: 'Long heading ' + i + ' ' + 'a'.repeat(240)
  }));
  r.studio.inspectPage = async ({ width }) => (width === 390 ? { checks, issues: long } : clean);
  const { body } = await read(r, { details: true, limit: 2 });
  expect(body.leftOut).toBeUndefined();
  expect(body.next).toMatchObject({ details: true, limit: 2 });
  expect((await read(r, { ...(body.next as object), details: false })).isError).toBe(true);
  expect((await read(r, body.next)).body).toMatchObject({ remaining: 0, batchComplete: true });
  for (const p of body.pages as { pageId: string; details: object[]; more: number; nextOffset: number }[]) {
    expect(p.details.length).toBeGreaterThan(0);
    expect(p.details.length).toBeLessThan(19);
    expect(p.nextOffset).toBe(p.details.length);
    expect(p.more).toBe(19 - p.details.length);
    const rows = [...p.details];
    let offset: number | undefined = p.nextOffset;
    while (offset !== undefined) {
      const { body } = await r.call('studio_read', { operation: 'check_responsive', input: { pageId: p.pageId, offset } });
      expect(body.offset).toBe(rows.length);
      rows.push(...(body.findings as object[]));
      offset = body.nextOffset as number | undefined;
    }
    expect(rows).toMatchObject(long);
  }
});

it('does not skip a large first finding to show a later one', async () => {
  const r = await rig();
  r.studio.inspectPage = async ({ width }) =>
    width === 390 ? { ...phone, issues: [{ kind: 'text-overflow', message: 'x'.repeat(25_000) }, warning] } : clean;
  const { body } = await read(r, { details: true });
  expect(body.leftOut).toBeUndefined();
  expect(body.pages).toMatchObject(Array(3).fill({ findings: 2, more: 2, nextOffset: 0 }));
});
