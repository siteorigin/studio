/**
 * Putting an agent's proposal on a project that went on changing (src/main/project/session-proposals.ts): different
 * things are both kept, one thing both changed is a conflict that names it, and nothing newer is ever overwritten.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { applyOperations } from '@pipeline/apply';
import type { EditOperation } from '@shared/ops';
import type { ProjectState } from '@shared/types';
import { mergeProposal } from '../../src/main/project/session-proposals';
import { closeRigs, rig } from './helpers/agent-gateway';

afterEach(closeRigs);

const edited = (state: ProjectState, ...operations: unknown[]): ProjectState => applyOperations(state, operations as EditOperation[]).state;
const setup = async () => {
  const { session } = await rig();
  const base = session.state;
  const [first, second] = Object.values(base.pages);
  const [a, b] = Object.values(first.nodes).filter((n) => n.kind === 'instance');
  const owner = { kind: 'page', id: first.id };
  const heading = (nodeId: string, value: string) => ({ type: 'instance.setProp', owner, nodeId, prop: 'heading', value });
  return { session, base, first, second, a, b, owner, heading };
};
const propOf = (s: ProjectState, page: string, node: string) =>
  (s.pages[page].nodes[node] as unknown as { props: Record<string, unknown> }).props.heading;

describe('merging', () => {
  it('is the proposal itself when nothing else changed', async () => {
    const { base, a, first, heading } = await setup();
    const r = mergeProposal(base, edited(base, heading(a.id, 'Mine')), base);
    expect(r).toMatchObject({ merged: false });
    expect('state' in r && propOf(r.state, first.id, a.id)).toBe('Mine');
  });

  it('keeps changes to two pages, to two elements of one page, and to an element beside one added', async () => {
    const { base, a, b, first, second, heading } = await setup();
    const next = edited(base, heading(a.id, 'Mine'));
    const live = edited(base, heading(b.id, 'Theirs'), { type: 'page.update', pageId: second.id, title: 'Renamed' });
    const r = mergeProposal(base, next, live);
    if (!('state' in r)) throw new Error(JSON.stringify(r));
    expect(r.merged).toBe(true);
    expect([propOf(r.state, first.id, a.id), propOf(r.state, first.id, b.id), r.state.pages[second.id].title]).toEqual([
      'Mine',
      'Theirs',
      'Renamed'
    ]);
  });

  it('keeps insertions in distinct gaps but refuses a reorder, removal or reused ID alongside another insertion', async () => {
    const { base } = await setup();
    const [first, second] = base.site.pageOrder;
    const next = edited(base, { type: 'page.create', title: 'Hours', pageId: 'pg_hours', afterPageId: second });
    const live = edited(base, { type: 'page.create', title: 'Directions', pageId: 'pg_directions', afterPageId: first });
    const result = mergeProposal(base, next, live);
    if (!('state' in result)) throw new Error(JSON.stringify(result));
    expect(result.state.site.pageOrder).toEqual([first, 'pg_directions', second, 'pg_hours', ...base.site.pageOrder.slice(2)]);
    const order = (pageOrder: string[]) => ({ ...live, site: { ...live.site, pageOrder } });
    for (const other of [
      [second, first, ...base.site.pageOrder.slice(2), 'pg_directions'],
      [...base.site.pageOrder.slice(1), 'pg_directions'],
      [...live.site.pageOrder, 'pg_hours'],
      [...live.site.pageOrder, 'pg_directions']
    ]) {
      expect(mergeProposal(base, next, order(other))).toMatchObject({
        conflicts: expect.arrayContaining([expect.objectContaining({ target: expect.stringMatching(/pageOrder/) })])
      });
    }
  });

  it('names an element both changed, and takes one both changed alike', async () => {
    const { base, a, heading } = await setup();
    const clash = mergeProposal(base, edited(base, heading(a.id, 'Mine')), edited(base, heading(a.id, 'Theirs')));
    expect(clash).toMatchObject({ conflicts: [expect.objectContaining({ nodeId: a.id })] });
    expect(mergeProposal(base, edited(base, heading(a.id, 'Same')), edited(base, heading(a.id, 'Same')))).toHaveProperty('state');
  });

  it('is a conflict when one side removed what the other changed, whichever did', async () => {
    const { base, a, owner, heading } = await setup();
    const changed = edited(base, heading(a.id, 'Mine'));
    const removed = edited(base, { type: 'node.remove', owner, nodeId: a.id });
    expect(mergeProposal(base, changed, removed)).toHaveProperty('conflicts');
    expect(mergeProposal(base, removed, changed)).toHaveProperty('conflicts');
  });
});

describe('merging what is easily lost', () => {
  it('never drops an entry added to a collection the proposal deletes', async () => {
    const { session } = await setup();
    const act = async (...operations: unknown[]) =>
      expect((await session.apply({ operations } as never, { label: 'By hand', source: 'user' })).error).toBeUndefined();
    await act({ type: 'collection.create', collectionId: 'posts', name: 'Posts', kind: 'editorial' });
    const base = session.state;
    const next = edited(base, { type: 'collection.remove', collectionId: 'posts' });
    expect(mergeProposal(base, next, edited(base, { type: 'site.update', name: 'Harbor' }))).toHaveProperty('state');
    await act({ type: 'entry.create', collectionId: 'posts', title: 'Newer work' });
    expect(mergeProposal(base, next, session.state)).toMatchObject({ conflicts: [{ target: expect.stringContaining('entry') }] });
    // Nor one the proposal adds to a collection deleted since.
    expect(mergeProposal(base, session.state, next)).toMatchObject({ conflicts: [{ target: expect.stringContaining('entry') }] });
  });

  it('keeps an order one side changed, and says when both did', async () => {
    const { base } = await setup();
    const id = Object.keys(base.components).find((c) => Object.keys(base.components[c].properties).length > 3)!;
    const names = Object.keys(base.components[id].properties);
    const ordered = (state: ProjectState, order: string[]): ProjectState => {
      const c = state.components[id];
      return {
        ...state,
        components: { ...state.components, [id]: { ...c, properties: Object.fromEntries(order.map((n) => [n, c.properties[n]])) } }
      };
    };
    const orderOf = (r: ReturnType<typeof mergeProposal>) => ('state' in r ? Object.keys(r.state.components[id].properties) : r);
    const mine = names.toReversed();
    const live = { ...base, components: { ...base.components, [id]: { ...base.components[id], description: 'Theirs' } } };
    const merged = mergeProposal(base, ordered(base, mine), live);
    expect(orderOf(merged)).toEqual(mine);
    expect('state' in merged && merged.state.components[id].description).toBe('Theirs');
    expect(orderOf(mergeProposal(base, live, ordered(base, mine)))).toEqual(mine);
    // One added meanwhile stays after the one it followed.
    const extra = structuredClone(base);
    const at = extra.components[id];
    const [head, ...rest] = Object.entries(at.properties);
    at.properties = Object.fromEntries([head, ['added', head[1]], ...rest]);
    const both = orderOf(mergeProposal(base, ordered(base, mine), extra)) as string[];
    expect(both.indexOf('added')).toBe(both.indexOf(names[0]) + 1);
    expect(both.filter((n) => n !== 'added')).toEqual(mine);
    const theirs = [...names.slice(1), names[0]];
    expect(mergeProposal(base, ordered(base, mine), ordered(base, theirs))).toHaveProperty('conflicts');
  });
});

describe('landing', () => {
  it('is one History step over newer work, which Undo leaves', async () => {
    const { session, base, a, b, first, heading } = await setup();
    await session.apply({ operations: [heading(b.id, 'Theirs')] } as never, { label: 'By hand', source: 'user' });
    const mine = heading(a.id, 'Mine');
    const next = edited(base, mine);
    expect(await session.landProposal(base, next, 'Unchecked')).toMatchObject({ ok: false, reason: 'refused' });
    const r = await session.landProposal(base, next, 'From an agent', { replay: async (live) => edited(live, mine) });
    expect(r).toMatchObject({ ok: true });
    expect(session.historyInfo()).toMatchObject({ undoLabel: 'From an agent' });
    await session.undo();
    expect([propOf(session.state, first.id, a.id), propOf(session.state, first.id, b.id)]).toEqual([
      propOf(base, first.id, a.id),
      'Theirs'
    ]);
  });

  it('lands nothing once it is no longer wanted', async () => {
    const { session, base, a, heading } = await setup();
    const { revision } = session;
    const next = edited(base, heading(a.id, 'Mine'));
    expect(await session.landProposal(base, next, 'Late', { stillWanted: () => false })).toMatchObject({ ok: false });
    // Called off while it was being checked.
    let asked = 0;
    for (const last of [1, 2]) {
      asked = 0;
      expect(await session.landProposal(base, next, 'Late', { stillWanted: () => ++asked <= last })).toMatchObject({ ok: false });
      expect(asked).toBe(last + 1);
    }
    expect(session.revision).toBe(revision);
  });
});
