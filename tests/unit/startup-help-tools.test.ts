/** Welcome binds a fresh handoff to the author's message on every request. */
import { ASK_HELP, HELP_UNAVAILABLE, type SiteOriginHelp } from '@agent/help-tools';
import Ajv2020 from 'ajv/dist/2020.js';
import { describe, expect, it, vi } from 'vitest';
import { envelopeSchema, parseEnvelope } from '@agent/constrained';
import { STARTUP_SYSTEM_PROMPT } from '@agent/startup-design-tools';
import type { AgentModelAdapter, CanonicalModelRequest, ModelCapabilities, ModelEvent } from '@agent/types';
import { designInventory, type DesignInventory } from '@catalogue/design-inventory';
import { getTheme } from '@catalogue/index';
import type { ThemeCatalogueView } from '@catalogue/theme-catalogue';
import type { StartupChatAssistantMessage, StartupChatEvent } from '@shared/startup-chat';
import { createBundledModel, type BundledModelRuntime } from '../../src/main/bundled-model';
import { createStartupChat } from '../../src/main/startup-chat';
const NEW = 'importing.wordpress#new-project';
const QUESTION = 'How do I start a new site from WordPress?';
const ANSWER = 'Choose Import on Welcome.';
const manual = () => vi.fn<SiteOriginHelp>(async () => ({ answer: ANSWER, sources: [{ ref: NEW }] }));
type Result = Record<string, unknown>;
type Call = [name: string, args: unknown];
/** One reply of a scripted model: words, or the words or calls it makes from the last result it was sent. */
type Turn = string | ((last: Result, req: CanonicalModelRequest) => string | Call | Call[] | { text: string; call: Call });

/** The models there are: hosted, on this computer with the minimal prompt, and held to a grammar. */
const PROFILES: Record<string, Partial<ModelCapabilities>> = {
  native: {},
  'native, minimal prompt': { prompt: 'minimal', contextWindowTokens: 8192, maxOutputTokens: 2048 },
  constrained: { toolCalling: 'constrained-json', strictSchemas: true, contextWindowTokens: 8192, maxOutputTokens: 2048 }
};

/** A scripted model. A constrained one's calls go through the grammar its tools compile to and back. */
function scripted(turns: Turn[], caps: Partial<ModelCapabilities>) {
  const requests: CanonicalModelRequest[] = [];
  const constrained = caps.toolCalling === 'constrained-json';
  let ids = 0;
  const adapter: AgentModelAdapter = {
    capabilities: () => ({
      toolCalling: 'native',
      streaming: true,
      strictSchemas: false,
      parallelToolCalls: false,
      contextWindowTokens: 32_000,
      maxOutputTokens: 4096,
      ...caps
    }),
    async *streamTurn(req): AsyncIterable<ModelEvent> {
      requests.push(structuredClone(req));
      const turn = turns.shift();
      if (turn === undefined) throw new Error('The script has ended.');
      const last = req.items.at(-1)!;
      const reply = typeof turn === 'string' ? turn : turn(last.kind === 'tool_result' ? (JSON.parse(last.content) as Result) : {}, req);
      if (typeof reply === 'string') {
        yield { type: 'text', delta: reply };
        yield { type: 'done', stopReason: 'end', text: reply, toolCalls: [] };
        return;
      }
      const { text, call: wanted } = Array.isArray(reply) ? { text: '', call: reply } : reply;
      const list = (Array.isArray(wanted[0]) ? wanted : [wanted]) as Call[];
      const toolCalls = list.map(([name, args]) => {
        const call = { id: `call-${++ids}`, name, arguments: JSON.stringify(args) };
        if (!constrained) return call;
        const envelope = { brief_status: 'Working', action: { tool: name, args } };
        expect(new Ajv2020({ strict: false }).validate(envelopeSchema(req.tools), envelope)).toBe(true);
        const parsed = parseEnvelope(JSON.stringify(envelope));
        if (!parsed.ok) throw new Error(parsed.problem);
        return { ...call, name: parsed.tool, arguments: parsed.args };
      });
      for (const call of toolCalls) yield { type: 'tool_call', call };
      yield { type: 'done', stopReason: 'tool_use', text, toolCalls };
    }
  };
  return { adapter, requests };
}

