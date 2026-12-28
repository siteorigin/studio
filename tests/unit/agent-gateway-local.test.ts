/** An external agent may consult the active editor model without opening chat or granting the model any tools. */
import { afterEach, expect, it } from 'vitest';
import { createStarterState } from '@catalogue/starters';
import type { DeviceInput, LoadedStudent } from '@agent/on-device';
import type { ModelEvent } from '@agent/types';
import { studentModel } from '@shared/ai-students';
import { DeviceModels } from '../../src/main/on-device';
import { closeRigs, rig } from './helpers/agent-gateway';

afterEach(closeRigs);

const operation = 'ask_local_assistant';
const model = studentModel('local-2b');
const question = 'Shorten this heading for a pottery class in Muizenberg.';
const draft = 'Pottery classes in Muizenberg';
const done = (text: string): ModelEvent => ({ type: 'done', text, stopReason: 'end', toolCalls: [] });

const outsideItem = (position: number) => expect.stringMatching(new RegExp('^' + position + '-[A-Za-z0-9_-]{16}$'));

async function connected(generate?: LoadedStudent['generate']) {
  const r = await rig();
  const device = new DeviceModels();
  const inputs: DeviceInput[] = [];
  r.studio.localAssistant = () => device;
  const attach = () =>
    device.attach({
      target: 'local-2b',
      windowTokens: 16384,
      async *generate(input, signal) {
        inputs.push(input);
        if (generate) yield* generate(input, signal);
        else yield done(JSON.stringify({ text: draft }));
      }
    });
  const { state } = r.session;
  const home = state.pages[state.site.homePageId];
  const node = home.nodes[home.rootIds[0]];
  if (node.kind !== 'instance') throw new Error('No hero');
  const target = { owner: { kind: 'page' as const, id: home.id }, nodeId: node.id, partId: 'heading' };
  const query = { question, target, field: 'heading', model };
  const ask = (input: unknown = query, proposal?: unknown, signal?: AbortSignal) =>
    r.call('studio_read', { operation, input, proposal }, signal);
  return { r, inputs, attach, node, target, query, ask };
}

it('only offers a loaded on-device model and never chooses another provider', async () => {
  const { r, ask, attach, inputs } = await connected();
  expect((await r.call('studio_context')).body.can).toMatchObject({ localAssistant: { ready: false } });
  expect(await ask()).toMatchObject({ isError: true, body: { message: expect.stringMatching(/Studio One/) } });
  const release = attach();
  expect((await r.call('studio_context')).body.can).toMatchObject({ localAssistant: { ready: true, operation, model } });
  expect((await ask({ question, model: 'unavailable' })).isError).toBe(true);
  release();
  expect((await ask()).isError).toBe(true);
  r.studio.localAssistant = () => ({ error: 'AI is turned off.' });
  expect((await ask()).body.message).toBe('AI is turned off.');
  expect(inputs).toEqual([]);
  expect(r.requests).toEqual([]);
});

it('reads the exact field in a proposal and returns a reviewable change without making it', async () => {
  const { r, ask, attach, inputs, node, target } = await connected();
  attach();
  const heading = 'Weekly pottery classes at Muizenberg Beach';
  const { state, revision } = r.session;
  const first = await r.call('studio_edit', {
    mode: 'preview',
    changes: [{ operation: 'set_text', input: { target, field: 'heading', text: heading } }]
  });
  const { proposal, proposalVersion } = first.body;
  const answer = await ask(undefined, proposal);
  expect(answer.body).toMatchObject({
    kind: 'draft',
    model,
    proposal,
    proposalVersion,
    saved: false,
    changed: false,
    suggestion: { operation: 'set_text', input: { target, field: 'heading', text: draft } }
  });
  expect(inputs).toHaveLength(1);
  expect(inputs[0].tools).toEqual([]);
  expect(inputs[0].maxOutputTokens).toBeLessThanOrEqual(512);
  expect(inputs[0].messages.map((m) => m.role)).toEqual(['system', 'user']);
  const asked = JSON.stringify(inputs[0].messages);
  expect(asked).toContain(heading);
  expect(asked).toContain(question);
  expect(asked).not.toContain(state.site.name);
  expect(asked).not.toContain(target.nodeId);
  expect(asked).not.toContain(String(node.props.heading));
  expect(asked).not.toContain(String(node.props.lead));
  expect(asked).not.toContain(r.session.dir);
  const revised = await r.call('studio_edit', { proposal, proposalVersion, changes: [answer.body.suggestion] });
  expect(revised.body).toMatchObject({ proposalVersion: 2, status: 'proposed' });
  expect(r.session.state).toBe(state);
  expect(r.session.revision).toBe(revision);
  expect(r.asked).toEqual([]);
});

it('reports a verbatim answer without offering a redundant edit', async () => {
  const { ask, attach, node } = await connected(async function* () {
    yield done(JSON.stringify({ text: node.props.heading }));
  });
  attach();
  const reply = await ask();
  expect(reply.body).toMatchObject({ kind: 'unchanged', changed: false, model });
  expect(reply.body).not.toHaveProperty('suggestion');
});

it('flags changed hours in single drafts and keeps them out of batch edits', async () => {
  const wrong = 'Saturday class at 9 pm';
  const { r, ask, attach, target } = await connected(async function* () {
    yield done(JSON.stringify({ text: wrong }));
  });
  attach();
  const original = 'Join the Saturday class at 9 am';
  const field = 'heading';
  const { body } = await r.call('studio_edit', {
    mode: 'preview',
    changes: [{ operation: 'set_text', input: { target, field, text: original } }]
  });
  const { proposal, proposalVersion } = body;
  const suggestion = await ask(undefined, proposal);
  expect(suggestion.body).toMatchObject({ kind: 'advice', answer: wrong, next: expect.stringMatching(/figures/i) });
  expect(suggestion.body).not.toHaveProperty('suggestion');
  const changes = batch({ task: 'rewrite', fields: [{ target, field }], instruction: 'Make this shorter.' });
  const draft = await r.call('studio_edit', { proposal, proposalVersion, changes });
  expect(draft.body).toMatchObject({
    status: 'unchanged',
    proposalVersion,
    review: { drafts: [], skipped: [{ item: 1, reason: 'check the numbers' }] }
  });
  expect((await r.call('studio_finish', { proposal, proposalVersion, action: 'apply' })).body.status).toBe('applied');
  expect(r.session.state.pages[target.owner.id].nodes[target.nodeId]).toMatchObject({ props: { heading: original } });
});

it('gives a short opinion without guessing a field or starting a conversation', async () => {
  const { ask, r, attach, inputs, target } = await connected(async function* () {
    yield done('Keep the class location in the heading.');
  });
  attach();
  const answer = await ask({ question, target });
  expect(answer.body).toMatchObject({
    kind: 'advice',
    model,
    answer: 'Keep the class location in the heading.',
    changed: false,
    revision: r.session.revision
  });
  expect(answer.body).not.toHaveProperty('suggestion');
  expect(JSON.stringify(inputs[0].messages)).toContain(r.session.state.site.name);
  expect((await ask({ question })).body.kind).toBe('advice');
  expect(inputs[1].messages).toHaveLength(2);
  expect(JSON.stringify(inputs[1])).not.toContain('Keep the class location');
  expect(r.requests).toEqual([]);
});

it('rejects invalid, hidden and overlong inputs before asking the model', async () => {
  const { ask, attach, inputs, query, target } = await connected();
  attach();
  for (const input of [
    { question, field: 'heading' },
    { question: '   ' },
    { question: 'x'.repeat(8192) },
    { ...query, field: 'lead' },
    { ...query, field: 'constructor' },
    { ...query, target: { ...target, partId: 'missing' } },
    { ...query, target: { ...target, itemId: 'missing' } },
    { ...query, tools: ['publish_website'] },
    { ...query, apply: true }
  ])
    expect((await ask(input)).isError, JSON.stringify(input).slice(0, 100)).toBe(true);
  expect(inputs).toEqual([]);
});

it('discards unfinished replies, tool calls and malformed copy without executing anything', async () => {
  const replies: ModelEvent[] = [
    { type: 'done', stopReason: 'max_tokens', text: 'partial', toolCalls: [] },
    { type: 'done', stopReason: 'tool_use', text: '', toolCalls: [{ id: 'go', name: 'publish_website', arguments: '{}' }] },
    done('Here is my suggestion'),
    done('{"text":"draft","operation":"delete_version"}'),
    done('{"text":" "}'),
    { type: 'error', code: 'unreachable', message: 'Private native diagnostic' }
  ];
  const { ask, r, attach } = await connected(async function* () {
    yield replies.shift()!;
  });
  attach();
  const before = r.session.state;
  while (replies.length) {
    const out = await ask();
    expect(out.isError).toBe(true);
    expect(JSON.stringify(out)).not.toContain('Private native diagnostic');
    expect(out.body).not.toHaveProperty('suggestion');
  }
  expect(r.session.state).toBe(before);
  expect(r.requests).toEqual([]);
});

it.each(['cancel', 'switch project', 'reload model', 'edit', 'revise proposal'])('drops late advice after %s', async (reason) => {
  let finish!: () => void;
  const wait = new Promise<void>((resolve) => (finish = resolve));
  const { ask, r, attach, target, inputs } = await connected(async function* () {
    await wait;
    yield done(JSON.stringify({ text: draft }));
  });
  const release = attach();
  const controller = new AbortController();
  const changes = [{ operation: 'set_text', input: { target, field: 'heading', text: 'A later choice' } }];
  const first = reason === 'revise proposal' ? await r.call('studio_edit', { mode: 'preview', changes }) : undefined;
  const pending = ask(undefined, first?.body.proposal, controller.signal);
  try {
    await expect.poll(() => inputs.length).toBe(1);
    expect((await ask()).body.message).toMatch(/busy/);
    if (reason === 'cancel') controller.abort();
    if (reason === 'switch project') r.settings.opening = 'another';
    if (reason === 'reload model') {
      release();
      attach();
    }
    if (reason === 'edit') expect((await r.call('studio_edit', { changes })).body.status).toBe('applied');
    if (first)
      expect(
        (
          await r.call('studio_edit', {
            proposal: first.body.proposal,
            proposalVersion: 1,
            changes: [{ operation: 'set_text', input: { target, field: 'heading', text: 'Another revision' } }]
          })
        ).body.proposalVersion
      ).toBe(2);
  } finally {
    finish();
  }
  const late = await pending;
  expect(late.isError).toBe(true);
  expect(JSON.stringify(late)).not.toContain(draft);
});

const batch = (input: unknown) => [{ operation: 'draft_site_copy', input }];

it('refuses a description based on old page text even when the author never touched the description', async () => {
  const { r, attach, target, inputs } = await connected();
  attach();
  const pageId = target.owner.id;
  const changes = batch({ task: 'search_descriptions', pages: [pageId], replaceExisting: true });
  const preview = await r.call('studio_edit', { changes });
  expect(preview.body.status).toBe('proposed');
  const { proposal } = preview.body;
  const correction = await r.call('studio_edit', {
    proposal,
    proposalVersion: 1,
    changes: correct({ item: 1, text: 'Our pottery classes.' })
  });
  expect(correction.body.proposalVersion).toBe(2);
  const edited = await r.call('studio_edit', {
    changes: [{ operation: 'set_text', input: { target, field: 'heading', text: 'Painting lessons in Paarl' } }]
  });
  expect(edited.body.status).toBe('applied');
  const { state, revision } = r.session;
  const reply = await r.call('studio_finish', { proposal, proposalVersion: 2, action: 'apply' });
  expect(reply.body).toMatchObject({ status: 'refused', changed: false, revision, message: expect.stringMatching(/source/i) });
  expect(reply.body.message).toContain(pageId);
  expect(r.session.state).toEqual(state);
  expect(inputs).toHaveLength(1);
});

it('keeps an unrelated edit when the agent leaves the affected document out of its batch', async () => {
  const { r, attach, target, inputs } = await connected(async function* () {
    yield done(JSON.stringify({ text: inputs.length === 1 ? 'Browse the pottery range.' : draft }));
  });
  attach();
  const home = target.owner.id;
  const other = r.session.state.site.pageOrder.find((id) => id !== home)!;
  const changes = batch({ task: 'search_descriptions', pages: [home, other], replaceExisting: true });
  const {
    body: { proposal }
  } = await r.call('studio_edit', { changes });
  const trimmed = await r.call('studio_edit', { proposal, proposalVersion: 1, changes: correct({ item: 1, text: null }) });
  expect(trimmed.body.review).toMatchObject({ remaining: [2] });
  const edited = await r.call('studio_edit', {
    changes: [{ operation: 'set_text', input: { target, field: 'heading', text: 'Painting lessons in Paarl' } }]
  });
  expect(edited.body.status).toBe('applied');
  const { state } = r.session;
  const reply = await r.call('studio_finish', { proposal, proposalVersion: 2, action: 'apply' });
  expect(reply.body).toMatchObject({ status: 'applied', merged: expect.any(String) });
  expect(r.session.state.pages[home]).toEqual(state.pages[home]);
  expect(r.session.state.pages[other].seo?.description).toBe(draft);
  expect(inputs).toHaveLength(2);
});

it('turns a set of page descriptions into one proposal and one Undo without another trip through the agent', async () => {
  const words = ['Collection days and the weekly workshops at our studio.', 'Plan a visit to the gallery and find a class.'];
  const { r, inputs, attach } = await connected(async function* () {
    yield done(JSON.stringify({ text: words[inputs.length - 1] }));
  });
  attach();
  const { state, revision } = r.session;
  const ids = state.site.pageOrder.slice(0, 2);
  const request = { key: 'descriptions', changes: batch({ task: 'search_descriptions', pages: ids, replaceExisting: true }) };
  const draft = await r.call('studio_edit', request);
  expect(draft.body, JSON.stringify(draft.body)).toMatchObject({
    saved: false,
    status: 'proposed',
    proposalVersion: 1,
    review: {
      requests: 2,
      model,
      drafts: ids.map((id, n) => ({ item: n + 1, route: state.pages[id].route, text: words[n] })),
      skipped: []
    }
  });
  expect(r.session.revision).toBe(revision);
  const again = await r.call('studio_edit', request);
  expect(again.body).toMatchObject({ proposal: draft.body.proposal, repeated: true });
  expect(inputs).toHaveLength(2);
  for (const request of inputs) {
    expect(request.tools).toEqual([]);
    const prompt = JSON.stringify(request.messages);
    expect(prompt).not.toContain(r.session.dir);
    expect(prompt).not.toContain(state.site.homePageId);
  }
  expect(r.session.state).toBe(state);
  const applied = await r.call('studio_finish', { action: 'apply', proposal: draft.body.proposal, proposalVersion: 1 });
  expect(applied.body.status).toBe('applied');
  const expected = structuredClone(state);
  for (const [n, id] of ids.entries()) expected.pages[id].seo = { ...expected.pages[id].seo, description: words[n] };
  expect(r.session.state).toEqual(expected);
  await r.call('studio_act', { operation: 'undo', input: { revision: r.session.revision } });
  expect(r.session.state).toEqual(state);
});

