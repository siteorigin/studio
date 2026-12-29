/** Evaluate the suggestion on a real operation batch, independently of the original inspection. */
import { expect, it, vi } from 'vitest';
import { createStarterState } from '@catalogue/starters';
import { applyOperations } from '@pipeline/apply';
import type { ComponentPreviewResult } from '@shared/component-preview';
import type { ToolHost } from '@agent/tool-host';
import { inspectComponent } from '@agent/inspection-tools';
import type { PhoneReview } from '@agent/local-component-repairs';
import { staticInspector } from '../../scripts/eval/component-diagnostics';

function fixture() {
  const made = applyOperations(createStarterState('blank', 'Neighbourhood theatre', false), [
    {
      type: 'component.upsert',
      name: 'Box office times',
      properties: { line: { type: 'string', label: 'Message', default: 'Doors open at six' } },
      nodes: [
        { kind: 'element', id: 'panel', tag: 'aside', children: ['hours'], styles: { base: { width: '745px', background: '#ffffff' } } },
        {
          kind: 'text',
          id: 'hours',
          tag: 'p',
          text: { $prop: 'line' },
          styles: { base: { color: '#161616' }, phone: { color: '#eeeeee' } }
        }
      ]
    }
  ]);
  const definitionId = made.results[0].definitionId as string;
  const { state } = made;
  const measure = staticInspector(() => state);
  const inspect = vi.fn<NonNullable<ToolHost['inspectComponent']>>((steps, scheme, trial) => measure(steps, undefined, scheme, trial));
  let revision = 7;
  const host = { inspectComponent: inspect, revision: () => revision } as unknown as ToolHost;
  return {
    state,
    inspect,
    measure,
    definitionId,
    change: () => revision++,
    read: () => inspectComponent({ definitionId, suggestRepairs: true }, state, host)
  };
}

it('measures both phone overrides together across the same cases, without mutating any document', async () => {
  const { state, inspect, read, definitionId } = fixture();
  const before = structuredClone(state);
  const result = await read();
  expect(result.ok).toBe(true);
  expect(inspect).toHaveBeenCalledTimes(2);
  const first = inspect.mock.calls[0][0];
  expect(first.map((s) => s.width)).toEqual([390, 1280, 390, 1280]);
  expect(inspect.mock.calls[1][0]).toEqual(first);
  const owner = { kind: 'component', id: definitionId };
  expect(result.content).toMatchObject({
    findings: [{ kind: 'element-overflow' }, { kind: 'low-contrast' }],
    repair: {
      changes: [
        { operation: 'node.setStyle', input: { nodeId: 'panel', owner, scope: 'phone', property: 'width', value: 'fill' } },
        { operation: 'node.setStyle', input: { nodeId: 'hours', owner, scope: 'phone', property: 'color', value: null } }
      ],
      checked: 4,
      remaining: 0
    }
  });
  const nodes = inspect.mock.calls[1][2]!.components[definitionId].tree!.nodes;
  expect(nodes.panel.styles?.base?.width).toBe('745px');
  expect(nodes.hours.styles?.base?.color).toBe('#161616');
  expect(nodes.hours.styles?.phone?.color).toBeUndefined();
  expect(state).toEqual(before);
});

it.each([
  'missing',
  'wrong id',
  'wrong viewport',
  'empty',
  'missing checks',
  'reduced coverage',
  'errors',
  'unverified',
  'incomplete',
  'changed scheme',
  'switched palette midway',
  'another contrast failure omitted from the findings',
  'unlisted layout finding',
  'explicitly omitted issue',
  'unlisted script error',
  'new defect',
  'same',
  'failed'
])('keeps the original findings and withholds the suggestion when the second check is %s', async (reason) => {
  const { read, inspect, measure } = fixture();
  inspect.mockImplementation(async (steps, scheme, trial) => {
    const results = await measure(steps, undefined, scheme, reason === 'same' ? undefined : trial);
    if (!trial) return results;
    const last = results.at(-1)!;
    const replace = (overrides: object) => (last.report = { ...(last.report as object), ...overrides });
    switch (reason) {
      case 'missing':
        return results.slice(0, -1);
      case 'wrong id':
        last.definitionId = 'another';
        break;
      case 'wrong viewport':
        replace({ viewportWidth: 768 });
        break;
      case 'empty':
        replace({ checks: {} });
        break;
      case 'missing checks':
        replace({ checks: { overflow: { checked: 1 } } });
        break;
      case 'reduced coverage':
        replace({ checks: { overflow: { checked: 1 }, contrast: { checked: 0, unverified: 0 } } });
        break;
      case 'errors':
        replace({ runtimeErrors: ['No data'] });
        break;
      case 'unverified':
        replace({ checks: { contrast: { unverified: 1 } } });
        break;
      case 'incomplete':
        replace({ checks: { contrast: { incomplete: true } } });
        break;
      case 'changed scheme':
        replace({ scheme: 'dark' });
        break;
      case 'switched palette midway':
        results[1].report = { ...(results[1].report as object), scheme: 'preview' };
        break;
      case 'another contrast failure omitted from the findings':
        replace({ checks: { overflow: { checked: 2 }, contrast: { checked: 2, failed: 1 } } });
        break;
      case 'unlisted layout finding':
        replace({ issueCount: 3 });
        break;
      case 'explicitly omitted issue':
        replace({ omittedIssues: 2 });
        break;
      case 'unlisted script error':
        replace({ runtimeErrorCount: 1, runtimeErrors: [] });
        break;
      case 'new defect':
        replace({ issues: [{ kind: 'clipped-text', message: 'Now clipped.' }] });
        break;
      case 'failed':
        throw new Error('Preview stopped');
    }
    return results;
  });
  const result = await read();
  expect(inspect).toHaveBeenCalledTimes(2);
  expect(result.content).toMatchObject({ findings: [{ kind: 'element-overflow' }, { kind: 'low-contrast' }] });
  expect(result.content).not.toHaveProperty('repair');
  expect(result.content).toHaveProperty('repairUnavailable', expect.stringContaining('could not verify'));
});

