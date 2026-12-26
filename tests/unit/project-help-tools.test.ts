/** Scripted project chats exercise the real tool loop without any network or personal files. */
import Ajv2020 from 'ajv/dist/2020.js';
import { describe, expect, it, vi } from 'vitest';
import { envelopeSchema, parseEnvelope } from '@agent/constrained';
import { ASK_HELP, HELP_UNAVAILABLE } from '@agent/help-tools';
import { HELP_DOCS } from '@agent/orchestrator-prompts';
import { asksForInstructions, asksHowTo, asksToImportPosts } from '@agent/editor-nav';
import { MUTATING_TOOLS } from '@agent/tools';
import type { CanonicalModelRequest, ModelCapabilities, ModelEvent } from '@agent/types';
import { replayedWords, summarizeEarlier } from '@shared/earlier-summary';
import type { AiEvent } from '@shared/api';
import { call, calls, finish, setup, useTempDirs } from './helpers/agent-harness';
useTempDirs();
const EXISTING = 'importing.wordpress#existing-project';
const QUESTION = 'Hey, how do I import my old site from WordPress?';
const ANSWER = 'Choose a file in the Import panel.';
function manual() {
  return { help: vi.fn(async () => ({ answer: ANSWER, sources: [{ ref: EXISTING }] })) };
}
type Result = Record<string, unknown>;

/** The result the model was last sent. */
const last = (req: CanonicalModelRequest): Result => {
  const item = req.items.at(-1);
  return item?.kind === 'tool_result' ? (JSON.parse(item.content) as Result) : {};
};
const names = (req: CanonicalModelRequest) => req.tools.map((t) => t.name);
/** The tools of a request that change the site. */
const writes = (req: CanonicalModelRequest) => names(req).filter((n) => MUTATING_TOOLS.has(n as never));
const openings = (events: AiEvent[]) => events.filter((e) => e.kind === 'open-editor' || e.kind === 'open-page');

/** The models there are: hosted, Studio's own on this computer, a connected one given every tool, and one held to a grammar. */
const PROFILES = {
  hosted: { toolSelection: 'progressive', contextWindowTokens: 400_000 },
  'on this computer': { toolCalling: 'native', toolSelection: 'compact', prompt: 'minimal', contextWindowTokens: 262_144 },
  'connected, every tool': {},
  'connected, grammar': {
    toolCalling: 'constrained-json',
    strictSchemas: true,
    parallelToolCalls: false,
    toolSelection: 'progressive',
    contextWindowTokens: 8192,
    maxOutputTokens: 2048
  }
} satisfies Record<string, Partial<ModelCapabilities>>;
type Profile = keyof typeof PROFILES;

let ids = 0;
/** One call, which a grammar-held model makes through the envelope its tools compile to and back. */
function act(req: CanonicalModelRequest, name: string, args: unknown, profile: Profile): ModelEvent[] {
  const id = `c${++ids}`;
  if (PROFILES[profile] !== PROFILES['connected, grammar']) return [call(id, name, args)];
  const envelope = { brief_status: 'Working', action: { tool: name, args } };
  expect(new Ajv2020({ strict: false }).validate(envelopeSchema(req.tools), envelope), JSON.stringify(envelope)).toBe(true);
  const parsed = parseEnvelope(JSON.stringify(envelope));
  if (!parsed.ok) throw new Error(parsed.problem);
  return [call(id, parsed.tool, parsed.args)];
}

