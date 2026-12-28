// An outside AI agent working in SiteOrigin Studio (src/main/agent-gateway): the official MCP SDK's client starts the
// bridge exactly as Settings says to, and drives the built app through it. The trials are the ones the design was held
// to: connect only once allowed; the simplest edit as one Undo; the pricing-page trial (stack the cards on phones, see
// it, decide) with the project untouched until applied; the author editing the same thing meanwhile; shared content; a
// check before launch; and the app closed and opened again under a connected agent.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import {
  MOD,
  answerChoosers,
  chooseMenu,
  choosersShown,
  clickPreview,
  clickPreviewText,
  eventually,
  launch,
  openAppSettings,
  scratch,
  step
} from './harness.mjs';

const { WORK, cleanup } = scratch('agent-gateway');
const SHOTS = process.env.SHOTS;
let passed = false;
let app;
let win;
let client;

const start = async () => {
  ({ app, win } = await launch(WORK, { SITEORIGIN_TEST_DEVICE: '1' }));
};
async function atAppZoom(factor, read) {
  const native = await app.browserWindow(win);
  const get = () => native.evaluate((b) => b.webContents.getZoomFactor());
  const set = (f) => native.evaluate((b, v) => b.webContents.setZoomFactor(v), f);
  const before = await get();
  try {
    await set(factor);
    const result = await read();
    assert.ok(Math.abs((await get()) - factor) < 0.001, 'The check left app zoom alone');
    return result;
  } finally {
    await set(before);
  }
}
const send = async (name, args = {}) => {
  const r = await client.callTool({ name, arguments: args }, undefined, { timeout: 300_000 });
  assert.deepEqual(r.structuredContent, JSON.parse(r.content[0].text), name);
  return { body: r.structuredContent, images: r.content.filter((c) => c.type === 'image'), isError: !!r.isError };
};
const call = async (name, args) => {
  let reply = await send(name, args);
  while (reply.body.status === 'running') reply = await send('studio_read', { operation: 'check_job', input: { job: reply.body.job } });
  return reply;
};
const ok = async (name, args) => {
  const r = await call(name, args);
  assert.ok(!r.isError, `${name} ${JSON.stringify(args)}: ${JSON.stringify(r.body)}`);
  return r;
};
const save = (name, image) => {
  if (!SHOTS) return;
  mkdirSync(SHOTS, { recursive: true });
  writeFileSync(join(SHOTS, name), Buffer.from(image.data, 'base64'));
};

async function firstPreview() {
  step('follow the MCP guide on the Business starter and discard its phone preview');
  const guide = readFileSync(new URL('../../docs/mcp.md', import.meta.url), 'utf8').replaceAll('\r\n', '\n');
  const examples = [...guide.matchAll(/^\*\*Arguments for `(\w+)`\*\*\n\n```json\n([\s\S]*?)\n```$/gm)];
  const run = (index, values = {}) => {
    const [, name, body] = examples[index];
    return ok(name, { ...JSON.parse(body), ...values });
  };
  const state = async () => (await win.evaluate(() => window.builder.project.snapshot())).state;
  const before = await state();
  const { projectId, revision } = (await run(0)).body;
  const section = (await run(1)).body;
  assert.equal(section.status, 'matched');
  assert.equal(section.definitionId, 'foundation.hero.split');
  const draft = (await run(2, { projectId, revision })).body;
  assert.equal(draft.status, 'proposed');
  const { proposal, proposalVersion } = draft;
  const picture = await run(3, { proposal });
  assert.equal(picture.body.saved, false);
  assert.equal(picture.body.proposalVersion, proposalVersion);
  assert.equal(picture.body.views[0].width, 390);
  assert.equal(picture.images.length, 1);
  assert.equal(picture.images[0].mimeType, 'image/png');
  assert.ok(picture.body.legend.some((entry) => entry.target.nodeId === section.target.nodeId));
  save('first-preview.png', picture.images[0]);
  assert.equal((await run(4, { proposal, proposalVersion })).body.status, 'discarded');
  assert.equal((await run(0)).body.revision, revision);
  assert.deepEqual(await state(), before);
}

async function exportDelivery(projectId) {
  step('cancel a website export from the SDK during staging, then build to the same path and hand off the editable source');
  const dest = join(WORK, 'site.zip');
  const staging = join(WORK, 'userdata', 'build-staging');
  const staged = () => existsSync(staging) && readdirSync(staging).some((n) => n.startsWith('export-'));
  assert.equal(staged(), false);
  const request = { projectId, operation: 'export_website', input: { path: dest, format: 'zip' } };
  const stop = new AbortController();
  const pending = client.callTool({ name: 'studio_act', arguments: request }, undefined, { signal: stop.signal, timeout: 300_000 });
  await eventually(() => assert.ok(staged()), 30_000, 10);
  stop.abort();
  await assert.rejects(pending, /abort|cancel/i);
  await eventually(() => assert.equal(staged(), false), 30_000);
  assert.equal(existsSync(dest), false);
  const zip = (await ok('studio_act', request)).body;
  assert.ok(existsSync(dest), JSON.stringify(zip));
  const source = join(WORK, 'client-project');
  const handoff = (
    await ok('studio_act', { projectId, operation: 'export_project', input: { path: source, format: 'folder', publishedOnly: true } })
  ).body;
  assert.equal(handoff.status, 'done');
  assert.ok(existsSync(join(source, 'siteorigin', 'site.json')), JSON.stringify(handoff));
}

async function reviewPin(projectId, hero, owner) {
  step('keep a correction on the pinned heading and stop if the note changes before approval');
  const act = async (operation, input) => (await ok('studio_act', { projectId, operation, input })).body;
  const notes = async () => (await ok('studio_read', { operation: 'list_notes', input: { status: 'open', pageId: owner.id } })).body;
  const saved = await win.evaluate(async () => (await window.builder.project.snapshot()).state);
  const revision = (await ok('studio_context')).body.revision;
  const from = hero.props.heading;
  const to = 'Stay on the north shore';
  const pin = { owner, instancePath: [hero.id], nodeId: 'heading', partId: 'heading' };
  const added = await act('add_note', {
    pageId: owner.id,
    target: pin,
    text: 'Change “' + from + '” to “' + to + '”.',
    viewportWidth: 390
  });
  assert.deepEqual(added.note.target, pin);
  const id = added.note.id;
  const rows = await notes();
  assert.equal(rows.notesVersion, added.notesVersion);
  assert.equal(rows.revision, revision);
  assert.deepEqual(rows.notes, [added.note]);
  step('prepare the pinned correction locally and get a one-use preview without a runbook service');
  const reviewFile = join(WORK, 'pending-comparison.html');
  const plan = (
    await ok('studio_read', { operation: 'prepare_feedback', input: { page: owner.id, notesVersion: rows.notesVersion, reviewFile } })
  ).body;
  assert.equal(plan.status, 'review');
  assert.equal(plan.saved, false);
  assert.equal(plan.feedback.proposed, 1);
  assert.equal(plan.revisions[0].noteId, id);
  assert.equal(plan.revisions[0].from, from);
  assert.equal(plan.revisions[0].to, to);
  assert.match(plan.preview.changes, /^r_/);
  assert.equal(plan.guidanceSource, undefined);
  const offline = (await ok('studio_edit', plan.preview)).body;
  assert.equal(offline.status, 'proposed');
  assert.equal(offline.confirmedRows, 1);
  assert.equal(offline.exportReview.input.path, reviewFile);
  assert.equal(existsSync(reviewFile), false);
  assert.equal((await call('studio_edit', plan.preview)).isError, true);
  await ok('studio_finish', { proposal: offline.proposal, proposalVersion: offline.proposalVersion, action: 'discard' });
  assert.deepEqual((await notes()).notes, [added.note]);
  assert.deepEqual(await win.evaluate(async () => (await window.builder.project.snapshot()).state), saved);
  const changes = [{ operation: 'revise_site_text', input: { notesVersion: rows.notesVersion, items: [{ noteId: id, from, to }] } }];
  const proposal = (await ok('studio_edit', { projectId, revision, mode: 'preview', changes })).body;
  assert.equal(proposal.status, 'proposed');
  assert.equal(proposal.revisions[0].noteId, id);
  assert.equal(proposal.revisions[0].prop, 'heading');
  step('save the change for a client to review without sharing the note or accepting the proposal');
  const path = join(WORK, 'home-proposal.html');
  const proof = { proposal: proposal.proposal, proposalVersion: proposal.proposalVersion, pages: [owner.id], path };
  const show = async (path) => call('studio_act', { projectId, operation: 'export_proposal_review', input: { ...proof, path } });
  const answers = (await choosersShown(app)).length;
  const internal = join(WORK, 'coast', 'review.html');
  assert.ok(existsSync(join(WORK, 'coast', 'siteorigin')));
  const inside = await show(internal);
  assert.equal(inside.isError, true);
  assert.match(inside.body.message, /outside the project/);
  assert.equal(existsSync(internal), false);
  step('keep the reviewed correction available while another comment arrives');
  const other = await act('add_note', { pageId: owner.id, text: 'Ask the photographer for another picture.' });
  assert.notEqual(other.notesVersion, rows.notesVersion);
  const report = await act('export_proposal_review', proof);
  assert.equal(report.saved, false);
  assert.equal(report.path, path);
  if (process.platform !== 'win32') assert.equal(statSync(path).mode & 0o077, 0);
  assert.deepEqual(report.pages, [{ route: '/', changed: [390, 1280], identical: [], wording: 1 }]);
  const html = readFileSync(path, 'utf8');
  const pictures = [...html.matchAll(/<img alt="([^"]+)" width="(\d+)" height="(\d+)" src="data:image\/jpeg;base64,/g)];
  for (const width of [390, 1280]) {
    for (const side of ['Current', 'Proposed']) {
      const image = pictures.find(([, alt]) => alt.startsWith(side + ' detail of ') && alt.endsWith('at ' + width + ' px'));
      assert.ok(image, side + ' is missing at ' + width + ' px');
      assert.ok(Number(image[2]) >= 360 && Number(image[3]) > 100, 'the headline needs to be legible');
    }
  }
  assert.match(html, /proposed page is \d+ px shorter/);
  assert.ok(pictures.length > 4 && html.includes('more areas'));
  assert.ok(html.includes(to) && html.includes(report.reference));
  assert.ok(!html.includes(id) && !html.includes(proposal.proposal) && !html.includes(WORK));
  assert.ok(!html.includes(other.note.id) && !html.includes(other.note.text));
  await act('resolve_note', { id: other.note.id });
  assert.deepEqual((await notes()).notes, [added.note]);
  assert.equal((await show(path)).isError, true);
  assert.equal(readFileSync(path, 'utf8'), html);
  assert.equal((await choosersShown(app)).length, answers);
  assert.deepEqual(await win.evaluate(async () => (await window.builder.project.snapshot()).state), saved);
  if (SHOTS) {
    mkdirSync(SHOTS, { recursive: true });
    writeFileSync(join(SHOTS, 'home-proposal.html'), html);
  }
  await answerChoosers(app, [{ dialog: 'message', button: 'Change note' }]);
  const changed = await act('edit_note', { id, text: 'Keep the heading until we confirm the new name.' });
  assert.notEqual(changed.notesVersion, rows.notesVersion);
  const noteQuestions = (await choosersShown(app)).slice(answers);
  assert.deepEqual(
    noteQuestions.map(({ message, outcome }) => ({ message, outcome })),
    [{ message: 'Replace the words in your note?', outcome: 'chosen' }]
  );
  assert.ok(noteQuestions[0].detail.includes(added.note.text));
  assert.ok(noteQuestions[0].detail.includes(changed.note.text));
  const stalePath = join(WORK, 'withdrawn.html');
  const withdrawn = await show(stalePath);
  assert.equal(withdrawn.isError, true);
  assert.match(withdrawn.body.message, /notes changed/i);
  assert.equal(existsSync(stalePath), false);
  assert.equal((await ok('studio_context')).body.revision, revision);
  const finish = { proposal: proposal.proposal, proposalVersion: proposal.proposalVersion };
  const stale = await call('studio_finish', { ...finish, action: 'apply' });
  assert.equal(stale.isError, true);
  assert.match(stale.body.message, /notes changed/i);
  assert.equal(stale.body.changed, false);
  assert.deepEqual((await notes()).notes, [changed.note]);
  await ok('studio_finish', { ...finish, action: 'discard' });
  await act('resolve_note', { id });
  assert.deepEqual((await notes()).notes, []);
  step('export the saved edition as a portable sheet and never replace an earlier client file');
  const round = await act('capture_review_edition', { routes: ['/'], widths: [{ label: 'Phone', width: 390 }], round: 'Front page' });
  const editionId = round.edition.editionId;
  const editionPath = join(WORK, 'home-edition.html');
  const request = { path: editionPath, editionId };
  const unsafe = await call('studio_act', { projectId, operation: 'export_review_sheet', input: { ...request, path: internal } });
  assert.equal(unsafe.isError, true);
  assert.match(unsafe.body.message, /outside the project/);
  assert.equal(existsSync(internal), false);
  const sheet = await act('export_review_sheet', request);
  assert.equal(sheet.path, editionPath);
  if (process.platform !== 'win32') assert.equal(statSync(editionPath).mode & 0o077, 0);
  const page = readFileSync(editionPath, 'utf8');
  assert.ok(page.includes(editionId) && page.includes('data:image/png;base64,'));
  assert.equal((await call('studio_act', { projectId, operation: 'export_review_sheet', input: request })).isError, true);
  assert.equal(readFileSync(editionPath, 'utf8'), page);
  assert.deepEqual((await choosersShown(app)).slice(answers), noteQuestions);

  assert.deepEqual(await win.evaluate(async () => (await window.builder.project.snapshot()).state), saved);
}