it.each([{ issueCount: 20 }, { omittedIssues: 1 }, { runtimeErrorCount: 1, runtimeErrors: [] }])(
  'keeps the first component report but never treats missing preview details as a complete check, %o',
  async (missing) => {
    const { state, inspect, read, measure } = fixture();
    inspect.mockImplementationOnce(async (steps, scheme) => {
      const results = await measure(steps, undefined, scheme, state);
      const desktop = results[1];
      desktop.report = { ...(desktop.report as object), ...missing };
      return results;
    });
    const result = await read();
    expect(result.ok).toBe(true);
    expect(result.content).toMatchObject({
      incomplete: true,
      findings: [{ kind: 'element-overflow' }, { kind: 'low-contrast' }],
      summary: expect.stringContaining('incomplete')
    });
    expect(inspect).toHaveBeenCalledOnce();
    expect(result.content).not.toHaveProperty('repair');
  }
);

it('rejects placement and continuation requests before trying a repair', async () => {
  const { state, definitionId, inspect } = fixture();
  const host = { inspectComponent: inspect, revision: () => 7 } as unknown as ToolHost;
  for (const target of [
    { definitionId, offset: 1 },
    { componentId: definitionId },
    { owner: { kind: 'page' as const, id: 'home' }, nodeId: 'node' }
  ]) {
    expect(await inspectComponent({ ...target, suggestRepairs: true }, state, host)).toMatchObject({
      ok: false,
      content: { error: { code: 'INVALID_ARGUMENT' } }
    });
  }
  expect(inspect).not.toHaveBeenCalled();
});

it('drops a late check if the component changed during the trial', async () => {
  const { inspect, read, measure, change } = fixture();
  inspect.mockImplementation(async (steps, scheme, trial) => {
    if (trial) change();
    return measure(steps, undefined, scheme, trial);
  });
  const result = await read();
  expect(result).toMatchObject({ ok: false, content: { error: { code: 'STALE_REVISION' } } });
  expect(result.content).not.toHaveProperty('repair');
});

it('does not propose a shared edit with evidence from just one of two palettes', async () => {
  const { read, state, inspect } = fixture();
  state.tokens.colorSchemeMode = 'toggle';
  const result = await read();
  expect(result.content).toMatchObject({ repairUnavailable: expect.stringContaining('two palettes') });
  expect(result.content).not.toHaveProperty('repair');
  expect(inspect).toHaveBeenCalledTimes(1);
});

it('leaves a minimum width in place and reports the overflow left after fixing contrast', async () => {
  const { read, state, definitionId, inspect } = fixture();
  const panel = state.components[definitionId].tree!.nodes.panel;
  panel.styles!.base!.minWidth = '570px';
  const result = await read();
  expect(result.content).toMatchObject({
    repair: { changes: [{ operation: 'node.setStyle', input: { nodeId: 'hours', property: 'color', value: null } }], remaining: 1 }
  });
  expect(inspect.mock.calls[1][2]!.components[definitionId].tree!.nodes.panel).toEqual(panel);
});

it('keeps a clean component to a single measurement pass', async () => {
  const { read, state, definitionId, inspect } = fixture();
  const { panel, hours } = state.components[definitionId].tree!.nodes;
  panel.styles!.phone = { width: 'fill' };
  delete hours.styles!.phone;
  const result = await read();
  expect(result.ok).toBe(true);
  expect(result.content).not.toHaveProperty('findings');
  expect(result.content).not.toHaveProperty('repair');
  expect(result.content).not.toHaveProperty('repairUnavailable');
  expect(inspect).toHaveBeenCalledTimes(1);
});