it('reviews named rewrites from a proposal while keeping prices, scope and every other field intact', async () => {
  const { r, target, inputs, attach } = await connected(async function* () {
    yield done(JSON.stringify({ text: inputs.length === 1 ? 'Saturday classes at the wheel' : 'Start at R200 per person' }));
  });
  attach();
  const state = r.session.state;
  const named = (field: string, text: string) => ({ operation: 'set_text', input: { target: { ...target, partId: field }, field, text } });
  const pending = await r.call('studio_edit', {
    mode: 'preview',
    onlyPages: [target.owner.id],
    changes: [named('heading', 'Learn to throw clay on a Saturday'), named('lead', 'R350 per person')]
  });
  expect(pending.body.status).toBe('proposed');
  const fields = ['heading', 'lead'].map((field) => ({ target: { ...target, partId: field }, field }));
  const changes = batch({ task: 'rewrite', instruction: 'Shorten this for the class timetable.', fields });
  const draft = await r.call('studio_edit', { proposal: pending.body.proposal, proposalVersion: 1, changes });
  expect(draft.body, JSON.stringify(draft.body)).toMatchObject({
    saved: false,
    proposal: pending.body.proposal,
    proposalVersion: 2,
    onlyPages: [target.owner.id],
    review: {
      requests: 2,
      drafts: [{ item: 1, text: 'Saturday classes at the wheel' }],
      skipped: [{ item: 2, reason: 'check the numbers' }]
    }
  });
  expect(draft.body).not.toHaveProperty('review.skipped.0.canRevise');
  const alterPrice = await r.call('studio_edit', {
    proposal: draft.body.proposal,
    proposalVersion: 2,
    changes: correct({ item: 2, text: 'A new price' })
  });
  expect(alterPrice.isError).toBe(true);
  expect(JSON.stringify(inputs[0].messages)).toContain('Learn to throw clay');
  expect(JSON.stringify(inputs[0].messages)).not.toContain('R350');
  expect(JSON.stringify(inputs[1].messages)).toContain('R350');
  expect(r.session.state).toBe(state);
  expect((await r.call('studio_finish', { action: 'apply', proposal: pending.body.proposal, proposalVersion: 1 })).isError).toBe(true);
  expect((await r.call('studio_finish', { action: 'apply', proposal: pending.body.proposal, proposalVersion: 2 })).body.status).toBe(
    'applied'
  );
  expect(r.session.state.pages[target.owner.id].nodes[target.nodeId]).toMatchObject({
    props: { heading: 'Saturday classes at the wheel', lead: 'R350 per person' }
  });
});

it('refuses to save automatically, guess an address, process duplicate targets or start with the wrong model', async () => {
  const { r, target, inputs, attach } = await connected();
  const job = { task: 'search_descriptions', pages: ['/'], replaceExisting: true };
  expect((await r.call('studio_edit', { changes: batch(job) })).isError).toBe(true);
  attach();
  const state = r.session.state;
  const one = { target, field: 'heading' };
  for (const changes of [
    [...batch(job), { operation: 'page.create', input: { title: 'Unrelated' } }],
    batch({ ...job, model: 'remote' }),
    batch({ ...job, pages: ['/', target.owner.id] }),
    batch({ ...job, pages: ['/missing/'] }),
    batch({ ...job, pages: Array(13).fill('/') }),
    batch({ ...job, collectionId: 'posts' }),
    batch({ ...job, task: 'excerpts' }),
    batch({ task: 'rewrite', fields: [one, one], instruction: 'Shorter' }),
    batch({ task: 'rewrite', fields: [one, { ...one, field: 'missing' }], instruction: 'Shorter' })
  ])
    expect((await r.call('studio_edit', { changes })).isError, JSON.stringify(changes)).toBe(true);
  expect((await r.call('studio_edit', { changes: batch(job), mode: 'apply' })).isError).toBe(true);
  expect(inputs).toHaveLength(0);
  expect(r.session.state).toBe(state);
  expect((await r.call('studio_context')).body.proposals).toEqual([]);
});

it('keeps extra keys, long and duplicate output out of the proposal', async () => {
  const { r, inputs, attach } = await connected(async function* () {
    yield done(
      [
        JSON.stringify({ text: 'x'.repeat(230) }),
        JSON.stringify({ text: 'Copy', operation: 'publish_website' }),
        JSON.stringify({ text: 'Review our class calendar.' }),
        JSON.stringify({ text: 'Review our class calendar.' })
      ][inputs.length - 1]
    );
  });
  attach();
  await r.call('studio_edit', { changes: [{ operation: 'page.duplicate', input: { pageId: r.session.state.site.homePageId } }] });
  const result = await r.call('studio_edit', { changes: batch({ task: 'search_descriptions', replaceExisting: true }) });
  expect(result.body, JSON.stringify(result.body)).toMatchObject({
    status: 'proposed',
    review: {
      requests: 4,
      drafts: [{ item: 3 }],
      skipped: [
        { item: 1, reason: 'over the character limit' },
        { item: 2, reason: 'expected one plain text answer' },
        { item: 4, reason: 'duplicate suggestion' }
      ]
    }
  });
  expect(r.requests).toEqual([]);
  expect(JSON.stringify(result.body)).not.toContain('publish_website');
});

it('expands one FAQ part to its item IDs, pages through a proposal and leaves every answer alone', async () => {
  const {
    r,
    target: hero,
    inputs,
    attach
  } = await connected(async function* () {
    yield done(JSON.stringify({ text: 'Question ' + 'abcde'[inputs.length - 1] + '?' }));
  });
  attach();
  const target = { owner: hero.owner, nodeId: 'n_questions', partId: 'question' };
  const made = await r.call('studio_edit', {
    changes: [{ operation: 'node.insert', input: { owner: target.owner, componentId: 'faq.list', newNodeId: target.nodeId } }]
  });
  expect(made.body, JSON.stringify(made.body)).toMatchObject({ status: 'applied' });
  const state = r.session.state;
  const original = state.pages[target.owner.id].nodes[target.nodeId];
  if (original.kind !== 'instance') throw new Error('Expected FAQ');
  const def = state.components[original.definitionId];
  const property = def.properties.items;
  if (property.type !== 'list') throw new Error('Expected FAQ items');
  const items = structuredClone(original.props.items ?? property.default) as Array<{ id: string; question: string }>;
  expect(items.length).toBeGreaterThan(2);
  const request = { task: 'rewrite_list', target, field: 'items.question', instruction: 'Write a shorter question.' };
  const mistaken = await r.call('studio_edit', {
    changes: batch({ ...request, target: { ...target, partId: 'items' } })
  });
  expect(mistaken.body.message).toContain('partId');
  expect(mistaken.body.message).toContain('items');
  for (const input of [
    { ...request, target: { ...target, itemId: items[0].id } },
    { ...request, target: { ...target, partId: 'heading' } },
    { ...request, field: 'items.answer' },
    { ...request, field: 'heading' },
    { ...request, field: 'items.missing' }
  ])
    expect((await r.call('studio_edit', { changes: batch(input) })).isError).toBe(true);
  expect(inputs).toHaveLength(0);
  const one = await r.call('studio_edit', { changes: batch({ ...request, limit: 2 }), onlyPages: [target.owner.id] });
  expect(one.body, JSON.stringify(one.body)).toMatchObject({
    status: 'proposed',
    review: { nextOffset: 2, requests: 2, drafts: items.slice(0, 2).map((i) => ({ itemId: i.id, before: i.question })) }
  });
  const proposal = one.body.proposal;
  const rest = await r.call('studio_edit', {
    proposal,
    proposalVersion: 1,
    changes: batch({ ...request, offset: 2 })
  });
  expect(rest.body, JSON.stringify(rest.body)).toMatchObject({
    status: 'proposed',
    proposalVersion: 2,
    review: { drafts: items.slice(2).map((i) => ({ itemId: i.id, before: i.question })) }
  });
  expect(rest.body.review).not.toHaveProperty('nextOffset');
  expect(inputs).toHaveLength(items.length);
  expect(JSON.stringify(inputs[0].messages)).not.toContain(items[1].question);
  expect(r.session.state).toBe(state);
  const landed = await r.call('studio_finish', { proposal, proposalVersion: 2, action: 'apply' });
  expect(landed.body.status).toBe('applied');
  const expected = structuredClone(state);
  const updated = expected.pages[target.owner.id].nodes[target.nodeId];
  if (updated.kind !== 'instance') throw new Error('No FAQ');
  updated.props.items = items.map((item, i) => ({ ...item, question: 'Question ' + 'abcde'[i] + '?' }));
  expect(r.session.state).toEqual(expected);
  await r.call('studio_act', { operation: 'undo', input: { revision: r.session.revision } });
  expect(r.session.state).toEqual(state);
});

it('lets the model select an exact sentence from the article without supplying any of the words', async () => {
  const replies = ['{"pick":2}', 'YES', '{"pick":1}', '{"pick":0}', '{"pick":1,"text":"Other words"}', '{"pick":100}'];
  const { r, attach, inputs } = await connected(async function* () {
    yield done(replies.shift()!);
  });
  attach();
  const collectionId = 'notes';
  const sentence = 'Collection is on Friday from 10 am to 4 pm.';
  const entries = ['first', 'second', 'third', 'fourth', 'fifth'].map((slug, i) => ({
    operation: 'entry.create',
    input: {
      collectionId,
      entryId: 'en_' + slug,
      slug,
      title: slug,
      draft: false,
      excerpt: 'This is an old excerpt.',
      body: [{ type: 'p', spans: [{ text: i === 4 ? 'An unfinished line' : 'Our workshop faces the sea. ' + sentence }] }]
    }
  }));
  const creation = await r.call('studio_edit', {
    changes: [{ operation: 'collection.create', input: { collectionId, name: 'Notes', kind: 'editorial' } }, ...entries]
  });
  expect(creation.body, JSON.stringify(creation.body)).toMatchObject({ status: 'applied' });
  const initial = r.session.state;
  const changes = batch({
    task: 'excerpts',
    verbatim: true,
    replaceExisting: true,
    instruction: 'When is collection?',
    pages: entries.map((e) => e.input.entryId)
  });
  const preview = await r.call('studio_edit', { changes });
  expect(preview.body, JSON.stringify(preview.body)).toMatchObject({
    status: 'proposed',
    review: {
      requests: 6,
      checks: 1,
      orderChecks: 1,
      drafts: [{ item: 1, entryId: 'en_first', text: sentence, verbatim: true }],
      skipped: [
        { item: 2, reason: 'no matching sentence', canRevise: true },
        { item: 3, reason: 'invalid sentence number' },
        { item: 4, reason: 'invalid sentence number' },
        { item: 5, reason: 'no suitable sentence' }
      ]
    }
  });
  expect(inputs).toHaveLength(6);
  expect(JSON.stringify(inputs)).not.toContain('old excerpt');
  expect(JSON.stringify(inputs[0])).toContain('When is collection?');
  expect(JSON.stringify(inputs[1])).toContain('When is collection?');
  expect(JSON.stringify(inputs[1])).toContain(sentence);
  expect(JSON.stringify(inputs[1])).not.toContain('Our workshop faces the sea.');
  const choices = (index: number) => JSON.parse(String(inputs[index].messages.at(-1)?.content)).sentences;
  expect(choices(2)).toEqual([
    { number: 0, text: expect.any(String) },
    { number: 1, text: sentence },
    { number: 2, text: 'Our workshop faces the sea.' }
  ]);
  expect(choices(0)[2].text).toBe(sentence);
  expect(r.session.state).toBe(initial);
  const invented = await r.call('studio_edit', {
    proposal: preview.body.proposal,
    proposalVersion: 1,
    changes: correct({ item: 1, text: 'Collection is on Monday.' })
  });
  expect(invented).toMatchObject({ isError: true, body: { message: expect.stringMatching(/exact sentence/) } });
  expect(inputs).toHaveLength(6);
  const applied = await r.call('studio_finish', { proposal: preview.body.proposal, proposalVersion: 1, action: 'apply' });
  expect(applied.body.status).toBe('applied');
  const expected = structuredClone(initial);
  expected.collections.notes.entries.en_first.excerpt = sentence;
  expect(r.session.state).toEqual(expected);
});

it('flags incomplete sentence lists and can narrow a long source locally before asking about a fact', async () => {
  const { r, inputs, attach } = await connected(async function* () {
    yield done('YES');
  });
  attach();
  const collectionId = 'guides';
  const statement = 'Collect preorders at the Café gate from 9 am.';
  const paragraphs = Array.from({ length: 19 }, (_, i) => 'Follow route number ' + (i + 1) + '.');
  const entries = [paragraphs.join(' '), paragraphs.join(' ').repeat(9), 'Directions for guests.'];
  const made = await r.call('studio_edit', {
    changes: [
      { operation: 'collection.create', input: { collectionId, name: 'Guides', kind: 'editorial' } },
      ...entries.map((text, i) => ({
        operation: 'entry.create',
        input: {
          collectionId,
          draft: false,
          entryId: 'en_walk' + i,
          slug: 'walk' + i,
          title: 'Walk ' + i,
          body: text + (i === 2 ? '' : '\n\n' + statement)
        }
      }))
    ]
  });
  expect(made.body.status).toBe('applied');
  const before = r.session.state;
  const request = { task: 'excerpts', pages: ['en_walk0', 'en_walk1', 'en_walk2'], verbatim: true };
  const inspect = (extra: Record<string, unknown> = {}) =>
    r.call('studio_read', { operation: 'inspect_copy_batch', input: { request: { ...request, ...extra }, sources: true } });
  const first = await inspect();
  expect(first.body.items).toMatchObject([
    { item: outsideItem(1), shortenedSource: true, sentences: paragraphs.slice(0, 18) },
    { item: outsideItem(2), shortenedSource: true },
    { item: outsideItem(3), sentences: [entries[2]] }
  ]);
  expect(JSON.stringify(first.body)).not.toContain('Café gate');
  const contains = 'CAFE\u0301 GATE';
  expect((await inspect({ contains, verbatim: false })).isError).toBe(true);
  expect((await inspect({ contains: ' ' })).isError).toBe(true);
  const narrowed = await inspect({ contains });
  expect(narrowed.body).toMatchObject({
    items: [
      { item: outsideItem(1), sentences: [statement] },
      { item: outsideItem(2), sentences: [statement] }
    ],
    skipped: [{ item: 3, reason: 'no suitable sentence' }]
  });
  expect(JSON.stringify(narrowed.body)).not.toContain('shortenedSource');
  expect(inputs).toHaveLength(0);
  const proposed = await r.call('studio_edit', {
    changes: batch({ ...request, pages: ['en_walk1'], contains, instruction: 'Where do I collect a preorder?' })
  });
  expect(proposed.body).toMatchObject({
    status: 'proposed',
    review: { checks: 1, requests: 1, drafts: [{ text: statement, verbatim: true }] }
  });
  expect(JSON.stringify(inputs)).not.toContain('Follow route');
  expect(JSON.stringify(inputs)).toContain(statement);
  expect(r.session.state).toBe(before);
  await r.call('studio_finish', { proposal: proposed.body.proposal, proposalVersion: 1, action: 'apply' });
  const expected = structuredClone(before);
  expected.collections.guides.entries.en_walk1.excerpt = statement;
  expect(r.session.state).toEqual(expected);
});

