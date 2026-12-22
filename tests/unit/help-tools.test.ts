import { describe, expect, it, vi } from 'vitest';
import Ajv2020 from 'ajv/dist/2020.js';
import { ASK_HELP, HELP_UNAVAILABLE, createHelpLookup, helpDefinition } from '@agent/help-tools';
import { HELP_SOURCES_MAX, HELP_SOURCE_REF_MAX, helpSource, storedHelpSources } from '@shared/help-docs/ref';

const EXISTING = 'importing.wordpress#existing-project';
const Q = 'How do I import posts?';
const reply = { answer: 'Open Import.', sources: [{ ref: EXISTING }] };
describe('one SiteOrigin Help handoff per author request', () => {
  it('has one empty, closed argument object, without space for a generated query or a page', async () => {
    const tool = helpDefinition();
    expect(tool.name).toBe(ASK_HELP);
    expect(tool.parameters).toEqual({ type: 'object', properties: {}, additionalProperties: false });
    const valid = new Ajv2020().compile(tool.parameters);
    expect(valid({})).toBe(true);
    const help = vi.fn(async () => reply);
    const ask = createHelpLookup(help, Q, 'editor', new AbortController().signal);
    for (const value of [
      null,
      [],
      { query: Q },
      { section: EXISTING },
      { topic: 'sharing' },
      { alongside: true },
      { question: 'from a tool' },
      { page: 'home' },
      'hello',
      3
    ]) {
      expect(valid(value)).toBe(false);
      expect(await ask(JSON.stringify(value))).toMatchObject({ ok: false, content: { error: { code: 'INVALID_ARGUMENT' } } });
    }
    for (const raw of ['', '{', '{a:1}', '{"__proto__":{}}']) expect(await ask(raw)).toMatchObject({ ok: false });
    expect(help).not.toHaveBeenCalled();
  });
  it('only puts the handoff receipt in the model transcript, even for duplicate calls', async () => {
    const help = vi.fn(async () => reply);
    const signal = new AbortController().signal;
    const ask = createHelpLookup(help, Q, 'editor', signal);
    const replies = await Promise.all([ask('{}'), ask('{ }')]);
    expect(help).toHaveBeenCalledExactlyOnceWith(Q, 'editor', signal);
    for (const outcome of replies) expect(outcome).toEqual({ ok: true, content: { handedOff: true }, helpAnswer: reply });
    await ask('{}');
    expect(help).toHaveBeenCalledTimes(1);
    const next = createHelpLookup(help, 'New question', 'welcome', signal);
    await next('{}');
    expect(help).toHaveBeenLastCalledWith('New question', 'welcome', signal);
  });
  it('never repeats a declined or failed service request and keeps error details out of chat', async () => {
    const help = vi.fn(async () => {
      throw Error('private error');
    });
    const ask = createHelpLookup(help, Q, 'editor', new AbortController().signal);
    for (let i = 0; i < 2; i++)
      expect(await ask('{}')).toEqual({ ok: true, content: { handedOff: true }, helpAnswer: { answer: HELP_UNAVAILABLE, sources: [] } });
    expect(help).toHaveBeenCalledTimes(1);
  });
  it('cancels before sending or while waiting without relying on a cooperative transport', async () => {
    const controller = new AbortController();
    const help = vi.fn(() => new Promise<typeof reply>(() => {}));
    const ask = createHelpLookup(help, Q, 'editor', controller.signal);
    const pending = ask('{}');
    await Promise.resolve();
    expect(help).toHaveBeenCalledTimes(1);
    controller.abort();
    for (const r of [await pending, await ask('{}')]) expect(r).toMatchObject({ ok: false, content: { error: { code: 'CANCELLED' } } });
    expect(help).toHaveBeenCalledTimes(1);
    const early = new AbortController();
    const never = createHelpLookup(help, Q, 'editor', early.signal)('{}');
    early.abort();
    expect(await never).toMatchObject({ ok: false });
    expect(help).toHaveBeenCalledTimes(1);
  });
  it('discards a reply that arrives at the instant of cancellation', async () => {
    const c = new AbortController();
    const ask = createHelpLookup(
      async () => {
        c.abort();
        return reply;
      },
      Q,
      'editor',
      c.signal
    );
    expect(await ask('{}')).toMatchObject({ ok: false });
  });
});
describe('stored manual references', () => {
  it('are references, and short enough to keep', () => {
    expect(helpSource(EXISTING)).toEqual({ ref: EXISTING });
    expect(helpSource('a'.repeat(HELP_SOURCE_REF_MAX))).not.toBeNull();
    for (const bad of ['', 'https://example.com', `help:${EXISTING}`, 'a'.repeat(HELP_SOURCE_REF_MAX + 1)])
      expect(helpSource(bad)).toBeNull();
  });

  it('are read back from a stored answer as references alone, each once and no more than an answer cites (#5815)', () => {
    expect(storedHelpSources([{ ref: EXISTING }])).toEqual([{ ref: EXISTING }]);
    // Fresh objects, with nothing else a file put beside the reference.
    const stored = { ref: EXISTING, label: 'Open anything', href: 'https://example.com' };
    const kept = storedHelpSources([stored]);
    expect(kept).toEqual([{ ref: EXISTING }]);
    expect(Object.keys(kept[0])).toEqual(['ref']);
    expect(kept[0]).not.toBe(stored);
    expect(stored).toEqual({ ref: EXISTING, label: 'Open anything', href: 'https://example.com' });
    for (const raw of [undefined, null, 'importing.wordpress', { ref: EXISTING }, 7, [null, 1, 'x', [], [{ ref: EXISTING }]]])
      expect(storedHelpSources(raw)).toEqual([]);
    const forged = ['', 'javascript:alert(1)', `help:${EXISTING}`, 'https://example.com', 'Importing.WordPress', 'a#b#c', 'a'.repeat(201)];
    expect(storedHelpSources(forged.map((ref) => ({ ref })))).toEqual([]);
    expect(storedHelpSources([{ ref: EXISTING }, { ref: EXISTING }, { ref: 'importing.wordpress' }])).toEqual([
      { ref: EXISTING },
      { ref: 'importing.wordpress' }
    ]);
    const many = Array.from({ length: 50 }, (_, i) => ({ ref: `guide.page#part-${i}` }));
    expect(storedHelpSources(many)).toEqual(many.slice(0, HELP_SOURCES_MAX));
    // Only so many entries are looked at: a long list of junk hides nothing after it.
    const junk = Array.from({ length: HELP_SOURCES_MAX * 4 - 1 }, () => ({ ref: 'Not A Ref' }));
    expect(storedHelpSources([...junk, { ref: EXISTING }, { ref: 'importing.wordpress' }])).toEqual([{ ref: EXISTING }]);
  });
});