it.each(['unmeasured', 'desktop', 'wrong order', 'different subject', 'uncertain contrast', 'no checks', 'no contrast check'])(
  'never attempts a repair on a partial or ambiguous starting measurement (%s)',
  async (reason) => {
    const { inspect, read, measure } = fixture();
    inspect.mockImplementation(async (steps): Promise<ComponentPreviewResult[]> => {
      const rows = await measure(steps);
      const last = rows.at(-1)!;
      if (reason === 'unmeasured') return rows.slice(0, -1);
      if (reason === 'desktop') last.report = { ...(last.report as object), issues: [{ kind: 'element-overflow', message: 'Wide' }] };
      if (reason === 'wrong order') rows.reverse();
      if (reason === 'different subject') last.definitionId = 'other';
      if (reason === 'uncertain contrast') last.report = { ...(last.report as object), checks: { contrast: { unverified: 1 } } };
      if (reason === 'no checks') last.report = { ...(last.report as object), checks: {} };
      if (reason === 'no contrast check') last.report = { ...(last.report as object), checks: { overflow: { checked: 2 } } };
      return rows;
    });
    const result = await read();
    expect(result.content).not.toHaveProperty('repair');
    expect(inspect).toHaveBeenCalledTimes(1);
  }
);

it('distinguishes an external suggestion for all placements from a local request that could mean either text node', async () => {
  const { inspect, definitionId, state } = fixture();
  const { nodes } = state.components[definitionId].tree!;
  const panel = nodes.panel,
    hours = nodes.hours;
  if (panel.kind !== 'element' || hours.kind !== 'text') throw Error('Missing fixture nodes');
  panel.children.push('price');
  nodes.price = { ...structuredClone(hours), id: 'price', text: 'Two seats for three dollars' };
  const review: PhoneReview = { definitionId, request: { width: false, color: true } };
  const host = { inspectComponent: inspect, revision: () => 9, inspectionDefinition: () => definitionId } as unknown as ToolHost;
  const external = await inspectComponent({ definitionId, suggestRepairs: true }, state, host);
  expect(external.ok).toBe(true);
  expect(external.content).toMatchObject({
    repair: {
      changes: [
        { input: { nodeId: 'panel', property: 'width' } },
        { input: { nodeId: 'hours', property: 'color' } },
        { input: { nodeId: 'price', property: 'color' } }
      ]
    }
  });
  host.phoneReview = () => review;
  const local = await inspectComponent({ definitionId }, state, host);
  expect(local.ok).toBe(true);
  expect(local.content).not.toHaveProperty('possibleChanges');
  expect(review.offer).toBeUndefined();
  expect(review.measured?.revision).toBe(9);
});

it('stores only the requested property and clears its exact offer if a later check at the same revision is incomplete', async () => {
  const { inspect, definitionId, state, measure } = fixture();
  const review: PhoneReview = { definitionId, request: { width: true, color: false } };
  const host = {
    inspectComponent: inspect,
    revision: () => 5,
    inspectionDefinition: () => definitionId,
    phoneReview: () => review
  } as unknown as ToolHost;
  const first = await inspectComponent({ definitionId }, state, host);
  expect(first.content).toHaveProperty('possibleChanges', [
    { scope: 'phone', styles: [{ nodeId: 'panel', property: 'width', value: 'fill' }] }
  ]);
  expect(review.offer).toEqual({ revision: 5, styles: [{ nodeId: 'panel', property: 'width', value: 'fill' }] });
  inspect.mockImplementationOnce(async (steps, scheme) => {
    const outcomes = await measure(steps, undefined, scheme);
    const last = outcomes.at(-1)!;
    last.report = { ...(last.report as object), omittedIssues: 1 };
    return outcomes;
  });
  const next = await inspectComponent({ definitionId }, state, host);
  expect(next.content).toHaveProperty('incomplete', true);
  expect(review.offer).toBeUndefined();
});

it('cannot reuse the suggested change after the request changes in the middle of verification', async () => {
  const { inspect, definitionId, state, measure } = fixture();
  const original: PhoneReview = { definitionId, request: { width: true, color: true } };
  const later: PhoneReview = { definitionId, request: 'review' };
  let target = original;
  const host = {
    inspectComponent: inspect,
    revision: () => 6,
    inspectionDefinition: () => definitionId,
    phoneReview: () => target
  } as unknown as ToolHost;
  inspect.mockImplementation(async (steps, scheme, draft) => {
    if (draft) target = later;
    return measure(steps, undefined, scheme, draft);
  });
  const result = await inspectComponent({ definitionId }, state, host);
  expect(target).toBe(later);
  expect(later.offer).toBeUndefined();
  expect(original.offer).toBeUndefined();
  expect(result.content).not.toHaveProperty('possibleChanges');
  expect(result.content).not.toHaveProperty('note');
});