it('requires an explicit confirmation only when selecting a specific fact, and saves nothing on an ambiguous check', async () => {
  const replies = ['yes, but not for that event', '{"pick":1}'];
  const { r, attach, inputs } = await connected(async function* () {
    yield done(replies.shift()!);
  });
  attach();
  const collectionId = 'notes';
  const entryId = 'en_venue';
  const text = 'The lunch club meets at the barn.';
  const setup = await r.call('studio_edit', {
    changes: [
      { operation: 'collection.create', input: { collectionId, name: 'Notes', kind: 'editorial' } },
      {
        operation: 'entry.create',
        input: { collectionId, entryId, slug: 'venue', title: 'Lunch', draft: false, body: [{ type: 'p', spans: [{ text }] }] }
      }
    ]
  });
  expect(setup.body.status).toBe('applied');
  const initial = r.session.state;
  const request = { task: 'excerpts', pages: [entryId], verbatim: true };
  const fact = await r.call('studio_edit', { changes: batch({ ...request, instruction: 'Where do we meet for dinner?' }) });
  expect(fact.body).toMatchObject({
    status: 'unchanged',
    saved: false,
    review: { requests: 1, checks: 1, drafts: [], skipped: [{ reason: 'unconfirmed sentence' }] }
  });
  expect(fact.body).toHaveProperty('review.next', expect.stringMatching(/inspect_copy_batch/));
  expect(fact.body).not.toHaveProperty('review.skipped.0.canRevise');
  expect((await r.call('studio_context')).body.proposals).toEqual([]);
  const general = await r.call('studio_edit', { changes: batch(request) });
  expect(general.body).toMatchObject({ status: 'proposed', review: { requests: 1, drafts: [{ text }] } });
  expect(general.body.review).not.toHaveProperty('checks');
  expect(inputs).toHaveLength(2);
  expect(r.session.state).toBe(initial);
});

it.each(['{"pick":1}', '{"pick":0}', '{"pick":42}', 'a second thought'])(
  'leaves the original source intact if the local selection changes when reversed (%s)',
  async (recheck) => {
    const replies = ['{"pick":1}', 'YES', recheck];
    const { r, attach, inputs } = await connected(async function* () {
      yield done(replies.shift()!);
    });
    attach();
    const collectionId = 'notes';
    const sentences = ['The loft seats forty guests.', 'The garden seats ninety guests.'];
    const setup = await r.call('studio_edit', {
      changes: [
        { operation: 'collection.create', input: { collectionId, name: 'Notes', kind: 'editorial' } },
        {
          operation: 'entry.create',
          input: {
            collectionId,
            entryId: 'en_room',
            slug: 'room',
            title: 'Room hire',
            draft: false,
            body: sentences.map((text) => ({ type: 'p', spans: [{ text }] }))
          }
        }
      ]
    });
    expect(setup.body.status).toBe('applied');
    const start = r.session.state;
    const request = { task: 'excerpts', pages: ['en_room'], verbatim: true, instruction: 'How many guests can sit in the loft?' };
    const answer = await r.call('studio_edit', { changes: batch(request) });
    expect(answer.body).toMatchObject({
      status: 'unchanged',
      review: { requests: 3, checks: 1, orderChecks: 1, drafts: [], skipped: [{ item: 1, reason: 'inconsistent selection' }] }
    });
    expect(inputs).toHaveLength(3);
    expect(r.session.state).toBe(start);
    expect((await r.call('studio_context')).body.proposals).toEqual([]);
    const read = await r.call('studio_read', { operation: 'inspect_copy_batch', input: { request, sources: true } });
    expect(read.body.items).toMatchObject([{ item: outsideItem(1), sentences }]);
    expect(inputs).toHaveLength(3);
  }
);

it('keeps sentence numbers tied to the original proposal when checking and replacing just the uncertain suggestions', async () => {
  const replies = ['{"pick":1}', 'Yes', '{"pick":2}', '{"pick":2}', 'No'];
  const { r, attach, inputs } = await connected(async function* () {
    yield done(replies.shift()!);
  });
  const detach = attach();
  const collectionId = 'notes';
  const ids = ['en_orchard', 'en_harbour'];
  const sentences = [
    ['We sell a map of the orchard for £2.', 'A tour of the orchard costs £10.'],
    ['A tour of the harbour costs £12.', 'Harbour maps are free.']
  ];
  const setup = await r.call('studio_edit', {
    changes: [
      { operation: 'collection.create', input: { collectionId, name: 'Notes', kind: 'editorial' } },
      ...ids.map((entryId, i) => ({
        operation: 'entry.create',
        input: {
          collectionId,
          entryId,
          slug: 'tour-' + i,
          title: 'Tour ' + i,
          draft: false,
          body: [{ type: 'p', spans: [{ text: sentences[i].join(' ') }] }]
        }
      }))
    ]
  });
  expect(setup.body.status).toBe('applied');
  const before = r.session.state;
  const { body: draft } = await r.call('studio_edit', {
    changes: batch({ task: 'excerpts', pages: ids, verbatim: true, instruction: 'How much is the tour?' })
  });
  expect(draft).toMatchObject({
    status: 'proposed',
    review: {
      requests: 5,
      checks: 2,
      orderChecks: 1,
      drafts: [{ item: 1, text: sentences[0][0] }],
      skipped: [{ item: 2, canRevise: true }]
    }
  });
  expect(draft).toHaveProperty('review.next', expect.stringContaining('inspect_copy_choices'));
  detach();
  const { proposal, proposalVersion } = draft;
  if (typeof proposal !== 'string') throw new Error('Missing proposal');
  const choices = (items: number[], ref?: string) =>
    r.call('studio_read', { operation: 'inspect_copy_choices', proposal: ref, input: { items } });
  expect((await choices([1])).isError).toBe(true);
  expect((await choices([2, 2], proposal)).isError).toBe(true);
  expect((await choices([2, 3], proposal)).isError).toBe(true);
  const second = await choices([2], proposal);
  expect(second.body).toMatchObject({ proposal, proposalVersion, choices: [{ item: 2, id: ids[1], sentences: sentences[1] }] });
  expect(JSON.stringify(second.body)).not.toContain('orchard');
  const correctByNumber = (sentence: number) =>
    r.call('studio_edit', { proposal, proposalVersion, changes: correct({ item: 2, sentence: 1 }, { item: 1, sentence }) });
  for (const n of [0, 1.5, 3]) expect((await correctByNumber(n)).isError).toBe(true);
  expect((await choices([1], proposal)).body).toMatchObject({ proposalVersion, choices: [{ item: 1, sentences: sentences[0] }] });
  const fixed = await correctByNumber(2);
  expect(fixed.body).toMatchObject({
    status: 'proposed',
    proposalVersion: 2,
    review: {
      requests: 0,
      corrected: [
        { item: 2, text: sentences[1][0] },
        { item: 1, text: sentences[0][1] }
      ]
    }
  });
  expect((await correctByNumber(1)).isError).toBe(true);
  expect((await choices([1], proposal)).body).toMatchObject({ proposalVersion: 2, choices: [{ item: 1, sentences: sentences[0] }] });
  expect(r.session.state).toBe(before);
  expect((await r.call('studio_finish', { proposal, proposalVersion: 2, action: 'apply' })).body.status).toBe('applied');
  expect((await choices([1], proposal)).isError).toBe(true);
  const expected = structuredClone(before);
  expected.collections.notes.entries[ids[0]].excerpt = sentences[0][1];
  expected.collections.notes.entries[ids[1]].excerpt = sentences[1][0];
  expect(r.session.state).toEqual(expected);
  expect(inputs).toHaveLength(5);
});

it('corrects a skipped verbatim choice only from its own article, without sending either article back to the model', async () => {
  const replies = ['Yes.', 'NO'];
  const { r, attach, inputs } = await connected(async function* () {
    yield done(replies.shift()!);
  });
  attach();
  const collectionId = 'notes';
  const texts = ['Monday classes are in the barn.', 'Tuesday classes are by the mill.'];
  const ids = ['en_monday', 'en_tuesday'];
  const setup = await r.call('studio_edit', {
    changes: [
      { operation: 'collection.create', input: { collectionId, name: 'Notes', kind: 'editorial' } },
      ...ids.map((entryId, i) => ({
        operation: 'entry.create',
        input: {
          collectionId,
          entryId,
          slug: 'day-' + i,
          title: 'Lesson ' + i,
          draft: false,
          body: [{ type: 'p', spans: [{ text: texts[i] }] }]
        }
      }))
    ]
  });
  expect(setup.body.status, JSON.stringify(setup.body)).toBe('applied');
  const initial = r.session.state;
  const { body } = await r.call('studio_edit', {
    changes: batch({ task: 'excerpts', pages: ids, verbatim: true, instruction: 'Choose a location.' })
  });
  expect(body).toMatchObject({
    status: 'proposed',
    review: { requests: 2, checks: 2, skipped: [{ item: 2, reason: 'unconfirmed sentence', canRevise: true }] }
  });
  const fix = (text: string) => r.call('studio_edit', { proposal: body.proposal, proposalVersion: 1, changes: correct({ item: 2, text }) });
  expect(await fix(texts[0])).toMatchObject({ isError: true, body: { message: expect.stringMatching(/exact sentence/) } });
  expect((await fix(texts[1])).body).toMatchObject({ status: 'proposed', proposalVersion: 2, review: { requests: 0, remaining: [1, 2] } });
  expect(r.session.state).toBe(initial);
  expect(inputs).toHaveLength(2);
  expect((await r.call('studio_finish', { proposal: body.proposal, proposalVersion: 2, action: 'apply' })).body.status).toBe('applied');
  const expected = structuredClone(initial);
  for (const [i, id] of ids.entries()) expected.collections.notes.entries[id].excerpt = texts[i];
  expect(r.session.state).toEqual(expected);
});

it('inspects the same eligible excerpts without a model and accepts only numbered verbatim choices', async () => {
  const { r, inputs } = await connected();
  const collectionId = 'events';
  const opening = 'The studio opens on Friday.';
  const second = 'Our first class meets at the pier.';
  const entries = ['current', 'draft', 'booked', 'empty'];
  const made = await r.call('studio_edit', {
    changes: [
      { operation: 'collection.create', input: { collectionId, name: 'Events', kind: 'editorial' } },
      ...entries.map((slug) => ({
        operation: 'entry.create',
        input: {
          collectionId,
          entryId: 'en_' + slug,
          title: slug,
          slug,
          draft: slug === 'draft',
          ...(slug === 'booked' ? { excerpt: 'Keep this sentence.' } : {}),
          body:
            slug === 'empty' ? [] : [{ type: 'p', spans: [{ text: slug === 'current' ? opening + ' ' + second : 'Private material.' }] }]
        }
      }))
    ]
  });
  expect(made.body.status).toBe('applied');
  const before = r.session.state;
  const request = { task: 'excerpts', collectionId, verbatim: true };
  const inspect = (extra: Record<string, unknown> = {}) =>
    r.call('studio_read', { operation: 'inspect_copy_batch', input: { request, ...extra } });
  const listing = await inspect();
  expect(listing.body.items).toEqual([expect.objectContaining({ entryId: 'en_current' })]);
  expect(JSON.stringify(listing.body)).not.toContain(opening);
  const sources = await inspect({ sources: true });
  expect(sources.body.skipped).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ entryId: 'en_empty', reason: 'no source text' }),
      expect.objectContaining({ entryId: 'en_booked', reason: 'already written' })
    ])
  );
  expect(JSON.stringify(sources.body)).not.toContain('Private material');
  expect(JSON.stringify(sources.body)).not.toContain('en_draft');
  const [{ item, sentences }] = sources.body.items as Array<{ item: string; sentences: string[] }>;
  expect(sentences).toEqual([opening, second]);
  const declined = await inspect({ replacements: [{ item, skip: true }] });
  expect(declined.body).toMatchObject({ changes: [], omitted: [item] });
  expect((await inspect({ replacements: [{ item, skip: true, sentence: 1 }] })).isError).toBe(true);
  for (const replacements of [
    [{ item, sentence: 3 }],
    [{ item, text: second }],
    [
      { item, sentence: 1 },
      { item, sentence: 2 }
    ],
    [{ item: 0, sentence: 1 }]
  ]) {
    expect((await inspect({ replacements })).isError).toBe(true);
  }
  const supplied = await inspect({ replacements: [{ item, sentence: 2 }] });
  expect(supplied.body.changes).toEqual([
    {
      operation: 'entry.update',
      fromCopy: expect.stringMatching(/^v[A-Za-z0-9_-]{16}$/),
      input: { collectionId, entryId: 'en_current', excerpt: second }
    }
  ]);
  expect((await r.call('studio_context')).body.proposals).toEqual([]);
  const checked = await r.call('studio_edit', { changes: supplied.body.changes, mode: 'check' });
  expect(checked.body.status).toBe('checked');
  expect(r.session.state).toBe(before);
  expect(inputs).toEqual([]);
});

it('uses the same named fields for batch inspection and local drafts without starting the model during inspection', async () => {
  const { r, inputs, attach, target } = await connected();
  attach();
  const request = { task: 'rewrite', fields: [{ target, field: 'heading' }], instruction: 'Make the heading shorter.' };
  const inspect = (replacements?: unknown[]) =>
    r.call('studio_read', { operation: 'inspect_copy_batch', input: { request, sources: true, replacements } });
  const first = await inspect();
  expect(first.body.items).toMatchObject([{ item: outsideItem(1), source: expect.any(String) }]);
  const [{ item }] = first.body.items as Array<{ item: string }>;
  const supplied = await inspect([{ item, text: draft }]);
  expect(supplied.body.changes).toMatchObject([{ operation: 'set_text', input: { field: 'heading', target, text: draft } }]);
  expect((await inspect([{ item, sentence: 1 }])).isError).toBe(true);
  expect((await inspect([{ item, text: 'One\ntwo' }])).isError).toBe(true);
  const roundTrip = await r.call('studio_edit', { mode: 'check', changes: JSON.parse(JSON.stringify(supplied.body.changes)) });
  expect(roundTrip.body.status, JSON.stringify(roundTrip.body)).toBe('checked');
  expect(inputs).toHaveLength(0);
  const proposed = await r.call('studio_edit', { changes: batch(request) });
  expect(proposed.body).toMatchObject({ status: 'proposed', review: { requests: 1, drafts: [{ text: draft, item: 1 }] } });
  expect(inputs).toHaveLength(1);
});