/** Welcome's conversation over `help`, with no theme installed and no catalogue: reading the designs fails the test. */
function welcome(
  help: SiteOriginHelp,
  turns: Turn[],
  o: { caps?: Partial<ModelCapabilities>; inventory?: () => Promise<DesignInventory>; bundled?: boolean } = {}
) {
  const { adapter, requests } = scripted(turns, o.caps ?? {});
  const events: StartupChatEvent[] = [];
  const bundled = createBundledModel();
  let ready = true;
  const listeners = new Set<() => void>();
  if (o.bundled)
    bundled.attach({
      state: () => (ready ? 'ready' : 'warming'),
      model: () => 'siteorigin-local',
      open: () => (ready ? { adapter, model: 'siteorigin-local' } : null),
      onChange: (cb) => {
        listeners.add(cb);
        return () => listeners.delete(cb);
      }
    } satisfies BundledModelRuntime);
  const inventory = vi.fn(
    o.inventory ??
      (async () => {
        throw new Error('No designs are needed.');
      })
  );
  const chat = createStartupChat({
    bundled,
    aiOn: () => true,
    projectOpen: () => false,
    routing: async () => 'fixed',
    defaultRecipient: async () => ({ provider: 'openai', model: 'gpt-6.2-sol' }),
    routes: async () => ({ local: null, hosted: { provider: 'siteorigin', model: 'x' }, frontier: null }),
    offline: () => false,
    open: async (want) => ({ adapter, model: 'gpt-6.2-sol', provider: want.provider }),
    inventory,
    emit: (e) => events.push(structuredClone(e)),
    help
  });
  const start = async (text: string) => {
    const sent = await chat.send({ text });
    if (!sent.ok) throw new Error(sent.error.message);
    return sent.runId;
  };
  const ended = (runId: string) =>
    vi.waitFor(() => {
      const last = events.find(
        (e) => 'runId' in e && e.runId === runId && (e.type === 'answer' || e.type === 'failed' || e.type === 'stopped')
      );
      if (!last) throw new Error('It has not ended.');
      return last;
    });
  /** Ask, and the answer as its event carried it: the same the conversation then holds. */
  const ask = async (text: string): Promise<StartupChatAssistantMessage> => {
    const last = await ended(await start(text));
    if (last.type !== 'answer') throw new Error(`It ended as ${JSON.stringify(last)}`);
    expect(chat.state().messages.at(-1)).toEqual(last.message);
    return last.message;
  };
  const lose = () => {
    ready = false;
    for (const cb of listeners) cb();
  };
  return { chat, events, requests, inventory, start, ended, ask, lose };
}

