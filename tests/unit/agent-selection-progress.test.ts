import { describe, expect, it } from 'vitest';
import { assignmentKeyFor, settledPageMoves } from '@agent/orchestrator-prompts';
import type { ProjectState } from '@shared/types';
import type { CanonicalModelRequest } from '@agent/types';
import { call, calls, finish, setup, useTempDirs } from './helpers/agent-harness';

useTempDirs();

function hero(s: ProjectState) {
  const home = s.pages[s.site.homePageId];
  return {
    selection: { owner: { kind: 'page' as const, id: home.id }, nodeId: home.rootIds[0], instancePath: [] },
    selectionLabel: 'Hero'
  };
}

const heading = (id: string, heading: string) => call(id, 'update_selected_props', { props: { heading } });
const lastResult = (r: CanonicalModelRequest) => {
  const last = r.items.at(-1);
  if (last?.kind !== 'tool_result') throw new Error('The next turn must answer the call.');
  return JSON.parse(last.content);
};

describe('Progress after editing the selection', () => {
  it('acknowledges a repeated assignment at this revision once without writing again, then allows other work', async () => {
    const env = await setup([
      () => [call('a', 'update_selected_props', { props: { heading: 'New', eyebrow: 'Updated' } })],
      () => [call('b', 'update_selected_props', { props: { eyebrow: 'Updated', heading: 'New' } })],
      () => [heading('c', 'Final')],
      () => finish('Changed both lines.')
    ]);
    const { result } = await env.run('Change the heading and eyebrow.', hero(env.session.state));
    expect(lastResult(env.adapter.requests[2])).toMatchObject({ ok: true, revision: 1, alreadyApplied: true });
    expect(result).toMatchObject({ status: 'completed', canUndo: true });
    expect(env.session.revision).toBe(2);
  });

  it('does not write the same scalar property twice when only expectedRevision changes', async () => {
    const edit = (id: string) => {
      const { session } = env;
      const { owner, nodeId } = hero(session.state).selection;
      return [
        call(id, 'apply_operations', {
          expectedRevision: session.revision,
          operations: [{ type: 'instance.setProp', owner, nodeId, prop: 'heading', value: 'Summer' }]
        })
      ];
    };
    const env: Awaited<ReturnType<typeof setup>> = await setup([
      () => edit('first'),
      () => edit('repeat'),
      () => finish('Updated the heading.')
    ]);
    const { result } = await env.run('Change the hero heading to Summer.');
    expect(lastResult(env.adapter.requests[2])).toMatchObject({ ok: true, revision: 1, alreadyApplied: true });
    expect(env.session.revision).toBe(1);
    expect(result).toMatchObject({ status: 'completed', canUndo: true });
  });

  it('acknowledges identical settled page moves without incrementing the revision or moving again', async () => {
    const move = (id: string) => [call(id, 'apply_operations', { expectedRevision: env.session.revision, operations: ops })];
    const env: Awaited<ReturnType<typeof setup>> = await setup([
      () => move('move'),
      () => move('repeat'),
      () => finish('Reordered the two sections.')
    ]);
    const state = structuredClone(env.session.state);
    const page = state.pages[state.site.homePageId];
    const owner = { kind: 'page' as const, id: page.id };
    const ops = [page.rootIds[2], page.rootIds[1]].map((nodeId, index) => ({ type: 'node.move' as const, owner, nodeId, index }));
    expect(settledPageMoves(state, ops)).toBe(false);
    const { result, runId } = await env.run('Move the third section to the top and put the second one next.');
    expect(lastResult(env.adapter.requests[2])).toMatchObject({ ok: true, revision: 1, alreadyApplied: true });
    expect(result).toMatchObject({ status: 'completed', canUndo: true });
    expect(env.session.revision).toBe(1);
    expect(settledPageMoves(env.session.state, ops)).toBe(true);
    expect(settledPageMoves(env.session.state, [ops[0], { ...ops[1], index: 0 }])).toBe(false);
    expect(settledPageMoves(env.session.state, [{ ...ops[0], slot: 'body' }])).toBe(false);
    expect(await env.orch.undoTurn(runId)).toEqual({ ok: true });
    expect(env.session.state).toEqual(state);
  });

  it('keeps stale revisions, inserts, structured values and changed scope out of the repeat shortcut', () => {
    const op = { type: 'instance.setProp', owner: { kind: 'page', id: 'p' }, nodeId: 'hero', prop: 'heading', value: 'Summer' };
    const key = (patch: Record<string, unknown>) =>
      assignmentKeyFor('apply_operations', JSON.stringify({ expectedRevision: 7, operations: [op], ...patch }), 7);
    expect(key({})).toBeTruthy();
    expect(key({ expectedRevision: 6 })).toBeNull();
    expect(key({ operations: [] })).toBeNull();
    expect(key({ operations: [op, { type: 'node.insert' }] })).toBeNull();
    expect(key({ operations: [{ ...op, value: [] }] })).toBeNull();
    expect(key({ scope: { kind: 'page', targetIds: ['p'] } })).not.toEqual(key({}));
  });

  const componentRun = async (turns: Parameters<typeof setup>[0]) => {
    const env = await setup(turns, {
      managed: ['hero.split'],
      capabilities: { toolCalling: 'constrained-json', contextWindowTokens: 32_000 }
    });
    const made = await env.session.apply(
      { operations: [{ type: 'component.fork', definitionId: 'foundation.hero.split' }] },
      { label: 'Edit everywhere', source: 'user' }
    );
    expect(made.ok).toBe(true);
    const { definitionId: id } = made.results![0] as { definitionId: string };
    const definition = env.session.state.components[id];
    return {
      ...env,
      id,
      context: { component: { id, name: definition.name } },
      before: structuredClone(env.session.state),
      revision: env.session.revision
    };
  };

  it.each(['content', 'style'])('stops an identical component %s assignment even when inspections intervene', async (mode) => {
    const apply = (n: number) =>
      mode === 'style'
        ? call('css' + n, 'style_definition_element', {
            nodeId: 'heading',
            scope: 'phone',
            styles: [{ property: 'fontSize', value: '37px' }]
          })
        : call('content' + n, 'edit_definition_node', { nodeId: 'heading', content: { text: 'Summer in the harbour' } });
    let id = '';
    const env = await componentRun(
      Array.from({ length: 7 }, (_, i) => () => [i % 2 ? call('read' + i, 'read_component', { definitionId: id }) : apply(i)])
    );
    id = env.id;
    const { result, runId } = await env.run('Update this component and check its design.', env.context);
    expect(env.adapter.requests).toHaveLength(5);
    expect(lastResult(env.adapter.requests[3])).toMatchObject({ ok: true, alreadyApplied: true, revision: env.revision + 1 });
    expect(env.session.revision).toBe(env.revision + 1);
    expect(result).toMatchObject({ status: 'partial', canUndo: true });
    expect(result?.summary).toMatch(/repeat/i);
    expect(await env.orch.undoTurn(runId)).toEqual({ ok: true });
    expect(env.session.state).toEqual(env.before);
  });

  it('does not count setting the existing component text as a change or an undo step', async () => {
    const edit = () => [call('text', 'edit_definition_node', { nodeId: 'heading', content: { text: before } })];
    let before = '';
    const env = await componentRun([edit, () => finish('The heading is already correct.')]);
    before = env.before.components[env.id].properties.heading.default as string;
    expect(typeof before).toBe('string');
    const { result } = await env.run('Keep the heading as written.', env.context);
    expect(lastResult(env.adapter.requests[1])).toMatchObject({ ok: true, changed: false, revision: env.revision });
    expect(env.session.revision).toBe(env.revision);
    expect(env.session.state).toEqual(env.before);
    expect(result?.canUndo).toBeFalsy();
  });

  it('keeps a component assignment specific to the selected style and target', () => {
    const style = (patch: Record<string, unknown>) =>
      assignmentKeyFor(
        'style_definition_element',
        JSON.stringify({ nodeId: 'heading', scope: 'phone', styles: [{ value: '37px', property: 'fontSize' }], ...patch }),
        5
      );
    expect(style({})).toBeTruthy();
    expect(style({ styles: [{ property: 'fontSize', value: '37px' }] })).toBe(style({}));
    for (const patch of [
      { scope: 'tablet' },
      { nodeId: 'body' },
      { variant: { axis: 'tone', option: 'muted' } },
      { styles: [{ property: 'fontSize', value: '38px' }] }
    ])
      expect(style(patch)).not.toBe(style({}));
    expect(style({ hoverPreset: { preset: 'lift', on: true } })).toBeNull();
    expect(
      assignmentKeyFor('edit_definition_node', JSON.stringify({ nodeId: 'content', exposeAsPart: { partId: 'copy', label: 'Copy' } }), 5)
    ).toBeNull();
  });

  it('confirms an unchanged default once across component reads and can still make another edit', async () => {
    let id = '',
      before = '';
    const edit = (name: string, value?: string) => () => [
      call(name, 'edit_definition_node', { nodeId: 'heading', content: { text: value ?? before } })
    ];
    const env = await componentRun([
      edit('same'),
      () => [call('inspect', 'read_component', { definitionId: id })],
      edit('repeat'),
      edit('new', 'Lantern walks'),
      () => finish('Updated the heading.')
    ]);
    id = env.id;
    before = env.before.components[id].properties.heading.default as string;
    const { result, runId } = await env.run('Check this heading, then change it to Lantern walks.', env.context);
    expect(lastResult(env.adapter.requests[3])).toMatchObject({ ok: true, alreadyApplied: true, changed: false, revision: env.revision });
    expect(env.session.state.components[id].properties.heading.default).toBe('Lantern walks');
    expect(env.session.revision).toBe(env.revision + 1);
    expect(result).toMatchObject({ status: 'completed', canUndo: true });
    expect(await env.orch.undoTurn(runId)).toEqual({ ok: true });
    expect(env.session.state).toEqual(env.before);
  });

  it('can restore a previous default after a different component edit', async () => {
    const edit = (id: string, text: string) => () => [call(id, 'edit_definition_node', { nodeId: 'heading', content: { text } })];
    const env = await componentRun([
      edit('first', 'At the lighthouse'),
      edit('second', 'Harbour trail'),
      edit('third', 'At the lighthouse'),
      () => finish('Retitled the heading.')
    ]);
    const { result, runId } = await env.run('Revise this heading.', env.context);
    expect(env.session.state.components[env.id].properties.heading.default).toBe('At the lighthouse');
    expect(env.session.revision).toBe(env.revision + 3);
    expect(result).toMatchObject({ status: 'completed', canUndo: true });
    expect(await env.orch.undoTurn(runId)).toEqual({ ok: true });
    expect(env.session.state).toEqual(env.before);
  });

  it('stops a selection loop promptly and keeps the checked change undoable', async () => {
    const env = await setup(Array.from({ length: 6 }, (_, i) => () => [heading(String(i), 'Rooms with character')]));
    const { result } = await env.run('Change this heading to Rooms with character.', hero(env.session.state));
    expect(env.adapter.requests).toHaveLength(3);
    expect(env.session.revision).toBe(1);
    expect(result).toMatchObject({ status: 'partial', canUndo: true });
    expect(result?.summary).toMatch(/repeat/i);
  });

  it('applies the same value again after another assignment, including within one reply', async () => {
    const env = await setup([
      () => [
        calls(
          ['a', 'update_selected_props', { props: { heading: 'First' } }],
          ['b', 'update_selected_props', { props: { heading: 'Second' } }]
        )
      ],
      () => [heading('c', 'First')],
      () => finish('Kept the first option.')
    ]);
    const { result } = await env.run('Try both and keep the first.', hero(env.session.state));
    expect(env.session.revision).toBe(3);
    expect(result?.status).toBe('completed');
  });

  it('returns an error for an empty update instead of acknowledging an edit that never happened', async () => {
    const env = await setup([
      () => [call('a', 'update_selected_props', { props: {} })],
      () => [heading('b', 'Rooms with character')],
      () => finish('Updated the heading.')
    ]);
    const { result } = await env.run('Change the heading.', hero(env.session.state));
    expect(lastResult(env.adapter.requests[1])).toMatchObject({ ok: false, error: { recoverable: true } });
    expect(result?.status).toBe('completed');
    expect(env.session.revision).toBe(1);
  });
});