it('only drafts missing public excerpts and never reads an unpublished article into the model', async () => {
  const { r, attach, inputs } = await connected();
  attach();
  const collectionId = 'notes';
  const text = 'Our Saturday session is about throwing pots.';
  const made = await r.call('studio_edit', {
    changes: [
      { operation: 'collection.create', input: { collectionId, name: 'Notes', kind: 'editorial' } },
      ...['first', 'second', 'hidden'].map((slug) => ({
        operation: 'entry.create',
        input: {
          collectionId,
          entryId: 'en_' + slug,
          title: slug,
          slug,
          draft: slug === 'hidden',
          ...(slug === 'first' ? { excerpt: 'An existing excerpt.' } : {}),
          body: [{ type: 'p', spans: [{ text: slug === 'hidden' ? 'Unfinished manuscript' : text }] }]
        }
      }))
    ]
  });
  expect(made.body, JSON.stringify(made.body)).toMatchObject({ status: 'applied' });
  const state = r.session.state;
  const task = 'excerpts';
  const response = await r.call('studio_edit', { changes: batch({ task, collectionId }) });
  expect(response.body, JSON.stringify(response.body)).toMatchObject({
    status: 'proposed',
    review: {
      requests: 1,
      drafts: [{ collectionId, entryId: 'en_second', text: draft, sourceQuote: expect.stringContaining(text) }],
      skipped: [{ entryId: 'en_first', reason: 'already written' }]
    }
  });
  expect(JSON.stringify(inputs)).not.toContain('Unfinished manuscript');
  expect(JSON.stringify(inputs)).not.toContain('An existing excerpt');
  const proposal = response.body.proposal;
  const again = await r.call('studio_edit', { changes: batch({ task, collectionId }), proposal, proposalVersion: 1 });
  expect(again.body).toMatchObject({ status: 'unchanged', proposalVersion: 1, review: { requests: 0, drafts: [] } });
  expect((await r.call('studio_edit', { changes: batch({ task, pages: ['en_hidden'] }) })).isError).toBe(true);
  expect(inputs).toHaveLength(1);
  await r.call('studio_finish', { proposal, proposalVersion: 1, action: 'apply' });
  const expected = structuredClone(state);
  expected.collections.notes.entries.en_second.excerpt = draft;
  expect(r.session.state).toEqual(expected);
});

it('keeps the publication date, layout copy and previous excerpt out of the material for a new excerpt', async () => {
  const { r, attach, inputs } = await connected();
  attach();
  const collectionId = 'classes';
  const entryId = 'en_lino';
  const title = 'Linocut';
  const text = 'Bring a lino block to Bridge House.';
  const made = await r.call('studio_edit', {
    changes: [
      { operation: 'collection.create', input: { collectionId, name: 'Courses', kind: 'editorial' } },
      {
        operation: 'entry.create',
        input: {
          collectionId,
          entryId,
          title,
          slug: 'lino',
          draft: false,
          publishedAt: '2021-02-14',
          excerpt: 'An earlier class at the mill.',
          body: [{ type: 'p', spans: [{ text }] }]
        }
      }
    ]
  });
  expect(made.body, JSON.stringify(made.body)).toMatchObject({ status: 'applied' });
  const preview = await r.call('studio_edit', { changes: batch({ task: 'excerpts', pages: [entryId], replaceExisting: true }) });
  expect(preview.body).toMatchObject({ status: 'proposed', review: { drafts: [{ sourceQuote: title + '\n' + text }] } });
  expect(inputs).toHaveLength(1);
  expect(JSON.stringify(inputs)).not.toMatch(/2021|earlier class/);
});

it.each(['changed', 'unpublished'])('never lands an excerpt after the source article was %s', async (reason) => {
  const { r, attach, inputs } = await connected();
  attach();
  const collectionId = 'notes';
  const entryId = 'en_studio';
  const paragraph = (text: string) => [{ type: 'p', spans: [{ text }] }];
  const made = await r.call('studio_edit', {
    changes: [
      { operation: 'collection.create', input: { collectionId, name: 'Notes', kind: 'editorial' } },
      {
        operation: 'entry.create',
        input: { collectionId, entryId, title: 'Weekends', slug: 'weekends', draft: false, body: paragraph('Clay lessons by the beach.') }
      }
    ]
  });
  expect(made.body.status).toBe('applied');
  const preview = await r.call('studio_edit', { changes: batch({ task: 'excerpts', pages: [entryId] }) });
  expect(preview.body, JSON.stringify(preview.body)).toMatchObject({ status: 'proposed' });
  const { proposal } = preview.body;
  const extended = await r.call('studio_edit', {
    proposal,
    proposalVersion: 1,
    changes: [{ operation: 'page.update', input: { pageId: r.session.state.site.homePageId, title: 'Pottery' } }]
  });
  expect(extended.body.proposalVersion).toBe(2);
  const edit = reason === 'changed' ? { body: paragraph('There are no classes on weekends.') } : { draft: true };
  const edited = await r.call('studio_edit', { changes: [{ operation: 'entry.update', input: { collectionId, entryId, ...edit } }] });
  expect(edited.body, JSON.stringify(edited.body)).toMatchObject({ status: 'applied' });
  const { state, revision } = r.session;
  const reply = await r.call('studio_finish', { proposal, proposalVersion: 2, action: 'apply' });
  expect(reply.body).toMatchObject({ status: 'refused', changed: false, revision, message: expect.stringContaining(entryId) });
  expect(r.session.state).toEqual(state);
  expect(inputs).toHaveLength(1);
});

it.each(['cancel', 'author edit', 'tool call', 'model reload'])('drops the entire batch on a mid-batch %s', async (reason) => {
  const controller = new AbortController();
  const { r, inputs, attach } = await connected(async function* () {
    if (inputs.length === 2) {
      if (reason === 'cancel') controller.abort();
      if (reason === 'author edit') {
        const changed = await r.session.apply(
          { operations: [{ type: 'page.update', pageId: r.session.state.site.homePageId, title: 'By hand' }] },
          { label: 'By hand', source: 'user', codeAllowed: true }
        );
        expect(changed.ok).toBe(true);
      }
      if (reason === 'model reload') {
        release();
        attach();
      }
      if (reason === 'tool call') {
        yield { type: 'done', text: '', stopReason: 'end', toolCalls: [{ name: 'publish_website', id: 'call', arguments: '{}' }] };
        return;
      }
    }
    yield done(JSON.stringify({ text: draft }));
  });
  const release = attach();
  const initial = r.session.state;
  const response = await r.call(
    'studio_edit',
    {
      changes: batch({ task: 'search_descriptions', replaceExisting: true })
    },
    controller.signal
  );
  expect(response.isError).toBe(true);
  expect(JSON.stringify(response)).not.toContain(draft);
  expect(inputs).toHaveLength(2);
  expect(r.requests).toEqual([]);
  expect((await r.call('studio_context')).body.proposals).toEqual([]);
  const expected = structuredClone(initial);
  if (reason === 'author edit') expected.pages[expected.site.homePageId].title = 'By hand';
  expect(r.session.state).toEqual(expected);
});

it('keeps the author’s protected pages and unpublished pages out of automatic drafting', async () => {
  const { r, inputs, attach } = await connected();
  attach();
  const [home, privatePage, draftPage] = r.session.state.site.pageOrder;
  const applied = await r.session.apply(
    {
      operations: [
        { type: 'page.update', pageId: privatePage, passwordProtected: true },
        { type: 'page.update', pageId: draftPage, draft: true }
      ]
    },
    { label: 'Limit these pages', source: 'user', codeAllowed: true }
  );
  expect(applied.ok, JSON.stringify(applied.error)).toBe(true);
  const state = r.session.state;
  const task = 'search_descriptions';
  const result = await r.call('studio_edit', { changes: batch({ task, replaceExisting: true }) });
  expect(result.body).toMatchObject({
    status: 'proposed',
    review: { requests: 1, drafts: [{ pageId: home }], skipped: [{ pageId: privatePage, reason: 'protected' }] }
  });
  expect((await r.call('studio_edit', { changes: batch({ task, pages: [draftPage] }) })).isError).toBe(true);
  expect(inputs).toHaveLength(1);
  expect(r.session.state).toBe(state);
});

it('keeps a draft outside the allowed pages out of a proposal and respects author locks', async () => {
  const { r, target, attach } = await connected();
  attach();
  const changes = batch({ task: 'rewrite', instruction: question, fields: [{ target, field: 'heading' }] });
  const denied = await r.call('studio_edit', { changes, onlyPages: [r.session.state.site.pageOrder[1]] });
  expect(denied.isError).toBe(true);
  const applied = await r.session.apply(
    { operations: [{ type: 'node.setLocked', owner: target.owner, nodeId: target.nodeId, locked: true }] },
    { label: 'Lock this', source: 'user', codeAllowed: true }
  );
  expect(applied.ok).toBe(true);
  const state = r.session.state;
  const locked = await r.call('studio_edit', { changes });
  expect(locked.isError).toBe(true);
  expect(JSON.stringify(locked.body)).toMatch(/lock/i);
  expect((await r.call('studio_context')).body.proposals).toEqual([]);
  expect(r.session.state).toBe(state);
});

const correct = (...items: Array<{ item: number; text: string | null } | { item: number; sentence: number }>) => [
  { operation: 'revise_copy_drafts', input: { items } }
];

it('does not offer correction numbers when every local rewrite was skipped', async () => {
  const { r, attach, target } = await connected(async function* () {
    yield done(JSON.stringify({ text: 'The original heading' }));
  });
  attach();
  const field = 'heading';
  const { body } = await r.call('studio_edit', {
    changes: [{ operation: 'set_text', input: { target, field, text: 'The original heading' } }]
  });
  expect(body.status).toBe('applied');
  const changes = batch({ task: 'rewrite', fields: [{ target, field }], instruction: 'Keep the original' });
  const result = await r.call('studio_edit', { changes });
  expect(result.body).toMatchObject({
    status: 'unchanged',
    review: { drafts: [], skipped: [{ item: 1, before: 'The original heading', reason: 'unchanged' }] }
  });
  expect(result.body).not.toHaveProperty('review.skipped.0.canRevise');
  expect(result.body.review).not.toHaveProperty('next');
  expect((await r.call('studio_context')).body.proposals).toEqual([]);
});

it('can fill a skipped short rewrite by its item number without rereading the placement or regenerating the batch', async () => {
  const {
    r,
    attach,
    inputs,
    target: hero
  } = await connected(async function* () {
    yield done(JSON.stringify({ text: inputs.length === 1 ? 'How do I book?' : 'What time do we meet?' }));
  });
  const release = attach();
  const target = { owner: hero.owner, nodeId: 'n_questions', partId: 'question' };
  const items = [
    { question: 'How do I book?', answer: 'Call the office.' },
    { question: 'What time do I meet?', answer: 'At noon.' }
  ];
  const insert = { owner: hero.owner, componentId: 'faq.list', newNodeId: target.nodeId, props: { items } };
  expect((await r.call('studio_edit', { changes: [{ operation: 'node.insert', input: insert }] })).body.status).toBe('applied');
  const before = r.session.state;
  const request = { task: 'rewrite_list', target, field: 'items.question', instruction: 'Use we instead of I.', maxCharacters: 32 };
  const { body: first } = await r.call('studio_edit', { changes: batch(request), onlyPages: [hero.owner.id] });
  release();
  expect(first).toMatchObject({
    status: 'proposed',
    review: { requests: 2, drafts: [{ item: 2 }], skipped: [{ item: 1, reason: 'unchanged', before: items[0].question, canRevise: true }] }
  });
  const { proposal, proposalVersion } = first;
  const change = (text: string | null) => ({ proposal, proposalVersion, changes: correct({ item: 1, text }) });
  for (const invalid of [null, 'x'.repeat(33), '<a>oops</a>']) expect((await r.call('studio_edit', change(invalid))).isError).toBe(true);
  const second = await r.call('studio_edit', change('How do we book?'));
  expect(second.body).toMatchObject({
    status: 'proposed',
    proposalVersion: 2,
    onlyPages: [hero.owner.id],
    review: { requests: 0, remaining: [1, 2], corrected: [{ item: 1, text: 'How do we book?' }] }
  });
  expect((await r.call('studio_edit', change('Stale answer'))).isError).toBe(true);
  expect(r.session.state).toBe(before);
  expect((await r.call('studio_finish', { proposal, proposalVersion: 2, action: 'apply' })).body.status).toBe('applied');
  const expected = structuredClone(before);
  const node = expected.pages[hero.owner.id].nodes[target.nodeId];
  if (node.kind !== 'instance') throw new Error('Expected FAQ');
  for (const item of node.props.items as Array<{ question: string }>) item.question = item.question.replace(/\bI\b/, 'we');
  expect(r.session.state).toEqual(expected);
  expect(inputs).toHaveLength(2);
  await r.call('studio_act', { operation: 'undo', input: { revision: r.session.revision } });
  expect(r.session.state).toEqual(before);
});

it('corrects and omits only the chosen draft numbers without a model or a second copy of the accepted words', async () => {
  const suggested = ['One pot at a time.', 'Classes on Saturdays.', 'Visit the shop.'];
  const { r, attach, inputs } = await connected(async function* () {
    yield done(JSON.stringify({ text: suggested[inputs.length - 1] }));
  });
  const release = attach();
  const state = r.session.state;
  const pages = state.site.pageOrder;
  const changes = batch({ task: 'search_descriptions', replaceExisting: true, pages, maxCharacters: 48 });
  const { body: first } = await r.call('studio_edit', { changes });
  expect(first.status).toBe('proposed');
  const { proposal, proposalVersion } = first;
  release();
  const two = { item: 2, text: 'Saturday morning pottery classes.' };
  const omit = { item: 1, text: null };
  expect((await r.call('studio_edit', { changes: correct(two) })).isError).toBe(true);
  for (const invalid of [
    correct(omit, omit),
    correct(omit, { item: 4, text: 'No such draft' }),
    correct({ ...two, text: 'X'.repeat(49) }),
    correct({ ...two, text: '<a href="example">Book</a>' }),
    correct(...[1, 2, 3].map((item) => ({ item, text: null }))),
    [...correct(omit), ...changes]
  ])
    expect((await r.call('studio_edit', { proposal, proposalVersion, changes: invalid })).isError).toBe(true);
  expect((await r.call('studio_edit', { proposal, proposalVersion, mode: 'apply', changes: correct(omit) })).isError).toBe(true);
  const request = { proposal, proposalVersion, changes: correct(omit, two), key: 'one-correction' };
  const { body: second } = await r.call('studio_edit', request);
  expect(second, JSON.stringify(second)).toMatchObject({
    proposal,
    proposalVersion: 2,
    status: 'proposed',
    saved: false,
    review: { requests: 0, removed: [1], corrected: [two], remaining: [2, 3] }
  });
  expect(JSON.stringify(second)).not.toContain(suggested[2]);
  expect((await r.call('studio_edit', request)).body).toMatchObject({ repeated: true, proposalVersion: 2 });
  expect((await r.call('studio_edit', { proposal, proposalVersion: 2, changes: correct(omit) })).isError).toBe(true);
  expect((await r.call('studio_edit', { proposal, proposalVersion, changes: correct(two) })).isError).toBe(true);
  const last = 'A visit to the pottery studio.';
  const { body: third } = await r.call('studio_edit', { proposal, proposalVersion: 2, changes: correct({ item: 3, text: last }) });
  expect(third.proposalVersion).toBe(3);
  expect((await r.call('studio_finish', { proposal, proposalVersion: 2, action: 'apply' })).isError).toBe(true);
  expect(r.session.state).toBe(state);
  expect((await r.call('studio_finish', { proposal, proposalVersion: 3, action: 'apply' })).body.status).toBe('applied');
  const expected = structuredClone(state);
  for (const [i, text] of [
    [1, two.text],
    [2, last]
  ] as const) {
    const page = expected.pages[pages[i]];
    page.seo = { ...page.seo, description: text };
  }
  expect(r.session.state).toEqual(expected);
  expect(inputs).toHaveLength(3);
  await r.call('studio_act', { operation: 'undo', input: { revision: r.session.revision } });
  expect(r.session.state).toEqual(state);
});

