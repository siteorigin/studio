import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, it, expect } from 'vitest';
import { createStarterState } from '@catalogue/starters';
import type { LiveNote } from '@shared/live/notes';
import { closeRigs, rig, type Rig } from './helpers/agent-gateway';

afterEach(closeRigs);

const list = (r: Rig, input: object = {}) => r.call('studio_read', { operation: 'list_notes', input });
function example() {
  const state = createStarterState('business', 'High Street', false);
  const home = state.pages[state.site.homePageId];
  const other = Object.values(state.pages).find((p) => p.id !== home.id)!;
  const notes: LiveNote[] = [];
  const add = (text: string, overrides: Partial<LiveNote> = {}) => {
    const note: LiveNote = {
      id: 'pin-' + notes.length,
      createdAt: 1234 + notes.length,
      pageId: home.id,
      authorName: 'Reader',
      authorRole: 'viewer',
      text,
      resolved: false,
      target: null,
      ...overrides
    };
    notes.unshift(note);
    return note;
  };
  const open = () => rig({ state, answers: { 'notes:list': () => ({ notes, guestNotes: true }) } });
  return { state, home, other, notes, add, open };
}

describe('feedback the agent can review', () => {
  it('can read every open note without clipping, and refuses the next page when only the notes change', async () => {
    const { home, other, notes, add, open } = example();
    for (let i = 0; i < 140; i++)
      add('Review ' + i + ' ' + '🌊'.repeat(236), { pageId: i % 3 ? home.id : other.id, resolved: i % 9 === 7 });
    const r = await open();
    const before = r.session.revision;
    const page = { pageId: home.id, status: 'open', limit: 80 };
    const { body: first } = await list(r, page);
    expect(first).toMatchObject({
      guestNotes: true,
      total: notes.filter((n) => !n.resolved && n.pageId === home.id).length,
      notesVersion: expect.any(String),
      nextOffset: expect.any(Number),
      revision: before
    });
    const rows = [];
    let body = first;
    do {
      expect(body.truncated).toBeUndefined();
      expect(body.offset).toBe(rows.length);
      expect(body.notesVersion).toBe(first.notesVersion);
      const current = body.notes as LiveNote[];
      expect(current.length).toBeGreaterThan(0);
      rows.push(...current);
      if (body.nextOffset === null) break;
      body = (await list(r, { ...page, notesVersion: first.notesVersion, offset: body.nextOffset })).body;
    } while (rows.length <= notes.length);
    expect(rows).toEqual(notes.filter((n) => !n.resolved && n.pageId === home.id));
    expect((await list(r, { status: 'resolved', limit: 2 })).body.notes).toEqual(notes.filter((n) => n.resolved).slice(0, 2));
    expect((await list(r, { pageId: other.id })).body.total).toBe(notes.filter((n) => n.pageId === other.id).length);
    notes[0].text = 'Please hold this one.';
    const changed = await list(r, { ...page, offset: first.nextOffset, notesVersion: first.notesVersion });
    expect(changed).toMatchObject({ isError: true, body: { message: expect.stringMatching(/notes changed/i) } });
    expect((await list(r)).body.notesVersion).not.toBe(first.notesVersion);
    expect(r.session.revision).toBe(before);
  });

  it('does not mistake unavailable feedback for an empty inbox', async () => {
    const r = await rig({ answers: { 'notes:list': () => null } });
    expect(await list(r)).toMatchObject({ isError: true, body: { message: expect.stringMatching(/notes/i) } });
  });

  it('can pin feedback to the exact page element and width without echoing the rest of the conversation', async () => {
    const { state, home, notes, add } = example();
    const hidden = add('Please review the whole schedule.');
    const target = { owner: { kind: 'page' as const, id: home.id }, instancePath: [], nodeId: home.rootIds[0] };
    const draft = { text: 'Review the heading at this width.', target, pageId: home.id, viewportWidth: 390 };
    const r = await rig({
      state,
      answers: {
        'notes:add': () => {
          add(draft.text, { ...draft, authorName: 'Host', authorRole: 'host' });
          return { ok: true, notes: { notes, guestNotes: true } };
        },
        'notes:resolve': () => {
          notes[0].resolved = true;
          return { ok: true, notes: { notes, guestNotes: true } };
        },
        'notes:edit': () => {
          notes[0].text = 'Check the phone layout.';
          return { ok: true, notes: { notes, guestNotes: true } };
        },
        'notes:list': () => ({ notes, guestNotes: true })
      }
    });
    const act = (operation: string, input: object) => r.call('studio_act', { operation, input });
    const reply = await act('add_note', draft);
    expect(reply.body).toMatchObject({ status: 'done', note: draft, notesVersion: expect.any(String) });
    expect(r.requests.find((q) => q.channel === 'notes:add')?.args[1]).toEqual(draft);
    const id = notes[0].id;
    expect((await act('edit_note', { id: hidden.id, text: 'Not the guest’s words.' })).isError).toBe(true);
    expect(r.asked).toHaveLength(0);
    expect((await act('edit_note', { id, text: 'Check the phone layout.' })).isError).toBe(true);
    expect(r.requests.some((q) => q.channel === 'notes:edit')).toBe(false);
    expect(r.asked[0].detail).toContain(draft.text);
    expect(r.asked[0].detail).toContain('Check the phone layout.');
    r.author.answer = (q) => q.choices[0];
    const edit = await act('edit_note', { id, text: 'Check the phone layout.' });
    expect(r.requests.at(-1)?.args).toEqual([r.settings.opening, id, 'Check the phone layout.', draft.text]);
    expect(edit.body).toMatchObject({ status: 'done', note: { id, text: 'Check the phone layout.' } });
    const resolve = await act('resolve_note', { id });
    expect(resolve.body).toMatchObject({ status: 'done', note: { id, resolved: true }, notesVersion: (await list(r)).body.notesVersion });
    expect(JSON.stringify([reply, edit, resolve])).not.toContain(hidden.text);
    expect((await list(r, { status: 'open' })).body.notes).toEqual([hidden]);
  });
});

