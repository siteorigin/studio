import sharp from 'sharp';
import { afterEach, expect, it, vi } from 'vitest';
import { needsPageRaster } from '../../src/main/capture-area';
import { closeRigs, rig } from './helpers/agent-gateway';

afterEach(closeRigs);

it('compares targets and numeric crops on the same page raster up to both capture limits', () => {
  const target = { ctx: 'page', node: 'profile', items: '' };
  const area = { x: 20, y: 10, width: 128, height: 90 };
  for (const region of [{ target }, { area }, { from: 20 }, { height: 120 }]) {
    const request = { ...region, preferPageRaster: true };
    expect(needsPageRaster(request, 1200, 5000)).toBe(true);
    expect(needsPageRaster(request, 1200, 5001)).toBe(false);
    expect(needsPageRaster(request, 240, 16384)).toBe(true);
    expect(needsPageRaster(request, 240, 16385)).toBe(false);
    expect(needsPageRaster({ ...request, view: 'wireframe' }, 1200, 5000)).toBe(false);
    expect(needsPageRaster(region, 1200, 5000)).toBe(false);
  }
  // A whole-page comparison must never silently shrink to the first screen.
  expect(needsPageRaster({ preferPageRaster: true }, 1200, 6000)).toBe(true);
});

async function camera() {
  const r = await rig();
  const home = r.session.state.pages[r.session.state.site.homePageId];
  const nodeId = home.rootIds[0];
  const target = { owner: { kind: 'page' as const, id: home.id }, nodeId };
  const look = (args: Record<string, unknown> = {}) => r.call('studio_look', { widths: [390], measure: false, ...args });
  const propose = async () => {
    const p = await r.call('studio_edit', {
      mode: 'preview',
      changes: [{ operation: 'set_text', input: { target, text: 'Showroom in Bath', field: 'heading' } }]
    });
    expect(p.body.status).toBe('proposed');
    return { proposal: p.body.proposal, compare: true };
  };
  return { r, home, target, look, propose };
}

it.each([true, false])(
  'samples an unchanged detail on the same pixel grid when the proposal crosses the raster limit (growing %s)',
  async (growing) => {
    const { r, look, propose } = await camera();
    const proposal = await propose();
    const area = { x: 5, y: 5, width: 30, height: 30 };
    const captured: boolean[] = [];
    let first: string | undefined;
    r.studio.shoot = async (url, width, _signal, _scheme, frame) => {
      first ??= url;
      const height = (first === url) === growing ? 4900 : 4600;
      const full = needsPageRaster(frame!, width, height);
      captured.push(full);
      // Model two distinct ways Chromium samples the same scaled photo.
      const png = await sharp({
        create: { width: full ? 40 : 30, height: full ? 40 : 30, channels: 3, background: full ? '#cdb7a2' : '#ad9488' }
      })
        .png()
        .toBuffer();
      return { ok: true, height, png, copy: null, ...(full ? {} : { clip: area }) };
    };
    const result = await look({ ...proposal, widths: [1280], area, compare: 'summary' });
    expect(result.body.views).toMatchObject([{ compared: 'identical' }]);
    expect(captured).toEqual(growing ? [false, false] : [true, false, false]);
  }
);

it('holds the preview for the lifetime of the comparison, releasing even after an error', async () => {
  const { r, look, propose } = await camera();
  const proposal = await propose();
  const history: string[] = [];
  r.studio.keepPreview = () => {
    history.push('hold');
    return () => {
      history.push('release');
    };
  };
  const shoot = r.studio.shoot;
  r.studio.shoot = async (...args) => {
    history.push('shoot');
    return shoot(...args);
  };
  await r.call('studio_context', {});
  expect(history).toEqual([]);
  expect((await look(proposal)).isError).toBeFalsy();
  expect(history).toEqual(['hold', 'shoot', 'shoot', 'release']);
  history.length = 0;
  r.studio.shoot = async () => {
    throw new Error('Capture failed');
  };
  expect((await look()).isError).toBe(true);
  expect(history).toEqual(['hold', 'release']);
});

it('waits for a starting preview in the same opening and reports a failed start without mounting', async () => {
  const { r, look } = await camera();
  const mount = vi.spyOn(r.studio, 'preparePage');
  vi.spyOn(r.studio, 'previewUrl').mockReturnValueOnce(null);
  vi.spyOn(r.studio, 'runtime').mockReturnValueOnce({ state: 'starting' });
  const shot = await look();
  expect(shot.images).toHaveLength(1);
  expect(mount).toHaveBeenCalledTimes(1);
  r.studio.previewUrl = () => null;
  r.studio.runtime = () => ({ state: 'error', message: 'Start failed' });
  expect((await look()).body.views).toMatchObject([{ picture: { unavailable: expect.stringContaining('Start failed') } }]);
  expect(mount).toHaveBeenCalledTimes(1);
});

it('checks all three widths on one isolated proposal and reports unavailable widths separately', async () => {
  const { r, home, propose, target: ref } = await camera();
  const before = r.session.state;
  const { proposal } = await propose();
  const mount = vi.spyOn(r.studio, 'preparePage');
  const release = vi.spyOn(r.studio, 'releasePage');
  const inspected: number[] = [];
  r.studio.inspectPage = async (request, _signal, target) => {
    expect(target.state()).not.toBe(before);
    inspected.push(request.width);
    if (request.width === 834) throw new Error('Tablet unavailable');
    return { issues: [{ kind: 'text-overflow', ref, text: 'Example', message: 'Text spills at ' + request.width }] };
  };
  const result = await r.call('studio_read', { operation: 'check_responsive', proposal, input: { pageId: home.route } });
  expect(result.body, JSON.stringify(result.body)).toMatchObject({
    proposal,
    proposalVersion: 1,
    pageId: home.id,
    complete: false,
    widths: [{ width: 390 }, { width: 834, error: 'Tablet unavailable' }, { width: 1280 }],
    findings: [{ kind: 'text-overflow', viewports: ['phone', 'desktop'] }]
  });
  expect(inspected).toEqual([390, 834, 1280]);
  expect(mount).toHaveBeenCalledTimes(1);
  expect(release).toHaveBeenCalledTimes(1);
  expect(r.session.state).toBe(before);
  expect(r.requests).toEqual([]);
});

const count = { checked: 10, failed: 0, unverified: 0 };
const checks = { contrast: count, overlaps: count, clippedText: count, tapTargets: count };

it('compares grouped responsive findings before and after a proposal without saving it', async () => {
  const { r, home, target, propose } = await camera();
  const state = r.session.state;
  const revision = r.session.revision;
  const { proposal } = await propose();
  const visits = vi.spyOn(r.studio, 'preparePage');
  const releases = vi.spyOn(r.studio, 'releasePage');
  const input = { pageId: home.route, compare: 'saved' };
  const read = (props: Record<string, unknown> = {}) => r.call('studio_read', { operation: 'check_responsive', input, ...props });
  expect((await read()).body.message).toContain('proposal');
  expect((await read({ proposal, input: { ...input, compare: 'unknown' } })).isError).toBe(true);
  expect(visits).not.toHaveBeenCalled();
  r.studio.inspectPage = async ({ width }, _, view) => {
    const before = view.state() === state;
    const issues: unknown[] = [{ kind: 'text-overflow', ref: target, message: 'Both' }];
    if (width === 390 || (width === 834 && before))
      issues.push({ kind: 'element-overflow', ref: target, message: before ? '25px' : '8px' });
    if (width === 1280)
      issues.push(
        before ? { kind: 'broken-image', ref: target, message: 'Old image' } : { kind: 'horizontal-overflow', message: 'Page scrolls' }
      );
    return { issues, checks };
  };
  const { body } = await read({ proposal });
  expect(body, JSON.stringify(body)).toMatchObject({
    proposal,
    proposalVersion: 1,
    pageId: home.id,
    comparedWithRevision: revision,
    complete: true,
    review: true,
    added: 1,
    removed: 1,
    changed: 1,
    unchanged: 1,
    total: 3,
    offset: 0,
    widths: [
      { width: 390, compared: true },
      { width: 834, compared: true },
      { width: 1280, compared: true }
    ]
  });
  expect(body.changes).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ op: 'added', kind: 'horizontal-overflow', measures: [{ viewport: 'desktop', message: 'Page scrolls' }] }),
      expect.objectContaining({
        op: 'removed',
        kind: 'broken-image',
        ref: target,
        measures: [{ viewport: 'desktop', message: 'Old image' }]
      }),
      expect.objectContaining({
        op: 'changed',
        kind: 'element-overflow',
        ref: target,
        measures: [{ viewport: 'phone', message: '8px' }],
        before: {
          measures: [
            { viewport: 'phone', message: '25px' },
            { viewport: 'tablet', message: '25px' }
          ]
        }
      })
    ])
  );
  expect(JSON.stringify(body.changes)).not.toContain('Both');
  expect(visits).toHaveBeenCalledTimes(2);
  expect(releases).toHaveBeenCalledTimes(2);
  expect(r.session.state).toBe(state);
  expect(r.requests).toEqual([]);
});

it('reports every repeated contrast failure even when a section names only one part', async () => {
  const { r, home, target, propose } = await camera();
  const { proposal } = await propose();
  const state = r.session.state;
  const issue = { kind: 'low-contrast', ref: target, text: 'Hours', message: 'Faint' };
  r.studio.inspectPage = async ({ width }, _signal, view) => {
    const extra = view.state() !== state && width === 390;
    const issues = extra ? [issue, issue, { ...issue, text: 'Gate times' }] : [issue];
    return { checks: { ...checks, contrast: { ...count, failed: issues.length } }, issues };
  };
  const read = (compare?: 'saved') =>
    r.call('studio_read', { operation: 'check_responsive', proposal, input: { pageId: home.id, compare } });
  const changed = await read('saved');
  expect(changed.body).toMatchObject({
    complete: true,
    review: true,
    added: 1,
    changed: 1,
    unchanged: 0,
    total: 2,
    changes: [
      { op: 'changed', text: 'Hours', measures: [{ viewport: 'phone', count: 2 }, { viewport: 'tablet' }, { viewport: 'desktop' }] },
      { op: 'added', text: 'Gate times', measures: [{ viewport: 'phone' }] }
    ]
  });
  expect((await read()).body).toMatchObject({
    total: 2,
    findings: [{ text: 'Hours', count: 2 }, { text: 'Gate times' }],
    widths: [{ findings: 3 }, { findings: 1 }, { findings: 1 }]
  });
});

