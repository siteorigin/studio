import { afterEach, it, expect } from 'vitest';
import { createStarterState } from '@catalogue/starters';
import type { LiveNote } from '@shared/live/notes';
import { rig, closeRigs } from './helpers/agent-gateway';

afterEach(closeRigs);
async function example() {
  const state = createStarterState('business', 'Coast', false);
  const page = state.pages[state.site.homePageId];
  const notes: LiveNote[] = [];
  for (const [i, text] of ['Red clay', 'Blue glaze'].entries()) {
    const id = 'n_clay' + i;
    page.rootIds.push(id);
    page.nodes[id] = { id, kind: 'text', tag: 'p', text };
    notes.push({
      id: 'pin-' + i,
      text: 'Replace "' + text + '" with "' + text + ' classes".',
      pageId: page.id,
      target: null,
      authorName: 'Pat',
      authorRole: 'viewer',
      createdAt: 100 - i,
      resolved: false
    });
  }
  const r = await rig({ state, answers: { 'notes:list': () => ({ notes, guestNotes: true }) } });
  const read = (input: object = {}) => r.call('studio_read', { operation: 'prepare_feedback', input });
  return { ...r, notes, read, page };
}
it('reviews selected comments offline, chooses a row and applies the exact wording in one undo', async () => {
  const { session, read, call, page, notes } = await example();
  const original = session.state;
  const result = await read({ page: '/', briefReview: true });
  expect(result.body).toMatchObject({
    status: 'review',
    saved: false,
    feedback: { proposed: 2 },
    prepared: expect.stringMatching(/^r_/),
    briefReview: true
  });
  const prepared = result.body.prepared;
  const details = await read({ fill: { prepared, inspect: true } });
  expect(details.body).toMatchObject({ status: 'review', revisions: [{ nodeId: 'n_clay0' }, { nodeId: 'n_clay1' }] });
  const one = await read({ fill: { prepared, keep: [2] } });
  expect(one.body).toMatchObject({ status: 'review', saved: false, feedback: { proposed: 1 } });
  const preview = one.body.preview as Record<string, unknown>;
  expect(preview).toMatchObject({ mode: 'preview', changes: expect.stringMatching(/^r_/), onlyPages: [page.id] });
  expect(await call('studio_edit', { ...preview, mode: 'apply' })).toMatchObject({ isError: true, body: { changed: false } });
  const draft = await call('studio_edit', preview);
  expect(draft.body).toMatchObject({ status: 'proposed', saved: false, confirmedRows: 1 });
  expect((await call('studio_edit', preview)).isError).toBe(true);
  expect(session.state).toBe(original);
  const applied = await call('studio_finish', {
    proposal: draft.body.proposal,
    proposalVersion: draft.body.proposalVersion,
    action: 'apply'
  });
  expect(applied.body.status).toBe('applied');
  expect(session.state.pages[page.id].nodes.n_clay0).toMatchObject({ text: 'Red clay' });
  expect(session.state.pages[page.id].nodes.n_clay1).toMatchObject({ text: 'Blue glaze classes' });
  const undo = await call('studio_act', { operation: 'undo', input: { revision: session.revision } });
  expect(undo.isError).not.toBe(true);
  expect(session.state).toEqual(original);
  expect(notes.map((n) => n.resolved)).toEqual([false, false]);
});
it('will not preview reviewed rows once a note changes or on a different connection', async () => {
  const { session, read, notes, call } = await example();
  const before = session.state;
  const result = await read({ feedback: ['pin-0'] });
  expect(result.body).toMatchObject({ status: 'review', feedback: { proposed: 1 } });
  const preview = result.body.preview as Record<string, unknown>;
  const second = await example();
  expect((await second.call('studio_edit', preview)).isError).toBe(true);
  notes[0].text = 'Leave the clay alone.';
  expect(await call('studio_edit', preview)).toMatchObject({ isError: true, body: { changed: false } });
  expect(session.state).toBe(before);
  expect((await call('studio_context')).body.proposals).toEqual([]);
});