describe('wording from pinned feedback', () => {
  const edit = (r: Rig, notesVersion: unknown, items: object[], opts = {}) =>
    r.call('studio_edit', { mode: 'preview', changes: [{ operation: 'revise_site_text', input: { items, notesVersion } }], ...opts });
  const apply = (r: Rig, body: Record<string, unknown>) =>
    r.call('studio_finish', { action: 'apply', proposal: body.proposal, proposalVersion: body.proposalVersion });

  function site() {
    const f = example();
    const { home, other, add } = f;
    const text = 'Gallery opening evening';
    const owner = { kind: 'page' as const, id: home.id };
    const pin = { owner, nodeId: 'n_new', instancePath: [] };
    for (const p of [home, other]) {
      p.nodes.n_new = { id: 'n_new', kind: 'text', tag: 'p', text };
      p.rootIds.push('n_new');
    }
    home.nodes.n_old = { id: 'n_old', kind: 'text', tag: 'p', text };
    home.rootIds.push('n_old');
    const note = add('Change “Gallery opening evening” to “Gallery opening night”.', { target: pin });
    const words = { from: text, to: 'Gallery opening night' };
    const item = { ...words, noteId: note.id };
    return { ...f, note, words, item, pin };
  }
  it('uses the pinned page and element, even if the same wording occurs elsewhere, and leaves notes open', async () => {
    const { open, home, note, words, item, notes } = site();
    const r = await open();
    const before = structuredClone(r.session.state);
    const { notesVersion } = (await list(r)).body;
    const review = await edit(r, notesVersion, [item], { mode: 'check' });
    expect(review.body).toMatchObject({
      status: 'checked',
      saved: false,
      revisions: [{ ...words, pageId: home.id, nodeId: 'n_new', noteId: note.id }]
    });
    const { body } = await edit(r, notesVersion, [item]);
    expect(body).toMatchObject({ status: 'proposed', revisions: review.body.revisions });
    expect((await apply(r, body)).body.status).toBe('applied');
    expect(r.session.state).toEqual({
      ...before,
      pages: {
        ...before.pages,
        [home.id]: {
          ...before.pages[home.id],
          nodes: { ...before.pages[home.id].nodes, n_new: { ...before.pages[home.id].nodes.n_new, text: words.to } }
        }
      }
    });
    expect(notes).toEqual([note]);
    expect(note.resolved).toBe(false);
    await r.session.undo();
    expect(r.session.state).toEqual(before);
  });

  it('never falls back to a different part, removed anchor, wrong page or resolved note', async () => {
    const { open, add, item, other, pin } = site();
    const gone = add('Out of date', { target: { ...pin, nodeId: 'n_gone' } });
    const done = add('Done', { resolved: true });
    const section = add('Other element', { target: { ...pin, nodeId: 'n_old' } });
    const r = await open();
    const { notesVersion } = (await list(r)).body;
    for (const row of [
      { ...item, page: other.id },
      { ...item, noteId: gone.id },
      { ...item, noteId: done.id },
      { ...item, noteId: 'missing' }
    ]) {
      const result = await edit(r, notesVersion, [row]);
      expect(result.body).toMatchObject({ status: 'needs_input', unresolved: [{ row: 1, reason: 'note' }] });
    }
    const limited = await edit(r, notesVersion, [{ ...item, noteId: section.id, from: 'Welcome to the hill', to: 'Our hillside shop' }]);
    expect(limited.body).toMatchObject({ status: 'needs_input', unresolved: [{ row: 1, reason: 'missing' }] });
    expect((await edit(r, undefined, [item])).isError).toBe(true);
    expect((await list(r)).body.notesVersion).toBe(notesVersion);
    expect((await r.call('studio_context')).body.proposals).toEqual([]);
  });

  it('ties a note on one component part to that exact field', async () => {
    const { home, add, open } = example();
    const node = Object.values(home.nodes).find((n) => n.kind === 'instance' && n.definitionId === 'foundation.hero.split');
    if (node?.kind !== 'instance') throw new Error('Hero required');
    node.props.eyebrow = node.props.heading = 'On the promenade';
    const note = add('Fix this heading', {
      target: { owner: { kind: 'page', id: home.id }, instancePath: [node.id], nodeId: 'heading', partId: 'heading' }
    });
    const r = await open();
    const { notesVersion } = (await list(r)).body;
    const plan = await edit(r, notesVersion, [{ from: 'On the promenade', to: 'Gallery on the promenade', noteId: note.id }]);
    expect(plan.body).toMatchObject({ status: 'proposed', revisions: [{ nodeId: node.id, prop: 'heading' }] });
    expect((await apply(r, plan.body)).body.status).toBe('applied');
    expect(r.session.state.pages[home.id].nodes[node.id]).toMatchObject({
      props: { eyebrow: 'On the promenade', heading: 'Gallery on the promenade' }
    });
  });

  it('includes only selected changes from the exact proposal and refuses a withdrawn note during capture', async () => {
    const { open, home, other, item, note } = site();
    const r = await open();
    const { notesVersion } = (await list(r)).body;
    const { body } = await edit(r, notesVersion, [item], { onlyPages: [home.id] });
    const { proposal, proposalVersion } = body;
    expect(body.status).toBe('proposed');
    if (proposalVersion !== 1) throw new Error('Expected a new proposal');
    let files = 0;
    let html = '';
    r.studio.files.saveProposalReview = async (_path, chunks, active) => {
      let output = '';
      for await (const part of chunks) output += part;
      if (!active()) return 'closed';
      files++;
      html = output;
      return 'written';
    };
    const save = (version: number, page = home.id) =>
      r.call('studio_act', {
        operation: 'export_proposal_review',
        input: {
          path: join(tmpdir(), 'opening.html'),
          proposal,
          proposalVersion: version,
          pages: [page],
          widths: [390]
        }
      });
    expect((await save(proposalVersion, other.id)).body.message).toMatch(/scope/);
    expect((await save(proposalVersion)).body).toMatchObject({ pages: [{ wording: 1 }] });
    expect(html).toContain(item.from);
    expect(html).toContain(item.to);
    for (const privateValue of [note.id, note.authorName, note.text, notesVersion, proposal]) expect(html).not.toContain(privateValue);
    const second = await edit(r, undefined, [{ from: item.to, to: 'Gallery open evening' }], { proposal, proposalVersion });
    expect(second.body.proposalVersion).toBe(2);
    expect((await save(proposalVersion)).isError).toBe(true);
    expect((await save(2)).body).toMatchObject({ pages: [{ wording: 0 }] });
    expect(html).not.toContain(item.to);
    expect(files).toBe(2);
    const original = r.studio.shoot;
    r.studio.shoot = async (...args) => {
      const result = await original(...args);
      note.text = 'Please leave the date as it is.';
      return result;
    };
    expect(await save(2)).toMatchObject({ isError: true, body: { message: expect.stringMatching(/notes changed/i) } });
    expect(files).toBe(2);
  });

  it('keeps reviewed wording available when an unrelated comment is added, edited or deleted', async () => {
    const { open, item, add, notes, home } = site();
    const old = add('Can we add a map?');
    const r = await open();
    const before = structuredClone(r.session.state);
    const { notesVersion } = (await list(r)).body;
    const { body } = await edit(r, notesVersion, [item]);
    expect(body.status).toBe('proposed');
    old.text = 'Could we add directions too?';
    const more = add('We have a new photo.');
    const { proposal, proposalVersion } = body;
    const revised = await edit(r, undefined, [{ from: item.to, to: 'Meet the artists' }], { proposal, proposalVersion });
    expect(revised.body, JSON.stringify(revised.body)).toMatchObject({ status: 'proposed', proposal, proposalVersion: 2 });
    notes.splice(notes.indexOf(old), 1);
    more.resolved = true;
    expect((await apply(r, revised.body)).body.status).toBe('applied');
    expect(r.session.state.pages[home.id].nodes.n_new).toMatchObject({ text: 'Meet the artists' });
    await r.session.undo();
    expect(r.session.state).toEqual(before);
    expect(more.resolved).toBe(true);
  });

  it.each(['first', 'second'])(
    'keeps both dependencies when an extension uses another pinned note and the %s is changed',
    async (which) => {
      const { open, item, note, add, other } = site();
      const r = await open();
      const before = r.session.state;
      const first = await edit(r, (await list(r)).body.notesVersion, [item]);
      expect(first.body.status).toBe('proposed');
      const second = add('Call it an exhibition', { pageId: other.id });
      const extension = await edit(r, (await list(r)).body.notesVersion, [{ from: item.from, to: 'Exhibition', noteId: second.id }], {
        proposal: first.body.proposal,
        proposalVersion: first.body.proposalVersion
      });
      expect(extension.body, JSON.stringify(extension.body)).toMatchObject({ status: 'proposed', proposalVersion: 2 });
      (which === 'first' ? note : second).text = 'Leave it alone.';
      expect(await apply(r, extension.body)).toMatchObject({ isError: true, body: { message: expect.stringMatching(/notes changed/i) } });
      expect(r.session.state).toBe(before);
      expect(r.session.historyInfo().canUndo).toBe(false);
    }
  );

  it('catches a withdrawal after the last note read, before the project is committed', async () => {
    const { open, item, note } = site();
    const r = await open();
    const before = r.session.state;
    const { body } = await edit(r, (await list(r)).body.notesVersion, [item]);
    expect(body.status).toBe('proposed');
    const land = r.session.landProposal.bind(r.session);
    r.session.landProposal = (a, b, label, opts) =>
      land(a, b, label, {
        ...opts,
        refusal: async (live) => {
          const result = await opts?.refusal?.(live);
          expect(result).toBeNull();
          note.resolved = true;
          return result ?? null;
        }
      });
    expect(await apply(r, body)).toMatchObject({
      isError: true,
      body: { changed: false, message: expect.stringMatching(/notes changed/i) }
    });
    expect(note.resolved).toBe(true);
    expect(r.session.state).toBe(before);
    expect(r.session.historyInfo().canUndo).toBe(false);
  });

  it('sees a pending resolution of the selected note while History is draining', async () => {
    const { open, item, note } = site();
    const r = await open();
    const before = r.session.state;
    const { body } = await edit(r, (await list(r)).body.notesVersion, [item]);
    expect(body.status).toBe('proposed');
    r.session.notesPending = () => [{ id: 'next', direction: 'forward', changes: [{ kind: 'resolve', id: note.id, resolved: true }] }];
    expect(await apply(r, body)).toMatchObject({
      isError: true,
      body: { changed: false, message: expect.stringMatching(/notes changed/i) }
    });
    expect(r.session.state).toBe(before);
  });

  it('checks the requested comment at the last file check after the review has been rendered', async () => {
    const { open, item, note, home, add } = site();
    const r = await open();
    const { body } = await edit(r, (await list(r)).body.notesVersion, [item], { onlyPages: [home.id] });
    expect(body.status).toBe('proposed');
    let saved = false;
    let checked = false;
    r.studio.files.saveProposalReview = async (_path, chunks, active) => {
      let size = 0;
      for await (const part of chunks) size += part.length;
      expect(size).toBeGreaterThan(0);
      add('An unrelated comment.');
      expect(active()).toBe(true);
      checked = true;
      note.text = 'Do not use these words.';
      if (!active()) return 'closed';
      saved = true;
      return 'written';
    };
    const result = await r.call('studio_act', {
      operation: 'export_proposal_review',
      input: {
        path: join(tmpdir(), 'gallery.html'),
        proposal: body.proposal,
        proposalVersion: body.proposalVersion,
        pages: [home.id],
        widths: [390]
      }
    });
    expect(checked).toBe(true);
    expect(saved).toBe(false);
    expect(result).toMatchObject({ isError: true, body: { message: expect.stringMatching(/notes changed/i) } });
  });

  it('checks the notes when preparing, extending and applying even without a document revision change', async () => {
    const { open, item, note } = site();
    const r = await open();
    const { notesVersion } = (await list(r)).body;
    const before = structuredClone(r.session.state);
    const revision = r.session.revision;
    const { body } = await edit(r, notesVersion, [item]);
    expect(body.status).toBe('proposed');
    const { proposal, proposalVersion } = body;
    const second = await edit(r, undefined, [{ from: item.to, to: 'Gallery open evening' }], { proposal, proposalVersion });
    expect(second.body).toMatchObject({ status: 'proposed', proposal, proposalVersion: 2 });
    note.text = 'Wait until we have spoken to the gallery.';
    const stale = { isError: true, body: { changed: false, message: expect.stringMatching(/notes changed/i) } };
    expect(await edit(r, notesVersion, [item])).toMatchObject(stale);
    expect(
      await edit(r, undefined, [{ from: 'Gallery open evening', to: 'Opening event' }], { proposal, proposalVersion: 2 })
    ).toMatchObject(stale);
    expect(await apply(r, second.body)).toMatchObject(stale);
    expect(r.session.state).toEqual(before);
    expect(r.session.revision).toBe(revision);
    expect((await r.call('studio_context')).body.proposals).toMatchObject([{ id: proposal, proposalVersion: 2 }]);
    expect((await r.call('studio_finish', { action: 'discard', proposal, proposalVersion: 2 })).body.status).toBe('discarded');
  });

  it('discards a draft if someone resolves a note during the render check', async () => {
    const { open, item, note } = site();
    const r = await open();
    const { notesVersion } = (await list(r)).body;
    r.studio.inspectPage = async () => {
      note.resolved = true;
      return { issues: [] };
    };
    expect(await edit(r, notesVersion, [item], { render: ['/'] })).toMatchObject({
      isError: true,
      body: { changed: false, message: expect.stringMatching(/notes changed/i) }
    });
    expect((await r.call('studio_context')).body.proposals).toEqual([]);
  });
});