it('compares only complete widths and reports the missing evidence on the right side of the comparison', async () => {
  const { r, home, propose } = await camera();
  const state = r.session.state;
  const { proposal } = await propose();
  const warning = { kind: 'text-overflow', message: 'Long heading' };
  r.studio.inspectPage = async ({ width }, _, view) => {
    if (view.state() === state) {
      if (width === 834) return { checks, issues: [], issueCount: 43 };
      return { checks, issues: [warning] };
    }
    if (width === 390) throw new Error('No phone');
    return { checks, issues: width === 834 ? [warning] : [] };
  };
  const input = { pageId: home.id, compare: 'saved' };
  const read = () => r.call('studio_read', { operation: 'check_responsive', proposal, input });
  expect((await read()).body).toMatchObject({
    complete: false,
    review: true,
    added: 0,
    removed: 1,
    changed: 0,
    unchanged: 0,
    total: 1,
    widths: [
      { width: 390, compared: false, after: { error: 'No phone' } },
      { width: 834, compared: false, before: { omittedIssues: 43 } },
      { width: 1280, compared: true }
    ],
    changes: [{ op: 'removed', kind: 'text-overflow', measures: [{ viewport: 'desktop', message: 'Long heading' }] }]
  });
  r.studio.inspectPage = async ({ width }, _, view) => {
    if (view.state() === state) return { checks, issues: [warning] };
    if (width === 390) return { issues: [], checks: { ...checks, contrast: { ...count, unverified: 2 } } };
    if (width === 834) return { issues: [], checks: { ...checks, clippedText: { ...count, incomplete: true } } };
    return { issues: [], checks, runtimeErrorCount: 1 };
  };
  expect((await read()).body).toMatchObject({
    complete: false,
    review: true,
    total: 0,
    changes: [],
    widths: [
      { compared: false, after: { unlistedContrast: 2 } },
      { compared: false, after: { incompleteChecks: ['clippedText'] } },
      { compared: false, after: { runtimeErrors: 1 } }
    ]
  });
});

it('pages changes after comparing every reported finding and keeps repeated contrast counts', async () => {
  const { r, home, propose } = await camera();
  const state = r.session.state;
  const { proposal } = await propose();
  r.studio.inspectPage = async ({ width }, _, view) => {
    if (width !== 390) return { checks, issues: [] };
    const before = view.state() === state;
    const issues = Array.from({ length: before ? 2 : 13 }, (_, i) => ({
      kind: 'contrast-unverified',
      message: 'Check text',
      text: 'Copy ' + i,
      count: i === 0 && !before ? 3 : 1
    }));
    return { checks: { ...checks, contrast: { ...count, unverified: before ? 2 : 15 } }, issues };
  };
  const read = async (offset: number) =>
    (await r.call('studio_read', { operation: 'check_responsive', proposal, input: { pageId: home.id, compare: 'saved', offset } })).body;
  const a = await read(0);
  const b = await read(10);
  expect(a).toMatchObject({ complete: true, review: true, added: 11, removed: 0, unchanged: 1, changed: 1, total: 12, nextOffset: 10 });
  expect(b).toMatchObject({ total: 12, offset: 10 });
  expect(b).not.toHaveProperty('nextOffset');
  const rows = [a, b].flatMap((x) => x.changes as { text: string }[]);
  expect(new Set(rows.map((x) => x.text)).size).toBe(12);
  expect(rows.find((r) => r.text === 'Copy 0')).toMatchObject({ op: 'changed', measures: [{ viewport: 'phone', count: 3 }] });
});

it.each([true, false])('uses the shared light palette for both sides when the proposal adds a second palette (%s)', async (adds) => {
  const { r, home, look } = await camera();
  const change = (mode: string) => [{ operation: 'token.setColorScheme', input: { mode } }];
  if (!adds) expect((await r.call('studio_edit', { changes: change('system') })).body.status).toBe('applied');
  const preview = await r.call('studio_edit', { mode: 'preview', changes: change(adds ? 'system' : 'single') });
  expect(preview.body.status).toBe('proposed');
  const proposal = preview.body.proposal;
  r.studio.previewScheme = () => 'dark';
  const shot = vi.spyOn(r.studio, 'shoot');
  const seen: unknown[] = [];
  r.studio.outline = async (_url, _width, _signal, _input, scheme) => {
    seen.push(scheme);
    return { ok: true, outline: { counts: { headings: 0, controls: 0, links: 0, images: 0, landmarks: 0 }, total: 0, items: [] } };
  };
  const outline = (extra = {}) =>
    r.call('studio_read', {
      proposal,
      operation: 'inspect_outline',
      input: { pageId: home.id, viewport: 390, compare: 'saved', ...extra }
    });
  const dark = await look({ proposal, compare: true, scheme: 'dark' });
  if (adds) {
    expect(dark.body.views).toMatchObject([{ scheme: 'dark' }]);
    expect(shot.mock.calls.map((args) => args[3])).toEqual(['dark', 'dark']);
    shot.mockClear();
  } else {
    expect(dark.isError).toBe(true);
    expect(dark.body.message).toContain('one palette');
  }
  expect((await outline({ scheme: 'dark' })).body.message).toContain('one palette');
  expect(shot).not.toHaveBeenCalled();
  expect(seen).toEqual([]);
  expect((await look({ proposal, compare: true })).body.views).toMatchObject([{ scheme: 'light' }]);
  expect(shot.mock.calls.map((args) => args[3])).toEqual(['light', 'light']);
  expect((await outline()).body).toMatchObject({ scheme: 'light' });
  expect(seen).toEqual(['light', 'light']);
  if (adds) expect((await look({ proposal })).body.views).toMatchObject([{ scheme: 'dark' }]);
});

it('pins the shared palette and calls out a smaller set of checked elements when a finding disappears', async () => {
  const { r, home } = await camera();
  const state = r.session.state;
  const preview = await r.call('studio_edit', {
    mode: 'preview',
    changes: [{ operation: 'token.setColorScheme', input: { mode: 'system' } }]
  });
  expect(preview.body.status).toBe('proposed');
  const read = (extra = {}) =>
    r.call('studio_read', {
      proposal: preview.body.proposal,
      operation: 'check_responsive',
      input: { pageId: home.id, compare: 'saved', ...extra }
    });
  r.studio.previewScheme = () => 'dark';
  const palettes: unknown[] = [];
  r.studio.inspectPage = async ({ width, scheme }, _, view) => {
    palettes.push(scheme);
    if (width !== 390) return { checks, issues: [] };
    if (view.state() === state)
      return {
        checks: { ...checks, tapTargets: { ...count, checked: 11, failed: 1 } },
        issues: [{ kind: 'small-tap-target', text: 'Chat', message: '12 px' }]
      };
    return { checks, issues: [] };
  };
  expect((await read({ scheme: 'dark' })).body.message).toContain('one palette');
  expect(palettes).toEqual([]);
  expect((await read()).body).toMatchObject({
    complete: true,
    scheme: 'light',
    removed: 1,
    added: 0,
    review: true,
    widths: [{ width: 390, compared: true, fewerChecks: { tapTargets: { before: 11, after: 10 } } }, { width: 834 }, { width: 1280 }]
  });
  expect(palettes).toEqual(Array(6).fill('light'));
});

it('refuses to infer a clean comparison from the wrong screen size, a skipped check or missing failure details', async () => {
  const { r, home, propose } = await camera();
  const { proposal } = await propose();
  const state = r.session.state;
  r.studio.inspectPage = async ({ width }, _, view) => {
    if (view.state() === state) return { checks, issues: [] };
    if (width === 390) return { checks, viewportWidth: 1280, issues: [] };
    if (width === 834) return { checks: { ...checks, overlaps: { ...count, skipped: 'Layout unavailable' } }, issues: [] };
    return { checks: { ...checks, contrast: { ...count, failed: 4 } }, issues: [{ kind: 'low-contrast', message: 'Faint', count: 3 }] };
  };
  const read = await r.call('studio_read', { proposal, operation: 'check_responsive', input: { pageId: home.id, compare: 'saved' } });
  expect(read.body).toMatchObject({
    complete: false,
    review: true,
    total: 0,
    widths: [
      { compared: false, after: { error: expect.stringContaining('390') } },
      { compared: false, after: { incompleteChecks: ['overlaps'] } },
      { compared: false, after: { unlistedFailures: 1 } }
    ]
  });
});

it('flags capped reports and runtime errors even outside a comparison', async () => {
  const { r, home, target } = await camera();
  r.studio.inspectPage = async ({ width }) => ({
    checks,
    issues: [],
    ...(width === 390 ? { issueCount: 4 } : width === 834 ? { runtimeErrors: ['Oops'] } : {})
  });
  const { body } = await r.call('studio_read', { operation: 'check_responsive', input: { pageId: home.id } });
  expect(body).toMatchObject({ complete: false, widths: [{ omittedIssues: 4 }, { runtimeErrors: 1 }, { width: 1280 }] });
  const preview = await r.call('studio_edit', {
    mode: 'check',
    changes: [{ operation: 'set_text', input: { target, field: 'heading', text: 'The new showroom' } }],
    render: ['/']
  });
  expect(preview.body).toMatchObject({
    rendered: {
      complete: false,
      review: true,
      pages: [
        {
          incomplete: [
            { width: 390, omittedIssues: 4 },
            { width: 834, runtimeErrors: 1 }
          ]
        }
      ]
    }
  });
  expect(JSON.stringify(preview.body.rendered)).not.toContain('Oops');
});

it('renders a disposable edit and a real preview without saving, and refuses to render and apply in one step', async () => {
  const { r, home, target } = await camera();
  const before = r.session.state;
  const changes = [{ operation: 'set_text', input: { target, text: 'The new showroom', field: 'heading' } }];
  const request = { changes, render: [home.route] };
  const mount = vi.spyOn(r.studio, 'preparePage');
  const release = vi.spyOn(r.studio, 'releasePage');
  r.studio.inspectPage = async (_req, _signal, view) => {
    expect(JSON.stringify(view.state()?.pages[home.id])).toContain('The new showroom');
    return { issues: [], checks };
  };
  for (const mode of ['apply', undefined]) {
    expect((await r.call('studio_edit', { ...request, mode })).isError).toBe(true);
  }
  for (const render of [[], ['/', '/', '/', '/'], ['']]) {
    expect((await r.call('studio_edit', { changes, mode: 'check', render })).isError).toBe(true);
  }
  expect(mount).not.toHaveBeenCalled();
  for (const mode of ['check', 'preview']) {
    const { body } = await r.call('studio_edit', { ...request, mode });
    expect(body).toMatchObject({
      saved: false,
      status: mode === 'check' ? 'checked' : 'proposed',
      rendered: { complete: true, review: false, pages: [{ page: home.route, widths: [390, 834, 1280], findings: 0 }] }
    });
    expect((await r.call('studio_context', {})).body.proposals).toHaveLength(mode === 'check' ? 0 : 1);
    expect(r.session.state).toBe(before);
  }
  expect(mount).toHaveBeenCalledTimes(2);
  expect(release).toHaveBeenCalledTimes(2);
});

