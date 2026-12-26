/** An external agent may consult the active editor model without opening chat or granting the model any tools. */
import { afterEach, expect, it } from 'vitest';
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
  const target = { owner: { kind: 'page', id: home.id }, nodeId: node.id, partId: 'heading' };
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
