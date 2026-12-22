import { describe, expect, it, vi } from 'vitest';
import contract from '../../docs/documentation-question-api.openapi.json';
import { readHelpSection } from '@shared/help-docs/reader';
import { searchHelp } from '@shared/help-docs/search';
import { HELP_UNAVAILABLE } from '@agent/help-tools';
import { helpQuestion, helpReply } from '@shared/help-docs/online';
import { createSiteOriginHelp, helpServiceUrl } from '../../src/main/help/online';
import { createResponder, fireworks, type Completion } from '../../scripts/online-help/answer';
import { serveHelp } from '../../scripts/online-help/bridge';
import { HELP } from './helpers/english-help';

const input = { question: 'How do I import WordPress posts?' } as const;
const ref = 'importing.wordpress#existing-project';
const answer = 'Choose Import in the project menu.';
const url = 'http://127.0.0.1:8789/v1/help';
const signal = new AbortController().signal;

describe('documentation question API', () => {
  it('keeps the unauthenticated OpenAPI examples usable with the desktop and the simulator', () => {
    const post = contract.paths['/v1/help'].post;
    const body = post.requestBody.content['application/json'];
    const reply = post.responses['200'].content['application/json'];
    expect(contract.security).toEqual([]);
    expect(body.schema.$ref).toEqual('#/components/schemas/Question');
    expect(reply.schema.$ref).toEqual('#/components/schemas/Answer');
    expect(helpQuestion.parse(body.example)).toEqual(body.example);
    expect(helpReply.parse(reply.example)).toEqual({ ...reply.example, sources: [] });
    expect(post.responses['429'].headers['Retry-After'].example).toEqual('60');
    const { Question, Answer } = contract.components.schemas;
    expect(Question.required).toEqual(['question']);
    expect(Answer.required).toEqual(['response']);
    for (const padding of [0, 1]) {
      const q = 'x'.repeat(Question.properties.question.maxLength + padding);
      const a = 'x'.repeat(Answer.properties.response.maxLength + padding);
      const sources = Array.from({ length: Answer.properties.sources.maxItems + padding }, (_, i) => 'editing.page' + i);
      expect(helpQuestion.safeParse({ question: q }).success).toBe(!padding);
      expect(helpReply.safeParse({ response: a }).success).toBe(!padding);
      expect(helpReply.safeParse({ response: answer, sources }).success).toBe(!padding);
    }
    expect(helpReply.safeParse({ response: answer, actions: [] }).success).toBe(false);
  });
});

function make(overrides: Partial<Parameters<typeof createSiteOriginHelp>[0]> = {}) {
  const send = vi.fn(async () => Response.json({ response: answer, sources: [ref, 'editing.unknown', ref] }));
  const confirm = vi.fn(async () => true);
  const search = vi.fn(async (q) => searchHelp(HELP, q));
  const read = vi.fn(async (r, l) => readHelpSection(HELP.content, r, l));
  const options = { url, locale: () => 'en' as const, offline: () => false, send, manual: { search, read }, confirm, ...overrides };
  const help = createSiteOriginHelp(options);
  const ask = (question: string = input.question, abort = signal) => help(question, 'editor', abort);
  return { ask, send, confirm, search, read };
}

