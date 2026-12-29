/** A component can be checked on its own before it even has a placement. */
import { afterEach, expect, it, vi } from 'vitest';
import { previewCtx, PREVIEW_NODE_ID, type ComponentPreviewResult, type ComponentPreviewStep } from '@shared/component-preview';
import { closeRigs, rig, type Rig } from './helpers/agent-gateway';

afterEach(closeRigs);

const ready = (steps: ComponentPreviewStep[]): ComponentPreviewResult[] =>
  steps.map(({ spec, width }) => ({
    width,
    definitionId: spec.definitionId,
    state: 'ready',
    bounds: { x: 0, y: 0, width, height: 40 },
    text: 'Visiting hours',
    report: { viewportWidth: width, issues: [], checks: {}, runtimeErrors: [], gaps: [] }
  }));

async function start(r: Rig) {
  const { body } = await r.call('studio_edit', {
    mode: 'preview',
    changes: [{ operation: 'component.create', input: { name: 'Visiting hours' } }]
  });
  expect(body.status, JSON.stringify(body)).toBe('proposed');
  const { definitionId, rootNodeId } = (body.results as { results: { definitionId: string; rootNodeId: string }[] }[])[0].results[0];
  const draft = { proposal: body.proposal, proposalVersion: body.proposalVersion };
  const change = {
    operation: 'node.setStyle',
    input: { owner: { kind: 'component', id: definitionId }, nodeId: rootNodeId, scope: 'phone', property: 'width', value: '640px' }
  };
  const read = { operation: 'inspect_component', input: { definitionId } };
  return {
    draft,
    definitionId,
    rootNodeId,
    measure: () => r.call('studio_read', { ...read, proposal: draft.proposal }),
    saved: () => r.call('studio_read', read),
    extend: () => r.call('studio_edit', { ...draft, changes: [change] })
  };
}

it('checks unsaved components against the right version and leaves the editor alone', async () => {
  const r = await rig();
  const initial = r.session.state;
  const revision = r.session.revision;
  const { draft, measure, definitionId, rootNodeId, saved, extend } = await start(r);
  const inspect = vi.fn<typeof r.studio.inspectComponent>(async (steps) => ready(steps));
  r.studio.inspectComponent = inspect;
  expect((await saved()).isError).toBe(true);
  expect(inspect).not.toHaveBeenCalled();
  const first = await measure();
  expect(first.body, JSON.stringify(first.body)).toMatchObject({ ...draft, saved: false, fromRevision: revision, definitionId });
  const [steps, signal, , firstCopy] = inspect.mock.calls[0];
  expect(signal.aborted).toBe(false);
  expect(new Set(steps.map((s) => s.width))).toEqual(new Set([390, 1280]));
  expect(firstCopy?.components[definitionId].name).toBe('Visiting hours');
  const updated = (await extend()).body;
  expect(updated.proposalVersion, JSON.stringify(updated)).toBe(2);
  expect((await measure()).body).toMatchObject({ proposal: draft.proposal, proposalVersion: 2, saved: false });
  const secondCopy = inspect.mock.calls[1][3];
  expect(secondCopy?.components[definitionId].tree?.nodes[rootNodeId].styles?.phone?.width).toBe('640px');
  expect(firstCopy?.components[definitionId].tree?.nodes[rootNodeId].styles?.phone?.width).toBeUndefined();
  expect(r.session.state).toBe(initial);
  expect(r.session.revision).toBe(revision);
  const applied = await r.call('studio_finish', { ...draft, proposalVersion: 2, action: 'apply' });
  expect(applied.body.status).toBe('applied');
  expect((await saved()).body).toMatchObject({ definitionId, revision: r.session.revision });
  expect(inspect.mock.calls[2][3]).toBeUndefined();
  expect((await measure()).isError).toBe(true);
  expect(inspect).toHaveBeenCalledTimes(3);
});