it('removing the last draft restores an earlier proposal exactly and forgets the old item numbers', async () => {
  const { r, attach, target } = await connected();
  attach();
  const original = r.session.state;
  const field = 'heading';
  const text = 'Throw your first pot by the sea';
  const change = { operation: 'set_text', input: { target, field, text } };
  const {
    body: { proposal }
  } = await r.call('studio_edit', { changes: [change], mode: 'preview', onlyPages: [target.owner.id] });
  const changes = batch({ task: 'rewrite', fields: [{ target, field }], instruction: question });
  const accepted = await r.call('studio_edit', { proposal, proposalVersion: 1, changes });
  expect(accepted.body).toMatchObject({ proposalVersion: 2, review: { drafts: [{ item: 1, before: text }] } });
  const replacement = 'Small group pottery classes';
  const corrected = await r.call('studio_edit', { proposal, proposalVersion: 2, changes: correct({ item: 1, text: replacement }) });
  expect(corrected.body).toMatchObject({ proposalVersion: 3, onlyPages: [target.owner.id] });
  const page = await r.call('studio_read', { operation: 'read_page', proposal, input: { pageId: target.owner.id } });
  expect(JSON.stringify(page.body)).toContain(replacement);
  const removed = await r.call('studio_edit', { proposal, proposalVersion: 3, changes: correct({ item: 1, text: null }) });
  expect(removed.body).toMatchObject({ proposalVersion: 4, onlyPages: [target.owner.id], review: { remaining: [] } });
  const old = await r.call('studio_edit', { proposal, proposalVersion: 4, changes: correct({ item: 1, text: replacement }) });
  expect(old.isError).toBe(true);
  await r.call('studio_finish', { proposal, proposalVersion: 4, action: 'apply' });
  const expected = structuredClone(original);
  const hero = expected.pages[target.owner.id].nodes[target.nodeId];
  if (hero.kind !== 'instance') throw new Error('Expected a hero');
  hero.props.heading = text;
  expect(r.session.state).toEqual(expected);
});

it('never reuses item numbers after a normal edit or after a change to the saved site', async () => {
  const { r, attach, target } = await connected();
  attach();
  const fields = [{ target, field: 'heading' }];
  const changes = batch({ task: 'rewrite', fields, instruction: question });
  const ordinary = [{ operation: 'set_text', input: { target, field: 'heading', text: 'New words' } }];
  const {
    body: { proposal }
  } = await r.call('studio_edit', { changes });
  const after = await r.call('studio_edit', { proposal, proposalVersion: 1, changes: ordinary });
  expect(after.body.proposalVersion).toBe(2);
  const fix = correct({ item: 1, text: 'Late words' });
  expect((await r.call('studio_edit', { proposal, proposalVersion: 2, changes: fix })).isError).toBe(true);
  const other = await r.call('studio_edit', { changes });
  await r.call('studio_edit', { changes: ordinary });
  expect((await r.call('studio_edit', { proposal: other.body.proposal, proposalVersion: 1, changes: fix })).isError).toBe(true);
});

it('can quote a single literal match with no device, rejects ambiguity and keeps the same source guard as model drafts', async () => {
  const { r, attach, inputs } = await connected();
  const collectionId = 'launches';
  const sentence = 'The meeting point is the north gate.';
  const contents = [
    'Take the river path. '.repeat(180) + sentence,
    'The meeting point is the west gate. Another meeting point is by the bridge.',
    'Which meeting point should I use? The meeting point is the garden gate.',
    'The meeting point is on Main Road. ' + 'Follow the canal. '.repeat(3400),
    'Ask Harriet before joining.',
    'The meeting point is the front desk.'
  ];
  const pages = contents.map((_, i) => 'en_run' + i);
  const made = await r.call('studio_edit', {
    changes: [
      { operation: 'collection.create', input: { collectionId, name: 'Trips', kind: 'editorial' } },
      ...contents.map((body, i) => ({
        operation: 'entry.create',
        input: {
          collectionId,
          entryId: pages[i],
          slug: 'trip' + i,
          draft: false,
          title: 'Trip ' + i,
          body,
          ...(i === 5 ? { excerpt: 'Our original excerpt.' } : {})
        }
      }))
    ]
  });
  expect(made.body.status).toBe('applied');
  const before = r.session.state;
  const request = { task: 'excerpts', pages, verbatim: true, contains: 'Meeting Point', onlyMatch: true };
  const draft = (extra = {}) => r.call('studio_edit', { changes: batch({ ...request, ...extra }) });
  const preflight = await r.call('studio_read', { operation: 'inspect_copy_batch', input: { request } });
  expect(preflight.body).toMatchObject({
    items: [{ item: outsideItem(1) }],
    skipped: [
      { item: 2, reason: 'multiple matches' },
      { item: 3, reason: 'multiple matches' },
      { item: 4, shortenedSource: true, reason: 'incomplete search' },
      { item: 5, reason: 'no suitable sentence' },
      { item: 6, reason: 'already written' }
    ]
  });
  expect(JSON.stringify(preflight.body)).not.toContain(sentence);
  const preview = await draft();
  expect(preview.body).toMatchObject({
    status: 'proposed',
    saved: false,
    review: { requests: 0, onlyMatch: true, drafts: [{ item: 1, text: sentence, verbatim: true }], skipped: preflight.body.skipped }
  });
  expect(preview.body).not.toHaveProperty('review.model');
  expect(r.session.state).toBe(before);
  attach();
  for (const extra of [
    { instruction: 'Pick a date' },
    { contains: undefined },
    { verbatim: false },
    { model },
    { replaceExisting: true }
  ]) {
    expect((await draft(extra)).isError).toBe(true);
  }
  expect((await draft({ pages: pages.slice(1) })).body).toMatchObject({ status: 'unchanged', review: { requests: 0, drafts: [] } });
  expect(inputs).toHaveLength(0);
  const manual = await r.call('studio_edit', {
    changes: [{ operation: 'entry.update', input: { collectionId, entryId: pages[0], body: 'This route has closed.' } }]
  });
  expect(manual.body.status).toBe('applied');
  const after = r.session.state;
  const stale = await r.call('studio_finish', { proposal: preview.body.proposal, proposalVersion: 1, action: 'apply' });
  expect(stale.isError).toBe(true);
  expect(stale.body.message).toMatch(/source/i);
  expect(r.session.state).toBe(after);
});

async function quotedPosts(r: Awaited<ReturnType<typeof rig>>, posts: string[][]) {
  const collectionId = 'reports';
  const pages = posts.map((_, i) => 'en_report' + i);
  const made = await r.call('studio_edit', {
    changes: [
      { operation: 'collection.create', input: { collectionId, name: 'Reports', kind: 'editorial' } },
      ...posts.map((lines, i) => ({
        operation: 'entry.create',
        input: {
          collectionId,
          entryId: pages[i],
          slug: 'report-' + i,
          draft: false,
          title: 'Report ' + i,
          body: lines.map((text) => ({ type: 'p', spans: [{ text }] }))
        }
      }))
    ]
  });
  expect(made.body.status).toBe('applied');
  return { task: 'excerpts', pages, verbatim: true };
}

it('scopes copy inspection to the named entries, including every later window', async () => {
  const { r, inputs } = await connected();
  const { pages } = await quotedPosts(r, [['The river opens in June.'], ['The museum is closed.'], ['The ferry departs at noon.']]);
  const before = r.session.state;
  const entries = [pages[2], pages[0]];
  for (const task of ['excerpts', 'search_descriptions']) {
    const request = { task, verbatim: true, entries };
    const inspect = (extra: object) =>
      r.call('studio_read', { operation: 'inspect_copy_batch', input: { request: { ...request, ...extra }, sources: true } });
    expect((await inspect({})).body).toMatchObject({
      items: [
        { item: outsideItem(1), entryId: pages[2], sentences: ['The ferry departs at noon.'] },
        { item: outsideItem(2), entryId: pages[0], sentences: ['The river opens in June.'] }
      ]
    });
    expect((await inspect({ limit: 1 })).body).toMatchObject({ items: [{ entryId: pages[2] }], nextOffset: 1 });
    expect((await inspect({ offset: 1 })).body).toMatchObject({ items: [{ item: outsideItem(1), entryId: pages[0] }] });
    for (const invalid of [
      { entries: [] },
      { collectionId: 'reports' },
      { pages },
      { limit: 1, entries: [pages[2], '/'] },
      { limit: 1, entries: [pages[2], '/reports/report-2/'] },
      { offset: 1, entries: [pages[1], pages[1]] }
    ])
      expect((await inspect(invalid)).isError, JSON.stringify(invalid)).toBe(true);
  }
  expect(inputs).toEqual([]);
  expect(r.session.state).toBe(before);
});

it('flags all repeated answers for review instead of accepting whichever article came first', async () => {
  const { r, attach, inputs } = await connected(async function* () {
    yield done('YES');
  });
  attach();
  const repeated = 'Family visits cost six pounds.';
  const answer = 'School visits cost four pounds.';
  const request = await quotedPosts(r, [[repeated], [answer], [repeated], [repeated]]);
  const initial = r.session.state;
  const instruction = 'How much does a school visit cost?';
  const { body } = await r.call('studio_edit', { changes: batch({ ...request, instruction }) });
  expect(body).toMatchObject({
    status: 'proposed',
    review: {
      drafts: [{ item: 2, text: answer }],
      skipped: [1, 3, 4].map((item) => ({ item, reason: 'duplicate suggestion', canRevise: true })),
      checks: 4,
      requests: 4
    }
  });
  const { proposal, proposalVersion } = body;
  const read = await r.call('studio_read', { operation: 'inspect_copy_choices', proposal, input: { items: [1, 3, 4] } });
  expect(read.body.choices).toMatchObject([1, 3, 4].map((item) => ({ item, sentences: [repeated] })));
  const saved = await r.call('studio_finish', { proposal, proposalVersion, action: 'apply' });
  expect(saved.body.status).toBe('applied');
  const expected = structuredClone(initial);
  expected.collections.reports.entries.en_report1.excerpt = answer;
  expect(r.session.state).toEqual(expected);
  expect(inputs).toHaveLength(4);
});

it('can follow an explicit literal rule across articles with the same meeting point, without a model', async () => {
  const { r, inputs } = await connected();
  const text = 'The meeting point is the north gate.';
  const request = await quotedPosts(r, [[text], [text], [text, 'The meeting point can change.']]);
  const { body } = await r.call('studio_edit', { changes: batch({ ...request, contains: 'meeting point', onlyMatch: true }) });
  expect(body).toMatchObject({
    review: {
      drafts: [
        { item: 1, text },
        { item: 2, text }
      ],
      skipped: [{ item: 3, reason: 'multiple matches' }],
      requests: 0
    }
  });
  expect(inputs).toEqual([]);
});

it.each(['pages', 'collection'])(
  'keeps a long %s batch readable with the same window for inspection, selection and review',
  async (scope) => {
    const { r, attach, inputs } = await connected(async function* () {
      yield done('{"pick":2}');
    });
    attach();
    const posts = Array.from({ length: 12 }, (_, i) =>
      Array.from(
        { length: 15 },
        (_, j) => 'The trail ' + i + ' has a sign numbered ' + j + ' with the words "' + 'Blue lagoon '.repeat(11).trim() + '".'
      )
    );
    const job = await quotedPosts(r, posts);
    const initial = r.session.state;
    const seen: string[] = [];
    let offset = 0;
    do {
      const request =
        scope === 'pages'
          ? { ...job, offset: offset || undefined }
          : { task: 'excerpts', collectionId: 'reports', verbatim: true, limit: 12, offset };
      const inspect = (extra = {}) => r.call('studio_read', { operation: 'inspect_copy_batch', input: { request, ...extra } });
      const { body: sources } = await inspect({ sources: true });
      expect(sources.truncated).toBeUndefined();
      const items = sources.items as { item: string; entryId: string; sentences: string[] }[];
      expect(items.length).toBeGreaterThan(0);
      if (offset === 0) expect(items.length).toBeLessThan(posts.length);
      for (const [i, item] of items.entries()) {
        expect(item.item).toEqual(outsideItem(i + 1));
        expect(item.sentences).toEqual(posts[job.pages.indexOf(item.entryId)]);
        seen.push(item.entryId);
      }
      const preflight = await inspect();
      expect(preflight.body.items).toEqual(items.map(({ sentences: _, ...address }) => address));
      expect(preflight.body.nextOffset).toBe(sources.nextOffset);
      const replacements = items.map(({ item }) => ({ item, sentence: 2 }));
      const direct = await inspect({ sources: true, replacements });
      expect(direct.body.truncated).toBeUndefined();
      expect(direct.body.changes).toMatchObject(items.map(({ entryId, sentences }) => ({ input: { entryId, excerpt: sentences[1] } })));
      if (!offset) {
        const picks = job.pages.map((id) => ({ id, sentence: 2 }));
        const rejected = await r.call('studio_edit', { changes: batch({ task: 'quotes', field: 'excerpt', picks }) });
        expect(rejected.body).toMatchObject({ status: 'refused', changed: false });
        expect(rejected.body.message).toContain('first ' + items.length + ' picks');
        expect((await r.call('studio_context')).body.proposals).toEqual([]);
      }
      const { body: preview } = await r.call('studio_edit', { changes: batch(request) });
      expect(preview.status).toBe('proposed');
      expect(preview.review).toMatchObject({
        requests: items.length,
        drafts: items.map(({ entryId, sentences }, i) => ({ item: i + 1, entryId, text: sentences[1] }))
      });
      expect((preview.review as { nextOffset?: number }).nextOffset).toBe(sources.nextOffset);
      const { proposal, proposalVersion } = preview;
      const choices = await r.call('studio_read', {
        operation: 'inspect_copy_choices',
        proposal,
        input: { items: items.map((_, i) => i + 1) }
      });
      expect(choices.body.choices).toEqual(items.map(({ entryId: id, sentences }, i) => ({ item: i + 1, id, sentences })));
      expect((await r.call('studio_finish', { proposal, proposalVersion, action: 'discard' })).body.status).toBe('discarded');
      offset += items.length;
      expect(sources.nextOffset).toBe(offset === posts.length ? undefined : offset);
    } while (offset < posts.length);
    expect([...seen].sort()).toEqual([...job.pages].sort());
    expect(inputs).toHaveLength(12);
    expect(r.session.state).toBe(initial);
  }
);