describe('Studio Help network boundary', () => {
  it('keeps an explicit local override and isolates automated runs from the desktop endpoint', () => {
    expect(helpServiceUrl(false, { SITEORIGIN_HELP_URL: '' })).toBe('');
    expect(helpServiceUrl(false, { SITEORIGIN_HELP_URL: url })).toBe(url);
    expect(helpServiceUrl(true, {})).toBeUndefined();
    expect(helpServiceUrl(true, { SITEORIGIN_HELP_URL: url })).toBeUndefined();
    expect(helpServiceUrl(true, { SITEORIGIN_TEST_HELP_URL: url })).toBe(url);
  });
  it('allows automated approvals only for a loopback service', async () => {
    const remote = make({ url: helpServiceUrl(false, {}), automated: true });
    expect((await remote.ask()).answer).toContain('Online Help is unavailable');
    expect(remote.confirm).not.toHaveBeenCalled();
    expect(remote.send).not.toHaveBeenCalled();
    const local = make({ url, automated: true });
    expect(await local.ask()).toEqual({ answer, sources: [{ ref }] });
    expect(local.confirm).toHaveBeenCalledExactlyOnceWith(input, true, signal);
    expect(local.send).toHaveBeenCalledOnce();
  });

  it.each([
    ['date', 120],
    ['missing', 60],
    ['invalid', 60],
    ['too long', 86400]
  ] as const)('honors a %s rate limit without resubmitting a question', async (kind, seconds) => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date('2026-12-22T07:00:00Z'));
      const delay = { date: 'Tue, 22 Dec 2026 07:02:00 GMT', missing: null, invalid: 'unknown', 'too long': '999999' }[kind];
      const send = vi
        .fn()
        .mockResolvedValueOnce(new Response(null, { status: 429, headers: delay ? { 'Retry-After': delay } : {} }))
        .mockResolvedValueOnce(Response.json({ response: answer }));
      const { ask } = make({ send });
      expect((await ask()).answer).toContain('request limit');
      vi.advanceTimersByTime(seconds * 1000 - 1);
      expect((await ask()).answer).toContain('request limit');
      vi.advanceTimersByTime(1);
      expect(send).toHaveBeenCalledOnce();
      expect(await ask('New question')).toEqual({ answer, sources: [] });
      expect(send).toHaveBeenLastCalledWith(
        expect.any(URL),
        expect.objectContaining({ body: JSON.stringify({ question: 'New question' }) })
      );
    } finally {
      vi.useRealTimers();
    }
  });
  it('asks about exactly the fields sent and only shows sections in this installed manual', async () => {
    const { ask, send, read, search, confirm } = make();
    expect(await ask()).toEqual({ answer, sources: [{ ref }] });
    expect(confirm).toHaveBeenCalledExactlyOnceWith(input, true, signal);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith(
      new URL(url),
      expect.objectContaining({
        method: 'POST',
        redirect: 'error',
        credentials: 'omit',
        body: JSON.stringify(input),
        headers: { 'content-type': 'application/json' }
      })
    );
    expect(read).toHaveBeenCalledTimes(2);
    expect(read).toHaveBeenCalledWith(ref, 'en');
    expect(search).not.toHaveBeenCalled();
  });
  it.each([
    undefined,
    'http://help.siteorigin.com/',
    'https://not-siteorigin.com/',
    'https://help.siteorigin.com.evil.test/',
    'https://a:pass@help.siteorigin.com/',
    'http://localhost:8789',
    'http://127.0.0.1',
    'http://127.0.0.1:8789/?private=1',
    'file:///etc/hosts',
    'bad'
  ])('stays local for a missing or unsuitable endpoint %s', async (destination) => {
    const { ask, confirm, send, search } = make({ url: destination });
    const reply = await ask('wordpress');
    expect(reply.answer).toBe(HELP_UNAVAILABLE);
    expect(reply.sources.length).toBeGreaterThan(0);
    expect(search).toHaveBeenCalledTimes(1);
    expect(send).not.toHaveBeenCalled();
    expect(confirm).not.toHaveBeenCalled();
  });
  it('only sends the approved message to the configured service and uses no default credentials', async () => {
    const url = new URL('/v1/help', contract.servers[0].url);
    expect(url.href).toBe('https://mcp.siteorigin.com/v1/help');
    const { ask, send, confirm } = make({ url: helpServiceUrl(false, {}) });
    await ask();
    expect(confirm).toHaveBeenCalledWith(input, false, signal);
    expect(send).toHaveBeenCalledWith(url, expect.objectContaining({ headers: { 'content-type': 'application/json' } }));
  });
  it('uses offline links on decline and makes no network request after going offline or stopping', async () => {
    const local = make({ confirm: async () => false });
    const declined = await local.ask('wordpress');
    expect(declined.answer).toContain('Nothing was sent');
    expect(declined.sources.length).toBeGreaterThan(0);
    expect(local.send).not.toHaveBeenCalled();
    const offline = make({ offline: () => true });
    await offline.ask();
    expect(offline.confirm).not.toHaveBeenCalled();
    expect(offline.send).not.toHaveBeenCalled();
    const changed = make({ offline: vi.fn().mockReturnValueOnce(false).mockReturnValue(true) });
    await changed.ask();
    expect(changed.confirm).toHaveBeenCalledOnce();
    expect(changed.send).not.toHaveBeenCalled();
    const controller = new AbortController();
    const pending = make({
      confirm: async () => {
        controller.abort();
        return true;
      }
    });
    await expect(pending.ask(input.question, controller.signal)).rejects.toMatchObject({ name: 'AbortError' });
    expect(pending.send).not.toHaveBeenCalled();
    const tooLong = make();
    expect((await tooLong.ask('Q'.repeat(2049))).answer).toContain('shorter');
    expect(tooLong.send).not.toHaveBeenCalled();
  });
  it('accepts a plain response without sources, honors Retry-After across requests and does not retry automatically', async () => {
    const send = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 429, headers: { 'retry-after': '90' } }))
      .mockResolvedValueOnce(Response.json({ response: answer }));
    const { ask, confirm } = make({ send });
    vi.useFakeTimers();
    try {
      expect((await ask()).answer).toContain('request limit');
      vi.advanceTimersByTime(89_000);
      expect((await ask('Another question')).answer).toContain('request limit');
      expect(confirm).toHaveBeenCalledOnce();
      vi.advanceTimersByTime(2_000);
      expect(send).toHaveBeenCalledOnce();
      expect(await ask()).toEqual({ answer, sources: [] });
      expect(send).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });
  it('bounds the wire reply and does not interpret errors, external links or invented actions as Help', async () => {
    for (const response of [
      new Response('failure', { status: 502 }),
      new Response('{}'),
      Response.json({ response: answer, extra: 1, sources: [] }),
      Response.json({ response: answer, sources: ['https://evil.test'] }),
      Response.json({ response: '[Open](javascript:evil)', sources: [] }),
      Response.json({ response: '<tool_call>do_something', sources: [] }),
      Response.json({ response: 'a'.repeat(24577), sources: [] }),
      new Response(Uint8Array.of(255), { headers: { 'Content-Type': 'application/json' } })
    ]) {
      const { ask } = make({ send: async () => response });
      expect((await ask()).answer).toBe(HELP_UNAVAILABLE);
    }
    expect(helpQuestion.safeParse({ ...input, history: [] }).success).toBe(false);
    expect(helpReply.safeParse({ response: answer, sources: [ref, ref, ref, ref] }).success).toBe(false);
  });
});