const request: Turn = () => [ASK_HELP, {}];
describe('SiteOrigin Help on Welcome', () => {
  for (const [profile, caps] of Object.entries(PROFILES)) {
    it('shows a direct answer and verified references without opening the catalogue for ' + profile, async () => {
      const help = manual();
      const w = welcome(help, [request], { caps });
      const answer = await w.ask(QUESTION);
      expect(answer).toMatchObject({ text: ANSWER, helpSources: [{ ref: NEW }], recommendations: [] });
      expect(w.requests).toHaveLength(1);
      expect(w.requests[0].tools.filter((t) => t.name.includes('help')).map((t) => t.name)).toEqual([ASK_HELP]);
      expect(help).toHaveBeenCalledExactlyOnceWith(QUESTION, 'welcome', expect.any(AbortSignal));
      expect(w.inventory).not.toHaveBeenCalled();
    });
  }
  it('omits cloud answers from the next prompt and sends only the current question', async () => {
    const help = manual();
    const w = welcome(help, [request, request]);
    await w.ask(QUESTION);
    const second = 'Can I use a different theme?';
    await w.ask(second);
    expect(help).toHaveBeenCalledTimes(2);
    expect(help).toHaveBeenLastCalledWith(second, 'welcome', expect.any(AbortSignal));
    expect(JSON.stringify(w.requests[1])).not.toContain(ANSWER);
    expect(JSON.stringify(w.requests[1])).not.toContain(NEW);
  });
  it('only sends empty arguments and does not mistake a generated citation for an answer', async () => {
    const help = manual();
    const w = welcome(help, [
      () => [ASK_HELP, { query: 'private data' }],
      (r) => {
        expect(r).toMatchObject({ ok: false, error: { code: 'INVALID_ARGUMENT' } });
        return [ASK_HELP, {}];
      }
    ]);
    const m = await w.ask(QUESTION);
    expect(m.helpSources).toEqual([{ ref: NEW }]);
    expect(help).toHaveBeenCalledExactlyOnceWith(QUESTION, 'welcome', expect.any(AbortSignal));
  });
  it('answers parallel copies of a Help request once, without an extra generation', async () => {
    const help = manual();
    const w = welcome(help, [
      () => [
        [ASK_HELP, {}],
        [ASK_HELP, {}]
      ]
    ]);
    expect(await w.ask(QUESTION)).toMatchObject({ text: ANSWER, helpSources: [{ ref: NEW }] });
    expect(w.requests).toHaveLength(1);
    expect(help).toHaveBeenCalledTimes(1);
  });
  it('keeps provider errors private and offers the manual when offline', async () => {
    const w = welcome(async () => {
      throw Error('provider data');
    }, [request]);
    const m = await w.ask(QUESTION);
    expect(m.text).toBe(HELP_UNAVAILABLE);
    expect(m.helpSources).toBeUndefined();
  });
});
describe('a question that asks for a design as well', () => {
  const inventory = async () =>
    designInventory(
      {
        state: 'unavailable',
        reason: 'None.',
        index: null,
        themes: [],
        revoked: [],
        featured: [],
        canCheck: true
      } as unknown as ThemeCatalogueView,
      [getTheme('foundation')]
    );
  const recommend: Turn = () => [
    'recommend_designs',
    { designs: [{ themeId: 'foundation', kitId: 'business', rationale: 'Clear service pages.' }], fewer: 'Only Business fits.' }
  ];

  it('shares one receipt across repeated calls without exposing the Help response while finishing a recommendation', async () => {
    const help = manual();
    const w = welcome(
      help,
      [
        recommend,
        () => [
          [ASK_HELP, {}],
          [ASK_HELP, {}]
        ],
        (r, req) => {
          expect(r).toMatchObject({ ok: true, handedOff: true });
          expect(JSON.stringify(req)).not.toContain(ANSWER);
          expect(JSON.stringify(req)).not.toContain(NEW);
          return 'I checked.';
        }
      ],
      { inventory }
    );
    expect(await w.ask(QUESTION)).toMatchObject({ text: 'I checked.\n\n' + ANSWER, helpSources: [{ ref: NEW }] });
    expect(help).toHaveBeenCalledTimes(1);
  });

  it('keeps checked recommendations and Help together', async () => {
    const w = welcome(manual(), [recommend, request, 'Start with Business.'], { inventory });
    const answer = await w.ask('How do I bring my WordPress site, and which design suits a plumber?');
    expect(answer.text).toBe('Start with Business.\n\n' + ANSWER);
    expect(answer.helpSources).toEqual([{ ref: NEW }]);
    expect(answer.recommendations.map((d) => d.kitId)).toEqual(['business']);
  });
});
describe('stopping a handoff', () => {
  function slow() {
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const help = manual();
    help.mockImplementationOnce(async () => {
      await gate;
      return { answer: 'Late reply', sources: [{ ref: 'editing.links' }] };
    });
    return { help, release };
  }
  const settle = () => new Promise((r) => setTimeout(r, 20));
  const reading = (w: ReturnType<typeof welcome>) =>
    vi.waitFor(() => expect(w.chat.state().active?.tools.at(-1)).toMatchObject({ name: ASK_HELP, status: 'running' }));
  it('does not carry a late answer across a reset', async () => {
    const { help, release } = slow();
    const w = welcome(help, [request, request]);
    await w.start('Question before reset');
    await reading(w);
    w.chat.reset();
    release();
    await settle();
    expect(w.chat.state().messages).toEqual([]);
    const answer = await w.ask(QUESTION);
    expect(answer).toMatchObject({ text: ANSWER, helpSources: [{ ref: NEW }] });
    expect(w.chat.state().messages).toHaveLength(2);
  });
  it('leaves no answer or source when a project opens, AI features go off or its model goes', async () => {
    for (const how of ['project-open', 'ai-off', 'model'] as const) {
      const { help, release } = slow();
      const w = welcome(help, [request], { bundled: how === 'model' });
      const runId = await w.start('How do I import from WordPress?');
      await reading(w);
      if (how === 'model') w.lose();
      else w.chat.stop(undefined, how);
      const last = await w.ended(runId);
      expect(last).toMatchObject(how === 'model' ? { type: 'failed', error: { code: 'unavailable' } } : { type: 'stopped', reason: how });
      const heard = w.events.length;
      release();
      await settle();
      expect(w.events).toHaveLength(heard);
      expect(w.requests).toHaveLength(1);
      expect(w.chat.state()).toMatchObject({ messages: [], active: null });
    }
  });
});

it('distinguishes finding projects, product questions and choosing designs', () => {
  const [, projects, how, design] = STARTUP_SYSTEM_PROMPT.split('\n');
  expect(projects).toMatch(/^To open a project they already have/);
  expect(projects).toMatch(/Never look in Help for this/);
  expect(how).toContain(ASK_HELP + ' alone with {}');
  expect(how).toContain('Never claim you imported or changed anything');
  expect(how).toContain('Handle any requested design first');
  expect(design).toMatch(/^To choose a design/);
});