it('distinguishes a failed render, incomplete measurements and findings, without giving out temporary element IDs', async () => {
  const { r, target } = await camera();
  const changes = [{ operation: 'set_text', input: { target, text: 'The new showroom', field: 'heading' } }];
  r.studio.inspectPage = async ({ width }) => {
    if (width === 834) throw new Error('No tablet preview');
    return width === 390
      ? { issues: [{ kind: 'text-overflow', ref: target, message: 'Long label' }], checks }
      : { issues: [], checks: { ...checks, contrast: { ...count, incomplete: true, unverified: 3 } } };
  };
  const { body } = await r.call('studio_edit', { mode: 'check', changes, render: ['/', '/unknown-page/'] });
  expect(body).toMatchObject({
    status: 'checked',
    rendered: {
      complete: false,
      review: true,
      pages: [
        {
          page: '/',
          findings: 1,
          examples: [{ kind: 'text-overflow', viewports: ['phone'] }],
          unlistedContrast: 3,
          incomplete: [
            { width: 834, error: 'No tablet preview' },
            { width: 1280, incompleteChecks: ['contrast'] }
          ]
        },
        { page: '/unknown-page/', error: expect.stringContaining('Unknown') }
      ]
    }
  });
  expect(JSON.stringify(body.rendered)).not.toContain(target.nodeId);
});

it('refuses a disposable report if the project changes while a page is rendering', async () => {
  const { r, target, home } = await camera();
  const changes = [{ operation: 'set_text', input: { target, text: 'A new heading', field: 'heading' } }];
  const release = vi.spyOn(r.studio, 'releasePage');
  r.studio.inspectPage = async ({ width }) => {
    if (width === 390)
      await r.session.apply(
        { operations: [{ type: 'page.update', pageId: home.id, title: 'By hand' }] },
        { label: 'By hand', source: 'user', codeAllowed: true }
      );
    return { issues: [], checks };
  };
  const reply = await r.call('studio_edit', { mode: 'check', changes, render: ['/'] });
  expect(reply).toMatchObject({ isError: true, body: { changed: false, message: expect.stringContaining('changed') } });
  expect(release).toHaveBeenCalledOnce();
  expect(r.session.state.pages[home.id].title).toBe('By hand');
  expect((await r.call('studio_context', {})).body.proposals).toEqual([]);
});

it('does not retain a client wording proposal if a manual edit arrives during rendering', async () => {
  const { r, target, home } = await camera();
  const from = 'Book a hillside class';
  const change = await r.call('studio_edit', { changes: [{ operation: 'set_text', input: { target, field: 'heading', text: from } }] });
  expect(change.body.status).toBe('applied');
  const release = vi.spyOn(r.studio, 'releasePage');
  r.studio.inspectPage = async ({ width }) => {
    if (width === 390)
      await r.session.apply(
        { operations: [{ type: 'page.update', pageId: home.id, title: 'By hand' }] },
        { label: 'By hand', source: 'user', codeAllowed: true }
      );
    return { issues: [], checks };
  };
  const changes = [{ operation: 'revise_site_text', input: { items: [{ from, to: 'Join the hillside class' }] } }];
  const reply = await r.call('studio_edit', { mode: 'preview', changes, render: ['/'] });
  expect(reply).toMatchObject({ isError: true, body: { changed: false, message: expect.stringContaining('changed') } });
  expect(release).toHaveBeenCalledOnce();
  expect(r.session.state.pages[home.id].title).toBe('By hand');
  expect((await r.call('studio_context', {})).body.proposals).toEqual([]);
});

it('reports partial checks even if every width loaded without a finding', async () => {
  const { r, home } = await camera();
  r.studio.inspectPage = async ({ width }) => ({
    issues: [],
    checks: width === 390 ? undefined : width === 834 ? { ...checks, overlaps: { ...count, incomplete: true } } : checks
  });
  const reply = await r.call('studio_read', { operation: 'check_responsive', input: { pageId: home.id } });
  expect(reply.body).toMatchObject({
    complete: false,
    findings: [],
    widths: [
      { incompleteChecks: ['contrast', 'overlaps', 'clippedText', 'tapTargets'] },
      { incompleteChecks: ['overlaps'] },
      { width: 1280 }
    ]
  });
});

it('pages grouped findings without losing the count of contrast checks that need human review', async () => {
  const { r, home } = await camera();
  const issues = Array.from({ length: 11 }, (_, i) => ({ kind: 'contrast-unverified', message: 'Check the picture', text: 'Text ' + i }));
  r.studio.inspectPage = async () => ({ issues, checks: { ...checks, contrast: { ...count, unverified: 17 } } });
  const read = (offset: number) => r.call('studio_read', { operation: 'check_responsive', input: { pageId: home.id, offset } });
  const first = (await read(0)).body;
  expect(first).toMatchObject({ complete: true, total: 11, nextOffset: 10 });
  expect(first.widths).toEqual(Array(3).fill(expect.objectContaining({ unlistedContrast: 6, findings: 11 })));
  const last = (await read(10)).body;
  expect(last).not.toHaveProperty('nextOffset');
  expect(last).toMatchObject({ total: 11, offset: 10, findings: [{ viewports: ['phone', 'tablet', 'desktop'] }] });
  const texts = [first, last].flatMap(({ findings }) => (findings as { text: string }[]).map((f) => f.text));
  expect(new Set(texts)).toEqual(new Set(issues.map((i) => i.text)));
  const dark = await r.call('studio_read', { operation: 'check_responsive', input: { pageId: home.id, scheme: 'dark' } });
  expect(dark.body.message).toContain('one palette');
});

it('stops waiting for the preview when the requester cancels', async () => {
  const { r, home } = await camera();
  const stop = new AbortController();
  const mount = vi.spyOn(r.studio, 'preparePage');
  r.studio.previewUrl = () => null;
  r.studio.runtime = () => {
    stop.abort();
    return { state: 'starting' };
  };
  const result = await r.call('studio_read', { operation: 'check_responsive', input: { pageId: home.id } }, stop.signal);
  expect(result.isError).toBe(true);
  expect(result.body).not.toHaveProperty('findings');
  expect(mount).not.toHaveBeenCalled();
});

