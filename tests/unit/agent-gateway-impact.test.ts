import { afterEach, expect, it, vi } from 'vitest';
import { createStarterState } from '@catalogue/starters';
import * as headings from '@generator/heading-outlines';
import { introducedDiagnostics } from '@pipeline/validate';
import { closeRigs, findNode, rig } from './helpers/agent-gateway';

afterEach(async () => {
  vi.restoreAllMocks();
  await closeRigs();
});

it.each(['check', 'preview', 'apply'])(
  'limits page advice on a title edit in %s mode without narrowing what it can affect',
  async (mode) => {
    const { call, session } = await rig();
    const state = session.state;
    const pageId = state.site.homePageId;
    // Start after an author change, before Project health has filled its cache.
    await session.apply(
      { operations: [{ type: 'page.update', pageId, title: 'By hand' }], expectedRevision: session.revision },
      { label: 'By hand', source: 'user' }
    );
    expect(session.adviceReady()).toBeUndefined();
    const spy = vi.spyOn(headings, 'pageHeadings');
    const { body } = await call('studio_edit', {
      ...(mode === 'apply' ? {} : { mode }),
      changes: [{ operation: 'page.update', input: { pageId, title: 'Coast studio' } }]
    });
    expect(body.status, JSON.stringify(body).slice(0, 400)).toBe(
      mode === 'apply' ? 'applied' : mode === 'preview' ? 'proposed' : 'checked'
    );
    expect(body.affected).toMatchObject({ pages: 'All ' + state.site.pageOrder.length + ' pages' });
    const pages = new Set(spy.mock.calls.map(([_, id]) => id));
    expect([...pages]).toEqual([pageId]);
    expect(body.notChecked).toContain('page advice on unchanged pages');
    expect(session.adviceReady()).toBeUndefined();
    spy.mockClear();
    session.diagnostics();
    // An impact report is never the editor's full Project health result.
    expect(new Set(spy.mock.calls.map(([_, id]) => id)).has(state.site.pageOrder[1])).toBe(true);
    expect(session.adviceReady()).toBeDefined();
  }
);

it('keeps new warnings on a changed page and the same full diagnostics when the editor checks later', async () => {
  const { call, session } = await rig();
  const before = session.state;
  const id = before.site.homePageId;
  const node = findNode(before, id, (n) => n.definitionId === 'foundation.hero.split');
  const { body } = await call('studio_edit', {
    changes: [{ operation: 'node.remove', input: { owner: { kind: 'page', id }, nodeId: node!.id } }]
  });
  expect(body.status, JSON.stringify(body).slice(0, 316)).toBe('applied');
  const expected = introducedDiagnostics(session.documentDiagnostics(before), session.documentDiagnostics(session.state));
  expect(expected.some((d) => d.code === 'HEADING_MISSING_H1')).toBe(true);
  expect(body.checked).toMatchObject({
    structure: 'passed',
    newProblems: expected.map(({ severity, message }) => ({ severity, message }))
  });
});

it('checks every page for a shared change, including in a mixed batch', async () => {
  const { call, session } = await rig();
  const { homePageId, pageOrder } = session.state.site;
  const spy = vi.spyOn(headings, 'pageHeadings');
  const { body } = await call('studio_edit', {
    changes: [
      { operation: 'page.update', input: { pageId: homePageId, title: 'A room by the sea' } },
      { operation: 'site.update', input: { name: 'Coast design' } }
    ]
  });
  expect(body.status).toBe('applied');
  expect(new Set(spy.mock.calls.map(([_, id]) => id))).toEqual(new Set(pageOrder));
  expect(session.adviceReady()).toBeDefined();
});

it('reports a broken link from an untouched header when removing the section it points to', async () => {
  const state = structuredClone(createStarterState('business', 'Coast', false));
  const pageId = state.site.homePageId;
  const grid = findNode(state, pageId, (n) => n.definitionId === 'foundation.features.grid')!;
  grid.anchor = 'inside';
  const header = state.site.shell.header;
  const bar = header.nodes[header.rootIds[0]];
  if (bar.kind !== 'instance') throw Error('Expected a header');
  bar.props.ctaLink = { type: 'page', target: pageId, anchor: 'inside' };
  const { call, session } = await rig({ state });
  const before = session.state;
  const { body } = await call('studio_edit', {
    changes: [{ operation: 'node.remove', input: { owner: { kind: 'page', id: pageId }, nodeId: grid.id } }]
  });
  expect(body.status, JSON.stringify(body).slice(0, 310)).toBe('applied');
  const expected = introducedDiagnostics(session.documentDiagnostics(before), session.documentDiagnostics(session.state));
  const missing = expected.find((d) => d.code === 'LINK_SECTION_MISSING');
  expect(missing?.owner).toEqual({ kind: 'shell', id: 'header' });
  expect(body.checked).toMatchObject({
    newProblems: expect.arrayContaining([expect.objectContaining({ severity: 'error', message: missing!.message })])
  });
});