it('pages explicit fields while checking duplicates across every window', async () => {
  const { r, target, inputs } = await connected();
  const fields = ['heading', 'lead'].map((field) => ({ target: { ...target, partId: field }, field }));
  const request = { task: 'rewrite', instruction: 'Use these words.', fields, limit: 1 };
  const inspect = async (extra = {}) => {
    const input = { request: { ...request, ...extra } };
    const { body, isError } = await r.call('studio_read', { operation: 'inspect_copy_batch', input });
    if (isError) return { body, isError };
    const [{ item }] = body.items as { item: string }[];
    return r.call('studio_read', {
      operation: 'inspect_copy_batch',
      input: { ...input, replacements: [{ item, text: draft }] }
    });
  };
  const first = await inspect();
  expect(first.body).toMatchObject({ nextOffset: 1, changes: [{ operation: 'set_text', input: { field: 'heading', text: draft } }] });
  const second = await inspect({ offset: first.body.nextOffset });
  expect(second.body).not.toHaveProperty('nextOffset');
  expect(second.body.changes).toMatchObject([{ operation: 'set_text', input: { field: 'lead', text: draft } }]);
  const duplicate = await inspect({ fields: [...fields, fields[0]] });
  expect(duplicate.isError).toBe(true);
  expect(duplicate.body.message).toMatch(/each field only once/);
  expect(inputs).toEqual([]);
});

it('can rank by a named subject from the body but checks its chosen sentence alone', async () => {
  const replies = ['{"pick":2}', 'YES', '{"pick":2}', '{"pick":0}'];
  const { r, inputs, attach } = await connected(async function* () {
    yield done(replies.shift()!);
  });
  attach();
  const found = 'Report 0 starts at 42 Pier Road.';
  const request = await quotedPosts(r, [
    ['The booking office is at 21 King Street.', found, 'The return bus stops at 35 Church Lane.'],
    ['We meet at the breakwater.', 'Ask at the desk for directions.']
  ]);
  const { body } = await r.call('studio_edit', {
    changes: batch({ ...request, instruction: 'Choose the sentence giving the starting address.' })
  });
  expect(body).toMatchObject({ status: 'proposed', review: { drafts: [{ item: 1, text: found }], skipped: [{ item: 2 }] } });
  const prompts = inputs.map((input) => JSON.parse(String(input.messages.at(-1)?.content)));
  expect(prompts[0].title).toBe('Report 0');
  expect(prompts[2].title).toBe('Report 0');
  expect(prompts[1]).toEqual({ question: 'Choose the sentence giving the starting address.', evidence: found });
  expect(prompts[3]).not.toHaveProperty('title');
});

it('can include just the original choices for skipped items and use those numbers without another generation', async () => {
  const replies = ['{"pick":1}', 'YES', '{"pick":2}', '{"pick":0}', '{"pick":1}', 'NO'];
  const { r, inputs, attach } = await connected(async function* () {
    yield done(replies.shift()!);
  });
  attach();
  const posts = [
    ['Admission costs twelve pounds.', 'The gallery has three floors.'],
    ['We have a map for sale.', 'Admission costs seven pounds.'],
    ['A guidebook costs three pounds.', 'The bookshop opens at nine.'],
    ['Do you have to buy a ticket?']
  ];
  const request = await quotedPosts(r, posts);
  const before = r.session.state;
  const instruction = 'What does admission cost?';
  const { body, isError } = await r.call('studio_edit', { changes: batch({ ...request, instruction, includeChoices: true }) });
  expect(isError, JSON.stringify(body)).not.toBe(true);
  expect(body).toMatchObject({
    status: 'proposed',
    review: {
      requests: 6,
      drafts: [{ item: 1, text: posts[0][0] }],
      skipped: [
        { item: 2, canRevise: true, sentences: posts[1] },
        { item: 3, canRevise: true, sentences: posts[2] },
        { item: 4, reason: 'no suitable sentence' }
      ],
      next: expect.stringContaining('sentence')
    }
  });
  expect(JSON.stringify(body)).not.toContain(posts[0][1]);
  expect(JSON.stringify(body)).not.toContain(posts[3][0]);
  expect(JSON.stringify(body)).not.toContain('inspect_copy_choices');
  const { proposal, proposalVersion } = body;
  const revised = await r.call('studio_edit', { proposal, proposalVersion, changes: correct({ item: 2, sentence: 2 }) });
  expect(revised.body.review).toMatchObject({ requests: 0, corrected: [{ item: 2, text: posts[1][1] }] });
  expect(inputs).toHaveLength(6);
  expect(r.session.state).toBe(before);
  const saved = await r.call('studio_finish', { proposal, proposalVersion: revised.body.proposalVersion, action: 'apply' });
  expect(saved.body.status).toBe('applied');
  const expected = structuredClone(before);
  expected.collections.reports.entries.en_report0.excerpt = posts[0][0];
  expected.collections.reports.entries.en_report1.excerpt = posts[1][1];
  expect(r.session.state).toEqual(expected);
});

it('requires a verbatim model task for inline choices and keeps a fully skipped batch small', async () => {
  const { r, inputs, attach } = await connected(async function* () {
    yield done('{"pick":0}');
  });
  attach();
  const posts = [['We leave at four.', 'Bring your walking boots.']];
  const request = { ...(await quotedPosts(r, posts)), includeChoices: true };
  for (const invalid of [
    { ...request, verbatim: false },
    { ...request, contains: 'leave', onlyMatch: true }
  ]) {
    const preflight = await r.call('studio_read', { operation: 'inspect_copy_batch', input: { request: invalid } });
    expect(preflight.isError).toBe(true);
    expect(preflight.body.message).toMatch(/includeChoices/);
    expect((await r.call('studio_edit', { changes: batch(invalid) })).isError).toBe(true);
  }
  expect(inputs).toEqual([]);
  const { body } = await r.call('studio_edit', { changes: batch({ ...request, instruction: 'What is the price?' }) });
  expect(body).toMatchObject({ status: 'unchanged', review: { requests: 1, next: expect.stringContaining('inspect_copy_batch') } });
  expect(JSON.stringify(body)).not.toContain(posts[0][0]);
  expect((await r.call('studio_context')).body.proposals).toEqual([]);
});

it('keeps the proposal and all gap numbers when the render report leaves no room for optional sources', async () => {
  let i = 0;
  const { r, attach, inputs } = await connected(async function* () {
    yield done(i++ ? '{"pick":0}' : '{"pick":1}');
  });
  attach();
  const posts = Array.from({ length: 6 }, (_, row) =>
    Array.from(
      { length: 16 },
      (_, n) => 'The route ' + row + ' guide to room ' + n + ' describes ' + 'a tall house near '.repeat(7) + 'the sea.'
    )
  );
  const request = await quotedPosts(r, posts);
  const error = 'Preview unavailable. ' + 'No space for this file. '.repeat(550);
  r.studio.preparePage = async () => ({ ok: false, message: error });
  const { body } = await r.call('studio_edit', {
    mode: 'preview',
    render: ['/'],
    changes: batch({ ...request, includeChoices: true })
  });
  const items = [2, 3, 4, 5, 6];
  expect(body).toMatchObject({
    status: 'proposed',
    rendered: { complete: false, pages: [{ page: '/', error }] },
    review: {
      drafts: [{ item: 1, text: posts[0][0] }],
      skipped: items.map((item) => ({ item, canRevise: true })),
      next: expect.stringContaining('inspect_copy_choices')
    }
  });
  expect(body.truncated).toBeUndefined();
  expect(JSON.stringify(body)).not.toContain(posts[1][0]);
  const read = await r.call('studio_read', { operation: 'inspect_copy_choices', proposal: body.proposal, input: { items } });
  expect(read.body.choices).toMatchObject(items.map((item) => ({ item, sentences: posts[item - 1] })));
  expect(inputs).toHaveLength(6);
});

it('previews only the chosen sentences by document ID, permits a correction and restores every document on Undo', async () => {
  const { r, inputs } = await connected();
  const posts = [
    ['Tickets are available on Friday.', 'An adult ticket costs five pounds.'],
    ['All children travel free.', 'Books are on sale at the station.'],
    ['We welcome all visitors.', 'Tickets are on sale at reception.']
  ];
  const { pages } = await quotedPosts(r, posts);
  const { state } = r.session;
  const read = await r.call('studio_read', {
    operation: 'inspect_copy_batch',
    input: { request: { task: 'excerpts', pages, verbatim: true }, sources: true }
  });
  expect(read.body.items).toMatchObject(pages.map((entryId, i) => ({ entryId, sentences: posts[i] })));
  const picks = [
    { id: pages[2], sentence: 1 },
    { id: pages[0], sentence: 2 }
  ];
  const { body } = await r.call('studio_edit', { changes: batch({ task: 'quotes', field: 'excerpt', picks }) });
  expect(body).toMatchObject({
    status: 'proposed',
    saved: false,
    review: {
      requests: 0,
      task: 'excerpts',
      drafts: [
        { item: 1, entryId: pages[2], text: posts[2][0], verbatim: true },
        { item: 2, entryId: pages[0], text: posts[0][1], verbatim: true }
      ]
    }
  });
  expect(body.review).not.toHaveProperty('model');
  expect(body.review).not.toHaveProperty('onlyMatch');
  expect(body.review).toMatchObject({ selected: true });
  expect(JSON.stringify(body.review)).not.toMatch(/"route"|"collectionId"/);
  const { proposal, proposalVersion } = body;
  const changed = await r.call('studio_edit', { proposal, proposalVersion, changes: correct({ item: 1, sentence: 2 }) });
  expect(changed.body.review).toMatchObject({ requests: 0, corrected: [{ item: 1, text: posts[2][1] }] });
  expect(r.session.state).toBe(state);
  const saved = await r.call('studio_finish', { proposal, proposalVersion: changed.body.proposalVersion, action: 'apply' });
  expect(saved.body.status).toBe('applied');
  const expected = structuredClone(state);
  expected.collections.reports.entries[pages[2]].excerpt = posts[2][1];
  expected.collections.reports.entries[pages[0]].excerpt = posts[0][1];
  expect(r.session.state).toEqual(expected);
  await r.call('studio_act', { operation: 'undo', input: { revision: r.session.revision } });
  expect(r.session.state).toEqual(state);
  expect(inputs).toEqual([]);
});

it('rejects the entire numbered selection for an ineligible document, invalid number or mixed model instruction', async () => {
  const { r, attach, inputs } = await connected();
  attach();
  const { pages } = await quotedPosts(r, [['The first stop is the old pier.'], ['We leave before midday.'], ['Which route suits you?']]);
  const id = pages[0];
  const pick = { id, sentence: 1 };
  const base = { task: 'quotes', field: 'excerpt', picks: [pick] };
  const draft = (extra = {}) => r.call('studio_edit', { changes: batch({ ...base, ...extra }) });
  const before = r.session.state;
  const read = await r.call('studio_read', {
    operation: 'inspect_copy_batch',
    input: { request: { task: 'excerpts', pages, verbatim: true } }
  });
  const [{ route }] = read.body.items as { route: string }[];
  expect((await draft({ picks: [{ id: route, sentence: 1 }] })).body.message).toMatch(/entryId or pageId/);
  for (const extra of [
    { picks: [] },
    { picks: [pick, pick] },
    { picks: [pick, { id: pages[1], sentence: 2 }] },
    { picks: [pick, { id: pages[2], sentence: 1 }] },
    { picks: [pick, { id: 'en_missing', sentence: 1 }] },
    { picks: [{ id, sentence: 0 }] },
    { picks: [{ id, sentence: 1.5 }] },
    { picks: [{ id, sentence: '1' }] },
    { maxCharacters: 10 },
    { model },
    { instruction: 'Pick one' },
    { onlyMatch: true },
    { pages }
  ])
    expect((await draft(extra)).isError, JSON.stringify(extra)).toBe(true);
  expect((await r.call('studio_context')).body.proposals).toEqual([]);
  expect(r.session.state).toBe(before);
  const updated = await r.call('studio_edit', {
    changes: [{ operation: 'entry.update', input: { collectionId: 'reports', entryId: pages[1], excerpt: 'Already decided.' } }]
  });
  expect(updated.body.status).toBe('applied');
  const picks = [pick, { id: pages[1], sentence: 1 }];
  expect((await draft({ picks })).isError).toBe(true);
  expect((await draft({ picks, replaceExisting: true })).body.status).toBe('proposed');
  expect(inputs).toEqual([]);
});

it('reuses a literal filter for numbered search descriptions and refuses a stale source at save time', async () => {
  const { r, inputs } = await connected();
  const first = 'Office hours start at nine.';
  const second = 'The meeting point is the north gate.';
  const {
    pages: [id]
  } = await quotedPosts(r, [[first, second]]);
  const request = { task: 'quotes', field: 'description', contains: 'meeting point', picks: [{ id, sentence: 1 }] };
  const { body } = await r.call('studio_edit', { changes: batch(request) });
  expect(body).toMatchObject({
    status: 'proposed',
    review: { requests: 0, task: 'search_descriptions', drafts: [{ entryId: id, text: second }] }
  });
  const changed = await r.call('studio_edit', {
    changes: [{ operation: 'entry.update', input: { entryId: id, collectionId: 'reports', body: 'Meet by the south door.' } }]
  });
  expect(changed.body.status).toBe('applied');
  const after = r.session.state;
  const saved = await r.call('studio_finish', { proposal: body.proposal, proposalVersion: 1, action: 'apply' });
  expect(saved.isError).toBe(true);
  expect(saved.body.message).toMatch(/source/);
  expect(r.session.state).toBe(after);
  expect(inputs).toEqual([]);
});

it('explains the wider reach of a numbered page description and checks the exact stored field before saving', async () => {
  const { r, target } = await connected();
  const pageId = target.owner.id;
  const request = { task: 'search_descriptions', pages: [pageId], verbatim: true, replaceExisting: true };
  const { body } = await r.call('studio_read', { operation: 'inspect_copy_batch', input: { request, sources: true } });
  const item = (body.items as Array<{ pageId: string; sentences: string[] }>)[0];
  expect(item.pageId).toBe(pageId);
  expect(item.sentences.length).toBeGreaterThan(0);
  const input = { task: 'quotes', field: 'description', replaceExisting: true, picks: [{ id: pageId, sentence: 1 }] };
  const before = r.session.state;
  const scoped = await r.call('studio_edit', { changes: batch(input), onlyPages: [pageId] });
  expect(scoped.body).toMatchObject({ status: 'refused', changed: false });
  expect(scoped.body.message).toContain('onlyPages');
  expect(scoped.body.message).toContain(pageId);
  expect(scoped.body.message).toMatch(/description/);
  expect(scoped.body.message).toMatch(/page lists/i);
  expect((await r.call('studio_context')).body.proposals).toEqual([]);
  expect(r.session.state).toBe(before);
  const preview = await r.call('studio_edit', { changes: batch(input) });
  expect(preview.body, JSON.stringify(preview.body)).toMatchObject({
    status: 'proposed',
    affected: { onlyPageSeo: { pageId, fields: ['description'] } },
    review: { drafts: [{ pageId, text: item.sentences[0] }], requests: 0 }
  });
  const { proposal, proposalVersion } = preview.body;
  expect(r.session.state).toBe(before);
  const saved = await r.call('studio_finish', { proposal, proposalVersion, action: 'apply' });
  expect(saved.body.status).toBe('applied');
  const expected = structuredClone(before);
  expected.pages[pageId].seo = { ...expected.pages[pageId].seo, description: item.sentences[0] };
  expect(r.session.state).toEqual(expected);
});