describe('two-call Help simulator', () => {
  it('selects from every summary, includes every section of the selected articles and reuses their order', async () => {
    const calls: Completion[] = [];
    const articles = HELP.content.locales.find((l) => l.locale === 'en')!.articles;
    const service = createResponder(HELP.content, async (req) => {
      calls.push(req);
      return req.stage === 'route'
        ? { articles: calls.length === 1 ? ['importing.wordpress', 'editing.pages'] : ['editing.pages', 'importing.wordpress'] }
        : { response: answer, sources: [ref] };
    });
    expect(await service(input, signal)).toEqual({ response: answer, sources: [ref] });
    await service({ ...input, question: 'How do I import a page?' }, signal);
    expect(calls.map((c) => c.stage)).toEqual(['route', 'answer', 'route', 'answer']);
    expect(calls[0].prefix).toEqual(calls[2].prefix);
    expect(calls[1].prefix).toEqual(calls[3].prefix);
    for (const c of calls) expect(c.prefix).not.toContain(c.input.question);
    for (const article of articles) {
      expect(calls[0].prefix).toContain(JSON.stringify(article.summary));
      for (const section of article.sections) {
        if (section.anchor) expect(calls[0].prefix).toContain(JSON.stringify(section.heading));
        expect(calls[0].prefix).not.toContain(JSON.stringify({ ref: section.ref }).slice(1, -1));
        expect(calls[0].prefix).not.toContain(JSON.stringify({ text: section.text }).slice(1, -1));
        const present = ['editing.pages', 'importing.wordpress'].includes(article.id);
        expect(calls[1].prefix.includes(JSON.stringify({ ref: section.ref, heading: section.heading, text: section.text }))).toBe(present);
      }
    }
  });
  it('refuses made-up article ids, references from other articles and a second call after cancellation', async () => {
    const complete = vi.fn(async () => ({ articles: ['unknown'] }));
    await expect(createResponder(HELP.content, complete)(input, signal)).rejects.toThrow('Unknown');
    expect(complete).toHaveBeenCalledOnce();
    const service = createResponder(HELP.content, async ({ stage }) =>
      stage === 'route' ? { articles: ['editing.pages'] } : { response: answer, sources: [ref] }
    );
    await expect(service(input, signal)).rejects.toThrow('citation');
    const controller = new AbortController();
    const first = vi.fn(async () => {
      controller.abort();
      return { articles: [] };
    });
    await expect(createResponder(HELP.content, first)(input, controller.signal)).rejects.toMatchObject({ name: 'AbortError' });
    expect(first).toHaveBeenCalledOnce();
  });
  it('uses the pinned DeepSeek model without thinking, stable affinity, and usage counters without user text', async () => {
    const requests: RequestInit[] = [];
    const report = vi.fn();
    const provider = fireworks('test-key', report, async (url, init) => {
      expect(String(url)).toBe('https://api.fireworks.ai/inference/v1/chat/completions');
      requests.push(init!);
      return Response.json({
        choices: [{ finish_reason: 'stop', message: { content: '{"articles":[]}' } }],
        usage: { prompt_tokens: 90, completion_tokens: 5, prompt_tokens_details: { cached_tokens: 70 } }
      });
    });
    for (const question of ['first private request', 'second private request'])
      await provider({ stage: 'route', prefix: 'catalogue', input: { ...input, question }, signal, schema: {} });
    const payload = JSON.parse(String(requests[0].body));
    expect(payload).toMatchObject({
      thinking: { type: 'disabled' },
      model: expect.stringMatching(/deepseek/),
      response_format: { type: 'json_schema' }
    });
    expect(payload.messages[0]).toEqual({ role: 'system', content: 'catalogue' });
    expect(JSON.parse(payload.messages[1].content)).toEqual({ ...input, question: 'first private request' });
    expect(requests[0].headers).toEqual(requests[1].headers);
    expect(report).toHaveBeenCalledWith({
      stage: 'route',
      inputTokens: 90,
      cachedTokens: 70,
      outputTokens: 5,
      milliseconds: expect.any(Number)
    });
    expect(JSON.stringify(report.mock.calls)).not.toContain('private');
  });
  it('accepts direct loopback requests without browser origins with the exact public contract', async () => {
    const respond = vi.fn(async () => ({ response: answer, sources: [ref] }));
    const bridge = await serveHelp(respond);
    const post = (data: unknown, extra: Record<string, string> = {}) =>
      fetch(bridge.url, { method: 'POST', body: JSON.stringify(data), headers: { 'content-type': 'application/json', ...extra } });
    try {
      expect((await post(input, { origin: 'https://example.org' })).status).toBe(403);
      expect((await post({ ...input, project: 'test' })).status).toBe(400);
      expect((await post({ ...input, question: 'x'.repeat(20_000) })).status).toBe(413);
      expect(respond).not.toHaveBeenCalled();
      const { ask } = make({ url: bridge.url, send: fetch });
      expect(await ask()).toEqual({ answer, sources: [{ ref }] });
      expect(respond).toHaveBeenCalledExactlyOnceWith(input, expect.any(AbortSignal));
      for (let i = 0; i < 10; i++) expect((await post(input)).status).toBe(200);
      const burst = await Promise.all([post(input), post(input)]);
      expect(burst.map((r) => r.status).sort()).toEqual([200, 429]);
      expect(burst.find((r) => r.status === 429)?.headers.get('retry-after')).toBe('60');
      expect(respond).toHaveBeenCalledTimes(12);
    } finally {
      await bridge.close();
    }
  });
});
