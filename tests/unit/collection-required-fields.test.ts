/**
 * Required fields of a collection: an author can require a field or a list's row field, an entry fills each one in
 * before it leaves drafts, and a list can then be filled from one, as the Testimonials starter's Quote is.
 */
import { describe, expect, it } from 'vitest';
import type { EditOperation } from '@shared/ops';
import type { OwnerRef, ProjectState } from '@shared/types';
import { canRequire, starterCollectionOps } from '@shared/content';
import { createStarterState } from '@catalogue/starters';
import { applyOperations } from '@pipeline/apply';
import { validateState } from '@pipeline/validate';

const run = (s: ProjectState, ...ops: EditOperation[]) => applyOperations(s, ops).state;
const refusal = (s: ProjectState, ...ops: EditOperation[]): string => {
  try {
    applyOperations(s, ops);
  } catch (e) {
    return (e as Error).message;
  }
  return '';
};
const field = (label: string, required = false) => ({ type: 'string', label, ...(required ? { required: true } : {}) });
const update = (entryId: string, rest: object) =>
  ({ type: 'entry.update', collectionId: 'notes', entryId, ...rest }) as unknown as EditOperation;
const setFields = (fields: object) => ({ type: 'collection.update', collectionId: 'notes', fields }) as unknown as EditOperation;

const notes = (required: boolean) =>
  run(
    createStarterState('business', 'Riverside Studio', false),
    {
      type: 'collection.create',
      collectionId: 'notes',
      name: 'Notes',
      kind: 'structured',
      fields: { quote: field('Quote', required), person: field('Person') }
    } as unknown as EditOperation,
    { type: 'entry.create', collectionId: 'notes', entryId: 'en_first', title: 'First' },
    { type: 'entry.create', collectionId: 'notes', entryId: 'en_second', title: 'Second' }
  );

describe('a required field', () => {
  it('is one that can be left empty', () => {
    expect(canRequire({ type: 'string', label: 'Quote', default: '' })).toBe(true);
    expect(canRequire({ type: 'number', label: 'Years', default: 0 })).toBe(false);
    expect(canRequire({ type: 'boolean', label: 'Senior', default: false })).toBe(false);
    expect(canRequire({ type: 'date', label: 'Opened', default: '' } as never)).toBe(false);
  });

  it('is filled in before an entry leaves drafts, and stays filled in while it is out of them', () => {
    const s = notes(true);
    expect(s.collections.notes.settings.fields!.quote).toMatchObject({ required: true });
    expect(refusal(s, update('en_first', { draft: false }))).toMatch(/“First” can’t leave drafts yet: Quote is required/);
    // A draft may be saved half written.
    expect(refusal(s, update('en_first', { values: { quote: '' } }))).toBe('');
    const live = run(s, update('en_first', { values: { quote: 'Superb.' }, draft: false }));
    expect(live.collections.notes.entries.en_first.draft).toBe(false);
    expect(refusal(live, update('en_first', { values: { quote: null } }))).toMatch(/Quote/);
    expect(refusal(live, update('en_first', { values: { person: 'Ana' } }))).toBe('');
  });

  it('can be required only once every entry out of drafts has it', () => {
    const live = run(notes(false), update('en_first', { draft: false }));
    const required = setFields({ quote: field('Quote', true), person: field('Person') });
    expect(refusal(live, required)).toMatch(/Quote can’t be required yet: “First” has none/);
    // The draft without one holds nothing back.
    const filled = run(live, update('en_first', { values: { quote: 'Superb.' } }), required);
    expect(filled.collections.notes.settings.fields!.quote).toMatchObject({ required: true });
  });

  it('of a list’s rows can be required once every row has it', () => {
    const facts = (required: boolean) =>
      setFields({
        facts: { type: 'list', label: 'Facts', itemLabel: 'Fact', fields: { name: field('Name', required), detail: field('Detail') } }
      });
    const rows = (name: string) => update('en_first', { values: { facts: [{ name: 'Opened' }, { name, detail: 'x' }] } });
    const s = run(notes(false), facts(false));
    expect(refusal(run(s, rows('')), facts(true))).toMatch(/Fact 2 has no Name, so it can’t be required yet/);
    expect(refusal(run(s, rows('Closed')), facts(true))).toBe('');
  });

  it('fills a testimonials section from the Testimonials starter’s Quote', () => {
    const site = createStarterState('business', 'Riverside Studio', false);
    const starter = starterCollectionOps(site, 'testimonials')!;
    const owner: OwnerRef = { kind: 'page', id: site.site.homePageId };
    const placed = applyOperations(site, [
      ...starter.ops,
      { type: 'node.insert', owner, parentId: null, componentId: 'testimonials.grid' } as EditOperation
    ]);
    const nodeId = placed.results.at(-1)!.nodeId as string;
    const node = placed.state.pages[owner.id].nodes[nodeId];
    const def = placed.state.components[(node as { definitionId: string }).definitionId];
    const [prop, list] = Object.entries(def.properties).find(([, p]) => p.type === 'list')! as [
      string,
      { fields: Record<string, { required?: boolean }> }
    ];
    const needed = Object.entries(list.fields).filter(([, f]) => f.required);
    expect(needed.map(([name]) => name)).toEqual(['quote']);
    const connected = run(placed.state, {
      type: 'instance.setListSource',
      owner,
      nodeId,
      prop,
      source: { query: { collectionId: starter.collectionId }, fields: { quote: 'field.quote' } }
    } as unknown as EditOperation);
    expect(validateState(connected).filter((d) => d.severity === 'error')).toEqual([]);
  });
});
