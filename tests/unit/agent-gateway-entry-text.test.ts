/** A connected agent identifies the article explicitly. Reading and editing
 * use the same text, block boundaries and checked operations as the editor. */
import { afterEach, expect, it } from 'vitest';
import { closeRigs, rig } from './helpers/agent-gateway';

afterEach(closeRigs);
const collectionId = 'stories';
const entryId = 'en_lunch';
const other = 'en_brunch';
const read = 'read_collection_entry';
const paragraph = (text: string) => ({ type: 'p' as const, spans: [{ text }] });
const change = (args: object, id = entryId) => ({
  operation: 'edit_entry_text',
  input: { collectionId, entryId: id, ...args }
});
const replace = { action: 'replace', block: 1, text: 'Lunch is now at the mill.' };
async function articles(middle = 'Lunch is at noon.') {
  const r = await rig();
  const setup = await r.call('studio_edit', {
    changes: [
      { operation: 'collection.create', input: { collectionId, name: 'Stories', kind: 'editorial' } },
      ...[entryId, other].map((id, i) => ({
        operation: 'entry.create',
        input: {
          collectionId,
          entryId: id,
          title: i ? 'Brunch' : 'Lunch',
          slug: i ? 'brunch' : 'lunch',
          draft: false,
          body: [paragraph('The club meets on Sundays.'), paragraph(middle), paragraph('Reservations close on Friday.')]
        }
      }))
    ]
  });
  expect(setup.body.status, JSON.stringify(setup.body)).toBe('applied');
  return r;
}
it('edits a read paragraph and appends a note in one proposal, leaving every other block and article alone', async () => {
  const r = await articles();
  const before = r.session.state;
  const changes = [change(replace), change({ action: 'add', text: 'Use the garden entrance.' })];
  const preview = () => r.call('studio_edit', { mode: 'preview', changes });
  expect((await preview()).isError).toBe(true);
  const got = await r.call('studio_read', { operation: read, input: { collectionId, entryId } });
  expect(got.body).toMatchObject({ entryId, blocks: [{ block: 0 }, { block: 1 }, { block: 2 }] });
  expect((await r.call('studio_edit', { changes: [change(replace, other)] })).isError).toBe(true);
  for (const input of [
    { ...replace, action: 'write' },
    { ...replace, action: 'remove' },
    { ...replace, entryId: undefined }
  ]) {
    expect((await r.call('studio_edit', { changes: [change(input)] })).isError).toBe(true);
  }
  const discarded = await preview();
  expect(discarded.body, JSON.stringify(discarded.body)).toMatchObject({ status: 'proposed', proposalVersion: 1 });
  expect((await r.call('studio_finish', { proposal: discarded.body.proposal, proposalVersion: 1, action: 'discard' })).body.status).toBe(
    'discarded'
  );
  const p = await preview();
  expect(p.body.status).toBe('proposed');
  expect(r.session.state).toBe(before);
  expect((await r.call('studio_finish', { proposal: p.body.proposal, proposalVersion: 1, action: 'apply' })).body.status).toBe('applied');
  const expected = structuredClone(before);
  const body = expected.collections[collectionId].entries[entryId].body!;
  body[1] = paragraph(replace.text);
  body.push(paragraph('Use the garden entrance.'));
  expect(r.session.state).toEqual(expected);
  expect((await r.call('studio_edit', { changes: [change({ action: 'remove', block: 2 })] })).isError).toBe(true);
  expect(r.session.state).toEqual(expected);
  await r.call('studio_act', { operation: 'undo', input: { revision: r.session.revision } });
  expect(r.session.state).toEqual(before);
});

it('requires a complete read before removing a long paragraph, and refuses a number shifted by an earlier step', async () => {
  const r = await articles('Fresh bread and herbs. '.repeat(215).trim());
  const initial = r.session.state;
  const page = await r.call('studio_read', { operation: read, input: { collectionId, entryId } });
  expect(typeof page.body.next).toBe('number');
  const remove = change({ action: 'remove', block: 1 });
  const partial = await r.call('studio_edit', { changes: [remove] });
  expect(partial.isError).toBe(true);
  expect(JSON.stringify(partial.body)).toMatch(/part of block/);
  await r.call('studio_read', { operation: read, input: { collectionId, entryId, offset: page.body.next } });
  const shifted = await r.call('studio_edit', { changes: [change({ action: 'remove', block: 0 }), remove] });
  expect(shifted.isError).toBe(true);
  expect(r.session.state).toBe(initial);
  const done = await r.call('studio_edit', { changes: [remove] });
  expect(done.body.status, JSON.stringify(done.body)).toBe('applied');
  const expected = structuredClone(initial);
  expected.collections[collectionId].entries[entryId].body!.splice(1, 1);
  expect(r.session.state).toEqual(expected);
});