async function reviewRepeatedQuestions(projectId, pageId) {
  step('open either of two matching FAQ questions inside one unsaved draft');
  const revision = (await ok('studio_context')).body.revision;
  const name = 'What time does the session start?';
  const owner = { kind: 'page', id: pageId };
  const changes = ['Morning', 'Evening'].map((heading, index) => ({
    operation: 'node.insert',
    input: {
      owner,
      index,
      componentId: 'faq.list',
      props: { heading, items: [{ question: name, answer: index ? 'Please arrive at six.' : 'Please arrive at ten.' }] }
    }
  }));
  const { proposal, proposalVersion, saved } = (
    await ok('studio_edit', { projectId, revision, mode: 'preview', onlyPages: [pageId], changes })
  ).body;
  assert.ok(proposal);
  assert.equal(saved, false);
  const questions = async (openDisclosure) => {
    const { body } = await ok('studio_read', {
      proposal,
      operation: 'inspect_outline',
      input: { pageId, group: 'controls', viewport: 390, openDisclosure }
    });
    return body.items.filter((item) => item.role === 'disclosure' && item.name === name);
  };
  const controls = await questions();
  assert.deepEqual(
    controls.map((i) => i.occurrence),
    [1, 2]
  );
  const look = { pageId, proposal, widths: [390], height: 'full', baseline: 'rest', compare: 'changes' };
  const ambiguous = await call('studio_look', { ...look, openDisclosure: name });
  assert.ok(ambiguous.isError);
  assert.match(ambiguous.body.views[0].picture.unavailable, /occurrence/);
  assert.deepEqual(ambiguous.images, []);
  let previous = -1;
  for (const { occurrence } of controls) {
    const openDisclosure = { name, occurrence };
    const open = await questions(openDisclosure);
    assert.deepEqual(
      open.map((i) => i.expanded),
      [occurrence === 1, occurrence === 2]
    );
    const { body, images } = await ok('studio_look', { ...look, openDisclosure });
    assert.deepEqual(body.openDisclosure, openDisclosure);
    const { compared } = body.views[0];
    assert.equal(compared.changed, true);
    assert.ok(compared.changedPixels > 0);
    assert.ok(compared.changedArea.y > previous);
    previous = compared.changedArea.y;
    assert.equal(images.length, 2);
    images.forEach((image, i) => save('question-' + occurrence + '-' + i + '.jpg', image));
    const close = await ok('studio_look', {
      pageId,
      proposal,
      widths: [390],
      openDisclosure,
      area: 'disclosure',
      baseline: 'rest',
      compare: true
    });
    const view = close.body.views[0];
    const { disclosure, bounds, imageWidth, imageHeight } = view.picture;
    assert.ok(disclosure.y <= previous && disclosure.y + disclosure.height > previous);
    assert.ok(bounds.y <= disclosure.y && bounds.y + bounds.height >= disclosure.y + disclosure.height);
    assert.equal(imageWidth, bounds.width);
    assert.equal(imageHeight, bounds.height);
    assert.ok(imageWidth > 250 && imageHeight < 400);
    assert.deepEqual(view.compared.before.bounds, bounds);
    assert.ok(view.compared.changedPixels > 0 && view.compared.changedPixels < compared.changedPixels);
    assert.equal(close.images.length, 2);
    close.images.forEach((image, i) => save('answer-' + occurrence + '-' + i + '.jpg', image));
    const { nodeId, itemId } = controls[occurrence - 1].container;
    assert.ok(nodeId && itemId);
    const target = { owner, nodeId, itemId };
    const row = await ok('studio_look', { pageId, proposal, widths: [390], target, padding: 12, openDisclosure: true });
    assert.equal(row.body.openDisclosure, true);
    assert.deepEqual(row.body.views[0].picture.disclosure, disclosure);
    assert.deepEqual(row.body.views[0].picture.bounds, bounds);
    assert.equal(row.images[0].data, close.images[0].data);
    const hidden = await call('studio_look', { pageId, proposal, widths: [390], target: { ...target, field: 'answer' } });
    assert.equal(hidden.isError, true);
    assert.match(hidden.body.views[0].picture.unavailable, /visible box/);
    assert.deepEqual(hidden.images, []);
    const answer = await ok('studio_look', {
      pageId,
      proposal,
      widths: [390],
      target: { ...target, field: 'answer' },
      openDisclosure: true
    });
    assert.deepEqual(answer.body.views[0].picture.disclosure, disclosure);
    const text = answer.body.views[0].picture.bounds;
    assert.ok(text.y > disclosure.y && text.y + text.height <= disclosure.y + disclosure.height);
    save('answer-text-' + occurrence + '.jpg', answer.images[0]);
  }
  assert.deepEqual(
    (await questions()).map((item) => item.expanded),
    [false, false]
  );
  step('resolve a client’s edits against the unsaved version and inspect the correct answer on phone and desktop');
  const wording = { from: name, to: 'When does the evening class start?' };
  const firstAnswer = { from: 'Please arrive at ten.', to: 'Meet at the front desk at ten.' };
  const lastAnswer = { from: 'Please arrive at six.', to: 'Doors open at 5:45 pm for the evening class.' };
  const revise = (items) =>
    ok('studio_edit', { proposal, proposalVersion, changes: [{ operation: 'revise_site_text', input: { items } }] });
  const review = (await revise([firstAnswer, wording, lastAnswer])).body;
  assert.equal(review.status, 'needs_input');
  assert.equal(review.proposalVersion, proposalVersion);
  assert.equal(review.unresolved.length, 1);
  const [unresolved] = review.unresolved;
  assert.equal(unresolved.row, 2);
  assert.equal(unresolved.reason, 'ambiguous');
  assert.equal(unresolved.total, 2);
  const { nodeId, itemId } = controls[1].container;
  const choice = unresolved.choices.find((c) => c.nodeId === nodeId && c.itemId === itemId);
  assert.ok(choice?.matchId);
  const proposed = (await revise([firstAnswer, { ...wording, matchId: choice.matchId }, lastAnswer])).body;
  assert.equal(proposed.status, 'proposed');
  assert.equal(proposed.proposal, proposal);
  assert.equal(proposed.proposalVersion, proposalVersion + 1);
  assert.deepEqual(
    proposed.revisions.map((r) => [r.nodeId, r.itemId, r.field, r.to]),
    [
      [controls[0].container.nodeId, controls[0].container.itemId, 'answer', firstAnswer.to],
      [nodeId, itemId, 'question', wording.to],
      [nodeId, itemId, 'answer', lastAnswer.to]
    ]
  );
  const both = await ok('studio_look', {
    pageId,
    proposal,
    widths: [390, 1280],
    target: { owner, nodeId, itemId, field: 'answer' },
    openDisclosure: true
  });
  assert.equal(both.body.proposalVersion, proposed.proposalVersion);
  assert.deepEqual(
    both.body.views.map((view) => view.width),
    [390, 1280]
  );
  assert.equal(both.images.length, 2);
  for (const view of both.body.views) {
    const { bounds, disclosure } = view.picture;
    assert.ok(bounds.height > 0 && bounds.width > 0 && disclosure.height > bounds.height);
    assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= view.width);
  }
  assert.equal((await questions()).length, 1);
  await ok('studio_finish', { proposal, proposalVersion: proposed.proposalVersion, action: 'discard' });
  assert.equal((await ok('studio_context')).body.revision, revision);
}

async function pickListField(projectId, pageId, snapshot, { componentId, items, field, old, replacement, click = clickPreview }) {
  const context = async () => (await ok('studio_context')).body;
  const undo = async (revision) => ok('studio_act', { projectId, operation: 'undo', input: { revision } });
  const owner = { kind: 'page', id: pageId };
  const nodeId = 'n_grouped';
  const input = { owner, componentId, newNodeId: nodeId, index: 0, props: { items } };
  const initial = await snapshot();
  await ok('studio_edit', { projectId, revision: (await context()).revision, changes: [{ operation: 'node.insert', input }] });
  const before = await snapshot();
  const rows = before.pages[pageId].nodes[nodeId].props.items;
  await ok('studio_act', {
    projectId,
    operation: 'show_in_editor',
    input: { pageId, viewport: 'desktop', panel: 'inspector', target: { owner, nodeId } }
  });
  const copies = win.frameLocator('.frame-box iframe').getByText(old, { exact: true });
  await eventually(async () => assert.equal(await copies.count(), 3), 30000);
  const select = async (index) => {
    let current;
    for (let i = 0; i < 4; i++) {
      await click(win, copies.nth(index));
      await win.waitForTimeout(300);
      current = await context();
      if (current.editor.selected?.item) break;
    }
    const { target, item } = current.editor.selected;
    assert.deepEqual(target, { owner, nodeId, itemId: rows[index].id });
    assert.deepEqual(item, { prop: 'items', field, text: old });
    return current;
  };
  await select(0);
  const selected = await select(1);
  const { target, item } = selected.editor.selected;
  const focus = { ...target, field: item.field };
  const refs = rows.map((row) => ({ ...focus, itemId: row.id }));
  const measured = await ok('studio_read', {
    operation: 'compare_layout',
    input: { pageId, refs, widths: [390], text: true }
  });
  assert.deepEqual(measured.body.refs, refs);
  const positions = measured.body.views[0].targets.map(({ boxes, text }) => {
    assert.equal(boxes.length, 1);
    assert.ok(text[0]?.widths.length > 0, JSON.stringify(text));
    return boxes[0];
  });
  assert.equal(new Set(positions.map((box) => JSON.stringify(box))).size, 3);
  const crop = await ok('studio_look', { pageId, target: focus, widths: [390], measure: false, view: 'wireframe' });
  const { matches, bounds } = crop.body.views[0].picture;
  assert.equal(matches, 1);
  for (const [i, key] of ['x', 'y', 'width', 'height'].entries()) assert.ok(Math.abs(bounds[key] - positions[1][i]) <= 2);
  assert.deepEqual(
    crop.body.legend.map((entry) => entry.target),
    [focus]
  );
  assert.deepEqual(await snapshot(), before);
  const updated = await ok('studio_edit', {
    projectId,
    revision: selected.revision,
    changes: [{ operation: 'edit_list', input: { target, action: 'update', prop: item.prop, fields: { [item.field]: replacement } } }]
  });
  assert.equal(updated.body.status, 'applied');
  const expected = structuredClone(before);
  expected.pages[pageId].nodes[nodeId].props.items[1][field] = replacement;
  assert.deepEqual(await snapshot(), expected);
  await undo(updated.body.revision);
  assert.deepEqual(await snapshot(), before);
  await undo((await context()).revision);
  assert.deepEqual(await snapshot(), initial);
}

/** One generation on the local adapter. The requesting client must still propose, inspect and decide. */
async function localDraft(projectId, target) {
  const operation = 'ask_local_assistant';
  const text = 'Garden studios in Dorset';
  const before = (await ok('studio_context')).body;
  assert.equal(before.can.localAssistant.ready, false);
  const input = { target, field: 'heading', question: 'Give this garden studio a heading that mentions Dorset.' };
  assert.equal((await call('studio_read', { operation, input })).isError, true);
  await app.evaluate((_electron, text) => {
    const models = globalThis[Symbol.for('siteorigin.test.device')];
    globalThis.releaseTestStudent = models.attach({
      target: 'local-2b',
      windowTokens: 16384,
      async *generate(body) {
        globalThis.draftPrompt = body;
        yield { type: 'done', text: JSON.stringify({ text }), stopReason: 'end', toolCalls: [] };
      }
    });
  }, text);
  try {
    const { localAssistant } = (await ok('studio_context')).body.can;
    assert.equal(localAssistant.ready, true);
    assert.equal(localAssistant.operation, operation);
    const { body } = await ok('studio_read', { operation, input: { ...input, model: localAssistant.model } });
    assert.equal(body.kind, 'draft');
    assert.equal(body.changed, false);
    assert.equal(body.revision, before.revision);
    assert.deepEqual(body.suggestion, { operation: 'set_text', input: { target, field: input.field, text } });
    const prompt = await app.evaluate(() => globalThis.draftPrompt);
    assert.deepEqual(prompt.tools, []);
    assert.match(prompt.messages.at(-1).content, /The author’s words/);
    const { proposal, proposalVersion } = (
      await ok('studio_edit', { projectId, revision: before.revision, mode: 'preview', changes: [body.suggestion] })
    ).body;
    assert.ok(proposal);
    const page = await ok('studio_read', { operation: 'read_page', input: { pageId: target.owner.id }, proposal });
    assert.ok(JSON.stringify(page.body).includes(text));
    const inputOutline = { pageId: target.owner.id, viewport: 'phone', group: 'headings' };
    const outline = await ok('studio_read', { operation: 'inspect_outline', input: inputOutline, proposal });
    assert.equal(outline.images.length, 0);
    const heading = outline.body.items.find((item) => item.name === text);
    assert.deepEqual(heading.target, target);
    assert.equal(heading.level, 1);
    const typeset = await ok('studio_read', {
      operation: 'compare_layout',
      proposal,
      input: {
        pageId: target.owner.id,
        widths: [390, 1280],
        refs: [target],
        text: true,
        styles: ['fontSize', 'fontWeight', 'lineHeight', 'letterSpacing'],
        compare: 'saved'
      }
    });
    assert.deepEqual(typeset.images, []);
    for (const view of typeset.body.views) {
      const row = view.targets[0];
      assert.equal(row.textChanged, true, JSON.stringify(view));
      assert.equal(row.stylesChanged, false, JSON.stringify(view));
      assert.equal(row.beforeStyleIds, undefined);
      assert.equal(row.styleIds.length, 1);
      const [lines] = row.text;
      assert.ok(lines.widths.length > 0 && lines.widths.every((n) => n > 0));
      assert.ok(lines.lastLineWords >= 1 && lines.lastLineWords <= 4);
      assert.notDeepEqual(row.beforeText, row.text);
    }
    const measured = await ok('studio_read', {
      operation: 'inspect_layout',
      proposal,
      input: { pageId: target.owner.id, viewport: 390, refs: [target], computed: true }
    });
    assert.deepEqual(measured.body.report.targets[0].elements[0].textFlow, typeset.body.views[0].targets[0].text[0]);
    const { fontSize, fontWeight, lineHeight, letterSpacing } = measured.body.report.targets[0].elements[0].computed;
    const [id] = typeset.body.views[0].targets[0].styleIds;
    assert.deepEqual(
      typeset.body.styleSets.find((set) => set.id === id),
      { id, fontSize, fontWeight, lineHeight, letterSpacing }
    );
    const detail = await ok('studio_look', { proposal, pageId: target.owner.id, widths: [390], target: heading.target, measure: false });
    assert.deepEqual(detail.body.views[0].picture.bounds, heading.area);
    await ok('studio_finish', { proposal, proposalVersion, action: 'discard' });
    assert.equal(localAssistant.batch, 'draft_site_copy');
    const change = {
      operation: localAssistant.batch,
      input: { task: 'search_descriptions', replaceExisting: true, pages: [target.owner.id] }
    };
    const { body: batch } = await ok('studio_edit', { projectId, revision: before.revision, changes: [change] });
    assert.equal(batch.status, 'proposed');
    assert.equal(batch.saved, false);
    assert.equal(batch.review.requests, 1);
    assert.equal(batch.review.drafts[0].pageId, target.owner.id);
    assert.equal(batch.review.drafts[0].text, text);
    assert.ok(batch.review.drafts[0].sourceQuote.includes('The author’s words'));
    const replacement = 'Dorset garden studios made to measure.';
    const { body: correction } = await ok('studio_edit', {
      proposal: batch.proposal,
      proposalVersion: batch.proposalVersion,
      changes: [{ operation: 'revise_copy_drafts', input: { items: [{ item: 1, text: replacement }] } }]
    });
    assert.equal(correction.proposalVersion, 2);
    assert.deepEqual(correction.review.corrected, [{ item: 1, text: replacement }]);
    assert.equal(correction.review.requests, 0);
    await ok('studio_finish', { proposal: batch.proposal, proposalVersion: correction.proposalVersion, action: 'discard' });

    // The writer repeats the current lead, leaving a gap beside a valid heading. A client
    // can complete just that item by number, without reading the component again.
    const lead = { target: { ...target, partId: 'lead' }, field: 'lead' };
    const { body: initial } = await ok('studio_edit', {
      projectId,
      revision: before.revision,
      mode: 'preview',
      onlyPages: [target.owner.id],
      changes: [{ operation: 'set_text', input: { ...lead, text } }]
    });
    const { body: partial } = await ok('studio_edit', {
      proposal: initial.proposal,
      proposalVersion: initial.proposalVersion,
      changes: [
        {
          operation: localAssistant.batch,
          input: { task: 'rewrite', fields: [{ target, field: 'heading' }, lead], instruction: 'Shorten each line.' }
        }
      ]
    });
    assert.equal(partial.review.drafts.length, 1);
    assert.deepEqual(partial.review.skipped, [{ item: 2, reason: 'unchanged', before: text, canRevise: true }]);
    const { body: filled } = await ok('studio_edit', {
      proposal: partial.proposal,
      proposalVersion: partial.proposalVersion,
      changes: [{ operation: 'revise_copy_drafts', input: { items: [{ item: 2, text: replacement }] } }]
    });
    assert.deepEqual(filled.review.remaining, [1, 2]);
    assert.equal(filled.review.requests, 0);
    const updated = await ok('studio_read', { operation: 'read_page', proposal: filled.proposal, input: { pageId: target.owner.id } });
    assert.ok(JSON.stringify(updated.body).includes(replacement));
    await ok('studio_finish', { proposal: filled.proposal, proposalVersion: filled.proposalVersion, action: 'discard' });
  } finally {
    await app.evaluate(() => globalThis.releaseTestStudent());
  }
  const after = (await ok('studio_context')).body;
  assert.equal(after.can.localAssistant.ready, false);
  assert.equal(after.revision, before.revision);
  assert.deepEqual(after.editor.selected, before.editor.selected);
}

/** The author changes this preference in the editor. The agent has no way to enable it. */
async function developerMode(on) {
  await openAppSettings(win);
  const dialog = win.getByRole('dialog');
  const toggle = dialog.getByRole('switch', { name: 'Developer mode' });
  if ((await toggle.getAttribute('aria-checked')) !== String(on)) await toggle.click();
  await eventually(async () => assert.equal((await ok('studio_context')).body.can.developerMode, on));
  await win.keyboard.press('Escape');
  await dialog.waitFor({ state: 'detached' });
}