it('returns only checked outline targets and separates enclosing placements from exact matches', async () => {
  const { r, home, target, propose } = await camera();
  const { proposal } = await propose();
  const before = r.session.state;
  const area = { x: 10, y: 40, width: 200, height: 80 };
  const desc = { ctx: 'page:' + home.id, items: '', node: target.nodeId, part: 'heading' };
  const release = vi.spyOn(r.studio, 'releasePage');
  r.studio.outline = async (url, width, _signal, request) => {
    expect(url).toMatch(/^http:\/\/preview\//);
    expect(width).toBe(390);
    expect(request).toMatchObject({ group: 'headings', limit: 3, offset: 0 });
    const row = { role: 'heading', name: 'Showroom in Bath', area, level: 1 };
    return {
      ok: true,
      outline: {
        counts: { headings: 3, controls: 1, links: 0, images: 0, landmarks: 1 },
        total: 3,
        items: [
          { ...row, desc },
          { ...row, desc: { ...desc, inside: true } },
          { ...row, desc: { ...desc, node: 'gone' } }
        ]
      }
    };
  };
  const input = { pageId: '/', viewport: 'phone', group: 'headings', limit: 3 };
  const reply = await r.call('studio_read', { operation: 'inspect_outline', input, proposal });
  expect(reply.images).toBeUndefined();
  const heading = { ...target, partId: 'heading' };
  expect(reply.body).toMatchObject({
    saved: false,
    proposal,
    proposalVersion: 1,
    total: 3,
    width: 390,
    page: { id: home.id },
    items: [{ area, target: heading }, { area, container: heading }, { area }]
  });
  const rows = reply.body.items as object[];
  expect(rows[1]).not.toHaveProperty('target');
  expect(rows[2]).not.toHaveProperty('target');
  expect(JSON.stringify(reply.body)).not.toMatch(/http:\/\/preview|gone|"desc"/);
  expect(r.session.state).toBe(before);
  expect(release).toHaveBeenCalledOnce();
});

it('rejects unavailable outlines, widths and unrecognised input without pretending the page was empty', async () => {
  const { r } = await camera();
  const input = { pageId: '/', viewport: 767 };
  const inspect = vi.spyOn(r.studio, 'outline');
  for (const extra of [{ pageId: '/missing' }, { scheme: 'dark' }, { viewport: 12 }, { group: 'other' }, { limit: 100 }, { click: true }])
    expect((await r.call('studio_read', { operation: 'inspect_outline', input: { ...input, ...extra } })).isError).toBe(true);
  expect(inspect).not.toHaveBeenCalled();
  const failed = await r.call('studio_read', { operation: 'inspect_outline', input });
  expect(failed.isError).toBe(true);
  expect(failed.body.message).toMatch(/test page has no outline/);
  expect(inspect).toHaveBeenCalledOnce();
});

it('finds the same camera for plain, annotated and layout views', async () => {
  const { r } = await camera();
  for (const query of [
    'take a screenshot of one card',
    'wireframe',
    'crop a rectangle',
    'numbered picture',
    'screenshot of the open phone menu',
    'preview hover on a link',
    'show keyboard focus styles in a picture'
  ]) {
    const result = await r.call('studio_find', { query, limit: 3 });
    expect(
      (result.body.found as { id: string }[]).map((entry) => entry.id),
      query
    ).toContain('studio_look');
  }
});

it('uses the same styled control for a proposal and its base, without reporting the resting layout as measured', async () => {
  const { r, look, propose, home } = await camera();
  const control = { name: 'Prices', state: 'hover', occurrence: 2 };
  const { projectId, revision } = (await r.call('studio_context')).body;
  const plain = await look();
  expect(plain.body).toMatchObject({ projectId, revision });
  const area = { x: 10, y: 2400, width: 100, height: 40 };
  const image = async (background: string) => ({
    ok: true as const,
    copy: null,
    height: 3000,
    control: { role: 'link', area },
    png: await sharp({ create: { width: 390, height: 3000, channels: 3, background } })
      .png()
      .toBuffer()
  });
  const base = await image('white');
  const proposed = await image('red');
  const shoot = vi.spyOn(r.studio, 'shoot').mockResolvedValueOnce(proposed).mockResolvedValueOnce(base);
  const measure = vi.spyOn(r.studio, 'inspectPage');
  const shot = await look({ ...(await propose()), control, measure: undefined });
  expect(shot.body).toMatchObject({ saved: false, comparedWithRevision: revision, control });
  expect(shot.body.notChecked).toContain('actual pointer and keyboard events');
  expect(shot.body.views).toMatchObject([
    {
      picture: { control: { area }, from: 1200, to: 3000 },
      compared: { changedPixels: 390 * 3000, changedArea: { x: 0, y: 0, width: 390, height: 3000 } }
    }
  ]);
  expect(shoot).toHaveBeenCalledTimes(2);
  for (const args of shoot.mock.calls) expect(args[4]?.control).toEqual(control);
  expect(measure).not.toHaveBeenCalled();
  const outline = vi.spyOn(r.studio, 'outline');
  await r.call('studio_read', { operation: 'inspect_outline', input: { pageId: home.id, viewport: 390, control } });
  expect(outline.mock.calls[0][3].control).toEqual(control);
});

it('compares a control to rest on the same page, keeping a surrounding menu open and the bands aligned', async () => {
  const { r, look } = await camera();
  const mount = vi.spyOn(r.studio, 'preparePage');
  const control = { name: 'Classes', state: 'hover' };
  const area = { x: 32, y: 2510, width: 104, height: 38 };
  const dot = { x: 130, y: 400, width: 9, height: 8 };
  const paper = sharp({ create: { width: 390, height: 3000, channels: 3, background: 'white' } });
  const spot = await sharp({ create: { width: dot.width, height: dot.height, channels: 3, background: 'red' } })
    .png()
    .toBuffer();
  const plain = await paper.clone().png().toBuffer();
  const highlighted = await paper
    .composite([{ input: spot, left: dot.x, top: dot.y }])
    .png()
    .toBuffer();
  const shoot = vi.spyOn(r.studio, 'shoot').mockImplementation(async (_url, _width, _signal, _scheme, frame) => ({
    ok: true,
    copy: null,
    height: 3000,
    png: frame?.control ? highlighted : plain,
    ...(frame?.control && { control: { role: 'link', area } })
  }));
  const { revision, projectId } = (await r.call('studio_context')).body;
  const shot = await look({ baseline: 'rest', compare: true, control, openDisclosure: 'Menu' });
  expect(shot.body).toMatchObject({ saved: true, revision, projectId, baseline: 'rest', control, openDisclosure: 'Menu' });
  expect(shot.images).toHaveLength(2);
  expect(shot.body.views).toMatchObject([
    {
      picture: { from: 1200, to: 3000, control: { area } },
      compared: { before: { from: 1200, to: 3000 }, changedPixels: 72, outsideControlPixels: 72, changedArea: dot }
    }
  ]);
  expect(shot.body.views).not.toHaveProperty('0.compared.before.control');
  expect(shoot.mock.calls[0][0]).toBe(shoot.mock.calls[1][0]);
  expect(shoot.mock.calls.map((args) => args[4]?.openDisclosure)).toEqual(['Menu', 'Menu']);
  expect(shoot.mock.calls.map((args) => args[4]?.control)).toEqual([control, undefined]);
  expect(mount).toHaveBeenCalledTimes(1);
  expect(r.session.revision).toBe(revision);
});

it('uses a verified control pair from one document even when the whole background changes by a single shade', async () => {
  const { r, look } = await camera();
  const control = { name: 'Classes', state: 'focus-visible' };
  const area = { x: 10, y: 0, width: 50, height: 38 };
  const plain = await paint(255);
  const highlighted = await paint(254);
  const shoot = vi.spyOn(r.studio, 'shoot').mockResolvedValue({
    ok: true,
    copy: null,
    height: 100,
    png: highlighted,
    control: { role: 'link', area },
    atRest: { ok: true, copy: null, height: 100, png: plain }
  });
  const shot = await look({ baseline: 'rest', compare: 'summary', control, openDisclosure: 'Menu' });
  expect(shot.body.views).toMatchObject([
    {
      picture: { control: { area } },
      compared: { changedPixels: 39000, outsideControlPixels: 37100, changedArea: { x: 0, y: 0, width: 390, height: 100 } }
    }
  ]);
  expect(shoot).toHaveBeenCalledTimes(1);
  expect(shoot.mock.calls[0][4]).toMatchObject({ control, openDisclosure: 'Menu', withRest: true });
  expect(shot.images).toHaveLength(0);
});

it('counts pixel changes either side of a control edge in the same pass, only on whole resting comparisons', async () => {
  const { r, look, propose } = await camera();
  const control = { name: 'Classes', state: 'hover' };
  const input = { control, baseline: 'rest', compare: 'changes' };
  const plain = await paint(255);
  const mark = await paint(255, true); // x = 10 and 11 in the first row
  const area = { x: 10, y: 0, width: 1, height: 1 };
  const shoot = vi.spyOn(r.studio, 'shoot').mockImplementation(async (_url, _width, _signal, _scheme, request) => ({
    ok: true,
    height: 100,
    png: mark,
    copy: null,
    control: { role: 'link', area: { ...area } },
    ...(request?.withRest && { atRest: { ok: true as const, copy: null, height: 100, png: plain } })
  }));
  const out = await look(input);
  expect(out.body.views).toMatchObject([{ compared: { changedPixels: 2, outsideControlPixels: 1 } }]);
  expect(shoot).toHaveBeenCalledTimes(1);
  area.width = 2;
  const inside = await look(input);
  expect(inside.body.views).toMatchObject([{ compared: { changedPixels: 2, outsideControlPixels: 0 } }]);
  const crop = await look({ ...input, area: 'control' });
  expect(crop.body.views).toMatchObject([{ compared: { changedPixels: 2 } }]);
  expect(crop.body.views).not.toHaveProperty('0.compared.outsideControlPixels');
  const proposal = await propose();
  shoot.mockResolvedValueOnce({ ok: true, height: 100, png: plain, copy: null, control: { role: 'link', area } });
  const baseline = await look({ ...proposal, control });
  expect(baseline.body.views).toMatchObject([{ compared: { changedPixels: 2 } }]);
  expect(baseline.body.views).not.toHaveProperty('0.compared.outsideControlPixels');
});

it('counts added rows against the styled box and removed rows outside it', async () => {
  const { r, look } = await camera();
  const input = { baseline: 'rest', compare: 'summary', control: { name: 'Visit', state: 'hover' } };
  const white = (height: number) =>
    sharp({ create: { width: 390, height, channels: 3, background: 'white' } })
      .png()
      .toBuffer();
  const short = { height: 80, png: await white(80) };
  const tall = { height: 100, png: await white(100) };
  const control = (y: number) => ({ role: 'link', area: { x: 22, y, width: 50, height: 20 } });
  vi.spyOn(r.studio, 'shoot')
    .mockResolvedValueOnce({ ...tall, ok: true, copy: null, control: control(70), atRest: { ...short, ok: true, copy: null } })
    .mockResolvedValueOnce({ ...short, ok: true, copy: null, control: control(60), atRest: { ...tall, ok: true, copy: null } });
  expect((await look(input)).body.views).toMatchObject([{ compared: { changedPixels: 7800, outsideControlPixels: 7300 } }]);
  expect((await look(input)).body.views).toMatchObject([{ compared: { changedPixels: 7800, outsideControlPixels: 7800 } }]);
});

it('crops a named control and the resting page to the same box, with room for the focus ring', async () => {
  const { r, look } = await camera();
  const control = { name: 'Visit', state: 'focus-visible', occurrence: 2 };
  const area = { x: 10, y: 20, width: 76, height: 38 };
  const plain = await paint(255);
  const styled = await paint(128);
  const shoot = vi.spyOn(r.studio, 'shoot').mockResolvedValue({
    ok: true,
    copy: null,
    height: 100,
    png: styled,
    control: { role: 'link', area },
    atRest: { ok: true, copy: null, height: 100, png: plain }
  });
  const input = { control, area: 'control', baseline: 'rest', compare: true };
  const shot = await look(input);
  const bounds = { x: 0, y: 8, width: 98, height: 62 };
  expect(shot.images).toHaveLength(2);
  expect(shot.body.views).toMatchObject([
    {
      picture: { control: { area }, bounds, clipped: true, compares: 'region and position' },
      compared: { changedArea: bounds, changedPixels: 98 * 62, before: { bounds } }
    }
  ]);
  expect(shoot.mock.calls[0][4]).toMatchObject({ control, area: 'control', withRest: true });
  const exact = await look({ ...input, compare: 'summary', padding: 0 });
  expect(exact.images).toHaveLength(0);
  expect(exact.body.views).toMatchObject([{ picture: { bounds: area }, compared: { changedArea: area, changedPixels: 76 * 38 } }]);
  const padded = await look({ control, area: 'control', padding: 6 });
  expect(padded.images).toHaveLength(1);
  expect(padded.body.views).toMatchObject([{ picture: { bounds: { x: 4, y: 14, width: 88, height: 50 } } }]);
});

it('reports a disclosure difference in a proposal against its own default state without reading the saved page', async () => {
  const { r, look, propose } = await camera();
  const draft = await propose();
  const mount = vi.spyOn(r.studio, 'preparePage');
  const shoot = vi.spyOn(r.studio, 'shoot').mockImplementation(async (_url, _width, _signal, _scheme, frame) => ({
    ok: true,
    copy: null,
    height: 300,
    png: await sharp({ create: { width: 390, height: 300, channels: 3, background: frame?.openDisclosure ? 'red' : 'white' } })
      .png()
      .toBuffer()
  }));
  const shot = await look({ ...draft, compare: 'summary', baseline: 'rest', openDisclosure: 'Menu' });
  expect(shot.isError).toBeFalsy();
  expect(shot.images ?? []).toHaveLength(0);
  expect(shot.body).toMatchObject({ proposal: draft.proposal, saved: false, baseline: 'rest', openDisclosure: 'Menu' });
  expect(shot.body).not.toHaveProperty('comparedWithRevision');
  expect(shot.body.views).toMatchObject([{ compared: { changed: true, changedPixels: 390 * 300 } }]);
  expect(shoot.mock.calls.map((args) => args[4]?.openDisclosure)).toEqual(['Menu', undefined]);
  expect(mount).toHaveBeenCalledTimes(1);
});

it('opens the requested occurrence only on the current side of a rest comparison', async () => {
  const { r, look, propose } = await camera();
  const draft = await propose();
  const openDisclosure = { name: 'Dates', occurrence: 2 };
  const shoot = vi.spyOn(r.studio, 'shoot').mockImplementation(async (_url, _width, _signal, _scheme, frame) => ({
    ok: true,
    copy: null,
    height: 300,
    png: await sharp({ create: { width: 390, height: 300, channels: 3, background: frame?.openDisclosure ? 'red' : 'white' } })
      .png()
      .toBuffer()
  }));
  const shot = await look({ ...draft, compare: 'summary', baseline: 'rest', openDisclosure });
  expect(shot.isError).toBeFalsy();
  expect(shot.body).toMatchObject({
    proposal: draft.proposal,
    saved: false,
    baseline: 'rest',
    openDisclosure,
    views: [{ compared: { changed: true, changedPixels: 390 * 300 } }]
  });
  expect(shoot.mock.calls.map((args) => args[4]?.openDisclosure)).toEqual([openDisclosure, undefined]);
});

it('opens by the item addressed in the same edit target on both sides of a proposal', async () => {
  const {
    r,
    look,
    target: { owner }
  } = await camera();
  const nodeId = 'n_times';
  const edit = await r.call('studio_edit', {
    changes: [
      {
        operation: 'node.insert',
        input: {
          owner,
          componentId: 'faq.list',
          newNodeId: nodeId,
          props: {
            items: [
              { question: 'Times', answer: 'Mornings' },
              { question: 'Times', answer: 'Evenings' }
            ]
          }
        }
      }
    ]
  });
  expect(edit.body.status).toBe('applied');
  const node = r.session.state.pages[owner.id].nodes[nodeId];
  if (node.kind !== 'instance') throw new Error('Expected an FAQ placement');
  const itemId = (node.props.items as Array<{ id: string }>)[1].id;
  const target = { owner, nodeId, itemId };
  const proposal = await r.call('studio_edit', {
    mode: 'preview',
    changes: [
      { operation: 'edit_list', input: { target, prop: 'items', action: 'update', fields: { question: 'When is the evening class?' } } }
    ]
  });
  expect(proposal.body.status).toBe('proposed');
  const shoot = vi.spyOn(r.studio, 'shoot').mockImplementation(async (_url, width) => ({
    ok: true,
    height: 300,
    copy: null,
    geometry: { matches: [{ x: 4, y: 5, width: 100, height: 90 }], blocks: [] },
    png: await sharp({ create: { width, height: 300, channels: 3, background: 'green' } })
      .png()
      .toBuffer()
  }));
  for (const input of [target, { ...target, field: 'answer' }, { ...target, partId: 'item' }]) {
    const result = await look({ proposal: proposal.body.proposal, compare: true, target: input, openDisclosure: true });
    expect(result.isError).toBeFalsy();
    expect(result.body.openDisclosure).toBe(true);
    expect(shoot).toHaveBeenCalledTimes(2);
    for (const request of shoot.mock.calls)
      expect(request[4]?.openDisclosure).toEqual({
        item: { ctx: 'page:' + owner.id, node: nodeId, items: '', partItem: itemId, ...('partId' in input ? { part: 'item' } : {}) }
      });
    shoot.mockClear();
  }
  expect((await look({ target: { ...target, itemId: 'missing' }, openDisclosure: true })).isError).toBe(true);
  expect(shoot).not.toHaveBeenCalled();
});

it('compares an expanded question and answer with the same page coordinates at rest', async () => {
  const { r, look } = await camera();
  const openDisclosure = { name: 'Dates', occurrence: 2 };
  const box = { x: 25, y: 2051, width: 340, height: 121 };
  const shoot = vi.spyOn(r.studio, 'shoot').mockImplementation(async (_url, width, _signal, _scheme, frame) => ({
    ok: true,
    copy: null,
    height: 3600,
    disclosure: frame?.openDisclosure ? box : undefined,
    png: await sharp({ create: { width, height: 3600, channels: 3, background: frame?.openDisclosure ? 'red' : 'white' } })
      .png()
      .toBuffer()
  }));
  const paired = await look({ area: 'disclosure', openDisclosure, padding: 0, baseline: 'rest', compare: true });
  expect(paired.isError).toBeFalsy();
  expect(paired.images).toHaveLength(2);
  expect(paired.body.views).toMatchObject([
    {
      picture: { bounds: box, disclosure: box, imageHeight: 121, imageWidth: 340 },
      compared: { changedPixels: 340 * 121, changedArea: box, before: { bounds: box } }
    }
  ]);
  expect(shoot.mock.calls[0][4]).toMatchObject({ area: 'disclosure', openDisclosure });
  expect(shoot.mock.calls[1][4]).toMatchObject({ area: box, openDisclosure: undefined });
  const automatic = await look({ openDisclosure });
  expect(automatic.body.views).toMatchObject([{ picture: { from: 1212, to: 3012 } }]);
  const band = await look({ openDisclosure, from: 0, height: 600 });
  expect(band.body.views).toMatchObject([{ picture: { from: 0, to: 600 } }]);
});

it('refuses conflicting, invalid and stale crops before opening a mounted preview', async () => {
  const { r, look, target } = await camera();
  const mount = vi.spyOn(r.studio, 'preparePage');
  const area = { x: 0, y: 1, width: 4, height: 2 };
  for (const input of [
    { openDisclosure: ' ' },
    { openDisclosure: true },
    { openDisclosure: false, target },
    { openDisclosure: true, target },
    { openDisclosure: { name: 'Prices' } },
    { openDisclosure: { name: ' ', occurrence: 1 } },
    { openDisclosure: { name: 'Prices', occurrence: 0 } },
    { openDisclosure: { name: 'Prices', occurrence: 1.25 } },
    { openDisclosure: { name: 'Prices', occurrence: 2, click: true } },
    { openDisclosure: 'Menu', measure: true },
    { baseline: 'rest', compare: true },
    { baseline: 'rest', openDisclosure: 'Menu', compare: false },
    { baseline: 'rest', control: { name: 'Prices', state: 'hover' } },
    { baseline: 'saved', control: { name: 'Prices', state: 'hover' }, compare: true },
    { control: { name: 'Classes', state: 'hover' }, measure: true },
    { control: { name: ' ', state: 'hover' } },
    { control: { name: 'Classes', state: 'click' } },
    { control: { name: 'Classes', state: 'hover', occurrence: 0 } },
    { control: { name: 'Classes', state: 'focus-visible', selector: 'a' } },
    { area: 'control' },
    { area: 'control', openDisclosure: 'FAQ' },
    { area: 'disclosure' },
    { area: 'disclosure', control: { name: 'Dates', state: 'hover' } },
    { area: 'disclosure', openDisclosure: 'FAQ', target },
    { area: 'control', control: { name: 'Join', state: 'hover' }, target },
    { area: 'control', control: { name: 'Join', state: 'hover' }, height: 'full' },
    { area, target },
    { area, from: 0 },
    { target, height: 'full' },
    { target: { ...target, pageId: target.owner.id } },
    { padding: 0 },
    { labels: false },
    { target: { ...target, itemId: 'a' } },
    { target: { ...target, nodeId: 'missing' } },
    { target: { ...target, partId: 'missing' } },
    { area: { ...area, width: 0 } },
    { area: { ...area, y: -1 } },
    { area: { ...area, x: 0.5 } },
    { target, padding: 301 },
    { view: 'unknown' },
    { area: { ...area, selector: 'body' } },
    { target: { ...target, selector: 'h1' } },
    { widths: [390, 0] }
  ])
    expect((await look(input)).isError, JSON.stringify(input)).toBe(true);
  expect(mount).not.toHaveBeenCalled();
});

it('crops in CSS pixels per width, including one pixel, and explains out-of-page regions', async () => {
  const { look } = await camera();
  const out = await look({ widths: [240, 390, 390, 768], area: { x: 389, y: 999, width: 90, height: 10 } });
  expect(out.images).toHaveLength(2);
  expect(out.body.views).toMatchObject([
    { width: 240, picture: { unavailable: expect.stringMatching(/outside/) } },
    { width: 390, picture: { image: 1, bounds: { x: 389, y: 999, width: 1, height: 1 }, imageWidth: 1, imageHeight: 1, clipped: true } },
    { width: 768, picture: { image: 2, bounds: { x: 389, y: 999, width: 90, height: 1 } } }
  ]);
  expect(await sharp(Buffer.from(out.images![0].image.data, 'base64')).metadata()).toMatchObject({ format: 'jpeg', width: 1, height: 1 });
  expect((await look({ from: 1000 })).isError).toBe(true);
  expect((await look({ height: 'full', from: 250 })).body.views).toMatchObject([{ picture: { from: 250, to: 1000 } }]);
});

it('unites fractional matches, ignores unknown markup, and maps a real marker to a reusable target', async () => {
  const { r, target, look } = await camera();
  const shoot = r.studio.shoot;
  const matches = [
    { x: 3.2, y: 100.1, width: 48, height: 17.1 },
    { x: 55.6, y: 180.8, width: 70.3, height: 10.6 }
  ];
  const desc = { ctx: 'page:' + target.owner.id, node: target.nodeId, items: '' };
  r.studio.shoot = async (...args) => {
    const shot = await shoot(...args);
    expect(args[4]?.target).toMatchObject(desc);
    return {
      ...shot,
      geometry: {
        matches,
        blocks: [
          { box: matches[0], kind: 'group', desc },
          { box: matches[0], kind: 'heading' },
          { box: matches[1], kind: 'control', desc: { ...desc, node: 'not-in-this-project' } },
          { box: matches[1], kind: 'group', desc }
        ]
      }
    };
  };
  const result = await look({ view: 'wireframe', target, padding: 6, widths: [390, 1280] });
  expect(result.body.legend).toEqual([{ number: 1, label: 'Split hero', target }]);
  expect(result.images).toHaveLength(2);
  for (const image of result.images!) expect(image.image).toMatchObject({ mediaType: 'image/png', width: 132, height: 104 });
  for (const view of result.body.views as unknown[])
    expect(view).toMatchObject({ picture: { numbers: [1], matches: 2, clipped: true, bounds: { x: 0, y: 94, width: 132, height: 104 } } });
  const clean = await look({ view: 'wireframe', target, padding: 6, labels: false });
  expect(clean.body.legend).toBeUndefined();
  expect(clean.images![0].image.data).not.toBe(result.images![0].image.data);
});

it('returns the first picture of a new page and reports the missing baseline', async () => {
  const { r, look } = await camera();
  const pageId = 'pg_first';
  const made = await r.call('studio_edit', {
    mode: 'preview',
    changes: [{ operation: 'page.create', input: { pageId, title: 'Open day', route: '/open/' } }]
  });
  expect(made.body.status).toBe('proposed');
  const shot = await look({ pageId, proposal: made.body.proposal, compare: true });
  expect(shot.isError).toBeFalsy();
  expect(shot.images).toHaveLength(1);
  expect(shot.body.views).toMatchObject([{ compared: { unavailable: 'The page is new.' } }]);
  const summary = await look({ pageId, proposal: made.body.proposal, compare: 'summary' });
  expect(summary.isError).toBe(true);
});

it('identifies missing shadow content and never calls two incomplete wireframes identical', async () => {
  const { r, look, propose } = await camera();
  const proposal = await propose();
  const png = await sharp({ create: { width: 390, height: 1000, channels: 3, background: 'white' } })
    .png()
    .toBuffer();
  r.studio.shoot = async () => ({
    ok: true,
    height: 1000,
    copy: null,
    png,
    geometry: { matches: [], blocks: [], truncated: true, shadowContent: true }
  });
  const incomplete = await look({ view: 'wireframe', ...proposal });
  expect(incomplete.body.views).toMatchObject([
    { picture: { truncated: true, shadowContent: true }, compared: { unavailable: expect.stringMatching(/incomplete/i) } }
  ]);
  expect(incomplete.isError).toBe(true);
  const full = await look({ view: 'annotated', ...proposal });
  expect(full.body.views).toMatchObject([{ picture: { truncated: true, shadowContent: true }, compared: 'identical' }]);
});

it('crops a list item by its edit target when only its text carries the item ID', async () => {
  const {
    r,
    target: { owner },
    look
  } = await camera();
  const nodeId = 'n_schedule';
  const made = await r.call('studio_edit', {
    changes: [{ operation: 'node.insert', input: { owner, componentId: 'content.schedule', newNodeId: nodeId } }]
  });
  expect(made.body).toMatchObject({ status: 'applied' });
  const state = r.session.state;
  const schedule = state.pages[owner.id].nodes[nodeId];
  if (schedule.kind !== 'instance') throw new Error('Expected a schedule');
  const prop = state.components[schedule.definitionId].properties.items;
  if (prop.type !== 'list') throw new Error('Expected sessions');
  const list = (schedule.props.items ?? prop.default) as { id: string }[];
  const target = { pageId: owner.id, nodeId, itemId: list[1].id };
  const desc = { ctx: 'page:' + owner.id, node: nodeId, items: '' };
  const marker = (bind: string, x: number) => ({
    kind: 'marker' as const,
    box: { x, y: 130, width: 50, height: 26 },
    desc: { ...desc, bind }
  });
  const original = r.studio.shoot;
  const shoot = vi.spyOn(r.studio, 'shoot').mockImplementation(async (...args) => ({
    ...(await original(...args)),
    geometry: {
      matches: [
        { x: 40, y: 130, width: 50, height: 26 },
        { x: 132, y: 130, width: 112, height: 52 }
      ],
      blocks: [
        { kind: 'group', box: { x: 30, y: 125, width: 284, height: 70 }, desc },
        marker('items.title#missing', 40),
        marker('items.unknown#' + list[0].id, 72),
        marker('other.title#' + list[0].id, 100),
        marker('items.time#' + target.itemId, 40),
        marker('items.title#' + target.itemId, 132)
      ]
    }
  }));
  for (const attempted of [
    { ...target, itemId: 'missing' },
    { ...target, partId: 'time' }
  ])
    expect((await look({ target: attempted })).isError).toBe(true);
  expect(shoot).not.toHaveBeenCalled();
  const result = await look({ target, padding: 5 });
  expect(result.body.views).toMatchObject([{ picture: { matches: 2, bounds: { x: 35, y: 125, width: 214, height: 62 } } }]);
  const frame = shoot.mock.calls[0][4]?.target;
  expect(frame).toMatchObject({
    list: 'items',
    members: expect.arrayContaining([
      { ctx: 'page:' + owner.id, node: nodeId, items: '', bind: 'items.title#' + target.itemId },
      { ctx: 'page:' + owner.id, node: nodeId, items: '', bind: 'items.time#' + target.itemId }
    ])
  });
  expect(JSON.stringify(frame)).not.toContain(list[0].id);
  const row = { owner, nodeId, itemId: target.itemId };
  const whole = await look({ view: 'wireframe' });
  expect(whole.body.legend).toEqual([
    { number: 1, label: expect.any(String), target: { owner, nodeId } },
    { number: 2, label: expect.any(String), target: row }
  ]);
  for (const view of ['wireframe', 'annotated']) {
    const annotated = await look({ view, target: row, widths: [390, 1280] });
    expect(annotated.body.legend).toEqual([{ number: 1, label: expect.any(String), target: row }]);
    expect(annotated.body.views).toMatchObject([390, 1280].map((width) => ({ width, picture: { numbers: [1] } })));
    expect((await look({ view, target: row, labels: false })).body.legend).toBeUndefined();
    const specific = { ...row, field: 'title' };
    const close = await look({ view, target: specific, padding: 30 });
    expect(close.body.legend).toEqual([{ number: 1, label: expect.stringMatching(/title/i), target: specific }]);
    expect(shoot.mock.calls.at(-1)?.[4]?.target).toEqual({ ...desc, list: 'items', bind: 'items.title#' + target.itemId });
  }
});

it('never substitutes a page for a hidden element or invalid preview geometry', async () => {
  const { r, look, target } = await camera();
  const shoot = r.studio.shoot;
  for (const geometry of [
    undefined,
    { matches: [], blocks: [] },
    { matches: [{ x: 0, y: 0, width: Infinity, height: 1 }], blocks: [] },
    { matches: [{ x: 0, y: 0, width: 50, height: 5 }], blocks: [{ kind: 'html', box: { x: 0, y: 0, width: 50, height: 5 } }] }
  ]) {
    r.studio.shoot = async (...args) => ({ ...(await shoot(...args)), geometry });
    const reply = await look({ target });
    expect(reply.isError).toBe(true);
    expect(reply.images).toHaveLength(0);
    expect(reply.body.views).toMatchObject([{ picture: { unavailable: expect.any(String) } }]);
  }
});

it('compares native pixels below the fold, a single exact crop, and a layout independently of colours', async () => {
  const { r, look, propose } = await camera();
  const proposed = await propose();
  let base = false;
  r.studio.shoot = async () => {
    const canvas = sharp({ create: { width: 390, height: 3000, channels: 3, background: 'white' } });
    if (!base) canvas.composite([{ input: { create: { width: 27, height: 6, channels: 3, background: 'navy' } }, left: 111, top: 2083 }]);
    base = !base;
    return {
      ok: true,
      png: await canvas.png().toBuffer(),
      height: 3000,
      copy: null,
      geometry: { matches: [], blocks: [{ kind: 'text', box: { x: 111, y: 2083, width: 27, height: 6 } }] }
    };
  };
  const whole = await look(proposed);
  const area = { x: 111, y: 2083, width: 27, height: 6 };
  expect(whole.body.views).toMatchObject([
    { picture: { to: 1800, compares: 'whole page' }, compared: { changedArea: area, changedPixels: 162 } }
  ]);
  const summary = await look({ ...proposed, compare: 'summary' });
  expect(summary.isError).toBeFalsy();
  expect(summary.images).toHaveLength(0);
  expect(summary.body.views).toMatchObject([{ picture: { compares: 'whole page' }, compared: { changedArea: area, changedPixels: 162 } }]);
  expect(summary.body).not.toHaveProperty('views.0.picture.image');
  expect(summary.body).not.toHaveProperty('views.0.compared.before.image');
  const detail = await look({ ...proposed, area });
  expect(detail.images).toHaveLength(2);
  expect(detail.body.views).toMatchObject([
    { picture: { image: 1 }, compared: { changedArea: area, changedPixels: 162, before: { image: 2 } } }
  ]);
  for (const input of [{ height: 1800 }, { area: { ...area, y: 2100 } }, { view: 'wireframe', height: 'full' }]) {
    const reply = await look({ ...proposed, ...input });
    expect(reply.body.views).toMatchObject([{ compared: 'identical' }]);
    expect(reply.images).toHaveLength(1);
    const justNumbers = await look({ ...proposed, ...input, compare: 'summary' });
    expect(justNumbers.isError).toBeFalsy();
    expect(justNumbers.images).toHaveLength(0);
    expect(justNumbers.body.views).toMatchObject([{ compared: 'identical' }]);
  }
});

it('returns only changed regions with context, including below the fold, from one pair of pictures', async () => {
  const { r, look, propose } = await camera();
  const input = { ...(await propose()), compare: 'changes' };
  const changedArea = { x: 111, y: 2083, width: 27, height: 6 };
  const bounds = { x: 87, y: 2059, width: 75, height: 54 };
  const comparedBounds = { x: 0, y: 0, width: 390, height: 3000 };
  const canvas = sharp({ create: { width: 390, height: 3000, channels: 3, background: 'white' } });
  const plain = await canvas.clone().png().toBuffer();
  const marked = await canvas
    .composite([
      {
        input: { create: { width: 27, height: 6, channels: 3, background: 'navy' } },
        left: 111,
        top: 2083
      }
    ])
    .png()
    .toBuffer();
  let n = 0;
  r.studio.shoot = async () => ({ ok: true, height: 3000, copy: null, png: n++ % 2 ? plain : marked });
  const result = await look(input);
  expect(result.isError).toBeFalsy();
  expect(n).toBe(2);
  expect(result.images).toHaveLength(2);
  expect(result.body.views).toMatchObject([
    {
      picture: { image: 1, from: bounds.y, to: 2113, bounds, comparedBounds, imageWidth: 75, imageHeight: 54, compares: 'whole page' },
      compared: { changedArea, changedPixels: 162, before: { image: 2, bounds, comparedBounds } }
    }
  ]);
  const reference = await look({ ...input, compare: true, area: bounds });
  expect(result.images).toEqual(reference.images);
  const area = { x: 100, y: 2076, width: 60, height: 22 };
  const limited = await look({ ...input, area });
  expect(limited.body.views).toMatchObject([
    {
      picture: { bounds: area, comparedBounds: area, compares: 'region and position' },
      compared: { changedArea, changedPixels: 162, before: { bounds: area } }
    }
  ]);
  expect(limited.images).toEqual((await look({ ...input, compare: true, area })).images);
  const unchanged = await look({ ...input, height: 1800 });
  expect(unchanged.isError).toBeFalsy();
  expect(unchanged.body.views).toMatchObject([{ compared: 'identical' }]);
  expect(unchanged.images).toEqual([]);
  for (const view of ['annotated', 'wireframe']) expect((await look({ ...input, view })).isError).toBe(true);
});

it('shows the end of the shorter page when only the height changed and skips unchanged widths', async () => {
  const { r, look, propose } = await camera();
  let n = 0;
  r.studio.shoot = async (_url, width) => {
    const height = n++ % 2 || width === 240 ? 300 : 400;
    const png = await sharp({ create: { width, height, channels: 3, background: 'white' } })
      .png()
      .toBuffer();
    return { ok: true, png, height, copy: null };
  };
  const result = await look({ ...(await propose()), compare: 'changes', widths: [240, 390] });
  expect(result.isError).toBeFalsy();
  expect(result.images).toHaveLength(2);
  expect(result.body.views).toMatchObject([
    { width: 240, compared: 'identical' },
    {
      width: 390,
      picture: { image: 1, bounds: { y: 276, height: 124 } },
      compared: {
        changedPixels: 39000,
        changedArea: { x: 0, y: 300, width: 390, height: 100 },
        before: { image: 2, bounds: { y: 276, height: 24 } }
      }
    }
  ]);
});

it('asks for a smaller area when it cannot locate a difference and never substitutes the top of the page', async () => {
  const { r, look, propose } = await camera();
  let n = 0;
  r.studio.shoot = async (_url, width) => ({
    ok: true,
    height: 5001,
    copy: null,
    png: await sharp({ create: { width, height: 5001, channels: 3, background: n++ ? 'navy' : 'white' } })
      .png()
      .toBuffer()
  });
  const problem = await look({ ...(await propose()), compare: 'changes', widths: [1200] });
  expect(problem.isError).toBe(true);
  expect(problem.images).toEqual([]);
  expect(problem.body.views).toMatchObject([{ compared: { unavailable: expect.stringMatching(/area/) } }]);
});

it('requires a proposal and both pictures to report a successful comparison without images', async () => {
  const { r, look, propose } = await camera();
  expect((await look({ compare: 'summary' })).isError).toBe(true);
  const draft = await propose();
  const shoot = r.studio.shoot;
  let n = 0;
  r.studio.shoot = async (...args) => (++n === 1 ? shoot(...args) : { ok: false, reason: 'failed', detail: 'Could not load' });
  const result = await look({ ...draft, compare: 'summary' });
  expect(result.isError).toBe(true);
  expect(result.body.views).toMatchObject([{ compared: { unavailable: 'Could not load' } }]);
});

it('does not call a moved target identical, even if the same pixels follow it', async () => {
  const { r, look, target, propose } = await camera();
  const shoot = r.studio.shoot;
  let y = 80;
  r.studio.shoot = async (url, width, signal, scheme) => ({
    ...(await shoot(url, width, signal, scheme)),
    geometry: { matches: [{ x: 10, y: (y += 30), width: 10, height: 40 }], blocks: [] }
  });
  const reply = await look({ ...(await propose()), target });
  expect(reply.body.views).toMatchObject([
    { compared: { changed: true, movedOrResized: true, changedArea: { x: 10, y: 110, width: 10, height: 70 } } }
  ]);
});

it('keeps every image and issue counts when four full inspection reports would crowd out the result', async () => {
  const { r, look } = await camera();
  r.studio.inspectPage = async ({ width }) => ({
    documentWidth: width,
    issueCount: 45,
    issues: Array.from({ length: 45 }, (_, i) => ({ kind: 'overflow', message: 'Issue ' + i + 'x'.repeat(300) })),
    runtimeErrorCount: 1,
    runtimeErrors: ['Oops']
  });
  const widths = [320, 768, 1024, 1440];
  const reply = await look({ widths, measure: true });
  expect(reply.images).toHaveLength(4);
  expect(reply.body.views).toMatchObject(
    widths.map((width, i) => ({
      width,
      picture: { image: i + 1 },
      measured: {
        width,
        report: { documentWidth: width, issueCount: 45, runtimeErrorCount: 1, detail: expect.stringContaining('inspect_layout') }
      }
    }))
  );
  expect(JSON.stringify(reply.body).length).toBeLessThan(24000);
});

it.each(['extend', 'discard'])('drops in-flight pictures and layout reports when the agent chooses to %s the proposal', async (action) => {
  const { r, home, target, propose, look } = await camera();
  const { proposal } = await propose();
  let release!: () => void;
  const wait = new Promise<void>((resolve) => (release = resolve));
  const prepare = r.studio.preparePage;
  const mounted = vi.spyOn(r.studio, 'preparePage').mockImplementation(async (...args) => {
    await wait;
    return prepare(...args);
  });
  const freed = vi.spyOn(r.studio, 'releasePage');
  const shot = look({ proposal });
  const report = r.call('studio_read', { operation: 'inspect_layout', input: { pageId: home.id, viewport: 'phone' }, proposal });
  const responsive = r.call('studio_read', { operation: 'check_responsive', input: { pageId: home.id }, proposal });
  try {
    await expect.poll(() => mounted.mock.calls.length).toBe(3);
    const draft = { proposal, proposalVersion: 1 };
    if (action === 'extend') {
      const changes = [{ operation: 'set_text', input: { target, field: 'heading', text: 'The new showroom in Bath' } }];
      expect((await r.call('studio_edit', { ...draft, changes })).body.proposalVersion).toBe(2);
    } else {
      expect((await r.call('studio_finish', { ...draft, action })).body.status).toBe('discarded');
    }
  } finally {
    release();
  }
  for (const late of await Promise.all([shot, report, responsive])) {
    expect.soft(late.isError).toBe(true);
    expect.soft(late.body.message).toMatch(action === 'extend' ? /Inspect version 2/ : /discarded/);
    expect.soft(late.images).toBeUndefined();
    expect.soft(late.body).not.toHaveProperty('report');
    expect.soft(late.body).not.toHaveProperty('findings');
  }
  expect(freed).toHaveBeenCalledTimes(3);
});

it('waits for the saved preview before measuring layout and never measures a failed or different opening', async () => {
  const { r, home } = await camera();
  const inspectLayout = vi.fn(async () => ({ issues: [] }));
  const runHost = r.studio.runHost;
  r.studio.runHost = (...args) => ({ ...runHost(...args), inspectLayout });
  const measure = () => r.call('studio_read', { operation: 'inspect_layout', input: { pageId: home.id, viewport: 'phone' } });
  const preview = vi.spyOn(r.studio, 'previewUrl').mockReturnValueOnce(null);
  vi.spyOn(r.studio, 'runtime').mockReturnValueOnce({ state: 'preparing', message: 'Preparing preview' });
  const answer = await measure();
  expect(answer.isError).toBeFalsy();
  expect(preview.mock.calls.length).toBeGreaterThanOrEqual(2);
  expect(inspectLayout).toHaveBeenCalledTimes(1);
  r.studio.previewUrl = () => null;
  r.studio.runtime = () => ({ state: 'error', message: 'No preview available' });
  expect((await measure()).body.message).toContain('No preview available');
  r.studio.runtime = () => {
    r.settings.opening = 'other';
    return { state: 'starting' };
  };
  expect((await measure()).isError).toBe(true);
  expect(inspectLayout).toHaveBeenCalledTimes(1);
});

it('refuses a live layout report if an edit happened while measuring it', async () => {
  const { r, home, target } = await camera();
  const runHost = r.studio.runHost;
  r.studio.runHost = (...args) => ({
    ...runHost(...args),
    inspectLayout: async () => {
      const changes = [{ operation: 'set_text', input: { target, field: 'heading', text: 'A different title' } }];
      expect((await r.call('studio_edit', { changes })).body.status).toBe('applied');
      return { issues: [] };
    }
  });
  const measured = await r.call('studio_read', { operation: 'inspect_layout', input: { pageId: home.id, viewport: 'phone' } });
  expect(measured.body.message).toMatch(/project changed/i);
  expect(measured.isError).toBe(true);
  expect(measured.body).not.toHaveProperty('report');
});

async function paint(shade: number, mark = false) {
  const rgb = Buffer.alloc(390 * 100 * 3, shade);
  if (mark) rgb.fill(0, 30, 36);
  return sharp(rgb, { raw: { width: 390, height: 100, channels: 3 } })
    .png()
    .toBuffer();
}

it('confirms a noisy photograph independently on both sides and returns the exact frames it compared', async () => {
  const { r, propose, look } = await camera();
  const [saved, edited, noisy] = await Promise.all([paint(255), paint(255, true), paint(247, true)]);
  const shots = [noisy, saved, edited, noisy, edited, edited, saved, saved];
  r.studio.shoot = async () => ({ ok: true, height: 100, copy: null, png: shots.shift()! });
  const draft = await propose();
  const result = await look(draft);
  expect(result.body.views).toMatchObject([
    {
      picture: { image: 1 },
      compared: { changed: true, changedPixels: 2, changedArea: { x: 10, y: 0, width: 2, height: 1 }, before: { image: 2 } }
    }
  ]);
  expect(shots).toHaveLength(0);
  expect(result.images).toHaveLength(2);
  for (const [index, png] of [edited, saved].entries()) {
    const jpeg = await sharp(png).resize(390, 100, { fit: 'fill' }).jpeg({ quality: 82 }).toBuffer();
    expect(result.images![index].image.data).toBe(jpeg.toString('base64'));
  }
  shots.push(saved, noisy, saved, saved, edited, edited, edited);
  const reversed = await look({ ...draft, compare: 'summary' });
  expect(reversed.body.views).toMatchObject([{ compared: { changedPixels: 2, changedArea: { x: 10, y: 0, width: 2, height: 1 } } }]);
  expect(reversed.images).toHaveLength(0);
  expect(shots).toHaveLength(0);
});

it('checks a faint region even when a separate photograph has changed more pixels', async () => {
  const { r, look } = await camera();
  const saved = await paint(255);
  const hover = async (shade: number) => {
    const rgb = Buffer.alloc(390 * 100 * 3, 255);
    rgb.fill(0, 0, 390 * 60 * 3);
    rgb.fill(shade, 390 * 75 * 3);
    return sharp(rgb, { raw: { width: 390, height: 100, channels: 3 } })
      .png()
      .toBuffer();
  };
  const [noisy, real] = await Promise.all([hover(251), hover(255)]);
  const shots = [noisy, saved, real, real, real, saved, saved];
  r.studio.shoot = async () => ({ ok: true, height: 100, copy: null, png: shots.shift()! });
  const result = await look({ baseline: 'rest', control: { name: 'Classes', state: 'hover' }, compare: 'summary' });
  expect(result.body.views).toMatchObject([{ compared: { changedPixels: 390 * 60, changedArea: { x: 0, y: 0, width: 390, height: 60 } } }]);
  expect(shots).toHaveLength(0);
});

it('preserves a repeatable one-shade change and reports an unstable picture instead of guessing', async () => {
  const { r, propose, look } = await camera();
  const [white, grey] = await Promise.all([paint(255), paint(254)]);
  const shots = [grey, white, grey, grey, white, white];
  r.studio.shoot = async () => ({ ok: true, height: 100, copy: null, png: shots.shift()! });
  const draft = { ...(await propose()), compare: 'summary' };
  const subtle = await look(draft);
  expect(subtle.body.views).toMatchObject([{ compared: { changed: true, changedPixels: 39000 } }]);
  expect(shots).toHaveLength(0);
  shots.push(grey, white, white, white, white, white, white);
  expect((await look(draft)).body.views).toMatchObject([{ compared: 'identical' }]);
  expect(shots).toHaveLength(0);
  shots.push(grey, white, white, grey, await paint(253));
  const varying = await look(draft);
  expect(varying.isError).toBe(true);
  expect(varying.body.views).toMatchObject([{ compared: { unavailable: expect.stringMatching(/stable/i) } }]);
  expect(shots).toHaveLength(0);
});

it('reports only the reading order change and preserves duplicate occurrences on each side', async () => {
  const { r, home } = await camera();
  const release = vi.spyOn(r.studio, 'releasePage');
  const link = { role: 'link', name: 'Book', destination: '/visit/' };
  const compare = { viewport: 'desktop' };
  const input = { pageId: home.id, viewport: 390, group: 'links', openDisclosure: 'Menu', compare };
  r.studio.outline = async (_url, width, _signal, request) => {
    expect(request).toMatchObject({ offset: 0, orderOnly: true, group: 'links' });
    const small = width === 390;
    expect(request.openDisclosure).toBe(small ? 'Menu' : undefined);
    const items = small
      ? [
          { ...link, destination: '/classes/', occurrence: 1 },
          { ...link, occurrence: 2 }
        ]
      : [link];
    return {
      ok: true,
      outline: { items, total: items.length, counts: { headings: 4, links: items.length, controls: 1, landmarks: 3, images: 2 } }
    };
  };
  const result = await r.call('studio_read', { operation: 'inspect_outline', input });
  expect(result.body).toMatchObject({
    width: 390,
    total: 2,
    group: 'links',
    openDisclosure: 'Menu',
    added: 1,
    removed: 0,
    before: { width: 1280, total: 1 },
    changes: [{ op: 'added', offset: 0, name: 'Book', occurrence: 1, destination: '/classes/' }]
  });
  expect(result.body).not.toHaveProperty('items');
  expect(result.body).not.toHaveProperty('nextOffset');
  expect(release).toHaveBeenCalledOnce();
});

it('uses the exact base of the proposal and pages differences even when two long names start alike', async () => {
  const { r, home, propose } = await camera();
  const { proposal } = await propose();
  const base = r.session.revision;
  const start = '🌕'.repeat(90);
  const same = { role: 'heading', level: 1, name: 'Shop' };
  let reads = 0;
  r.studio.outline = async () => {
    const items = [same, { ...same, name: start + (reads++ % 2 ? 'Original' : 'Changed') }];
    return { ok: true, outline: { items, total: 2, counts: { headings: 2, controls: 0, links: 0, landmarks: 0, images: 0 } } };
  };
  const input = { pageId: home.id, viewport: 767, compare: 'saved', limit: 1 };
  const first = await r.call('studio_read', { operation: 'inspect_outline', proposal, input });
  expect(first.body).toMatchObject({
    proposal,
    proposalVersion: 1,
    saved: false,
    comparedWithRevision: base,
    before: { width: 767 },
    width: 767,
    added: 1,
    removed: 1,
    nextOffset: 1
  });
  const next = await r.call('studio_read', { operation: 'inspect_outline', proposal, input: { ...input, offset: first.body.nextOffset } });
  expect(next.body).not.toHaveProperty('nextOffset');
  const changes = [...(first.body.changes as object[]), ...(next.body.changes as object[])];
  expect(changes).toEqual(
    expect.arrayContaining(['removed', 'added'].map((op) => ({ op, offset: 1, ...same, name: '🌕'.repeat(89) + '…', clipped: true })))
  );
  expect(JSON.stringify(changes)).not.toMatch(/Original|Changed/);
  expect(reads).toBe(4);
});

it('compares an open control with the same disclosure at rest and refuses missing evidence', async () => {
  const { r, home } = await camera();
  const control = { name: 'Visit', state: 'focus-visible' };
  const input = { pageId: home.id, viewport: 'phone', openDisclosure: 'Menu', control, compare: 'rest' };
  const inspect = (extra = {}) => r.call('studio_read', { operation: 'inspect_outline', input: { ...input, ...extra } });
  const calls: unknown[] = [];
  let unavailable = false;
  let total = 0;
  r.studio.outline = async (_url, _width, _signal, request) => {
    calls.push(request.control);
    expect(request.openDisclosure).toBe('Menu');
    if (!request.control && unavailable) return { ok: false, reason: 'failed', detail: 'Missing original' };
    return { ok: true, outline: { items: [], total, counts: { headings: 0, controls: 0, links: 0, landmarks: 0, images: 0 } } };
  };
  for (const extra of [
    { compare: 'saved' },
    { compare: { viewport: 23 } },
    { compare: { viewport: 390, click: true } },
    { control: undefined, openDisclosure: undefined }
  ]) {
    expect((await inspect(extra)).isError).toBe(true);
  }
  expect(calls).toHaveLength(0);
  expect((await inspect()).body).toMatchObject({
    before: { width: 390, openDisclosure: 'Menu', total: 0 },
    control,
    changes: [],
    added: 0,
    removed: 0
  });
  expect(calls).toEqual([control, undefined]);
  unavailable = true;
  const failed = await inspect();
  expect(failed.isError).toBe(true);
  expect(failed.body.message).toMatch(/Missing original/);
  expect(failed.body).not.toHaveProperty('changes');
  unavailable = false;
  total = 4000;
  const partial = await inspect();
  expect(partial.isError).toBe(true);
  expect(partial.body.message).toMatch(/group/);
  expect(partial.body).not.toHaveProperty('changes');
});

it('compares native Tab order with accessible controls at the same width and keeps control locators', async () => {
  const { r, home } = await camera();
  const controls = [
    { role: 'button', name: 'Print', occurrence: 1, disabled: true },
    { role: 'button', name: 'Print', occurrence: 2 }
  ];
  const orders: string[] = [];
  r.studio.outline = async (_url, width, _signal, request) => {
    expect(width).toBe(390);
    expect(request).toMatchObject({ orderOnly: true, group: 'controls', openDisclosure: 'Options', compareReading: true });
    const order = request.order ?? 'reading';
    orders.push(order);
    const outline = (items: typeof controls) => ({
      counts: { headings: 1, links: 0, controls: items.length, landmarks: 0, images: 0 },
      total: items.length,
      items
    });
    return {
      ok: true,
      outline: { ...outline(controls.slice(1)), reading: outline(controls) }
    };
  };
  const input = { pageId: home.id, viewport: 390, group: 'controls', order: 'tab', compare: 'reading', openDisclosure: 'Options' };
  const result = await r.call('studio_read', { operation: 'inspect_outline', input });
  expect(orders).toEqual(['tab']);
  expect(result.body).toMatchObject({
    order: 'tab',
    total: 1,
    before: { order: 'reading', total: 2, width: 390 },
    added: 0,
    removed: 1,
    changes: [{ op: 'removed', offset: 0, name: 'Print', occurrence: 1, disabled: true }]
  });
  expect(result.body.notChecked).not.toContain('keyboard order');
  expect(result.body.notChecked).toContain('page keyboard handlers');
});

it('sends Tab order to both views and rejects simulated styles and ambiguous comparisons before capture', async () => {
  const { r, home } = await camera();
  const orders: unknown[] = [];
  r.studio.outline = async (_url, width, _signal, request) => {
    orders.push([width, request.order]);
    return { ok: true, outline: { counts: { headings: 0, links: 0, controls: 0, landmarks: 0, images: 0 }, total: 0, items: [] } };
  };
  const input = { pageId: home.id, viewport: 767, order: 'tab', compare: { viewport: 768 } };
  const inspect = (extra: object = {}) => r.call('studio_read', { operation: 'inspect_outline', input: { ...input, ...extra } });
  const control = { state: 'focus-visible', name: 'Details' };
  for (const extra of [
    { control },
    { compare: { viewport: 768, control } },
    { compare: 'reading' },
    { compare: 'reading', order: 'reading', group: 'links' },
    { compare: 'reading', group: 'images' },
    { order: 'press' }
  ]) {
    expect((await inspect(extra)).isError).toBe(true);
  }
  expect(orders).toEqual([]);
  const diff = await inspect();
  expect(diff.body).toMatchObject({ order: 'tab', total: 0, before: { width: 768, order: 'tab' }, changes: [] });
  expect(orders).toEqual([
    [767, 'tab'],
    [768, 'tab']
  ]);
});