it('rehearses phone fixes in an isolated copy of the requested proposal and returns a separate edit', async () => {
  const r = await rig();
  const original = r.session.state;
  const { draft, definitionId, rootNodeId, measure, extend } = await start(r);
  await extend();
  const inspect = vi.fn<typeof r.studio.inspectComponent>(async (steps, _signal, _scheme, state) => {
    const size = state?.components[definitionId].tree?.nodes[rootNodeId].styles?.phone?.width;
    return ready(steps).map((row) => ({
      ...row,
      report: {
        ...(row.report as object),
        checks: { overflow: { checked: 1 }, contrast: { checked: 1, failed: 0, unverified: 0 } },
        issues:
          row.width === 390 && size === '640px'
            ? [
                {
                  kind: 'element-overflow',
                  message: 'Too wide.',
                  desc: { ctx: previewCtx(definitionId) + '|' + PREVIEW_NODE_ID, node: rootNodeId, items: '' }
                }
              ]
            : []
      }
    }));
  });
  r.studio.inspectComponent = inspect;
  const input = { definitionId, suggestRepairs: true };
  const plain = await measure();
  expect(plain.body).not.toHaveProperty('repair');
  expect(inspect).toHaveBeenCalledTimes(1);
  const advised = await r.call('studio_read', { operation: 'inspect_component', proposal: draft.proposal, input });
  const changes = [
    {
      operation: 'node.setStyle',
      input: { owner: { kind: 'component', id: definitionId }, nodeId: rootNodeId, scope: 'phone', property: 'width', value: 'fill' }
    }
  ];
  expect(advised.body, JSON.stringify(advised.body)).toMatchObject({
    proposalVersion: 2,
    saved: false,
    findings: plain.body.findings,
    repair: { changes, checked: expect.any(Number), remaining: 0 }
  });
  expect(inspect).toHaveBeenCalledTimes(3);
  expect(inspect.mock.calls[1][0]).toEqual(inspect.mock.calls[2][0]);
  expect(inspect.mock.calls[1][3]?.components[definitionId].tree?.nodes[rootNodeId].styles?.phone?.width).toBe('640px');
  expect(inspect.mock.calls[2][3]?.components[definitionId].tree?.nodes[rootNodeId].styles?.phone?.width).toBe('fill');
  expect((await measure()).body).toMatchObject({ proposalVersion: 2, findings: plain.body.findings });
  expect((await r.call('studio_edit', { ...draft, proposalVersion: 2, changes })).body).toMatchObject({ proposalVersion: 3, saved: false });
  expect((await measure()).body).not.toHaveProperty('findings');
  expect(r.session.state).toBe(original);
});

it.each(['extend', 'discard'])('drops an in-flight component report when the agent chooses to %s', async (action) => {
  const r = await rig();
  const { draft, measure, extend } = await start(r);
  let release!: () => void;
  const wait = new Promise<void>((resolve) => (release = resolve));
  const inspect = vi.fn<typeof r.studio.inspectComponent>(async (steps) => {
    await wait;
    return ready(steps);
  });
  r.studio.inspectComponent = inspect;
  const report = measure();
  try {
    await expect.poll(() => inspect.mock.calls.length).toBe(1);
    const changed = await (action === 'extend' ? extend() : r.call('studio_finish', { ...draft, action }));
    expect(changed.isError, JSON.stringify(changed.body)).toBeFalsy();
  } finally {
    release();
  }
  const late = await report;
  expect(late.isError).toBe(true);
  expect(late.body.message).toMatch(action === 'extend' ? /Inspect version 2/ : /discarded/);
  expect(late.body.cases).toBeUndefined();
});

it('keeps the original draft when the author changes the project and labels it stale', async () => {
  const r = await rig();
  const { measure, definitionId } = await start(r);
  const revision = r.session.revision;
  const pageId = r.session.state.site.homePageId;
  const title = r.session.state.pages[pageId].title;
  await r.session.apply(
    { operations: [{ type: 'page.update', pageId, title: 'Updated in the editor' }] },
    { label: 'Rename', source: 'user' }
  );
  const inspect = vi.fn<typeof r.studio.inspectComponent>(async (steps) => ready(steps));
  r.studio.inspectComponent = inspect;
  expect((await measure()).body).toMatchObject({
    definitionId,
    fromRevision: revision,
    saved: false,
    stale: expect.stringContaining('revision')
  });
  expect(inspect.mock.calls[0][3]?.pages[pageId].title).toBe(title);
  expect(r.session.state.pages[pageId].title).toBe('Updated in the editor');
  expect(r.session.state.components[definitionId]).toBeUndefined();
});

it('explains a stopped preview without calling the component inspector', async () => {
  const r = await rig();
  const { measure } = await start(r);
  r.studio.previewUrl = () => null;
  r.studio.runtime = () => ({ state: 'error', message: 'The preview stopped.' });
  const inspect = vi.fn<typeof r.studio.inspectComponent>(async (steps) => ready(steps));
  r.studio.inspectComponent = inspect;
  const failed = await measure();
  expect(failed.isError).toBe(true);
  expect(failed.body.message).toContain('The preview stopped.');
  expect(inspect).not.toHaveBeenCalled();
});