/** A launch check and the exported website should agree on what a visitor can read. */
async function publication(projectId) {
  step('measure the second archive page and export two articles while a draft stays private');
  const collectionId = 'news';
  const stories = ['Workshop', 'Courtyard', 'Unannounced'];
  const last = 'The courtyard opens for its first ceramics market on Saturday.';
  const history = Array.from({ length: 58 }, (_, i) => 'Meeting ' + (i + 1) + ' recorded the number of tables available to exhibitors.')
    .concat(last)
    .join('\n\n');
  await ok('studio_edit', {
    projectId,
    revision: (await ok('studio_context')).body.revision,
    changes: [
      { operation: 'update_site_brand', input: { baseUrl: 'https://coast.example' } },
      { operation: 'collection.update', input: { collectionId, pageSize: 1, rss: true } },
      ...stories.map((title, i) => ({
        operation: 'entry.create',
        input: {
          collectionId,
          title,
          entryId: 'en_' + title.toLowerCase(),
          slug: title.toLowerCase(),
          publishedAt: '2025-03-0' + (3 - i),
          draft: i === 2,
          body: 'Visiting the ' + title + (i === 0 ? '\n\nWe meet at noon.\n\nEnter through the garden.' : i === 1 ? '\n\n' + history : '')
        }
      }))
    ]
  });
  step('replace one read article paragraph while preserving the opening and closing blocks');
  const article = { collectionId, entryId: 'en_workshop' };
  const read = async (proposal) => (await ok('studio_read', { operation: 'read_collection_entry', input: article, proposal })).body;
  const original = await read();
  assert.equal(original.blocks.length, 3);
  step('keep the named articles in order and reject a page or a draft even outside this window');
  const namedArticles = { task: 'search_descriptions', entries: ['en_courtyard', article.entryId], limit: 1 };
  for (const [offset, entryId] of namedArticles.entries.entries()) {
    const input = { request: { ...namedArticles, offset } };
    const result = (await ok('studio_read', { operation: 'inspect_copy_batch', input })).body;
    assert.deepEqual(
      result.items.map((item) => item.entryId),
      [entryId]
    );
    assert.equal(result.nextOffset, offset === 0 ? 1 : undefined);
  }
  for (const ref of ['/', 'en_unannounced', article.entryId]) {
    const input = { request: { ...namedArticles, entries: [article.entryId, ref] } };
    assert.equal((await call('studio_read', { operation: 'inspect_copy_batch', input })).isError, true);
  }
  step('preview the last sentence from a sample across the longer article without a local model');
  const across = { task: 'excerpts', entries: ['en_courtyard'], verbatim: true, acrossArticle: true };
  const {
    items: [options],
    revision: sampleRevision
  } = (await ok('studio_read', { operation: 'inspect_copy_batch', input: { request: across, sources: true } })).body;
  assert.equal(options.shortenedSource, true);
  assert.equal(options.sentences.length, 8);
  assert.equal(options.sentences.at(-1), last);
  const picked = { id: options.entryId, sentence: 8, sample: options.sample };
  const sampled = (
    await ok('studio_edit', {
      projectId,
      revision: sampleRevision,
      changes: [{ operation: 'draft_site_copy', input: { task: 'quotes', field: 'excerpt', acrossArticle: true, picks: [picked] } }]
    })
  ).body;
  assert.equal(sampled.status, 'proposed');
  assert.equal(sampled.review.requests, 0);
  assert.equal(sampled.review.drafts[0].text, last);
  const courtyard = async (proposal) =>
    (await ok('studio_read', { operation: 'read_collection_entry', input: { collectionId, entryId: picked.id }, proposal })).body;
  assert.equal((await courtyard(sampled.proposal)).excerpt, last);
  assert.ok(!(await courtyard()).excerpt);
  assert.equal(
    (await ok('studio_finish', { proposal: sampled.proposal, proposalVersion: sampled.proposalVersion, action: 'discard' })).body.status,
    'discarded'
  );
  step('find a single eligible sentence locally and preview its use as an excerpt without a model');
  const request = { task: 'excerpts', pages: [article.entryId], verbatim: true, contains: 'GARDEN' };
  const inspect = async (input) => (await ok('studio_read', { operation: 'inspect_copy_batch', input: { request, ...input } })).body;
  const matches = await inspect({ sources: true });
  assert.deepEqual(
    matches.items.map((item) => item.sentences),
    [['Enter through the garden.']]
  );
  const excerpt = await inspect({ replacements: [{ item: matches.items[0].item, sentence: 1 }] });
  assert.match(excerpt.changes[0].fromCopy, /^v[A-Za-z0-9_-]{16}$/);
  const draft = (await ok('studio_edit', { projectId, revision: matches.revision, changes: excerpt.changes, mode: 'preview' })).body;
  assert.equal(draft.status, 'proposed');
  assert.equal((await read(draft.proposal)).excerpt, 'Enter through the garden.');
  assert.equal((await read()).excerpt, original.excerpt);
  assert.equal(
    (await ok('studio_finish', { proposal: draft.proposal, proposalVersion: draft.proposalVersion, action: 'discard' })).body.status,
    'discarded'
  );
  step('quote the only literal match in one call and keep the saved article intact');
  const quote = (
    await ok('studio_edit', {
      projectId,
      revision: matches.revision,
      changes: [{ operation: 'draft_site_copy', input: { ...request, onlyMatch: true } }]
    })
  ).body;
  assert.equal(quote.status, 'proposed');
  assert.equal(quote.review.requests, 0);
  assert.equal(quote.review.onlyMatch, true);
  assert.deepEqual(
    quote.review.drafts.map((d) => d.text),
    ['Enter through the garden.']
  );
  assert.equal((await read(quote.proposal)).excerpt, 'Enter through the garden.');
  assert.equal((await read()).excerpt, original.excerpt);
  assert.equal(
    (await ok('studio_finish', { proposal: quote.proposal, proposalVersion: quote.proposalVersion, action: 'discard' })).body.status,
    'discarded'
  );
  step('select a filtered sentence by article ID without generating or retyping it');
  const selection = { task: 'quotes', field: 'excerpt', contains: request.contains, picks: [{ id: article.entryId, sentence: 1 }] };
  const selected = (
    await ok('studio_edit', {
      projectId,
      revision: matches.revision,
      changes: [{ operation: 'draft_site_copy', input: selection }]
    })
  ).body;
  assert.equal(selected.status, 'proposed');
  assert.equal(selected.review.requests, 0);
  assert.equal(selected.review.selected, true);
  assert.deepEqual(selected.review.drafts, [{ item: 1, entryId: article.entryId, text: 'Enter through the garden.', verbatim: true }]);
  step('reject an extension that would keep directions to a different entrance');
  const staleQuote = await call('studio_edit', {
    proposal: selected.proposal,
    proposalVersion: selected.proposalVersion,
    changes: [{ operation: 'edit_entry_text', input: { ...article, action: 'replace', block: 2, text: 'Enter through the side gate.' } }]
  });
  assert.equal(staleQuote.body.status, 'refused');
  assert.equal(staleQuote.body.changed, false);
  assert.match(staleQuote.body.message, /source/);
  assert.equal((await read(selected.proposal)).text, original.text);
  assert.equal((await read(selected.proposal)).excerpt, 'Enter through the garden.');
  assert.equal((await read()).excerpt, original.excerpt);
  assert.equal(
    (await ok('studio_finish', { proposal: selected.proposal, proposalVersion: selected.proposalVersion, action: 'discard' })).body.status,
    'discarded'
  );
  const revised = (
    await ok('studio_edit', {
      projectId,
      revision: original.revision,
      mode: 'preview',
      changes: [
        { operation: 'edit_entry_text', input: { ...article, action: 'replace', block: 1, text: 'We meet at ten in the morning.' } }
      ]
    })
  ).body;
  assert.equal(revised.status, 'proposed');
  assert.equal((await read()).text, original.text);
  assert.equal((await read(revised.proposal)).text, original.text.replace('We meet at noon.', 'We meet at ten in the morning.'));
  assert.equal(
    (await ok('studio_finish', { proposal: revised.proposal, proposalVersion: revised.proposalVersion, action: 'apply' })).body.status,
    'applied'
  );
  const pages = ['/news/', '/news/page/2/', 'en_workshop', 'en_courtyard'];
  const check = (await ok('studio_read', { operation: 'check_launch', input: { pages } })).body;
  assert.equal(check.projectId, projectId);
  assert.equal(JSON.stringify(check).match(/"projectId":/g).length, 1);
  assert.deepEqual(check.entries, { published: 2, drafts: ['Unannounced'] });
  assert.equal(check.archives, 2);
  assert.deepEqual(
    check.layout.map((v) => [v.pageId, v.report?.documentWidth]),
    pages.flatMap((id) => [
      [id, 390],
      [id, 1280]
    ])
  );
  const path = join(WORK, 'publication');
  const site = (await ok('studio_act', { projectId, operation: 'export_website', input: { path, format: 'folder' } })).body;
  const html = (file) => readFileSync(join(path, file), 'utf8');
  assert.match(html('news/index.html'), /Workshop/);
  assert.match(html('news/page/2/index.html'), /Courtyard/);
  assert.match(html('news/workshop/index.html'), /Visiting the Workshop/);
  assert.match(html('news/workshop/index.html'), /We meet at ten in the morning\./);
  assert.match(html('news/workshop/index.html'), /Enter through the garden\./);
  assert.doesNotMatch(html('news/workshop/index.html'), /We meet at noon\./);
  assert.match(html('news/courtyard/index.html'), /Visiting the Courtyard/);
  assert.equal(html('rss/news.xml').match(/<item>/g)?.length, 2);
  for (const file of readdirSync(path, { recursive: true })) {
    assert.doesNotMatch(file, /unannounced/i);
    if (/\.(html|xml|txt|json|js)$/.test(file)) assert.doesNotMatch(html(file), /unannounced|__siteoriginPreview|data-so-node=/i, file);
  }
  const response = await fetch(new URL('/news/page/2/', site.previewUrl));
  assert.equal(response.status, 200);
  assert.match(await response.text(), /Courtyard/);
}

async function workspaceRoundTrip(projectId, snapshot) {
  step('ask before changing a code file, then patch it while keeping the unseen lines');
  const file = 'src/lib/visiting-hours.ts';
  const read = async (input = {}) => (await ok('studio_read', { operation: 'read_code_file', input: { file, ...input } })).body;
  const write = async (operation, input = {}, button) => {
    if (button) await answerChoosers(app, [{ dialog: 'message', button }]);
    return call('studio_act', { projectId, operation, input: { file, ...input } });
  };
  const approve = async (operation, input, button) => {
    const result = await write(operation, input, button);
    assert.equal(result.body.status, 'done', JSON.stringify(result.body));
    return result.body;
  };
  await developerMode(true);
  const site = (await snapshot()).site.name;
  await ok('studio_act', { projectId, operation: 'rename_project', input: { name: 'Harbor office' } });
  const state = await snapshot();
  assert.equal(state.manifest.workingCopyName, 'Harbor office');
  assert.equal(state.site.name, site);
  assert.equal((await write('create_code_file')).isError, true);
  await approve('create_code_file', {}, 'Create file');
  const empty = await read();
  assert.equal(empty.text, '');
  const opening = 'export const opening = 8;\n';
  const ending = 'export const closing = 17;\n';
  const text = opening + '// Weekdays only.\n'.repeat(1800) + ending;
  assert.equal((await write('save_code_file', { hash: empty.hash, text })).isError, true);
  assert.equal((await read()).text, '');
  await approve('save_code_file', { hash: empty.hash, text }, 'Save code');
  const first = await read();
  assert.equal(first.complete, false);
  assert.equal(first.hash, undefined);
  assert.ok(first.nextOffset > 0);
  const second = await read({ offset: first.nextOffset, version: first.version });
  assert.equal(first.text + second.text, text);
  const changes = [{ find: opening, replace: opening.replace('= 8', '= 9') }];
  const saved = await approve('patch_code_file', { version: first.version, changes }, 'Save code');
  assert.notEqual(saved.version, first.version);
  assert.equal((await write('patch_code_file', { version: first.version, changes })).isError, true);
  assert.equal((await read()).text.startsWith(changes[0].replace), true);
  assert.equal((await read({ offset: text.length - ending.length, version: saved.version })).text, ending);
  assert.equal((await write('delete_code_file', { version: saved.version })).isError, true);
  await approve('delete_code_file', { version: saved.version }, 'Delete');
  assert.equal((await call('studio_read', { operation: 'read_code_file', input: { file } })).isError, true);
  await developerMode(false);
}

const changeLanguage = async (language, tag = language) => {
  await win.evaluate((language) => window.builder.app.setSettings({ language }), language);
  await eventually(async () => assert.equal(await win.evaluate(() => document.documentElement.lang), tag));
};