it.each([{ body: 'The walk now leaves from Park Lane.' }, { draft: true }, { title: 'Another event' }])(
  'refuses a proposal extension that invalidates a chosen excerpt with %j and retains its original choices',
  async (update) => {
    const { r, inputs } = await connected();
    const sentences = ['Meet us at the south gate.', 'We leave at sunrise.'];
    const {
      pages: [entryId]
    } = await quotedPosts(r, [sentences]);
    const { state } = r.session;
    const selected = await r.call('studio_edit', {
      changes: batch({ task: 'quotes', field: 'excerpt', picks: [{ id: entryId, sentence: 1 }] })
    });
    const { proposal, proposalVersion } = selected.body;
    expect(proposalVersion).toBe(1);
    const stale = await r.call('studio_edit', {
      proposal,
      proposalVersion,
      changes: [{ operation: 'entry.update', input: { collectionId: 'reports', entryId, ...update } }]
    });
    expect(stale.body).toMatchObject({ status: 'refused', changed: false, message: expect.stringContaining(entryId) });
    expect(stale.body.message).toMatch(/source/i);
    const review = await r.call('studio_read', { operation: 'inspect_copy_choices', input: { items: [1] }, proposal });
    expect(review.body).toMatchObject({ proposalVersion, choices: [{ id: entryId, sentences }] });
    const corrected = await r.call('studio_edit', { proposal, proposalVersion, changes: correct({ item: 1, sentence: 2 }) });
    expect(corrected.body).toMatchObject({ proposalVersion: 2, review: { corrected: [{ item: 1, text: sentences[1] }] } });
    expect(r.session.state).toBe(state);
    expect((await r.call('studio_finish', { proposal, proposalVersion: 2, action: 'apply' })).body.status).toBe('applied');
    const expected = structuredClone(state);
    expected.collections.reports.entries[entryId].excerpt = sentences[1];
    expect(r.session.state).toEqual(expected);
    expect(inputs).toEqual([]);
  }
);

it('retains dependencies for the remaining drafts when one article and its excerpt are replaced together', async () => {
  const { r } = await connected();
  const { pages } = await quotedPosts(r, [['Meet at the boathouse.'], ['We leave at five.'], ['The ferry leaves at six.']]);
  const { state } = r.session;
  const { body } = await r.call('studio_edit', {
    changes: batch({ task: 'quotes', field: 'excerpt', picks: pages.slice(0, 2).map((id) => ({ id, sentence: 1 })) })
  });
  const { proposal } = body;
  const edit = (proposalVersion: number, i: number, input: object) =>
    r.call('studio_edit', {
      proposal,
      proposalVersion,
      changes: [{ operation: 'entry.update', input: { collectionId: 'reports', entryId: pages[i], ...input } }]
    });
  expect((await edit(1, 0, { body: 'Meet at the jetty.', excerpt: 'Jetty departure.' })).body.proposalVersion).toBe(2);
  expect((await edit(2, 1, { body: 'We now leave at seven.' })).body).toMatchObject({
    status: 'refused',
    changed: false,
    message: expect.stringContaining(pages[1])
  });
  expect((await edit(2, 2, { body: 'The ferry runs twice.' })).body.proposalVersion).toBe(3);
  expect((await edit(3, 0, { body: 'Meet at the new jetty.' })).body.proposalVersion).toBe(4);
  expect(r.session.state).toBe(state);
  expect((await r.call('studio_finish', { proposal, proposalVersion: 4, action: 'apply' })).body.status).toBe('applied');
  const entries = r.session.state.collections.reports.entries;
  expect(entries[pages[0]].excerpt).toBe('Jetty departure.');
  expect(entries[pages[1]]).toEqual({ ...state.collections.reports.entries[pages[1]], excerpt: 'We leave at five.' });
  expect(entries[pages[2]].excerpt).toBeFalsy();
  await r.call('studio_act', { operation: 'undo', input: { revision: r.session.revision } });
  expect(r.session.state).toEqual(state);
});

it('rechecks a model description when a later draft would change its source excerpt', async () => {
  const { r, attach, inputs } = await connected(async function* () {
    yield done('{"text":"Meet at the pier for a walk."}');
  });
  attach();
  const { pages } = await quotedPosts(r, [['Meet at the pier.', 'We walk to the old fort.']]);
  const [entryId] = pages;
  const updated = await r.call('studio_edit', {
    changes: [{ operation: 'entry.update', input: { collectionId: 'reports', entryId, excerpt: 'Meet at the pier.' } }]
  });
  expect(updated.body.status).toBe('applied');
  const { state } = r.session;
  const { body } = await r.call('studio_edit', { changes: batch({ task: 'search_descriptions', pages }) });
  expect(body.status).toBe('proposed');
  const { proposal, proposalVersion } = body;
  const stale = await r.call('studio_edit', {
    proposal,
    proposalVersion,
    changes: batch({ task: 'quotes', field: 'excerpt', picks: [{ id: entryId, sentence: 1 }], replaceExisting: true })
  });
  expect(stale.body).toMatchObject({ status: 'refused', changed: false, message: expect.stringContaining(entryId) });
  expect(r.session.state).toBe(state);
  expect(inputs).toHaveLength(1);
  expect((await r.call('studio_finish', { proposal, proposalVersion, action: 'discard' })).body.status).toBe('discarded');
});

it('guards a corrected page quote against changes to the words on the page', async () => {
  const { r, target } = await connected();
  const pageId = target.owner.id;
  const input = { task: 'quotes', field: 'description', replaceExisting: true, picks: [{ id: pageId, sentence: 1 }] };
  const { body } = await r.call('studio_edit', { changes: batch(input) });
  const { proposal, proposalVersion } = body;
  expect(body.status).toBe('proposed');
  const edit = await r.call('studio_edit', {
    proposal,
    proposalVersion,
    changes: correct({ item: 1, sentence: 1 })
  });
  expect(edit.body.proposalVersion).toBe(2);
  const changed = await r.call('studio_edit', {
    proposal,
    proposalVersion: 2,
    changes: [{ operation: 'set_text', input: { target, field: 'heading', text: 'A different venue for the exhibition' } }]
  });
  expect(changed.body).toMatchObject({ status: 'refused', changed: false, message: expect.stringContaining(pageId) });
  expect((await r.call('studio_finish', { proposal, proposalVersion: 2, action: 'discard' })).body.status).toBe('discarded');
});

it('keeps the latest source when a new kind of draft replaces a description in the same proposal', async () => {
  const { r, attach } = await connected(async function* () {
    yield done('{"text":"We walk to the harbour."}');
  });
  attach();
  const route = 'Walk across the hill to reach the seafront.';
  const { pages } = await quotedPosts(r, [[route]]);
  const [entryId] = pages;
  const address = { collectionId: 'reports', entryId };
  const swap = (excerpt: string) => [{ operation: 'entry.update', input: { ...address, excerpt } }];
  expect((await r.call('studio_edit', { changes: swap('We meet near the harbour.') })).body.status).toBe('applied');
  const { state } = r.session;
  const first = await r.call('studio_edit', { changes: batch({ task: 'search_descriptions', pages }) });
  const { proposal, proposalVersion } = first.body;
  expect(first.body.status).toBe('proposed');
  const replacement = await r.call('studio_edit', {
    proposal,
    proposalVersion,
    changes: batch({ task: 'quotes', field: 'description', picks: [{ id: entryId, sentence: 1 }], replaceExisting: true })
  });
  expect(replacement.body).toMatchObject({ proposalVersion: 2, review: { drafts: [{ text: route }] } });
  const updated = 'The walk follows the coast.';
  const changed = await r.call('studio_edit', { proposal, proposalVersion: 2, changes: swap(updated) });
  expect(changed.body).toMatchObject({ status: 'proposed', proposalVersion: 3 });
  const stale = await r.call('studio_edit', {
    proposal,
    proposalVersion: 3,
    changes: [{ operation: 'entry.update', input: { ...address, body: 'This route is closed.' } }]
  });
  expect(stale.body).toMatchObject({ status: 'refused', changed: false });
  expect((await r.call('studio_finish', { proposal, proposalVersion: 3, action: 'apply' })).body.status).toBe('applied');
  const expected = structuredClone(state);
  const entry = expected.collections.reports.entries[entryId];
  entry.seo = { ...entry.seo, description: route };
  entry.excerpt = updated;
  expect(r.session.state).toEqual(expected);
});

it('rejects an outside writer’s answers after the author reorders an FAQ with the same number of rows', async () => {
  const { r, target: hero, inputs } = await connected();
  const owner = hero.owner,
    nodeId = 'n_questions';
  const made = await r.call('studio_edit', {
    changes: [{ operation: 'node.insert', input: { owner, componentId: 'faq.list', newNodeId: nodeId } }]
  });
  expect(made.body.status).toBe('applied');
  const request = {
    task: 'rewrite_list',
    target: { owner, nodeId, partId: 'question' },
    field: 'items.question',
    instruction: 'Make the questions shorter.'
  };
  const inspect = async (replacements?: unknown[]) =>
    r.call('studio_read', { operation: 'inspect_copy_batch', input: { request, sources: true, replacements } });
  const first = await inspect();
  const items = first.body.items as { item: string; itemId: string; source: string }[];
  expect(items.length).toBeGreaterThan(2);
  const answers = items.map(({ item }, i) => ({ item, text: 'Where is studio ' + (i + 1) + '?' }));
  const planned = await inspect(answers);
  expect(planned.body.changes).toMatchObject(items.map(({ itemId }, i) => ({ input: { target: { itemId }, text: answers[i].text } })));
  const moved = await r.session.apply(
    { operations: [{ type: 'instance.listMove', owner, nodeId, prop: 'items', itemId: items[2].itemId, index: 0 }] },
    { source: 'user', label: 'Move a question' }
  );
  expect(moved.ok, moved.error?.message).toBe(true);
  const before = structuredClone(r.session.state);
  const again = await inspect(answers);
  expect(again.isError, JSON.stringify(again.body)).toBe(true);
  expect(again.body.message).toMatch(/inspect|changed/i);
  expect(r.session.state).toEqual(before);
  expect(inputs).toHaveLength(0);
});

it('binds outside answers to the original window, limits and article text', async () => {
  const { r, inputs } = await connected();
  const { pages } = await quotedPosts(r, [
    ['The jetty opens at noon on Saturdays before winter starts.', 'Meet at the gate.'],
    ['The cafe opens at noon.']
  ]);
  const inspect = async (extra = {}, replacements?: unknown[]) =>
    r.call('studio_read', {
      operation: 'inspect_copy_batch',
      input: { request: { pages, task: 'excerpts', verbatim: true, limit: 1, ...extra }, sources: true, replacements }
    });
  const first = await inspect();
  const [{ item }] = first.body.items as { item: string }[];
  const pick = [{ item, sentence: 1 }];
  expect((await inspect({}, pick)).body.changes).toMatchObject([
    { input: { entryId: pages[0], excerpt: 'The jetty opens at noon on Saturdays before winter starts.' } }
  ]);
  for (const extra of [{ offset: 1 }, { maxCharacters: 30 }, { contains: 'gate' }]) {
    const stale = await inspect(extra, pick);
    expect(stale.isError, JSON.stringify(stale.body)).toBe(true);
  }
  const rewritten = await r.call('studio_edit', {
    changes: [{ operation: 'entry.update', input: { entryId: pages[0], collectionId: 'reports', body: 'The jetty is closed.' } }]
  });
  expect(rewritten.body.status).toBe('applied');
  expect((await inspect({}, pick)).isError).toBe(true);
  expect(inputs).toHaveLength(0);
});

it.each(['before preview', 'while the proposal is open'])('rechecks a supplied excerpt if the article changes %s', async (moment) => {
  const { r, inputs } = await connected();
  const { pages } = await quotedPosts(r, [['The market opens in the hall on Saturday 6 June.']]);
  const request = { pages, task: 'excerpts' };
  const inspect = (replacements?: unknown[]) =>
    r.call('studio_read', { operation: 'inspect_copy_batch', input: { request, sources: true, replacements } });
  const [{ item }] = (await inspect()).body.items as { item: string }[];
  const answers = await inspect([{ item, text: 'The fair is on Saturday 6 June in the hall.' }]);
  const preview = () => r.call('studio_edit', { changes: answers.body.changes, mode: 'preview' });
  const draft = moment === 'before preview' ? null : await preview();
  if (draft) expect(draft.body.status, JSON.stringify(draft.body)).toBe('proposed');
  const edited = await r.call('studio_edit', {
    changes: [
      { operation: 'entry.update', input: { entryId: pages[0], collectionId: 'reports', body: 'The fair is cancelled this year.' } }
    ]
  });
  expect(edited.body.status).toBe('applied');
  const state = structuredClone(r.session.state),
    history = r.session.historyInfo();
  const result = draft
    ? await r.call('studio_finish', { proposal: draft.body.proposal, proposalVersion: draft.body.proposalVersion, action: 'apply' })
    : await preview();
  expect(result.isError, JSON.stringify(result.body)).toBe(true);
  expect(result.body.message).toMatch(/source|article/i);
  expect(r.session.state).toEqual(state);
  expect(r.session.historyInfo()).toEqual(history);
  expect(inputs).toHaveLength(0);
});

it('accepts a supplied excerpt after an unrelated edit and keeps that edit', async () => {
  const { r } = await connected();
  const { pages } = await quotedPosts(r, [['The market opens in the hall on Saturday 6 June.']]);
  const request = { pages, task: 'excerpts' };
  const inspect = (replacements?: unknown[]) =>
    r.call('studio_read', { operation: 'inspect_copy_batch', input: { request, sources: true, replacements } });
  const [{ item }] = (await inspect()).body.items as { item: string }[];
  const text = 'The market starts on Saturday.';
  const answers = await inspect([{ item, text }]);
  const draft = await r.call('studio_edit', { changes: answers.body.changes, mode: 'preview' });
  expect(draft.body.status).toBe('proposed');
  const rename = await r.call('studio_edit', { changes: [{ operation: 'site.update', input: { name: 'Coast market' } }] });
  expect(rename.body.status).toBe('applied');
  const applied = await r.call('studio_finish', {
    proposal: draft.body.proposal,
    proposalVersion: draft.body.proposalVersion,
    action: 'apply'
  });
  expect(applied.body.status, JSON.stringify(applied.body)).toBe('applied');
  expect(r.session.state.site.name).toBe('Coast market');
  expect(r.session.state.collections.reports.entries[pages[0]].excerpt).toBe(text);
});