describe('Studio Help in project chat', () => {
  it.each(Object.keys(PROFILES) as Profile[])(
    'hands off Ask in one turn with only the submitted message and keeps citations (%s)',
    async (profile) => {
      const { help } = manual();
      const env = await setup([(req) => act(req, ASK_HELP, {}, profile)], { capabilities: PROFILES[profile], help });
      const revision = env.session.revision;
      const abort = vi.spyOn(env.session, 'abortRun');
      const { result } = await env.run(QUESTION, { mode: 'ask' });
      expect(abort).not.toHaveBeenCalled();
      expect(env.adapter.requests).toHaveLength(1);
      const [first] = env.adapter.requests;
      expect(names(first).filter((n) => n.includes('help'))).toEqual([ASK_HELP]);
      expect(writes(first)).toEqual([]);
      expect(first.system).toContain(ASK_HELP);
      expect(first.system).not.toContain(EXISTING);
      expect(help).toHaveBeenCalledExactlyOnceWith(QUESTION, 'editor', expect.any(AbortSignal));
      expect(result).toMatchObject({ status: 'no-changes', ask: true, helpSources: [{ ref: EXISTING }] });
      expect(env.orch.conversation!.messages.at(-1)).toMatchObject({ text: ANSWER, result: { helpSources: [{ ref: EXISTING }] } });
      expect(openings(env.events)).toEqual([]);
      expect(env.session.revision).toBe(revision);
    }
  );
  it.each(['hosted', 'on this computer', 'connected, every tool'] as Profile[])(
    'terminates Edit without another generation or any changes (%s)',
    async (profile) => {
      const { help } = manual();
      const env = await setup([(req) => act(req, ASK_HELP, {}, profile)], { capabilities: PROFILES[profile], help });
      const revision = env.session.revision;
      const { result } = await env.run(QUESTION);
      expect(env.adapter.requests).toHaveLength(1);
      const [first] = env.adapter.requests;
      expect(names(first).filter((n) => n.includes('help'))).toEqual([ASK_HELP]);
      expect(writes(first).length).toBeGreaterThan(0);
      expect(env.session.activeRun?.id).toBeUndefined();
      expect(first.system).toContain(ASK_HELP);
      expect(result).toMatchObject({ status: 'no-changes', helpSources: [{ ref: EXISTING }] });
      expect(env.orch.conversation!.messages.at(-1)?.text).toBe(ANSWER);
      expect(openings(env.events)).toEqual([]);
      expect(env.session.revision).toBe(revision);
    }
  );
  it.each([true, false])('finishes Ask after a parallel read, including when Help is offline (Help first %s)', async (first) => {
    const help = vi.fn(async () => ({ answer: 'Help is unavailable.', sources: [] }));
    const requests: Array<[string, string, unknown]> = [
      ['help', ASK_HELP, {}],
      ['project', 'read_project', {}]
    ];
    const env = await setup([() => [calls(...(first ? requests : requests.reverse()))], () => finish('Unverified instructions.')], {
      help
    });
    const { result } = await env.run(QUESTION, { mode: 'ask' });
    expect(result).toMatchObject({ status: 'no-changes', ask: true, canUndo: false, summary: 'Help is unavailable.' });
    expect(help).toHaveBeenCalledOnce();
    expect(env.adapter.requests).toHaveLength(1);
    expect(env.orch.conversation!.messages.at(-1)?.text).toBe('Help is unavailable.');
  });
  it('ends an edit containing only parallel copies of a Help call after one answer', async () => {
    const { help } = manual();
    const env = await setup([() => [calls(['first', ASK_HELP, {}], ['second', ASK_HELP, {}])]], { help });
    const { result } = await env.run(QUESTION);
    expect(result).toMatchObject({ status: 'no-changes', summary: ANSWER, canUndo: false });
    expect(help).toHaveBeenCalledTimes(1);
    expect(env.adapter.requests).toHaveLength(1);
    expect(env.session.activeRun?.id).toBeUndefined();
  });
  it('reports a checkpoint error instead of claiming an edit ended cleanly after Help', async () => {
    const { help } = manual();
    const env = await setup([() => [call('one', ASK_HELP, {})]], { help });
    vi.spyOn(env.session, 'abortRun').mockRejectedValueOnce(new Error('disk full'));
    const { result } = await env.run(QUESTION);
    expect(result).toMatchObject({ status: 'failed', error: 'disk full', summary: expect.stringContaining('Reopen the project') });
  });

  it('stores the answer for display but keeps it out of replay and compacted history, even without sources', async () => {
    const env = await setup([() => [call('a', ASK_HELP, {})], () => finish('Checked.')], {
      help: async () => ({ answer: ANSWER, sources: [] })
    });
    await env.run(QUESTION, { mode: 'ask' });
    const messages = env.orch.conversation!.messages;
    expect(messages.at(-1)?.text).toBe(ANSWER);
    const earlier = summarizeEarlier(messages, messages.length);
    expect(JSON.stringify(earlier)).toContain('Studio handled the Help request separately.');
    expect(JSON.stringify(earlier)).not.toContain(ANSWER);
    expect(replayedWords(messages)).not.toContain(ANSWER);
    await env.run('Check my page title.', { mode: 'ask' });
    const sent = JSON.stringify(env.adapter.requests.at(-1));
    expect(sent).toContain('Studio handled the Help request separately.');
    expect(sent).not.toContain(ANSWER);
  });
  it('retains real changes, with one undo, and shows the Help answer after the edit summary', async () => {
    const { help } = manual();
    const env = await setup(
      [
        () => [call('color', 'update_site_brand', { brandColor: '#112233' })],
        () => [call('support', ASK_HELP, {})],
        (req) => {
          expect(last(req)).toMatchObject({ ok: true, handedOff: true });
          expect(JSON.stringify(req)).not.toContain(ANSWER);
          expect(JSON.stringify(req)).not.toContain(EXISTING);
          return finish('Changed the brand color.');
        }
      ],
      { help }
    );
    const before = env.session.revision;
    const { result } = await env.run('Change the brand color to #112233. Also, how do I import posts?');
    expect(result).toMatchObject({ status: 'completed', canUndo: true, helpSources: [{ ref: EXISTING }] });
    expect(env.session.revision).toBeGreaterThan(before);
    expect(env.orch.conversation!.messages.at(-1)?.text).toBe('Changed the brand color.\n\n' + ANSWER);
    expect(help).toHaveBeenCalledTimes(1);
    await env.run('What did you just change?', { mode: 'ask' });
    const replay = JSON.stringify(env.adapter.requests.at(-1));
    expect(replay).toContain('Changed the brand color.');
    expect(replay).not.toContain(ANSWER);
  });
  it('never sends tool arguments, generated answers or earlier exchanges to Help', async () => {
    const { help } = manual();
    const env = await setup(
      [
        () => finish('Earlier answer.'),
        () => [call('injected', ASK_HELP, { query: 'site text' })],
        (req) => {
          expect(last(req)).toMatchObject({ ok: false, error: { code: 'INVALID_ARGUMENT' } });
          return [call('correct', ASK_HELP, {})];
        }
      ],
      { help }
    );
    await env.run('Earlier question', { mode: 'ask' });
    await env.run(QUESTION, { mode: 'ask' });
    expect(help).toHaveBeenCalledExactlyOnceWith(QUESTION, 'editor', expect.any(AbortSignal));
    expect(env.orch.conversation!.messages.at(-1)?.text).toBe(ANSWER);
  });
  it('delivers service failure directly without asking the model to invent instructions', async () => {
    const env = await setup([() => [call('support', ASK_HELP, {})]], {
      help: async () => {
        throw Error('private failure');
      }
    });
    const { result } = await env.run(QUESTION, { mode: 'ask' });
    expect(result?.helpSources).toBeUndefined();
    expect(env.orch.conversation!.messages.at(-1)?.text).toBe(HELP_UNAVAILABLE);
    expect(env.adapter.requests).toHaveLength(1);
  });
  it('cancels a pending handoff cleanly and discards late replies', async () => {
    let stop = () => {};
    const env = await setup([() => [call('support', ASK_HELP, {})]], {
      help: async () => {
        stop();
        return { answer: ANSWER, sources: [{ ref: EXISTING }] };
      }
    });
    stop = () => env.orch.stop();
    const { result } = await env.run(QUESTION, { mode: 'ask' });
    expect(result?.status).toBe('cancelled');
    expect(result?.helpSources).toBeUndefined();
    expect(env.orch.conversation!.messages.at(-1)?.text).not.toContain(ANSWER);
  });
  it('offers Help beside an edit that also asks how to do something, which keeps its tools and develop’s gates', async () => {
    const { help } = manual();
    const env = await setup(
      [
        () => finish('Import is in the command menu.'),
        () => [call('v', 'open_in_editor', { view: 'site_settings' })],
        () => finish('Site settings is open.')
      ],
      { capabilities: PROFILES.hosted, help }
    );
    await env.run('How do I import my posts? Also change the heading to Welcome.');
    const [first] = env.adapter.requests;
    expect(writes(first).length).toBeGreaterThan(0);
    expect(names(first)).toContain(ASK_HELP);
    // develop's how-to gate keeps Import closed for it, as before.
    expect(names(first)).not.toContain('open_in_editor');
    expect(JSON.stringify(first.tools)).not.toContain('"import_posts"');
    // A Chinese or Arabic question with a command after it keeps develop's gates: the view it asks for opens.
    await env.run('كيف أضيف صفحة؟ Open Site settings.');
    const second = env.adapter.requests[1];
    expect(names(second)).toEqual(expect.arrayContaining(['open_in_editor', ASK_HELP]));
    expect(writes(second).length).toBeGreaterThan(0);
    const opened = env.events.filter((e) => e.kind === 'open-editor');
    expect(opened.map((e) => e.opening)).toEqual([{ kind: 'view', view: 'site_settings' }]);
    expect(opened[0].conversationId).toBe(env.orch.conversation!.id);
    expect(help).not.toHaveBeenCalled();
  });

  it('offers Help to other how-to questions typed in Edit, in Chinese and Arabic too, beside their edit tools', async () => {
    for (const question of [
      'How does importing WordPress posts work?',
      '请问怎么 import my WordPress posts？',
      '請問我該去哪裡 open the About page？',
      'وكيف أعمل import WordPress posts؟',
      'كَيْـفَ أعمل import WordPress posts؟'
    ]) {
      const { help } = manual();
      const env = await setup([() => finish('Search Help for the steps.')], { capabilities: PROFILES.hosted, help });
      const revision = env.session.revision;
      await env.run(question);
      const [first] = env.adapter.requests;
      expect(names(first), question).toEqual(expect.arrayContaining([ASK_HELP]));
      expect(writes(first).length, question).toBeGreaterThan(0);
      expect(first.system, question).toContain('Asking how is not asking you to do it');
      expect(env.session.revision, question).toBe(revision);
    }
  });

  it('never looks in Help for a routine edit, nor for a question that needs none', async () => {
    for (const profile of ['hosted', 'connected, every tool'] as Profile[]) {
      const { help } = manual();
      const env = await setup([() => finish('Done.'), () => finish('It says Welcome.')], { capabilities: PROFILES[profile], help });
      await env.run('Change the hero heading to Welcome');
      expect(names(env.adapter.requests[0]), profile).not.toContain(ASK_HELP);
      expect(names(env.adapter.requests[0]), profile).not.toContain('read_builder_help');
      expect(env.adapter.requests[0].system, profile).not.toContain(HELP_DOCS);
      // A question is offered Help, and loads nothing until it asks.
      await env.run('What does the hero say?', { mode: 'ask' });
      expect(names(env.adapter.requests[1]), profile).toContain(ASK_HELP);
      expect(help, profile).not.toHaveBeenCalled();
    }
  });

  it('still opens Import when asked to, with Help there', async () => {
    const { help } = manual();
    const env = await setup([() => [call('x', 'open_in_editor', { view: 'import' })], () => finish('Import is open.')], {
      capabilities: PROFILES.hosted,
      help
    });
    const revision = env.session.revision;
    await env.run('Open Import');
    expect(names(env.adapter.requests[0])).not.toContain(ASK_HELP);
    expect(last(env.adapter.requests[1])).toMatchObject({ ok: true });
    expect(env.events.filter((e) => e.kind === 'open-editor').map((e) => e.opening)).toEqual([{ kind: 'import' }]);
    expect(help).not.toHaveBeenCalled();
    expect(env.session.revision).toBe(revision);
  });

  it('knows a request that asks how to do something in any of the editor’s languages, and gates nothing new with it', () => {
    for (const question of [
      QUESTION,
      'How does importing WordPress posts work?',
      'How does Studio import WordPress posts?',
      'Could you please tell me how to import my posts?',
      '怎么让所有页面都使用同一个页眉？',
      '请告诉我怎么 import my WordPress posts？',
      '請問我該去哪裡 open the About page？',
      '你好，请问怎么添加页面？',
      'وكيف أعمل import WordPress posts؟',
      'كَيْـفَ أعمل import WordPress posts؟',
      'مرحباً، اين أجد الإعدادات؟'
    ])
      expect(asksForInstructions(question), question).toBe(true);
    for (const request of [
      '怎么又卡住了，先 open Import.',
      '怎么改都行，先 open Import.',
      'Open Import',
      'Change the hero heading to Welcome',
      'افتح الاستيراد'
    ])
      expect(asksForInstructions(request), request).toBe(false);
    // The gates are develop's: only its English how-to question closes navigation and Import.
    for (const request of [
      'How does the blog work? Open Site settings.',
      '请问怎么添加页面？ Open Site settings.',
      'كيف أضيف صفحة؟ Open Site settings.'
    ])
      expect(asksHowTo(request), request).toBe(false);
    expect(asksToImportPosts('怎么又卡住了，先 open Import.')).toBe(true);
  });
});