async function componentRoundTrip(projectId, pageId, snapshot) {
  const act = async (operation, input) => (await ok('studio_act', { projectId, operation, input })).body;
  const edit = async (operation, input) =>
    (
      await ok('studio_edit', {
        projectId,
        revision: (await ok('studio_context')).body.revision,
        changes: [{ operation, input }]
      })
    ).body;
  const library = async () => (await ok('studio_read', { operation: 'list_saved_components' })).body.items;
  step('create a component, place its personal library copy and undo that placement');
  const made = await edit('component.create', { name: 'Visiting hours' });
  const { definitionId, rootNodeId } = made.results[0].results[0];
  const heading = await edit('node.insert', {
    owner: { kind: 'component', id: definitionId },
    parentId: rootNodeId,
    primitive: 'heading',
    text: 'Open on Saturday'
  });
  const saved = await act('save_component_to_library', { definitionId });
  const card = (await library()).find((c) => c.id === saved.id);
  assert.equal(card.name, 'Visiting hours');
  const before = await snapshot();
  const placed = await edit('insert_saved_component', { savedId: card.id, digest: card.digest, pageId });
  assert.equal(placed.undo.steps, 1);
  assert.notDeepEqual((await snapshot()).pages[pageId], before.pages[pageId]);
  await act('undo', { revision: placed.revision });
  assert.deepEqual(await snapshot(), before);
  await answerChoosers(app, [{ dialog: 'message', button: 'Remove' }]);
  const removed = await act('remove_saved_component', { id: card.id, digest: card.digest });
  assert.equal(removed.result, 'removed');
  assert.equal((await library()).length, 0);
  assert.deepEqual(await snapshot(), before);

  step('measure a proposed component design in isolation, repair its phone width and discard both versions');
  const operation = 'inspect_component';
  const input = { definitionId };
  const revision = (await ok('studio_context')).body.revision;
  const measure = async (proposal) => (await ok('studio_read', { operation, input, proposal })).body;
  const width = (value) => ({
    operation: 'node.setStyle',
    input: { owner: { kind: 'component', id: definitionId }, nodeId: rootNodeId, scope: 'phone', property: 'width', value }
  });
  const preview = (await ok('studio_edit', { projectId, revision, mode: 'preview', changes: [width('790px')] })).body;
  const savedReport = await measure();
  const firstReport = await atAppZoom(0.76, () => measure(preview.proposal));
  const overflow = (r) => (r.findings ?? []).filter((f) => f.kind === 'horizontal-overflow' || f.kind === 'element-overflow');
  assert.deepEqual(overflow(savedReport), []);
  assert.equal(firstReport.proposalVersion, 1);
  assert.equal(firstReport.saved, false);
  assert.ok(
    overflow(firstReport).some((f) => f.in.some((s) => s.endsWith(': phone'))),
    JSON.stringify(firstReport)
  );
  assert.equal(firstReport.repair, undefined);
  const checked = (await ok('studio_read', { operation, proposal: preview.proposal, input: { ...input, suggestRepairs: true } })).body;
  assert.deepEqual(checked.repair?.changes, [width('fill')], JSON.stringify(checked));
  assert.equal(checked.repair.checked, firstReport.cases.length * 2);
  assert.equal(checked.repair.remaining, 0);
  assert.equal(checked.proposalVersion, 1);
  assert.deepEqual(overflow(await measure(preview.proposal)), overflow(firstReport));
  assert.deepEqual(await snapshot(), before);
  const fixed = (await ok('studio_edit', { proposal: preview.proposal, proposalVersion: 1, changes: checked.repair.changes })).body;
  const secondReport = await measure(preview.proposal);
  assert.equal(secondReport.proposalVersion, 2);
  for (const checked of [savedReport, firstReport, secondReport]) {
    assert.equal(checked.definitionId, definitionId);
    assert.ok(checked.cases.length > 0);
    assert.ok(!checked.incomplete, JSON.stringify(checked));
  }
  assert.deepEqual(overflow(secondReport), []);
  await ok('studio_finish', { proposal: preview.proposal, proposalVersion: fixed.proposalVersion, action: 'discard' });
  assert.equal((await ok('studio_context')).body.revision, revision);
  assert.deepEqual(await snapshot(), before);

  step('read a shared text layer, preview a default change and preserve an override on the page');
  const textId = heading.results[0].results[0].nodeId;
  const layerOwner = { kind: 'component', id: definitionId };
  const readText = async (proposal, placement) =>
    (
      await ok('studio_read', {
        operation: 'read_component',
        input: { definitionId, structure: true, section: 'text', placement },
        proposal
      })
    ).body;
  const initialText = await readText();
  assert.equal(initialText.structure.total, 1);
  assert.equal(initialText.structure.nodes[0].nodeId, textId);
  assert.equal(initialText.structure.nodes[0].text, 'Open on Saturday');
  assert.ok(!initialText.structure.nodes[0].binding);
  const placedId = 'n_hoursoverride';
  const words = (
    await ok('studio_edit', {
      projectId,
      revision,
      mode: 'preview',
      changes: [
        {
          operation: 'component.setPropSchema',
          input: { definitionId, prop: 'hours', schema: { type: 'string', label: 'Hours', default: 'Open on Saturday' } }
        },
        { operation: 'node.setBinding', input: { owner: layerOwner, nodeId: textId, field: 'text', binding: { $prop: 'hours' } } },
        {
          operation: 'node.insert',
          input: { owner: { kind: 'page', id: pageId }, definitionId, newNodeId: placedId, props: { hours: 'Members only' } }
        }
      ]
    })
  ).body;
  const offered = await readText(words.proposal, placedId);
  assert.equal(offered.proposalVersion, 1);
  const [target] = offered.structure.nodes;
  assert.deepEqual(target.binding, { $prop: 'hours' });
  assert.equal(target.text, 'Open on Saturday');
  assert.deepEqual(target.override, { text: 'Members only' });
  const updated = (
    await ok('studio_edit', {
      proposal: words.proposal,
      proposalVersion: offered.proposalVersion,
      changes: [
        { operation: 'node.setContent', input: { owner: layerOwner, nodeId: target.nodeId, field: target.field, value: 'Open until six' } }
      ]
    })
  ).body;
  const updatedText = await readText(words.proposal, placedId);
  assert.equal(updatedText.proposalVersion, 2);
  assert.deepEqual(updatedText.structure.nodes, [{ ...target, text: 'Open until six' }]);
  assert.deepEqual((await readText()).structure, initialText.structure);
  await ok('studio_finish', { proposal: words.proposal, proposalVersion: updated.proposalVersion, action: 'discard' });
  assert.deepEqual(await snapshot(), before);

  step('verify text contrast and width repairs together against the same preview');
  const style = (nodeId, scope, property, value) => ({
    operation: 'node.setStyle',
    input: { owner: { kind: 'component', id: definitionId }, nodeId, scope, property, value }
  });
  const combined = (
    await ok('studio_edit', {
      projectId,
      revision,
      mode: 'preview',
      changes: [
        style(rootNodeId, 'base', 'background', '#ffffff'),
        style(textId, 'base', 'color', '#121212'),
        style(textId, 'phone', 'color', '#dddddd'),
        width('725px'),
        { operation: 'node.insert', input: { owner: { kind: 'page', id: pageId }, definitionId, index: 0 } }
      ]
    })
  ).body;
  const trial = (await ok('studio_read', { operation, input: { ...input, suggestRepairs: true }, proposal: combined.proposal })).body;
  assert.deepEqual(trial.repair?.changes, [width('fill'), style(textId, 'phone', 'color', null)], JSON.stringify(trial));
  assert.equal(trial.repair.remaining, 0);
  assert.equal(trial.proposalVersion, 1);
  const responsiveChanges = async () => {
    const { body } = await ok('studio_read', {
      operation: 'check_responsive',
      proposal: combined.proposal,
      input: { pageId, compare: 'saved' }
    });
    assert.ok(body.complete && body.widths.every((w) => w.compared), JSON.stringify(body));
    assert.equal(body.comparedWithRevision, revision);
    return body;
  };
  const introduced = await responsiveChanges();
  assert.equal(introduced.proposalVersion, 1);
  for (const kind of ['horizontal-overflow', 'low-contrast']) {
    const change = introduced.changes.find((c) => c.op === 'added' && c.kind === kind);
    assert.deepEqual(
      change?.measures.map((m) => m.viewport),
      ['phone'],
      JSON.stringify(introduced)
    );
  }
  step('track the new phone problems across the published site and compare every page again after repairs');
  async function reviewLayout(single, details = false) {
    const pages = [];
    let input = { compare: 'saved', limit: 2, ...(details ? { details: true } : {}) };
    let total;
    while (input) {
      const { body } = await ok('studio_read', { operation: 'review_site_layout', proposal: combined.proposal, input });
      assert.equal(body.proposalVersion, single.proposalVersion);
      assert.equal(body.comparedWithRevision, revision);
      assert.equal(body.offset, pages.length);
      assert.ok(body.batchComplete, JSON.stringify(body));
      assert.deepEqual(body.widths, [390, 834, 1280]);
      assert.ok(body.pages.length > 0 && body.pages.length <= 2);
      total ??= body.total;
      assert.equal(body.total, total);
      const index = body.pages.findIndex((p) => p.pageId === pageId);
      if (index !== -1) {
        const summary = body.pages[index];
        for (const key of ['added', 'changed', 'unchanged', 'removed']) assert.equal(summary[key], single[key], JSON.stringify(body));
        if (details) {
          assert.equal(body.examples, undefined);
          assert.equal(summary.nextOffset, undefined);
          assert.deepEqual(summary.details ?? [], single.changes);
        } else if (single.proposalVersion === 1)
          for (const kind of ['horizontal-overflow', 'low-contrast']) {
            const found = body.examples.find((e) => e.pages.includes(index + 1) && e.kind === kind && e.op === 'added');
            assert.deepEqual(found?.widths, [390], JSON.stringify(body));
          }
      }
      pages.push(...body.pages);
      assert.equal(body.remaining, total - pages.length);
      assert.equal(!!body.next, body.remaining > 0);
      input = body.next;
    }
    assert.ok(total >= 3);
    assert.equal(new Set(pages.map((p) => p.pageId)).size, total);
    assert.ok(pages.some((p) => p.pageId === pageId));
    assert.ok(
      pages.filter((p) => p.pageId !== pageId).every((p) => p.added === 0 && p.removed === 0 && p.changed === 0),
      JSON.stringify(pages)
    );
  }
  await reviewLayout(introduced);
  await reviewLayout(introduced, true);
  const revised = (
    await ok('studio_edit', { proposal: combined.proposal, proposalVersion: trial.proposalVersion, changes: trial.repair.changes })
  ).body;
  const afterRepair = await measure(combined.proposal);
  assert.equal(afterRepair.proposalVersion, 2);
  assert.ok(!afterRepair.incomplete && !afterRepair.findings && !afterRepair.unverifiedContrast, JSON.stringify(afterRepair));
  const corrected = await responsiveChanges();
  assert.equal(corrected.proposalVersion, 2);
  assert.equal(corrected.added, 0, JSON.stringify(corrected));
  assert.equal(corrected.changed, 0, JSON.stringify(corrected));
  await reviewLayout(corrected);
  await ok('studio_finish', { proposal: combined.proposal, proposalVersion: revised.proposalVersion, action: 'discard' });
  assert.equal((await ok('studio_context')).body.revision, revision);
  assert.deepEqual(await snapshot(), before);

  step('keep the desktop issue in view while testing a minimum width and a text color separately');
  const focus = (
    await ok('studio_edit', {
      projectId,
      revision,
      mode: 'preview',
      changes: [
        style(rootNodeId, 'base', 'background', '#ffffff'),
        style(rootNodeId, 'base', 'minWidth', '695px'),
        style(textId, 'base', 'color', '#eeeeee')
      ]
    })
  ).body;
  const suggestions = async (suggestRepairs) =>
    (await ok('studio_read', { operation, proposal: focus.proposal, input: { ...input, suggestRepairs } })).body;
  const fit = await suggestions('width');
  assert.deepEqual(fit.repair?.changes, [style(rootNodeId, 'phone', 'minWidth', '0px')], JSON.stringify(fit));
  const ink = await suggestions('contrast');
  assert.deepEqual(ink.repair?.changes, [style(textId, 'phone', 'color', { token: 'color.text' })], JSON.stringify(ink));
  assert.ok(ink.repair.desktopUnchanged && ink.repair.remaining > 0);
  const adjusted = (
    await ok('studio_edit', { proposal: focus.proposal, proposalVersion: 1, changes: [...fit.repair.changes, ...ink.repair.changes] })
  ).body;
  const reviewed = await measure(focus.proposal);
  assert.ok(!reviewed.incomplete && !reviewed.unverifiedContrast);
  assert.ok(
    reviewed.findings?.length > 0 &&
      reviewed.findings.every((f) => f.kind === 'low-contrast' && f.in.every((s) => s.endsWith(': desktop'))),
    JSON.stringify(reviewed)
  );
  assert.deepEqual(await snapshot(), before);
  await ok('studio_finish', { proposal: focus.proposal, proposalVersion: adjusted.proposalVersion, action: 'discard' });

  step('preview a new Svelte section on the page and undo its creation and placement together');
  await developerMode(true);
  const chosen = 'code.weekend-hours-s1h8r';
  const owner = { kind: 'page', id: pageId };
  const nodeId = 'n_hours';
  const hours = 'Saturday from 11 to 4';
  const create = {
    operation: 'component.createCode',
    input: {
      name: 'Weekend hours',
      definitionId: chosen,
      properties: { hours: { type: 'string', label: 'Hours', default: 'Closed' } },
      source:
        '<script>let { hours, so_text, class: className = "" } = $props();</script>\n<section class={className}><h2 data-so-text={so_text?.("hours")}>{hours}</h2></section>\n'
    }
  };
  const proposed = (
    await ok('studio_edit', {
      projectId,
      revision: (await ok('studio_context')).body.revision,
      mode: 'preview',
      changes: [create, { operation: 'node.insert', input: { owner, definitionId: chosen, newNodeId: nodeId, props: { hours }, index: 0 } }]
    })
  ).body;
  const { proposal, proposalVersion } = proposed;
  assert.equal(proposed.saved, false);
  const alone = (await ok('studio_read', { operation, input: { definitionId: chosen }, proposal })).body;
  assert.equal(alone.definitionId, chosen);
  assert.ok(alone.cases.length > 0 && !alone.incomplete, JSON.stringify(alone));
  assert.equal((await call('studio_read', { operation, input: { definitionId: chosen } })).isError, true);
  const inspectHours = async (proposal) => {
    const { body } = await ok('studio_read', {
      proposal,
      operation: 'inspect_outline',
      input: { pageId, group: 'headings', viewport: 390 }
    });
    return body.items.find((item) => item.name === hours);
  };
  assert.equal(await inspectHours(), undefined);
  assert.equal((await inspectHours(proposal)).level, 2);
  step('find and patch a single tag inside the uncommitted source');
  const findTag = async (find, hash) =>
    (await ok('studio_read', { proposal, operation: 'read_source', input: { definitionId: chosen, find, hash } })).body;
  const find = '<section class={className}>';
  const tag = await findTag(find);
  assert.equal(tag.proposalVersion, proposalVersion);
  assert.equal(tag.total, 1);
  assert.equal(tag.matches[0].line, 2);
  assert.equal(tag.matches[0].text, create.input.source.split('\n')[1]);
  assert.equal(tag.source, undefined);
  const replace = '<section class={className} aria-label="Opening hours">';
  const amended = (
    await ok('studio_edit', {
      proposal,
      proposalVersion,
      changes: [{ operation: 'apply_source_patch', input: { definitionId: chosen, expectedHash: tag.hash, edits: [{ find, replace }] } }]
    })
  ).body;
  assert.equal(amended.proposal, proposal);
  assert.ok(amended.proposalVersion > proposalVersion);
  const amendedTag = await findTag(replace);
  assert.equal(amendedTag.total, 1);
  assert.notEqual(amendedTag.hash, tag.hash);
  assert.equal((await findTag(find, amendedTag.hash)).total, 0);
  const detail = await ok('studio_look', { proposal, pageId, target: { owner, nodeId }, widths: [390, 1280], measure: false });
  assert.equal(detail.images.length, 2);
  assert.equal(detail.body.saved, false);
  assert.deepEqual(await snapshot(), before);
  assert.equal(detail.body.proposalVersion, amended.proposalVersion);
  const kept = (await ok('studio_finish', { proposal, proposalVersion: amended.proposalVersion, action: 'apply' })).body;
  assert.equal(kept.undo.steps, 1);
  assert.equal((await inspectHours()).level, 2);
  assert.equal((await snapshot()).components[chosen].source, create.input.source.replace(find, replace));
  assert.equal((await snapshot()).pages[pageId].nodes[nodeId].definitionId, chosen);
  await act('undo', { revision: kept.revision });
  assert.deepEqual(await snapshot(), before);

  step('component files cannot overwrite existing work and imported code requires an answer from the author');
  const code = await edit('component.createCode', { name: 'Hours badge', source: '<span>Open on Saturday</span>\n' });
  const path = join(WORK, 'hours.json');
  const send = { definitionId: code.results[0].results[0].definitionId, path };
  await act('export_component', send);
  const file = readFileSync(path);
  assert.equal((await call('studio_act', { projectId, operation: 'export_component', input: send })).isError, true);
  assert.deepEqual(readFileSync(path), file);
  await act('undo', { revision: code.revision });
  const bring = () => call('studio_act', { projectId, operation: 'import_component', input: { path } });
  await developerMode(false);
  assert.match((await bring()).body.message, /Developer mode is off/);
  await developerMode(true);
  assert.match((await bring()).body.message, /chose not to go ahead/);
  assert.deepEqual(await snapshot(), before);
  await answerChoosers(app, [{ dialog: 'message', button: 'Import code' }]);
  const imported = await act('import_component', { path });
  assert.equal((await snapshot()).components[imported.definitionId].name, 'Hours badge');
  await act('undo', { revision: imported.revision });
  assert.deepEqual(await snapshot(), before);

  step('check exact figures on an approved preview endpoint, then undo the endpoint');
  const route = '/api/estimate';
  const endpoints = async () => (await ok('studio_read', { operation: 'list_endpoints' })).body.endpoints;
  const original = await endpoints();
  await answerChoosers(app, [{ dialog: 'message', button: 'Save it' }]);
  const madeEndpoint = await edit('create_endpoint', {
    route,
    language: 'js',
    text: 'export function POST() { return Response.json({ items: [{ amount: 3600 }], draft: true, privateNote: "only for the workshop" }, { status: 201 }); }\n'
  });
  assert.equal(madeEndpoint.status, 'applied');
  assert.ok((await endpoints()).some((row) => row.route === route));
  const originalLanguage = await win.evaluate(async () => (await window.builder.app.getSettings()).language);
  await changeLanguage('zh-TW');
  const probe = { projectId, operation: 'test_endpoint', input: { method: 'POST', path: route, body: '{"tone":"blue"}' } };
  await answerChoosers(app, [{ dialog: 'message', button: '不傳送' }]);
  const refused = await call('studio_act', probe);
  assert.ok(refused.isError, JSON.stringify(refused.body));
  const question = (await choosersShown(app)).at(-1);
  assert.ok(question.message.includes('POST ' + route));
  assert.ok(question.detail.includes('實際服務'));
  assert.ok(question.detail.includes(probe.input.body));
  assert.deepEqual(question.buttons, ['傳送', '不傳送', '取消']);
  await answerChoosers(app, [{ dialog: 'message', button: '傳送' }]);
  assert.equal((await ok('studio_act', probe)).body.httpStatus, 201);
  await changeLanguage(originalLanguage, 'en');
  await answerChoosers(app, [{ dialog: 'message', button: 'Send it' }]);
  const test = await act('test_endpoint', {
    method: 'POST',
    path: route,
    body: '{}',
    expect: {
      status: 201,
      json: [
        { path: 'items[0].amount', equals: 3600 },
        { path: 'items[0].amount', equals: 360 },
        { path: 'draft', equals: true }
      ]
    }
  });
  assert.equal(test.status, 'done', JSON.stringify(test));
  assert.equal(test.httpStatus, 201);
  assert.equal(test.projectId, projectId);
  assert.equal(test.met, false);
  assert.deepEqual(
    test.checks.map((check) => check.passed),
    [true, true, false, true]
  );
  assert.doesNotMatch(JSON.stringify(test), /privateNote|only for the workshop/);
  const undoEndpoint = () => call('studio_act', { projectId, operation: 'undo', input: { revision: madeEndpoint.revision } });
  assert.equal((await undoEndpoint()).isError, true);
  assert.ok((await endpoints()).some((row) => row.route === route));
  await answerChoosers(app, [{ dialog: 'message', button: 'Undo' }]);
  await act('undo', { revision: madeEndpoint.revision });
  assert.match((await choosersShown(app)).at(-1).detail, /Remove src\/routes\/api\/estimate\/\+server\.js/);
  assert.deepEqual(await endpoints(), original);
  assert.deepEqual(await snapshot(), before);
  await developerMode(false);
}