it('retires the old offer even if a second measurement at the same revision fails to open', async () => {
  const { inspect, definitionId, state } = fixture();
  const review: PhoneReview = { definitionId, request: { width: true, color: true } };
  const host = {
    inspectComponent: inspect,
    revision: () => 7,
    inspectionDefinition: () => definitionId,
    phoneReview: () => review
  } as unknown as ToolHost;
  const check = () => inspectComponent({ definitionId }, state, host);
  expect((await check()).ok).toBe(true);
  expect(review.offer?.styles).toHaveLength(2);
  inspect.mockRejectedValueOnce(new Error('The preview did not open.'));
  expect((await check()).ok).toBe(false);
  expect(review.offer).toBeUndefined();
  expect(review.measured).toBeUndefined();
});

it.each(['width', 'contrast'] as const)('checks a requested %s repair while keeping the other issue and desktop state', async (focus) => {
  const { inspect, definitionId, state } = fixture();
  const nodes = state.components[definitionId].tree!.nodes;
  nodes.panel.styles!.base!.minWidth = '700px';
  nodes.hours.styles!.base!.color = '#eeeeee';
  const before = structuredClone(state);
  const host = { inspectComponent: inspect, revision: () => 3 } as unknown as ToolHost;
  const result = await inspectComponent({ definitionId, suggestRepairs: focus }, state, host);
  expect(result.ok).toBe(true);
  expect(result.content).toMatchObject({
    repair: {
      changes:
        focus === 'width'
          ? [
              { input: { nodeId: 'panel', property: 'width', value: 'fill', scope: 'phone' } },
              { input: { nodeId: 'panel', property: 'minWidth', value: '0px', scope: 'phone' } }
            ]
          : [{ input: { nodeId: 'hours', property: 'color', value: { token: 'color.text' }, scope: 'phone' } }],
      checked: 4,
      remaining: 1,
      desktopUnchanged: true
    }
  });
  expect(inspect).toHaveBeenCalledTimes(2);
  expect(state).toEqual(before);
});

it.each(['changed', 'gone'])('never claims a phone fix if an existing desktop issue is %s in the trial', async (mode) => {
  const { inspect, definitionId, state, measure } = fixture();
  const nodes = state.components[definitionId].tree!.nodes;
  nodes.panel.styles!.base!.width = '1620px';
  const host = { inspectComponent: inspect, revision: () => 3 } as unknown as ToolHost;
  inspect.mockImplementation(async (steps, scheme, trial) => {
    const rows = await measure(steps, undefined, scheme, trial);
    if (trial) {
      const row = rows[1].report as { issues: { message: string }[] };
      if (mode === 'changed') row.issues[0].message = 'More overflow than before.';
      else row.issues.length = 0;
    }
    return rows;
  });
  const result = await inspectComponent({ definitionId, suggestRepairs: 'width' }, state, host);
  expect(inspect).toHaveBeenCalledTimes(2);
  expect(result.content).not.toHaveProperty('repair');
  expect(result.content).toHaveProperty('repairUnavailable');
});

it('never hides a contrast regression in the long text case behind an unchanged first case', async () => {
  const { inspect, definitionId, state, measure } = fixture();
  const host = { inspectComponent: inspect, revision: () => 3 } as unknown as ToolHost;
  inspect.mockImplementation(async (steps, scheme, trial) => {
    const rows = await measure(steps, undefined, scheme, trial);
    if (trial) {
      const row = rows[2].report as { issues: { message: string }[] };
      row.issues[0].message = 'The longer text is now even harder to read.';
    }
    return rows;
  });
  const result = await inspectComponent({ definitionId, suggestRepairs: 'width' }, state, host);
  expect(inspect).toHaveBeenCalledTimes(2);
  expect(result.content).not.toHaveProperty('repair');
  expect(result.content).toHaveProperty('repairUnavailable');
});

it.each(['hours', 'panel'])('tests the theme’s inverse foreground for a dark phone backdrop on %s', async (nodeId) => {
  const { inspect, definitionId, state } = fixture();
  const nodes = state.components[definitionId].tree!.nodes;
  nodes.hours.styles!.phone = {};
  nodes[nodeId].styles!.phone = { background: '#181818' };
  const before = structuredClone(state);
  const host = { inspectComponent: inspect, revision: () => 3 } as unknown as ToolHost;
  const result = await inspectComponent({ definitionId, suggestRepairs: 'contrast' }, state, host);
  expect(result.content).toMatchObject({
    repair: {
      checked: 4,
      remaining: 1,
      changes: [{ input: { nodeId: 'hours', property: 'color', scope: 'phone', value: { token: 'color.on-inverse' } } }]
    }
  });
  expect(inspect).toHaveBeenCalledTimes(2);
  expect(state).toEqual(before);
});