it('retires a rejected proposal when the only draft is corrected back to the original wording', async () => {
  const { r, attach, target, inputs } = await connected();
  attach();
  const original = 'Visit the studio by the sea.';
  expect(
    (await r.call('studio_edit', { changes: [{ operation: 'set_text', input: { target, field: 'heading', text: original } }] })).body.status
  ).toBe('applied');
  const before = r.session.state;
  const first = await r.call('studio_edit', {
    changes: batch({ task: 'rewrite', fields: [{ target, field: 'heading' }], instruction: 'Shorter.' })
  });
  const { proposal, proposalVersion } = first.body;
  expect(first.body.status).toBe('proposed');
  const corrected = await r.call('studio_edit', { proposal, proposalVersion, changes: correct({ item: 1, text: original }) });
  expect(corrected.body.status).toBe('unchanged');
  const stale = await r.call('studio_finish', { proposal, proposalVersion, action: 'apply' });
  expect(stale.isError, JSON.stringify(stale.body)).toBe(true);
  expect((await r.call('studio_context')).body.proposals).toEqual([]);
  expect(inputs).toHaveLength(1);
  expect(r.session.state).toBe(before);
});
it('keeps the other drafts and identifies a single incomplete answer for correction', async () => {
  const { r, attach, inputs } = await connected(async function* () {
    if (inputs.length === 2) yield { type: 'done', text: '{"text":"cut', stopReason: 'max_tokens', toolCalls: [] };
    else yield done(JSON.stringify({ text: 'Outings in ' + (inputs.length === 1 ? 'spring.' : 'winter.') }));
  });
  attach();
  const { pages } = await quotedPosts(r, [['We sail in spring.'], ['We swim in summer.'], ['We hike in winter.']]);
  const before = r.session.state;
  const result = await r.call('studio_edit', { changes: batch({ task: 'excerpts', pages }) });
  expect(result.body, JSON.stringify(result.body)).toMatchObject({
    status: 'proposed',
    review: {
      requests: 3,
      drafts: [{ item: 1 }, { item: 3 }],
      skipped: [{ item: 2, entryId: pages[1], reason: expect.stringMatching(/incomplete|finish/i), canRevise: true }]
    }
  });
  const { proposal, proposalVersion } = result.body;
  const fixed = await r.call('studio_edit', { proposal, proposalVersion, changes: correct({ item: 2, text: 'Swimming in summer.' }) });
  expect(fixed.body.review).toMatchObject({ requests: 0, remaining: [1, 2, 3] });
  expect(r.session.state).toBe(before);
  expect(inputs).toHaveLength(3);
});

it('does not propose a fragment of a condition as an exact excerpt', async () => {
  const { r, attach, inputs } = await connected(async function* () {
    yield done(JSON.stringify({ text: 'Children under 8 are welcome' }));
  });
  attach();
  const { pages } = await quotedPosts(r, [['Children under 8 are welcome only on Tuesdays and only with a parent.']]);
  const result = await r.call('studio_edit', { changes: batch({ task: 'excerpts', pages }) });
  expect(result.body).toMatchObject({
    status: 'unchanged',
    review: { drafts: [], skipped: [{ item: 1, reason: expect.stringMatching(/condition/) }] }
  });
  expect(inputs).toHaveLength(1);
  expect((await r.call('studio_context')).body.proposals).toEqual([]);
});

it.each(['<em>Hand-thrown mugs</em>', 'Kitchenware\nTableware', 'Pots\u2028and vases', 'Pots\u2029and vases'])(
  'keeps formatted answers out of a one-field suggestion for %s',
  async (text) => {
    const { ask, attach, r } = await connected(async function* () {
      yield done(JSON.stringify({ text }));
    });
    attach();
    const result = await ask();
    expect(result.isError).toBe(true);
    expect(result.body).not.toHaveProperty('suggestion');
    expect(r.requests).toEqual([]);
  }
);

it('checks the page language, limit and current words on each kind of local rewrite', async () => {
  const { ask, attach, inputs, r, target } = await connected();
  attach();
  const initial = await r.call('studio_edit', {
    changes: [
      { operation: 'page.update', input: { pageId: target.owner.id, language: 'fr-CA' } },
      { operation: 'set_text', input: { target, field: 'heading', text: 'Cours de poterie' } }
    ]
  });
  expect(initial.body.status, JSON.stringify(initial.body)).toBe('applied');
  expect((await ask()).body.kind).toBe('draft');
  const request = { task: 'rewrite', fields: [{ target, field: 'heading' }], instruction: 'Shorten.', maxCharacters: 59 };
  const preview = await r.call('studio_edit', { changes: batch(request) });
  expect(preview.body.status).toBe('proposed');
  for (const [index, max] of [2000, 59].entries()) {
    const asked = JSON.stringify(inputs[index].messages);
    expect(asked).toContain('Cours de poterie');
    expect(asked).toContain('fr-CA');
    expect(asked).toContain(max + ' characters');
    expect(asked).not.toContain('Station Road');
  }
  await ask({ question: 'Which heading works best?' });
  expect(JSON.stringify(inputs.at(-1)?.messages)).not.toContain('Station Road');
});

it('skips a long field unless the request gives the model a shortening budget', async () => {
  const { attach, inputs, r, target } = await connected();
  attach();
  const bodyTarget = { ...target, partId: 'lead' };
  const text = 'Learn to throw clay on a Saturday. '.repeat(10).trim();
  const initial = await r.call('studio_edit', { changes: [{ operation: 'set_text', input: { target: bodyTarget, field: 'lead', text } }] });
  expect(initial.body.status, JSON.stringify(initial.body)).toBe('applied');
  const request = { task: 'rewrite', fields: [{ target: bodyTarget, field: 'lead' }], instruction: 'Make it friendlier.' };
  const check = await r.call('studio_read', { operation: 'inspect_copy_batch', input: { request } });
  expect(check.body).toMatchObject({ items: [], skipped: [{ reason: expect.stringMatching(/320.*maxCharacters/) }] });
  const skipped = await r.call('studio_edit', { changes: batch(request) });
  expect(skipped.body).toMatchObject({ status: 'unchanged', review: { requests: 0, skipped: check.body.skipped } });
  expect(inputs).toHaveLength(0);
  const preview = await r.call('studio_edit', {
    changes: batch({ ...request, maxCharacters: 60, instruction: 'Shorten for a small screen.' })
  });
  expect(preview.body).toMatchObject({ status: 'proposed', review: { requests: 1, drafts: [{ text: draft }] } });
  expect(JSON.stringify(inputs[0].messages)).toContain('60 characters');
});

it('counts repeated copy before choosing a unique sentence, and explains overlong matches', async () => {
  const state = createStarterState('business', 'The Hall', false);
  const home = state.pages[state.site.homePageId];
  delete home.seo?.description;
  const short = 'The meeting hall is on Broad Street.';
  const long = 'The alternate venue is on Regent Street beside the coffee roaster and opposite the public library.';
  const hidden = 'The old hall is a private office.';
  [short, short, long, hidden].forEach((text, i) => {
    const id = 'n_copy' + i;
    home.nodes[id] = { kind: 'text', id, text, tag: 'p', ...(i === 3 ? { styles: { base: { hidden: true } } } : {}) };
    home.rootIds.push(id);
  });
  const r = await rig({ state });
  const check = async (contains: string, maxCharacters = 70) => {
    const request = { task: 'search_descriptions', pages: [home.id], verbatim: true, contains, maxCharacters, onlyMatch: true };
    const read = await r.call('studio_read', { operation: 'inspect_copy_batch', input: { request, sources: true } });
    const change = await r.call('studio_edit', { changes: batch(request) });
    expect(JSON.stringify([read.body, change.body])).not.toContain(hidden);
    return { read: read.body, edit: change.body };
  };
  const duplicate = await check('meeting hall');
  expect(duplicate.read).toMatchObject({ items: [], skipped: [{ reason: 'multiple matches' }] });
  expect(duplicate.edit).toMatchObject({ status: 'unchanged', review: { requests: 0, skipped: [{ reason: 'multiple matches' }] } });
  const overlong = await check('Regent Street');
  const why = { reason: 'over the character limit', overLimit: { count: 1, shortest: long.length } };
  expect(overlong.read).toMatchObject({ maxCharacters: 70, items: [], skipped: [why] });
  expect(overlong.edit).toMatchObject({ status: 'unchanged', review: { requests: 0, maxCharacters: 70, skipped: [why] } });
  const omitted = await check('old hall');
  expect(omitted.read).toMatchObject({ items: [], matchScope: expect.stringMatching(/drafts.*hidden/i) });
  expect(omitted.edit).toMatchObject({ status: 'unchanged', review: { requests: 0, matchScope: omitted.read.matchScope } });
  const fits = await check('Regent Street', long.length);
  expect(fits.read).toMatchObject({ items: [{ sentences: [long] }] });
  expect(fits.edit).toMatchObject({ status: 'proposed', review: { requests: 0, drafts: [{ text: long }] } });
});

it('selects from a sample across a published article without a model and binds each number to its original sentences', async () => {
  const { r, inputs } = await connected();
  const lead = 'The weather station began collecting readings in May.';
  const last = 'The North Ridge tram now runs from the harbour every Friday.';
  const body = [
    lead,
    ...Array.from({ length: 70 }, (_, i) => 'Entry ' + i + ' details the board meeting held at the town hall on Saturday.'),
    last
  ];
  const base = await quotedPosts(r, [body, ['Meeting point information?'], ['Timetables are available on the pier.']]);
  const state = r.session.state;
  const request = { ...base, acrossArticle: true };
  const inspect = (extra: object = {}, replacements?: unknown[]) =>
    r.call('studio_read', { operation: 'inspect_copy_batch', input: { request: { ...request, ...extra }, sources: true, replacements } });
  const first = await inspect();
  expect(first.body, JSON.stringify(first.body)).toMatchObject({
    acrossArticle: true,
    items: [
      { entryId: base.pages[0], shortenedSource: true, sample: expect.any(String) },
      { entryId: base.pages[2], sentences: ['Timetables are available on the pier.'] }
    ],
    skipped: [{ item: 2, reason: 'no suitable sentence' }]
  });
  const [one, two] = first.body.items as { item: string; entryId: string; sentences: string[]; sample: string }[];
  expect(one.sentences).toHaveLength(8);
  expect(one.sentences[0]).toBe(lead);
  expect(one.sentences.at(-1)).toBe(last);
  const answers = [
    { item: one.item, sentence: 8 },
    { item: two.item, skip: true }
  ];
  const direct = await inspect({}, answers);
  expect(direct.body.changes).toMatchObject([{ operation: 'entry.update', input: { entryId: base.pages[0], excerpt: last } }]);
  expect((await inspect({ acrossArticle: undefined }, answers)).isError).toBe(true);
  for (const extra of [{ verbatim: false }, { contains: 'tram' }, { onlyMatch: true }, { task: 'search_descriptions' }])
    expect((await inspect(extra)).isError, JSON.stringify(extra)).toBe(true);
  const pick = { id: one.entryId, sentence: 8, sample: one.sample };
  const quote = (extra: object = {}) =>
    r.call('studio_edit', { changes: batch({ task: 'quotes', field: 'excerpt', acrossArticle: true, picks: [pick], ...extra }) });
  for (const extra of [
    { picks: [{ id: pick.id, sentence: 8 }] },
    { picks: [{ ...pick, sample: two.sample }] },
    { picks: [{ ...pick, sentence: 9 }] },
    { field: 'description' },
    { contains: 'tram' },
    { maxCharacters: 30 }
  ]) {
    expect((await quote(extra)).isError, JSON.stringify(extra)).toBe(true);
  }
  expect((await r.call('studio_context')).body.proposals).toHaveLength(0);
  const { body: proposed } = await quote();
  expect(proposed).toMatchObject({
    status: 'proposed',
    review: { acrossArticle: true, requests: 0, drafts: [{ text: last, verbatim: true, shortenedSource: true }] }
  });
  expect(r.session.state).toBe(state);
  const applied = await r.call('studio_finish', { proposal: proposed.proposal, proposalVersion: 1, action: 'apply' });
  expect(applied.body.status).toBe('applied');
  const expected = structuredClone(state);
  expected.collections.reports.entries.en_report0.excerpt = last;
  expect(r.session.state).toEqual(expected);
  await r.call('studio_act', { operation: 'undo', input: { revision: r.session.revision } });
  expect(r.session.state).toEqual(state);
  expect(inputs).toHaveLength(0);
});
it('shares the same numbered sample with the optional writer and reports an incomplete scan', async () => {
  const { r, attach, inputs } = await connected(async function* () {
    yield done('{"pick":8}');
  });
  attach();
  const last = 'The evening workshops move to Market Lane on Tuesday.';
  const lines = [
    ...Array.from({ length: 48 }, (_, i) => 'This is the minutes record for meeting number ' + i + ' at the old premises.'),
    last
  ];
  const base = await quotedPosts(r, [lines, ['x'.repeat(60_000), last]]);
  const request = { ...base, acrossArticle: true };
  const { body: read } = await r.call('studio_read', { operation: 'inspect_copy_batch', input: { request, sources: true } });
  expect(read).toMatchObject({ items: [{ shortenedSource: true }], skipped: [{ item: 2, reason: 'article over 60,000 characters' }] });
  const result = await r.call('studio_edit', { changes: batch(request) });
  expect(result.body).toMatchObject({
    status: 'proposed',
    review: { acrossArticle: true, requests: 1, drafts: [{ item: 1, text: last, shortenedSource: true }], skipped: [{ item: 2 }] }
  });
  expect(inputs).toHaveLength(1);
  const choices = JSON.parse(String(inputs[0].messages.at(-1)?.content)).sentences;
  expect(choices).toEqual((read.items as { sentences: string[] }[])[0].sentences.map((text, i) => ({ number: i + 1, text })));
});

it('offers a headline match from between sample points to the client and to the writer', async () => {
  const { r, attach, inputs } = await connected(async function* () {
    yield done('{"pick":2}');
  });
  attach();
  const story = 'The first public report names the new chair of the electric railway.';
  const lines = Array.from({ length: 50 }, (_, i) => 'Number ' + (i + 1) + ' records a vote by the council.');
  lines[2] = story;
  const base = await quotedPosts(r, [lines]);
  const request = { ...base, acrossArticle: true };
  const { body: read } = await r.call('studio_read', { operation: 'inspect_copy_batch', input: { request, sources: true } });
  const choices = (read.items as { sentences: string[] }[])[0].sentences;
  expect(choices).toHaveLength(8);
  expect(choices[1]).toBe(story);
  const result = await r.call('studio_edit', { changes: batch(request) });
  expect(result.body).toMatchObject({
    status: 'proposed',
    review: { acrossArticle: true, requests: 1, drafts: [{ item: 1, text: story, shortenedSource: true }] }
  });
  expect(inputs).toHaveLength(1);
  expect(JSON.parse(String(inputs[0].messages.at(-1)?.content)).sentences).toEqual(choices.map((text, i) => ({ number: i + 1, text })));
});