try {
  await start();

  step('Settings lets agents connect, and gives the setup');
  await chooseMenu(app, process.platform === 'darwin' ? ['SiteOrigin Studio', 'Settings…'] : ['File', 'Settings…']);
  await win.getByRole('dialog').locator('.settings-body').getByRole('tab').first().waitFor();
  const toggle = win.locator('#settings-agent-access');
  assert.equal(await toggle.getAttribute('aria-checked').then((v) => v ?? 'false'), 'false', 'off by default');
  const file = join(WORK, 'userdata', 'agent-gateway.json');
  const config = await win.evaluate(async () => (await window.builder.app.agentAccess()).config);
  const setup = JSON.parse(config.json).mcpServers['siteorigin-studio'];
  const transport = new StdioClientTransport({ command: setup.command, args: setup.args, env: setup.env, stderr: 'inherit' });
  const clientName = 'Trial agent ' + 'X'.repeat(88);
  client = new Client({ name: 'trial-client', title: clientName, version: '1.0.0' });
  await client.connect(transport);
  const { tools } = await client.listTools();
  assert.equal(tools.length, 8);
  const off = await call('studio_context');
  assert.equal(off.isError, true);
  assert.match(off.body.message, /Let AI agents on this computer connect/);

  await toggle.click();
  await eventually(() => assert.ok(JSON.parse(readFileSync(file, 'utf8')).socket));
  if (process.platform !== 'win32') assert.equal(statSync(file).mode & 0o777, 0o600);

  step('the same agent connects without being restarted, and Settings names it');
  const welcome = await ok('studio_context');
  assert.equal(welcome.body.project, null);
  await win.getByTestId('agent-status').getByText(`Connected: ${clientName}.`).waitFor();
  const panel = win.locator('.settings-agents');
  assert.ok(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth), 'long agent names wrap in Settings');
  for (const [label, format] of [
    ['Codex', 'codex'],
    ['JSON', 'json'],
    ['Claude Code', 'claude']
  ]) {
    await panel.getByRole('radio', { name: label }).click();
    assert.equal(await panel.locator('pre').textContent(), config[format]);
  }
  if (SHOTS) {
    mkdirSync(SHOTS, { recursive: true });
    // The configuration itself includes paths on the machine running this test.
    const group = win.locator('.settings-section').filter({ has: toggle });
    await group.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    const box = await group.boundingBox();
    const config = await group.locator('.settings-agents-config').boundingBox();
    await win.screenshot({ path: join(SHOTS, 'settings.png'), clip: { ...box, height: config.y - box.y - 2 } });
  }
  const editorLanguage = await win.evaluate(async () => (await window.builder.app.getSettings()).language);
  step('the same setup works in all editor languages and the configuration stays left to right');
  for (const locale of ['ar', 'zh-CN', 'zh-TW']) {
    await changeLanguage(locale);
    const status = win.getByTestId('agent-status');
    await eventually(async () => assert.ok((await status.textContent()).includes(clientName)));
    assert.match(await status.textContent(), locale === 'ar' ? /[\u0600-\u06ff]/ : /[一-鿿]/);
    assert.equal(await panel.locator('pre').textContent(), config.claude);
    assert.ok(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth));
    assert.equal(await panel.locator('pre').evaluate((el) => getComputedStyle(el).direction), 'ltr');
  }
  await changeLanguage(editorLanguage, 'en');
  await win.keyboard.press('Escape');

  step('it makes a website');
  const found = await ok('studio_find', { query: 'make a new website' });
  assert.equal(found.body.found[0].id, 'create_project');
  const made = await ok('studio_act', {
    operation: 'create_project',
    input: { name: 'Coast', parentDir: WORK, starter: 'business' }
  });
  console.log(JSON.stringify(made.body).slice(0, 600));
  const context = (await ok('studio_context')).body;
  assert.equal(context.pages.length, 3);
  const { projectId } = context;
  const home = context.pages.find((p) => p.route === '/');

  await firstPreview();
  await reviewRepeatedQuestions(projectId, home.id);

  step('the simplest edit: one call, one Undo');
  const read = async () => win.evaluate(async (id) => (await window.builder.project.snapshot()).state.pages[id], home.id);
  const heroOf = (page) => Object.values(page.nodes).find((n) => n.definitionId === 'foundation.hero.split');
  const before = heroOf(await read());
  const readPage = async (pageId) => (await ok('studio_read', { operation: 'read_page', input: { pageId } })).body;
  const title = win.frameLocator('.frame-box iframe').getByRole('heading', { name: before.props.heading, exact: true }).first();
  await title.waitFor({ timeout: 120000 });
  await win.locator('.canvas[data-frame="ready"]').waitFor();
  await clickPreview(win, title);
  let selection;
  await eventually(async () => {
    selection = (await ok('studio_context')).body;
    assert.equal(selection.editor.selected?.target.nodeId, before.id);
  });
  const { target, text } = selection.editor.selected;
  assert.equal(target.partId, 'heading');
  assert.deepEqual(text, { heading: before.props.heading });
  const [field] = Object.keys(text);
  assert.deepEqual(target.owner, { kind: 'page', id: home.id });
  step('use the current selection for a saved layout check without a remote lookup');
  const measurementTask = 'Check the selected heading at the phone breakpoint';
  const layoutPlan = (
    await ok('studio_read', {
      operation: 'prepare_guide',
      input: {
        task: measurementTask,
        template: {
          status: 'guide',
          goal: measurementTask,
          verify: 'Check the selected text at both widths.',
          steps: [
            {
              tool: 'studio_read',
              operation: 'compare_layout',
              input: { pageId: '$page', refs: ['$selection'], widths: [767, 768], text: true }
            }
          ]
        },
        prepare: { projectId: selection.projectId, revision: selection.revision, reuse: true }
      }
    })
  ).body;
  assert.equal(layoutPlan.status, 'ready', JSON.stringify(layoutPlan));
  assert.equal(layoutPlan.steps.length, 1);
  assert.equal(layoutPlan.preview, undefined);
  assert.equal(layoutPlan.prepared, undefined);
  const [{ tool, ...argumentsForRead }] = layoutPlan.steps;
  assert.equal(tool, 'studio_read');
  assert.deepEqual(argumentsForRead.input.refs, [target]);
  assert.equal(argumentsForRead.input.pageId, home.id);
  const headingFlow = (await ok(tool, argumentsForRead)).body;
  assert.deepEqual(
    headingFlow.views.map((v) => v.width),
    [767, 768]
  );
  for (const v of headingFlow.views) assert.ok(v.targets[0].text[0].widths.length > 0);
  assert.equal((await ok('studio_context')).body.revision, selection.revision);
  step('inspect the open phone menu without leaving the page changed');
  const controls = async (openDisclosure) =>
    (
      await ok('studio_read', {
        operation: 'inspect_outline',
        input: { pageId: home.id, viewport: 'phone', group: 'controls', openDisclosure }
      })
    ).body.items;
  const menu = (await controls()).find((item) => item.role === 'disclosure' && item.name === 'Menu');
  assert.equal(menu?.expanded, false);
  assert.equal((await controls(menu.name)).find((item) => item.name === menu.name)?.expanded, true);
  const opened = await ok('studio_look', { pageId: home.id, widths: [390], height: 480, openDisclosure: menu.name });
  assert.equal(opened.images.length, 1);
  assert.equal(opened.body.views[0].measured, undefined);
  assert.ok(opened.body.notChecked.includes('layout measurements'));
  save('menu.jpg', opened.images[0]);
  const menuDelta = await ok('studio_look', {
    pageId: home.id,
    widths: [390],
    height: 480,
    openDisclosure: menu.name,
    baseline: 'rest',
    compare: 'summary'
  });
  assert.equal(menuDelta.body.baseline, 'rest');
  assert.equal(menuDelta.images.length, 0);
  const changedMenu = menuDelta.body.views[0].compared;
  assert.ok(changedMenu.changedPixels > 0);
  assert.ok(changedMenu.changedArea.height > menu.area.height);
  const openedLinks = { pageId: home.id, viewport: 390, openDisclosure: menu.name, group: 'links' };
  const compareLinks = async (compare) =>
    (await ok('studio_read', { operation: 'inspect_outline', input: { ...openedLinks, compare } })).body;
  const revealed = await compareLinks('rest');
  assert.equal(revealed.before.width, 390);
  assert.equal(revealed.before.openDisclosure, undefined);
  assert.ok(revealed.added > 0);
  assert.equal(revealed.total, revealed.before.total + revealed.added - revealed.removed);
  const added = revealed.changes.find((c) => c.op === 'added');
  const located = await ok('studio_read', { operation: 'inspect_outline', input: { ...openedLinks, offset: added.offset, limit: 1 } });
  assert.equal(located.body.items[0].name, added.name);
  assert.equal(located.body.items[0].destination, added.destination);
  const wide = await compareLinks({ viewport: 'desktop' });
  assert.equal(wide.before.width, 1280);
  assert.ok(wide.before.total > 0);
  assert.equal(wide.total, revealed.total);
  assert.equal(wide.items, undefined);
  step('trace native Tab stops in the open phone menu without activating a destination');
  const keyboard = async (compare) =>
    (
      await ok('studio_read', {
        operation: 'inspect_outline',
        input: { ...openedLinks, order: 'tab', compare }
      })
    ).body;
  const reachable = await keyboard();
  assert.equal(reachable.order, 'tab');
  assert.equal(reachable.items[0].name, 'Skip to content');
  assert.equal(reachable.items[0].destination, 'this page');
  assert.ok(reachable.notChecked.includes('page keyboard handlers'));
  assert.ok(reachable.items.some((item) => item.name === added.name && item.destination === added.destination));
  const skips = await keyboard('reading');
  assert.equal(skips.before.order, 'reading');
  assert.equal(skips.before.total, revealed.total);
  assert.equal(skips.total, reachable.total);
  assert.deepEqual(skips.changes, []);
  const openedByTab = await keyboard('rest');
  assert.equal(openedByTab.before.order, 'tab');
  assert.ok(openedByTab.changes.some((item) => item.op === 'added' && item.name === added.name));
  assert.equal((await controls()).find((item) => item.name === menu.name)?.expanded, false);
  step('verify a return journey through the phone menu without navigating the editor');
  {
    const about = context.pages.find((page) => page.route === '/about/');
    const there = reachable.items.find((item) => item.destination === about.route);
    assert.ok(there, JSON.stringify(reachable));
    const choices = (
      await ok('studio_read', {
        operation: 'inspect_outline',
        input: { ...openedLinks, pageId: about.id, order: 'tab' }
      })
    ).body;
    const back = choices.items.find((item) => item.destination === home.route && item.name === 'Home');
    assert.ok(back, JSON.stringify(choices));
    const throughMenu = ({ name, occurrence }, to) => ({ name, occurrence, openDisclosure: menu.name, to });
    const trace = async (steps) =>
      (
        await ok('studio_read', {
          operation: 'check_journey',
          input: { pageId: home.id, viewport: 390, steps, heading: before.props.heading }
        })
      ).body;
    const complete = await trace([throughMenu(there, about.id), throughMenu(back, home.route)]);
    assert.equal(complete.status, 'verified', JSON.stringify(complete));
    assert.deepEqual(
      complete.steps.map((s) => s.to),
      [about.route, home.route]
    );
    assert.ok(complete.steps.every((s) => s.disclosureTab > 0 && s.tab > s.disclosureTab));
    assert.equal(complete.arrival.heading, before.props.heading);
    assert.ok(complete.notChecked.includes('form submission'));
    const wrongTurn = await trace([throughMenu(there, home.id)]);
    assert.equal(wrongTurn.status, 'blocked');
    assert.equal(wrongTurn.reason, 'destination');
    assert.equal(wrongTurn.to, about.route);
    const after = (await ok('studio_context')).body;
    assert.deepEqual(after.editor.selected, selection.editor.selected);
    assert.equal(after.revision, selection.revision);
    assert.equal((await controls()).find((item) => item.name === menu.name)?.expanded, false);
  }
  step('preview control styles in a disposable page without operating the phone menu');
  for (const state of ['hover', 'focus-visible']) {
    const control = { name: menu.name, state };
    const input = { pageId: home.id, viewport: 390, group: 'controls', control };
    const styled = await ok('studio_read', { operation: 'inspect_outline', input });
    assert.deepEqual(styled.body.control, control);
    assert.equal(styled.body.items.find((item) => item.name === menu.name)?.expanded, false);
    const shot = await ok('studio_look', { pageId: home.id, widths: [390], control });
    assert.equal(shot.body.projectId, projectId);
    assert.equal(shot.body.revision, selection.revision);
    assert.deepEqual(shot.body.control, control);
    const [{ picture, measured }] = shot.body.views;
    assert.equal(picture.control.role, 'disclosure');
    assert.ok(picture.control.area.width > 0);
    assert.equal(measured, undefined);
    assert.equal(shot.images.length, 1);
    save('menu-' + state + '.jpg', shot.images[0]);
    if (state === 'focus-visible') {
      const ring = await ok('studio_look', { pageId: home.id, widths: [390], control, baseline: 'rest', compare: true });
      const { compared } = ring.body.views[0];
      assert.equal(ring.images.length, 2, JSON.stringify(ring.body));
      assert.ok(compared.changedPixels > 0);
      assert.ok(compared.outsideControlPixels > 0);
      const inside = await ok('studio_look', {
        pageId: home.id,
        widths: [390],
        control,
        baseline: 'rest',
        compare: 'summary',
        area: 'control',
        padding: 0
      });
      const exact = inside.body.views[0].compared;
      assert.equal(exact.outsideControlPixels, undefined);
      assert.equal(compared.outsideControlPixels, compared.changedPixels - (exact === 'identical' ? 0 : exact.changedPixels));
      assert.ok(compared.changedArea.width >= menu.area.width);
      assert.ok(compared.changedArea.height >= menu.area.height);
      // A focus ring on this control leaves the rest of the page alone.
      assert.ok(compared.changedArea.width <= menu.area.width + 16);
      assert.ok(compared.changedArea.height <= menu.area.height + 16);
      const crop = await ok('studio_look', {
        pageId: home.id,
        widths: [390],
        control,
        area: compared.changedArea,
        baseline: 'rest',
        compare: 'summary'
      });
      assert.equal(crop.images.length, 0);
      assert.deepEqual(crop.body.views[0].picture.bounds, compared.changedArea);
      assert.equal(crop.body.views[0].compared.changedPixels, compared.changedPixels);
      const close = await ok('studio_look', {
        pageId: home.id,
        widths: [390],
        control,
        area: 'control',
        baseline: 'rest',
        compare: true
      });
      assert.equal(close.images.length, 2);
      const [detail] = close.body.views;
      assert.equal(detail.compared.changedPixels, compared.changedPixels);
      assert.deepEqual(detail.compared.changedArea, compared.changedArea);
      assert.deepEqual(detail.picture.bounds, detail.compared.before.bounds);
      assert.ok(detail.picture.bounds.width <= menu.area.width + 24);
      assert.ok(detail.picture.bounds.height <= menu.area.height + 24);
      assert.ok(detail.picture.bounds.width < 390);
      save('menu-focus-detail.jpg', close.images[0]);
      save('menu-rest-detail.jpg', close.images[1]);
      const auto = await ok('studio_look', { pageId: home.id, widths: [390], control, baseline: 'rest', compare: 'changes' });
      const [focus] = auto.body.views;
      assert.equal(auto.images.length, 2);
      assert.deepEqual(focus.compared.changedArea, compared.changedArea);
      assert.equal(focus.compared.changedPixels, compared.changedPixels);
      assert.equal(focus.compared.outsideControlPixels, compared.outsideControlPixels);
      assert.equal(focus.picture.comparedBounds.width, 390);
      assert.equal(focus.picture.comparedBounds.height, picture.pageHeight);
      assert.ok(focus.picture.bounds.width <= compared.changedArea.width + 48);
      assert.ok(focus.picture.bounds.height <= compared.changedArea.height + 48);
      assert.deepEqual(focus.picture.bounds, focus.compared.before.bounds);
      save('menu-focus-change.jpg', auto.images[0]);
    }
  }
  assert.deepEqual(
    (await controls()).find((item) => item.name === menu.name),
    menu
  );
  assert.equal((await ok('studio_context')).body.revision, selection.revision);

  const typo = await ok('studio_find', { query: 'fix a typo in the selected heading', effect: 'edit' });
  assert.ok(typo.body.found.slice(0, 3).some((e) => e.id === 'set_text'));
  console.log('Selected heading', JSON.stringify(target));
  const t0 = Date.now();
  const edit = await ok('studio_edit', {
    projectId,
    revision: selection.revision,
    changes: [{ operation: 'set_text', input: { target, field, text: 'Calm rooms by the sea' } }],
    label: 'Fix the heading'
  });
  console.log(`${Date.now() - t0} ms`, JSON.stringify(edit.body));
  assert.equal(edit.body.status, 'applied');
  assert.equal(edit.body.projectId, projectId);
  assert.equal(heroOf(await read()).props.heading, 'Calm rooms by the sea');
  await ok('studio_act', { projectId, operation: 'undo', input: { revision: edit.body.revision } });
  assert.equal(heroOf(await read()).props.heading, before.props.heading);

  await reviewPin(projectId, before, target.owner);
  step('stack the cards on phones, shown before it is decided');
  // Give the author a pricing page with matching two-column phone and tablet overrides. From here the agent finds its own target over MCP.
  const seeded = await win.evaluate(() => {
    const owner = { kind: 'page', id: 'pg_pricing' };
    return window.builder.project.apply(
      {
        operations: [
          { type: 'page.create', pageId: owner.id, title: 'Pricing', route: '/pricing/' },
          { type: 'node.insert', owner, newNodeId: 'n_prices', componentId: 'pricing.plans' },
          ...['phone', 'tablet'].map((scope) => ({
            type: 'node.setStyle',
            owner,
            nodeId: 'n_prices',
            partId: 'grid',
            scope,
            property: 'columns',
            value: 2
          }))
        ]
      },
      { label: 'Pricing page' }
    );
  });
  assert.ok(seeded.ok, JSON.stringify(seeded.error));
  const snapshot = () => win.evaluate(async () => (await window.builder.project.snapshot()).state);
  const saved = await snapshot();
  const pricing = (await ok('studio_context')).body.pages.find((p) => p.route === '/pricing/');
  const foundStyles = await ok('studio_find', { query: 'stack the cards on phones' });
  assert.ok(foundStyles.body.found.slice(0, 3).some((op) => op.id === 'style_element'));
  const contracts = await ok('studio_describe', {
    operations: ['read_page', 'inspect_element', 'find_references', 'inspect_styles', 'style_element']
  });
  assert.equal(contracts.body.operations.length, 5);
  const [style] = (await ok('studio_describe', { operations: ['style_element'], fields: ['scope'] })).body.operations;
  assert.equal(style.partial, true);
  assert.ok(!Object.hasOwn(style, 'input'));
  assert.deepEqual(Object.keys(style.inputFields.properties), ['scope']);
  assert.deepEqual(style.inputFields.properties.scope, contracts.body.operations.at(-1).input.properties.scope);
  assert.ok(style.inputFields.required.includes('target'));
  const page = await readPage(pricing.id);
  const grid = page.sections.find((s) => s.componentId === 'pricing.plans');
  const prices = async (proposal) =>
    (await ok('studio_read', { operation: 'find_section', input: { pageId: '/pricing', componentId: 'pricing.plans' }, proposal })).body;
  const section = await prices();
  assert.equal(section.status, 'matched');
  assert.deepEqual(section.target, { pageId: pricing.id, nodeId: grid.id });
  const placement = { owner: page.owner, nodeId: grid.id };
  const inspected = (await ok('studio_read', { operation: 'inspect_element', input: placement })).body;
  const parts = inspected.component.parts;
  const partId = Object.keys(parts).find((id) => parts[id].styleControls.includes('columns'));
  assert.equal(partId, 'grid');
  const change = {
    operation: 'style_element',
    input: { target: { ...placement, partId }, scope: 'phone', styles: [{ property: 'columns', value: 1 }] }
  };
  const uses = await ok('studio_read', { operation: 'find_references', input: { definitionId: inspected.node.definitionId } });
  assert.deepEqual(uses.body.usedOn, { totalPages: 1, pageIds: [pricing.id] });
  assert.deepEqual(
    uses.body.references.map((r) => r.target),
    [placement]
  );
  const trace = async (proposal) =>
    (
      await ok('studio_read', {
        operation: 'inspect_styles',
        proposal,
        input: { target: change.input.target, width: 390, properties: ['columns'] }
      })
    ).body;
  const original = await trace();
  assert.deepEqual(original.styles.columns.winning, [{ source: 'placement', property: 'columns', scope: 'phone', value: 2 }]);

  // The mixed batch can use a component and route without learning placement IDs.
  const entry = await ok('studio_describe', { operations: ['edit_page_fields'] });
  assert.equal(entry.body.operations[0].input.properties.rows.maxItems, 24);
  const row = { pageId: '/pricing', componentId: 'pricing.plans' };
  const rows = [
    { ...row, props: { heading: 'Class fees for the spring term' } },
    { ...row, partId: 'grid', scope: 'phone', styles: { columns: 1 } },
    { ...row, partId: 'root', scope: 'phone', styles: { paddingBlock: '17px' } }
  ];
  const operation = 'edit_page_fields';
  const batch = await ok('studio_edit', {
    projectId,
    revision: inspected.revision,
    changes: [{ operation, input: { rows } }],
    render: [pricing.id]
  });
  assert.equal(batch.body.status, 'proposed');
  assert.deepEqual(batch.body.onlyPages, [pricing.id]);
  assert.equal(batch.body.rendered.complete, true);
  const widths = [390, 767, 768, 1280];
  const spacing = (
    await ok('studio_read', {
      operation: 'compare_layout',
      proposal: batch.body.proposal,
      input: {
        pageId: pricing.id,
        refs: [{ ...placement, partId: 'root' }],
        widths,
        spacing: 'vertical',
        styles: ['paddingBlockStart', 'paddingBlockEnd', 'marginBlockStart', 'marginBlockEnd'],
        compare: 'saved'
      }
    })
  ).body;
  assert.deepEqual(
    spacing.views.map((v) => v.width),
    widths
  );
  assert.equal(spacing.spacingAxis, 'vertical');
  assert.equal(spacing.paddingSteps[0].ref, 1);
  assert.equal(spacing.paddingSteps[0].smaller.css, '16px');
  for (const {
    width,
    targets: [target]
  } of spacing.views) {
    const values = (id) => spacing.styleSets.find((row) => row.id === id);
    const current = values(target.styleIds[0]);
    assert.equal(target.stylesChanged, width < 768, JSON.stringify(spacing));
    assert.equal(target.spacingChanged, width < 768, JSON.stringify(spacing));
    assert.deepEqual(target.spacing[0].padding, [parseFloat(current.paddingBlockStart), parseFloat(current.paddingBlockEnd)]);
    assert.deepEqual(target.spacing[0].margin, [parseFloat(current.marginBlockStart), parseFloat(current.marginBlockEnd)]);
    assert.equal(target.spacing[0].separation.length, 2);
    assert.equal(target.spacing[0].facingPadding.length, 2);
    if (width < 768) {
      const prior = values(target.beforeStyleIds[0]);
      assert.deepEqual(target.spacing[0].padding, [17, 17]);
      assert.deepEqual(target.beforeSpacing[0].padding, [parseFloat(prior.paddingBlockStart), parseFloat(prior.paddingBlockEnd)]);
      for (const side of ['Start', 'End']) {
        assert.equal(current['paddingBlock' + side], '17px');
        assert.notEqual(prior['paddingBlock' + side], '17px');
        assert.equal(current['marginBlock' + side], prior['marginBlock' + side]);
      }
    } else {
      assert.notEqual(current.paddingBlockStart, '17px');
      assert.equal(target.beforeSpacing, undefined);
      assert.equal(target.beforeStyleIds, undefined);
    }
  }
  assert.deepEqual((await trace(batch.body.proposal)).styles.columns.winning, [
    { source: 'placement', property: 'columns', scope: 'phone', value: 1 }
  ]);
  assert.deepEqual(await trace(), original);
  assert.deepEqual(await snapshot(), saved);
  await ok('studio_finish', { action: 'discard', proposal: batch.body.proposal, proposalVersion: batch.body.proposalVersion });

  const task = 'Prepare a list of known component fields';
  const prepared = (
    await ok('studio_read', {
      operation: 'prepare_guide',
      input: {
        task,
        local: true,
        template: {
          status: 'guide',
          goal: task,
          steps: [{ tool: 'studio_edit', operation, input: { rows: '$rows' } }],
          verify: 'Check each affected page on phones and desktop.'
        },
        prepare: { projectId, revision: inspected.revision, values: { rows }, reuse: true, render: [pricing.id] }
      }
    })
  ).body;
  assert.equal(prepared.status, 'ready', JSON.stringify(prepared));
  assert.equal(prepared.helper.mode, 'direct');
  assert.equal(prepared.operation, operation);
  assert.equal(prepared.rowCount, rows.length);
  assert.equal(prepared.changes, undefined);
  assert.equal(prepared.preview.changes, prepared.prepared);
  assert.deepEqual(prepared.rendered, batch.body.rendered);
  assert.deepEqual((await ok('studio_context')).body.proposals, []);
  const fieldPreview = (await ok('studio_edit', prepared.preview)).body;
  assert.equal(fieldPreview.status, 'proposed');
  assert.deepEqual(fieldPreview.onlyPages, [pricing.id]);
  assert.deepEqual(fieldPreview.changes, batch.body.changes);
  assert.deepEqual((await trace(fieldPreview.proposal)).styles.columns.winning, [
    { source: 'placement', property: 'columns', scope: 'phone', value: 1 }
  ]);
  await ok('studio_finish', { action: 'discard', proposal: fieldPreview.proposal, proposalVersion: fieldPreview.proposalVersion });
  assert.deepEqual(await trace(), original);
  assert.deepEqual(await snapshot(), saved);

  const layoutEdit = {
    projectId,
    revision: inspected.revision,
    changes: [change],
    render: [pricing.id],
    onlyPages: [pricing.id]
  };
  const dryRun = await ok('studio_edit', { ...layoutEdit, mode: 'check' });
  assert.equal(dryRun.body.status, 'checked');
  assert.equal(dryRun.body.saved, false);
  assert.equal(dryRun.body.proposal, undefined);
  assert.deepEqual(await trace(), original);
  const proposed = await ok('studio_edit', { ...layoutEdit, mode: 'preview' });
  assert.deepEqual(proposed.body.rendered, dryRun.body.rendered);
  assert.deepEqual((await prices(proposed.body.proposal)).target, section.target);
  console.log(JSON.stringify(proposed.body));
  const { proposal, proposalVersion } = proposed.body;
  assert.equal(proposed.body.saved, false);
  assert.equal(proposed.body.projectId, projectId);
  assert.deepEqual(proposed.body.affected.pages, [`Pricing (${pricing.id})`]);
  const order = await ok('studio_read', {
    operation: 'inspect_outline',
    proposal,
    input: { pageId: pricing.id, viewport: 390, compare: 'saved' }
  });
  assert.equal(order.body.comparedWithRevision, inspected.revision);
  assert.equal(order.body.projectId, projectId);
  assert.equal(order.body.proposalVersion, proposalVersion);
  assert.ok(order.body.total > 0);
  assert.equal(order.body.before.total, order.body.total);
  assert.deepEqual(order.body.changes, []);
  assert.equal(order.body.added + order.body.removed, 0);
  const proposedStyle = await trace(proposal);
  assert.equal(proposedStyle.proposalVersion, proposalVersion);
  assert.deepEqual(proposedStyle.styles.columns.winning, [{ source: 'placement', property: 'columns', scope: 'phone', value: 1 }]);
  assert.deepEqual(await trace(), original);
  const responsive = await atAppZoom(0.76, () =>
    ok('studio_read', { operation: 'check_responsive', proposal, input: { pageId: pricing.id } })
  );
  assert.equal(responsive.body.proposalVersion, proposalVersion);
  assert.equal(responsive.body.complete, true, JSON.stringify(responsive.body));
  assert.equal(dryRun.body.rendered.complete, true);
  assert.deepEqual(dryRun.body.rendered.pages[0].widths, [390, 834, 1280]);
  assert.equal(dryRun.body.rendered.pages[0].findings, responsive.body.total);
  assert.ok(
    responsive.body.widths.every((row) => row.checks?.contrast.checked > 0),
    JSON.stringify(responsive.body)
  );
  assert.ok(responsive.body.widths[0].checks.tapTargets.checked > 0);
  assert.deepEqual(
    responsive.body.widths.map((row) => row.width),
    [390, 834, 1280]
  );
  assert.ok(!responsive.body.findings.some((f) => f.kind === 'horizontal-overflow'), JSON.stringify(responsive.body));
  let look;
  await eventually(
    async () => {
      look = await call('studio_look', { pageId: pricing.id, proposal, compare: true, widths: [390, 1280, 1440] });
      assert.ok(!look.isError && look.images.length, JSON.stringify(look.body));
    },
    120_000,
    1000
  );
  console.log(JSON.stringify(look.body));
  look.images.forEach((image, i) => save(`look-${i}.jpg`, image));
  assert.equal(look.body.views[0].compared.changed, true, 'the phone changed');
  const delta = look.body.views[0].compared;
  assert.ok(delta.changedPixels > 0 && delta.changedArea.y > 0 && delta.changedArea.y < 450, JSON.stringify(delta));
  assert.equal(look.body.views[1].compared, 'identical', 'the desktop did not');
  assert.equal(look.body.views[2].compared, 'identical', 'the wide desktop did not');
  assert.equal(look.body.views[0].measured.report.documentWidth, 390);
  assert.equal(look.body.comparedWithRevision, inspected.revision);
  step('receive close-ups only at widths where the proposed layout changes');
  const changesOnly = await ok('studio_look', {
    pageId: pricing.id,
    proposal,
    compare: 'changes',
    widths: [1280, 390, 1440],
    measure: false
  });
  assert.equal(changesOnly.images.length, 2, JSON.stringify(changesOnly.body));
  const [desktopView, phoneView, wideView] = changesOnly.body.views;
  assert.equal(desktopView.compared, 'identical');
  assert.equal(wideView.compared, 'identical');
  assert.equal(desktopView.picture.image, undefined);
  assert.equal(wideView.picture.image, undefined);
  assert.equal(phoneView.picture.image, 1);
  assert.equal(phoneView.compared.before.image, 2);
  assert.deepEqual(phoneView.compared.changedArea, delta.changedArea);
  assert.equal(phoneView.compared.changedPixels, delta.changedPixels);
  assert.equal(phoneView.picture.bounds.y, Math.max(0, delta.changedArea.y - 24));
  assert.equal(phoneView.picture.comparedBounds.y, 0);
  assert.equal(phoneView.picture.comparedBounds.height, phoneView.picture.pageHeight);
  assert.equal(phoneView.compared.before.comparedBounds.height, phoneView.compared.before.pageHeight);
  changesOnly.images.forEach((image, i) => save(`pricing-change-${i}.jpg`, image));
  const card = Object.keys(parts).find((id) => parts[id].repeatsPerItemOf === 'plans');
  const boxes = await ok('studio_read', {
    operation: 'inspect_layout',
    proposal,
    input: { pageId: pricing.id, viewport: 'phone', refs: [{ ...placement, partId: card }] }
  });
  const cards = boxes.body.report.targets[0].elements.map(({ box }) => box);
  console.log('Card positions', JSON.stringify(cards));
  assert.equal(cards.length, 3);
  for (const [i, box] of cards.entries()) {
    assert.equal(box.x, cards[0].x);
    assert.equal(box.width, cards[0].width);
    assert.ok(box.width > 0 && box.height > 0 && box.x >= 0 && box.x + box.width <= 390);
    if (i) assert.ok(box.y >= cards[i - 1].y + cards[i - 1].height);
  }
  step('compare the same cards across the phone breakpoint in one geometry report');
  const refs = [{ ...placement, partId: card }, change.input.target];
  const geometry = await atAppZoom(0.91, () =>
    ok('studio_read', {
      operation: 'compare_layout',
      proposal,
      input: {
        pageId: pricing.id,
        widths: [390, 767, 768, 1280],
        refs,
        styles: ['display', 'gridTemplateColumns', 'columnGap'],
        compare: 'saved'
      }
    })
  );
  assert.equal(geometry.images.length, 0);
  assert.equal(geometry.body.comparedWithRevision, inspected.revision);
  assert.deepEqual(geometry.body.refs, refs);
  const positionsOf = (rows) => rows.map(({ x, y, width, height }) => [x, y, width, height]);
  const views = geometry.body.views;
  assert.deepEqual(
    views.map(({ width }) => width),
    [390, 767, 768, 1280]
  );
  assert.deepEqual(views[0].targets[0].boxes, positionsOf(cards));
  assert.deepEqual(
    views.map(({ changedRefs }) => changedRefs),
    [[1, 2], [1, 2], [], []]
  );
  for (const width of [767, 768]) {
    const input = { pageId: pricing.id, viewport: width, refs, computed: true };
    const savedLayout = await ok('studio_read', { operation: 'inspect_layout', input });
    const measured = await ok('studio_read', { operation: 'inspect_layout', proposal, input });
    const view = views.find((v) => v.width === width);
    for (const [i, row] of view.targets.entries()) {
      assert.deepEqual(row.boxes, positionsOf(measured.body.report.targets[i].elements.map((e) => e.box)));
      assert.deepEqual(row.before ?? row.boxes, positionsOf(savedLayout.body.report.targets[i].elements.map((e) => e.box)));
    }
    const columns = (layout) => {
      const { computed } = layout.body.report.targets[1].elements[0];
      assert.equal(computed.display, 'grid');
      return computed.gridTemplateColumns.split(' ');
    };
    assert.equal(columns(savedLayout).length, 2);
    assert.equal(columns(measured).length, width === 767 ? 1 : 2);
    const container = view.targets[1];
    assert.equal(container.stylesChanged, width === 767);
    const containerStyles = (report, id) => {
      const { display, gridTemplateColumns, columnGap } = report.body.report.targets[1].elements[0].computed;
      assert.deepEqual(
        geometry.body.styleSets.find((s) => s.id === id),
        { id, display, gridTemplateColumns, columnGap }
      );
    };
    containerStyles(measured, container.styleIds[0]);
    containerStyles(savedLayout, (container.beforeStyleIds ?? container.styleIds)[0]);
    const before = savedLayout.body.report.targets[0].elements.map(({ box }) => box);
    assert.equal(new Set(before.map((box) => box.x)).size, 2, JSON.stringify(before));
    if (width === 768)
      assert.deepEqual(
        measured.body.report.targets[0].elements.map(({ box }) => box),
        before
      );
    assert.equal(measured.body.width, width);
    assert.equal(measured.body.viewport, width === 767 ? 'phone' : 'tablet');
    assert.equal(measured.body.report.documentWidth, width);
    const positions = measured.body.report.targets[0].elements.map(({ box }) => box.x);
    assert.equal(positions.length, 3);
    assert.equal(new Set(positions).size === 1, width === 767, JSON.stringify(positions));
  }
  step('use the wireframe to find a plan, then crop its exact pixels from the proposed page');
  const photo = { pageId: pricing.id, proposal, widths: [390], measure: false };
  const drawing = await ok('studio_look', { ...photo, view: 'wireframe', compare: true, height: 'full' });
  console.log('Wireframe', JSON.stringify(drawing.body));
  drawing.images.forEach((image, i) => save(`wireframe-${i}.png`, image));
  assert.equal(drawing.images[0].mimeType, 'image/png');
  assert.equal(drawing.body.views[0].compared.changed, true);
  const secondPlan = inspected.node.props.plans[1].id;
  const isSecondPlan = (label) => label.target.partId === card && label.target.itemId === secondPlan;
  const label = drawing.body.legend.find(isSecondPlan);
  assert.ok(label, JSON.stringify(drawing.body.legend));
  assert.ok(drawing.body.views[0].picture.numbers.includes(label.number));
  const annotated = await ok('studio_look', { ...photo, view: 'annotated', height: 'full' });
  save('annotated.jpg', annotated.images[0]);
  const plainDrawing = await ok('studio_look', { ...photo, view: 'wireframe', labels: false, height: 'full' });
  save('layout.png', plainDrawing.images[0]);
  assert.equal(plainDrawing.body.legend, undefined);
  assert.notEqual(plainDrawing.images[0].data, drawing.images[0].data);
  assert.deepEqual(annotated.body.legend.find(isSecondPlan)?.target, label.target);
  const crop = await ok('studio_look', { ...photo, target: label.target, compare: true });
  save('card.jpg', crop.images[0]);
  const { bounds, matches } = crop.body.views[0].picture;
  assert.equal(matches, 1);
  assert.equal(crop.body.views[0].compared.changed, true);
  for (const key of ['x', 'y', 'width', 'height']) assert.ok(Math.abs(cards[1][key] - bounds[key]) <= 2, JSON.stringify({ bounds, cards }));
  step('reuse an edit_list target to capture all marked parts of one item');
  const item = await ok('studio_look', {
    ...photo,
    target: { pageId: pricing.id, nodeId: placement.nodeId, itemId: secondPlan },
    compare: true
  });
  assert.ok(item.body.views[0].picture.matches > 1);
  assert.deepEqual(item.body.views[0].picture.bounds, bounds);
  assert.equal(item.images[0].data, crop.images[0].data);
  assert.deepEqual(item.body.views[0].compared.changedArea, crop.body.views[0].compared.changedArea);
  const focused = await ok('studio_look', { ...photo, target: label.target, view: 'annotated', padding: 90 });
  assert.deepEqual(focused.body.legend, [{ ...label, number: 1 }]);
  assert.deepEqual(focused.body.views[0].picture.numbers, [1]);
  const byArea = await ok('studio_look', { ...photo, area: bounds });
  assert.equal(byArea.images[0].data, crop.images[0].data, 'a rectangle and its named card give the same pixels');
  const gridShot = await ok('studio_look', { ...photo, target: { ...placement, partId: card }, padding: 30 });
  assert.equal(gridShot.body.views[0].picture.matches, 3);
  assert.equal(gridShot.body.views[0].picture.clipped, true);
  assert.equal(gridShot.body.views[0].picture.bounds.width, 390);
  assert.equal((await call('studio_look', { ...photo, target: { ...label.target, itemId: 'missing' } })).isError, true);
  assert.deepEqual(await snapshot(), saved, 'the whole project is untouched');
  const applied = await ok('studio_finish', { proposal, proposalVersion, action: 'apply', brief: true });
  assert.equal(applied.body.status, 'applied');
  assert.equal(applied.body.asPreviewed, true);
  assert.equal(applied.body.proposal, proposal);
  assert.equal(applied.body.proposalVersion, proposalVersion);
  assert.equal(applied.body.saved, true);
  assert.equal(applied.body.undo.steps, 1);
  assert.equal(applied.body.affected, undefined);
  const after = await snapshot();
  assert.notDeepEqual(after.pages[pricing.id], saved.pages[pricing.id]);
  assert.deepEqual({ ...after.pages, [pricing.id]: saved.pages[pricing.id] }, saved.pages);
  assert.deepEqual(after.components, saved.components);

  step('one price in a repeated list can change independently of the other two');
  const { plans } = inspected.node.props;
  const pricePart = Object.keys(parts).find((id) => parts[id].repeatsPerItemOf === 'plans' && parts[id].label === 'Price');
  const priceMark = annotated.body.legend.find(({ target }) => target.partId === pricePart && target.itemId === plans[1].id);
  assert.equal(priceMark.label, 'Price');
  const priceTarget = priceMark.target;
  assert.deepEqual(priceTarget, { ...placement, partId: pricePart, itemId: plans[1].id });
  const priceLayout = await ok('studio_read', {
    operation: 'inspect_layout',
    input: { pageId: pricing.id, refs: [priceTarget], viewport: 390 }
  });
  assert.deepEqual(priceLayout.body.report.targets[0].ref, priceTarget);
  assert.equal(priceLayout.body.report.targets[0].elements.length, 1);
  const priceStyle = await ok('studio_read', {
    operation: 'inspect_styles',
    input: { target: priceTarget, properties: ['color'], width: 390 }
  });
  assert.deepEqual(priceStyle.body.target, priceTarget);
  const reveal = await ok('studio_act', { projectId, operation: 'show_in_editor', input: { target: priceTarget } });
  assert.deepEqual(reveal.body.shows.selected.target, priceTarget);
  const selected = (await ok('studio_context')).body.editor.selected;
  assert.deepEqual(selected.target, priceTarget);
  assert.equal(selected.text['plans.price'], plans[1].price, JSON.stringify(selected));
  const price = await ok('studio_edit', {
    projectId,
    revision: applied.body.revision,
    changes: [{ operation: 'set_text', input: { target: priceTarget, field: 'plans.price', text: '$790' } }],
    mode: 'preview'
  });
  const rechecked = await ok('studio_read', { operation: 'inspect_element', input: placement, proposal: price.body.proposal });
  assert.deepEqual(
    rechecked.body.node.props.plans,
    plans.map((item, i) => (i === 1 ? { ...item, price: '$790' } : item))
  );
  const priceLook = await ok('studio_look', {
    target: priceTarget,
    padding: 12,
    proposal: price.body.proposal,
    compare: true,
    widths: [390],
    measure: false
  });
  assert.equal(priceLook.images.length, 2);
  assert.equal(priceLook.body.views[0].compared.changed, true);
  const neighbour = annotated.body.legend.find(({ target }) => target.partId === pricePart && target.itemId === plans[0].id);
  const kept = await ok('studio_look', {
    target: neighbour.target,
    padding: 12,
    proposal: price.body.proposal,
    compare: true,
    widths: [390],
    measure: false
  });
  assert.equal(kept.body.views[0].compared, 'identical');
  await ok('studio_finish', { proposal: price.body.proposal, proposalVersion: price.body.proposalVersion, action: 'discard' });

  step('see both palettes while the website still has only one');
  const palettes = await ok('studio_edit', {
    projectId,
    revision: applied.body.revision,
    changes: [{ operation: 'token.setColorScheme', input: { mode: 'system' } }],
    mode: 'preview'
  });
  const capture = async (scheme) => {
    const shot = await ok('studio_look', { proposal: palettes.body.proposal, scheme, pageId: pricing.id, widths: [390] });
    const view = shot.body.views[0];
    assert.equal(view.scheme, scheme);
    assert.equal(view.measured.scheme, scheme, JSON.stringify(view));
    assert.equal(view.measured.report.documentWidth, 390);
    save(`pricing-${scheme}.jpg`, shot.images[0]);
    return shot.images[0].data;
  };
  assert.notEqual(await capture('dark'), await capture('light'));
  const dark = await ok('studio_read', {
    operation: 'check_responsive',
    proposal: palettes.body.proposal,
    input: { pageId: pricing.id, scheme: 'dark' }
  });
  assert.equal(dark.body.scheme, 'dark');
  assert.ok(dark.body.complete && dark.body.widths.every((row) => row.checks.contrast.checked > 0), JSON.stringify(dark.body));
  await ok('studio_finish', { proposal: palettes.body.proposal, proposalVersion: palettes.body.proposalVersion, action: 'discard' });
  assert.deepEqual(await snapshot(), after, 'the price and palette previews did not change the site');

  step('the author changes the same heading meanwhile, and keeps their words');
  const second = await ok('studio_edit', {
    projectId,
    revision: applied.body.revision,
    changes: [{ operation: 'set_text', input: { target, field: 'heading', text: 'The agent’s words' } }],
    mode: 'preview'
  });
  await win.evaluate(
    ([id, nodeId]) =>
      window.builder.project.apply(
        { operations: [{ type: 'instance.setProp', owner: { kind: 'page', id }, nodeId, prop: 'heading', value: 'The author’s words' }] },
        { label: 'Edit heading' }
      ),
    [home.id, before.id]
  );
  const conflict = await call('studio_finish', {
    proposal: second.body.proposal,
    proposalVersion: second.body.proposalVersion,
    action: 'apply'
  });
  assert.equal(conflict.body.status, 'conflict', JSON.stringify(conflict.body));
  assert.equal(heroOf(await read()).props.heading, 'The author’s words');

  step('merge pages and sections added side by side and undo each contributor independently');
  const startingPoint = await snapshot();
  const additions = (who) => [
    { type: 'page.create', pageId: 'pg_' + who, title: who === 'editor' ? 'Directions' : 'Visit times', route: '/visit-' + who + '/' },
    { type: 'node.insert', owner: { kind: 'page', id: home.id }, definitionId: 'foundation.hero.split', newNodeId: 'n_' + who }
  ];
  const concurrent = (
    await ok('studio_edit', {
      projectId,
      revision: (await ok('studio_context')).body.revision,
      mode: 'preview',
      changes: additions('agent').map(({ type, ...input }) => ({ operation: type, input }))
    })
  ).body;
  const authored = await win.evaluate(
    (operations) => window.builder.project.apply({ operations }, { label: 'Add directions' }),
    additions('editor')
  );
  assert.ok(authored.ok, JSON.stringify(authored.error));
  const editorOnly = await snapshot();
  const together = (
    await ok('studio_finish', { proposal: concurrent.proposal, proposalVersion: concurrent.proposalVersion, action: 'apply' })
  ).body;
  assert.ok(together.merged);
  const combined = await snapshot();
  assert.deepEqual(combined.site.pageOrder.slice(-2), ['pg_editor', 'pg_agent']);
  assert.deepEqual(combined.pages[home.id].rootIds.slice(-2), ['n_editor', 'n_agent']);
  await ok('studio_act', { projectId, operation: 'undo', input: { revision: together.revision } });
  assert.deepEqual(await snapshot(), editorOnly);
  await win.evaluate(() => window.builder.project.undo());
  assert.deepEqual(await snapshot(), startingPoint);

  step('content every page shares says so first');
  const overview = (await ok('studio_read', { operation: 'read_project' })).body;
  const [shared] = overview.shell.footer;
  assert.ok(shared.props.tagline !== undefined);
  const footerEdit = {
    projectId,
    revision: (await ok('studio_context')).body.revision,
    changes: [
      {
        operation: 'set_text',
        input: {
          target: { owner: { kind: 'shell', id: 'footer' }, nodeId: shared.id },
          field: 'tagline',
          text: 'Quiet rooms.'
        }
      }
    ],
    mode: 'preview'
  };
  const bounded = await call('studio_edit', { ...footerEdit, onlyPages: [target.owner.id] });
  assert.equal(bounded.isError, true);
  assert.match(bounded.body.message, /header and footer/);
  assert.equal((await ok('studio_context')).body.revision, footerEdit.revision);
  const footer = await ok('studio_edit', footerEdit);
  assert.equal(footer.body.affected.pages, 'All 4 pages');
  await ok('studio_finish', { proposal: footer.body.proposal, proposalVersion: footer.body.proposalVersion, action: 'discard' });

  step('a change on the project itself, a reach into the editor, and a check before launch');
  const post = await ok('studio_edit', {
    projectId,
    revision: (await ok('studio_context')).body.revision,
    changes: [{ operation: 'define_collection', input: { action: 'create', collectionId: 'news', name: 'News' } }]
  });
  assert.equal(post.body.status, 'applied', JSON.stringify(post.body));
  assert.ok(await win.evaluate(async () => !!(await window.builder.project.snapshot()).state.collections.news), 'the collection is there');
  step('one retry key creates one news item and the author can undo it once');
  const create = {
    projectId,
    revision: post.body.revision,
    changes: [{ operation: 'entry.create', input: { collectionId: 'news', title: 'Open day' } }],
    key: 'open-day',
    label: 'Add the open day'
  };
  const draft = await ok('studio_edit', { ...create, key: 'preview-open-day', mode: 'preview' });
  const entryList = { operation: 'list_collection_entries', input: { collectionId: 'news' } };
  const held = await ok('studio_read', { ...entryList, proposal: draft.body.proposal });
  assert.match(JSON.stringify(held.body), /Open day/);
  assert.doesNotMatch(JSON.stringify((await ok('studio_read', entryList)).body), /Open day/);
  step('see the new draft and its index before anything lands');
  const entryId = held.body.entries[0].entryId;
  const newPost = await ok('studio_look', { pageId: entryId, proposal: draft.body.proposal, widths: [390], compare: true });
  assert.equal(newPost.body.page.id, entryId);
  assert.equal(newPost.body.page.title, 'Open day');
  assert.equal(newPost.images.length, 1);
  assert.match(newPost.body.views[0].compared.unavailable, /new/);
  assert.equal(newPost.body.views[0].measured.report?.documentWidth, 390, JSON.stringify(newPost.body));
  const entryLayout = await ok('studio_read', {
    operation: 'inspect_layout',
    proposal: draft.body.proposal,
    input: { pageId: entryId, viewport: 512 }
  });
  assert.equal(entryLayout.body.report.documentWidth, 512);
  const news = await ok('studio_look', { pageId: '/news/', proposal: draft.body.proposal, widths: [390] });
  assert.equal(news.body.page.kind, 'archive');
  assert.equal(news.body.views[0].measured.report?.documentWidth, 390, JSON.stringify(news.body));
  const layout = await ok('studio_read', {
    operation: 'inspect_layout',
    input: { pageId: '/news/', viewport: 'phone' },
    proposal: draft.body.proposal
  });
  assert.equal(layout.body.report?.documentWidth, 390, JSON.stringify(layout.body));
  assert.doesNotMatch(JSON.stringify(layout.body), /__component/);
  await ok('studio_finish', { proposal: draft.body.proposal, proposalVersion: draft.body.proposalVersion, action: 'discard' });
  assert.equal(Object.keys((await snapshot()).collections.news.entries).length, 0);
  const [created, retried] = await Promise.all([ok('studio_edit', create), ok('studio_edit', create)]);
  assert.equal(created.body.status, 'applied');
  assert.equal(retried.body.revision, created.body.revision);
  assert.ok(retried.body.repeated || created.body.repeated);
  assert.equal(Object.keys((await snapshot()).collections.news.entries).length, 1);
  const history = (await ok('studio_read', { operation: 'list_history', input: { limit: 1 } })).body;
  assert.equal(history.steps[0].by, 'ai');
  assert.equal(history.steps[0].label, create.label);
  step('History identifies the agent without hiding the name of its edit');
  await win.keyboard.press(`${MOD}+k`);
  await win.getByRole('combobox', { name: 'Search pages, sections, content and commands' }).fill('Change history');
  await win.locator('[role="option"][aria-selected="true"]', { hasText: 'Change history…' }).click();
  const changes = win.getByRole('dialog', { name: 'History' });
  const current = changes.locator('.history-step[aria-current="step"]');
  await current.waitFor();
  assert.equal(await current.locator('.history-step-label').textContent(), create.label);
  assert.ok((await current.locator('.sr-only').innerText()).includes(clientName));
  assert.ok(await current.evaluate((el) => el.scrollWidth <= el.clientWidth && el.querySelector('.history-step-label').clientWidth > 40));
  if (SHOTS) await changes.screenshot({ path: join(SHOTS, 'agent-history.png') });
  await win.keyboard.press('Escape');
  await changes.waitFor({ state: 'hidden' });
  await ok('studio_act', { projectId, operation: 'undo', input: { revision: history.revision } });
  assert.equal(Object.keys((await snapshot()).collections.news.entries).length, 0);
  const about = context.pages.find((p) => p.route === '/about/');
  await ok('studio_act', { projectId, operation: 'show_in_editor', input: { pageId: about.id } });
  await eventually(async () => assert.equal((await ok('studio_context')).body.editor.page.id, about.id));
  step('the agent hands the selected heading back to the author');
  const handoff = await ok('studio_act', { projectId, operation: 'show_in_editor', input: { target, viewport: 'phone' } });
  assert.equal(handoff.body.shows.page.id, home.id);
  assert.equal(handoff.body.shows.width, 390);
  assert.equal(handoff.body.shows.panel, 'inspector');
  assert.deepEqual(handoff.body.shows.selected.target, target);
  await eventually(async () => {
    const shown = (await ok('studio_context')).body.editor.selected;
    assert.deepEqual(shown.target, target);
    assert.equal(shown.text.heading, 'The author’s words');
  });
  step('hand the same selection to the built-in assistant without sending a message');
  const messages = () => win.evaluate(async () => (await window.builder.ai.conversations()).active.messages);
  const chatBefore = await messages();
  const inChat = await ok('studio_act', { projectId, operation: 'show_in_editor', input: { target, panel: 'assistant' } });
  assert.equal(inChat.body.shows.panel, 'assistant');
  assert.deepEqual(inChat.body.shows.selected.target, target);
  await eventually(async () => {
    assert.equal(await win.locator('.rail-right [data-rail="ai"]').getAttribute('aria-pressed'), 'true');
    assert.equal((await ok('studio_context')).body.editor.panel, 'assistant');
  });
  assert.deepEqual(await messages(), chatBefore);
  assert.equal(inChat.body.revision, handoff.body.revision);
  step('consult Studio One for one draft and preview it without touching the conversation or site');
  const beforeDraft = await snapshot();
  await localDraft(projectId, target);
  assert.deepEqual(await snapshot(), beforeDraft);
  assert.deepEqual(await messages(), chatBefore);
  step('see a library image by ID without its file path or metadata');
  const path = join(WORK, 'courtyard.png');
  await sharp({ create: { width: 1600, height: 800, channels: 4, background: { r: 15, g: 104, b: 115, alpha: 0.5 } } })
    .withMetadata()
    .png()
    .toFile(path);
  await answerChoosers(app, [{ dialog: 'message', button: 'Import files' }]);
  const imported = await ok('studio_act', { projectId, operation: 'import_files', input: { paths: [path] }, key: 'import-courtyard' });
  const files = await ok('studio_read', { operation: 'search_assets', input: { query: 'courtyard' } });
  assert.equal(files.body.assets.length, 1, JSON.stringify(imported.body));
  const { assetId } = files.body.assets[0];
  const record = (await snapshot()).assets.assets[assetId];
  assert.ok(record.variants.length > 0 && !record.copiesPending, 'an agent can use the completed web copies immediately');
  const picture = await ok('studio_read', { operation: 'view_asset', input: { assetId } });
  assert.equal(picture.images.length, 1);
  assert.equal(picture.images[0].mimeType, 'image/png');
  const meta = await sharp(Buffer.from(picture.images[0].data, 'base64')).metadata();
  assert.deepEqual([meta.width, meta.height, meta.hasAlpha], [1024, 512, true]);
  assert.ok(!meta.exif && !meta.icc && !meta.xmp);
  assert.ok(!JSON.stringify(picture.body).includes(WORK));
  const launchCheck = await ok('studio_read', { operation: 'check_launch' });
  assert.equal(launchCheck.body.published, false);
  assert.equal(launchCheck.body.revision, imported.body.revision);
  assert.equal(launchCheck.body.stale, undefined);
  assert.equal(launchCheck.body.project.profile, 'project');
  await exportDelivery(projectId);
  await publication(projectId);

  step('Studio asks the author itself before anything is deleted for good');
  await ok('studio_act', { projectId, operation: 'save_version', input: { name: 'Before launch' } });
  const versions = () => win.evaluate(async () => (await window.builder.project.snapshot()).versions.list);
  const [version] = await versions();
  const remove = () => call('studio_act', { projectId, operation: 'delete_version', input: { id: version.id } });
  assert.match((await remove()).body.message, /chose not to go ahead/, 'closing the question is a no');
  assert.ok((await versions()).some((v) => v.id === version.id));
  for (const [language, yes, cancel] of [
    ['ar', 'حذف', 'إلغاء'],
    ['zh-TW', '刪除', '取消'],
    ['zh-CN', '删除', '取消']
  ]) {
    await changeLanguage(language);
    assert.match((await remove()).body.message, /chose not to go ahead/);
    const prompt = (await choosersShown(app)).at(-1);
    assert.ok(prompt.message.includes('Before launch'));
    assert.ok(prompt.detail.includes(clientName));
    assert.match(prompt.detail, language === 'ar' ? /[\u0600-\u06ff]/ : /[一-鿿]/);
    assert.deepEqual(prompt.buttons, [yes, cancel]);
    assert.equal(prompt.result.label, cancel);
    assert.ok((await versions()).some((v) => v.id === version.id));
  }
  await changeLanguage(editorLanguage, 'en');
  await answerChoosers(app, [{ dialog: 'message', button: 'Delete' }]);
  const removed = await remove();
  assert.equal(removed.body.status, 'done', JSON.stringify(removed.body));
  assert.ok(!(await versions()).some((v) => v.id === version.id));
  const questions = (await choosersShown(app)).filter((q) => q.message === 'Delete the saved version “Before launch”?');
  assert.deepEqual(
    questions.map((q) => q.outcome),
    ['unanswered', 'chosen']
  );
  assert.ok(questions[0].detail.includes(`The connected AI agent “${clientName}”`));
  await componentRoundTrip(projectId, pricing.id, snapshot);
  step('select the middle of three identical prices and edit only the clicked item');
  await pickListField(projectId, pricing.id, snapshot, {
    componentId: 'pricing.menu',
    items: ['Bench', 'Bookcase', 'Table'].map((name) => ({ name, category: 'Furniture', price: '£980' })),
    field: 'price',
    old: '£980',
    replacement: '£1,040'
  });
  step('select either set of words on a contact card, including the label under a padded link');
  for (const field of ['value', 'label']) {
    const entry = { label: 'Groups', value: 'By appointment' };
    await pickListField(projectId, pricing.id, snapshot, {
      componentId: 'contact.details',
      items: [{ ...entry }, { ...entry }, { ...entry }],
      field,
      old: entry[field],
      replacement: field === 'value' ? 'Call for groups of six or more' : 'Larger parties',
      click: clickPreviewText
    });
  }

  await workspaceRoundTrip(projectId, snapshot);
  step('decline and then approve Undo of an author edit, with a saved version before Redo can be lost');
  const savedName = (await snapshot()).site.name;
  const personal = await win.evaluate(() =>
    window.builder.project.apply({ operations: [{ type: 'site.update', name: 'Boat House Calendar' }] }, { label: 'Name the calendar' })
  );
  assert.equal(personal.ok, true, JSON.stringify(personal));
  const back = () => call('studio_act', { projectId, operation: 'undo', input: { revision: personal.revision } });
  const questionCount = (await choosersShown(app)).length;
  assert.equal((await back()).isError, true);
  assert.equal((await snapshot()).site.name, 'Boat House Calendar');
  await answerChoosers(app, [{ dialog: 'message', button: 'Undo' }]);
  const undone = await back();
  assert.equal(undone.body.status, 'done', JSON.stringify(undone.body));
  assert.equal((await snapshot()).site.name, savedName);
  const historyQuestions = (await choosersShown(app)).slice(questionCount);
  assert.deepEqual(
    historyQuestions.map((q) => q.outcome),
    ['unanswered', 'chosen']
  );
  for (const q of historyQuestions) assert.match(q.detail, /Name the calendar/);
  assert.ok((await versions()).some((v) => v.name === 'Before the agent undid changes'));
  if (process.platform === 'darwin') {
    step('take a picture with the last editor window closed, without bringing it back');
    const open = await ok('studio_context');
    const native = await app.browserWindow(win);
    await native.evaluate((window) => window.close());
    await eventually(() => assert.equal(win.isClosed(), true));
    const without = (await ok('studio_context')).body;
    assert.equal(without.projectId, open.body.projectId);
    assert.ok(without.editor.unavailable);
    const shot = await ok('studio_look', { pageId: home.id, widths: [390], measure: false, height: 640 });
    assert.equal(shot.images.length, 1);
    assert.equal(shot.body.views[0].picture.imageWidth, 390);
    const layout = await ok('studio_read', { operation: 'check_responsive', input: { pageId: home.id } });
    assert.equal(layout.body.complete, true, JSON.stringify(layout.body));
    assert.deepEqual(
      layout.body.widths.map(({ width }) => width),
      [390, 834, 1280]
    );

    assert.equal((await ok('studio_context')).body.revision, open.body.revision);
    assert.equal(
      app.windows().some((page) => page.url().includes('index.html')),
      false
    );
  }
  step('the app is closed and opened again under the agent');
  await app.close();
  const left = JSON.parse(readFileSync(file, 'utf8'));
  assert.deepEqual([left.allowed, left.socket, left.token], [true, null, null], 'nothing is left to connect to');
  const closed = await call('studio_context');
  assert.equal(closed.isError, true);
  assert.match(closed.body.message, /isn’t running/);
  await start();
  await eventually(async () => assert.equal((await ok('studio_context')).body.project, null), 30_000);

  step('reopening the same folder does not authorize writes from an old context');
  await ok('studio_act', { operation: 'open_project', input: { path: context.project.folder } });
  const reopened = (await ok('studio_context')).body;
  assert.notEqual(reopened.projectId, projectId);
  const stale = await call('studio_edit', { projectId, revision: reopened.revision, changes: [change] });
  assert.equal(stale.isError, true);
  assert.equal(stale.body.changed, false);
  assert.equal((await ok('studio_context')).body.revision, reopened.revision);

  step('go straight to agent access from the editor and disconnect when AI features turn off');
  const badge = win.getByTestId('agent-connections');
  await badge.click();
  const agents = win.locator('#settings-agent-access');
  await eventually(async () => assert.ok(await agents.evaluate((el) => el === document.activeElement)));
  await win.keyboard.press('Escape');
  await win.evaluate(() => window.builder.app.setSettings({ ai: { enabled: false } }));
  assert.match((await call('studio_context')).body.message, /Let AI agents on this computer connect/);
  const again = await win.evaluate(() => window.builder.app.setSettings({ ai: { enabled: true } }));
  assert.equal(again.agentAccess, false);
  assert.match((await call('studio_context')).body.message, /Let AI agents on this computer connect/);
  await win.evaluate(() => window.builder.app.setSettings({ agentAccess: true }));
  const reconnected = (await ok('studio_context')).body;
  assert.equal(reconnected.project.folder, reopened.project.folder);
  assert.ok(reconnected.projectId);
  assert.notEqual(reconnected.projectId, reopened.projectId);

  step('turned off, agents are disconnected at once');
  await win.evaluate(() => window.builder.app.setSettings({ agentAccess: false }));
  const barred = await call('studio_context');
  assert.match(barred.body.message, /Let AI agents on this computer connect/);
  passed = true;
  console.log('\nagent gateway: OK');
} finally {
  await client?.close().catch(() => undefined);
  await app?.close().catch(() => undefined);
  if (passed) cleanup();
}
