import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { trailingEditorContext } from '@agent/editor-message';
import type { DeviceInput, DevicePrompt, InputProgress, LoadedStudent } from '@agent/on-device';
import type { ModelEvent } from '@agent/types';
import { InvalidStudentCall } from '@agent/student-wire';
import type { EditorBackend } from '@shared/editor-models';
import type { ThreadPool } from '../thread-pool';
import type { TokenTask } from '../thread-tasks/editor-tokens';
import type { EditorPlan } from './catalogue';
import type { EditorFiles } from './files';
import { EDITOR_CONTEXT, EDITOR_OUTPUT } from '@shared/editor-models';
import { editorIdleDelay, editorMemory } from './memory';
import { openNative, type NativeReply, type NativeSession, type ToolContext } from './native';
import { QWEN35_EOS, parseQwen35Reply, promptToolMenu, Qwen35WireError, renderQwen35Prompt, renderToolPrefix } from './qwen35-wire';

type Tokens = typeof import('../thread-tasks/editor-tokens').default;
export interface LoadedEditor extends LoadedStudent {
  load(signal: AbortSignal, mode: 'restore' | 'activate'): Promise<void>;
  unload(): Promise<void>;
  close(): Promise<void>;
}

// The pinned tokenizer encodes <think> and </think> as individual special tokens.
// Only the visible suffix ever reaches the decoder, transcript or tool parser.
const OPEN_THOUGHT = 248068;
const CLOSE_THOUGHT = 248069;
const END_THOUGHT = [198, CLOSE_THOUGHT, 271]; // newline, closing tag, two newlines
const THOUGHT_LIMIT = 512;

type Generate = (ids: number[], limit: number) => Promise<NativeReply>;

/** Bound the private prefix without changing the native helper's per-call ceiling.
 * Continue a split answer from its exact tokens. At most one continuation, with no
 * new instructions, and never act on a prefix, even one containing a whole call. */
async function think(prompt: number[], limit: number, windowTokens: number, generate: Generate, retry?: () => Promise<number[]>) {
  // The caller may have capped output before the compact prompt was tokenized.
  // Reserve completion space against both ceilings. A thinking frame needs at
  // least one token, and a forced closing marker only takes up context.
  const available = Math.min(limit, windowTokens - prompt.length - END_THOUGHT.length);
  const first = await generate(prompt, Math.min(THOUGHT_LIMIT, limit, Math.max(1, available - EDITOR_OUTPUT)));
  const ids = first.tokens;
  const close = ids.indexOf(CLOSE_THOUGHT);
  if (ids.includes(OPEN_THOUGHT) || ids.lastIndexOf(CLOSE_THOUGHT) !== close) throw new Qwen35WireError();
  if (close < 0 && first.stop === 'eos') {
    // A tool result can make the model finish inside the private block. Discard
    // it in full. Retry only generation, never replay a tool or extend the turn.
    if (!retry) throw new Qwen35WireError();
    const direct = await retry();
    const spent = ids.length + 1;
    const room = Math.min(limit - spent, EDITOR_OUTPUT, windowTokens - direct.length);
    if (room <= 0) throw new Qwen35WireError();
    const answer = await generate(direct, room);
    if (answer.tokens.includes(OPEN_THOUGHT) || answer.tokens.includes(CLOSE_THOUGHT)) throw new Qwen35WireError();
    return { ...answer, reasoningTokens: ids.length, outputTokens: spent + answer.tokens.length + Number(answer.stop === 'eos') };
  }
  const reasoningTokens = close < 0 ? ids.length : close;
  const visible = close < 0 ? [] : ids.slice(close + 1);
  const part = { tokens: visible, reasoningTokens, outputTokens: ids.length + Number(first.stop === 'eos'), stop: first.stop };
  if (first.stop === 'eos' || (close >= 0 && first.stop === 'repeat')) return part;
  // When the model spends the entire prefix thinking, end the thought at the
  // native closing marker. Reserve space for that marker.
  const next = close < 0 ? [...prompt, ...ids, ...END_THOUGHT] : [...prompt, ...ids];
  const room = Math.min(limit - ids.length, EDITOR_OUTPUT - visible.length, windowTokens - next.length);
  if (room <= 0) return part;
  const tail = await generate(next, room);
  if (tail.tokens.includes(OPEN_THOUGHT) || tail.tokens.includes(CLOSE_THOUGHT)) throw new Qwen35WireError();
  return {
    tokens: [...visible, ...tail.tokens],
    reasoningTokens,
    outputTokens: ids.length + tail.tokens.length + Number(tail.stop === 'eos'),
    stop: tail.stop
  };
}

// A direct page read may already have its result when the first inference
// for a question starts. Only recognize a matching pair after the question.
// When the model itself has a pending call, that call's ID still has to match.
function questionBeforeRead({ localChat, messages }: DeviceInput) {
  if (!localChat?.ask) return;
  const result = messages.at(-1);
  if (result?.role !== 'tool' || result.name !== 'read_page') return;
  const call = messages.at(-2);
  const question = messages.at(-3);
  if (
    question?.role === 'user' &&
    call?.role === 'assistant' &&
    call.tool_calls?.length === 1 &&
    call.tool_calls[0].function.name === result.name &&
    call.tool_calls[0].id === result.tool_call_id
  )
    return question;
}

/** A single helper per active model. Serialize requests and release
 * the weights after a few idle minutes or a shorter tool timeout. */
export class EditorRuntime implements LoadedEditor {
  readonly editorPrompt = 'brief';
  readonly outputTokens = EDITOR_OUTPUT;
  readonly thinkingTokens = THOUGHT_LIMIT;
  readonly windowTokens;
  readonly target;
  readonly sectionEdits;
  readonly sectionInserts;
  readonly pageEvidence;
  private readonly lifetime = new AbortController();
  private readonly encoded = new WeakMap<
    DevicePrompt['messages'],
    Pick<DevicePrompt, 'tools' | 'thinking' | 'nearbyTools'> & { ids: number[] }
  >();
  private session?: NativeSession;
  private cpu = false;
  // One owner for the one native sequence. The opening is a fresh opaque
  // object each time a project opens, even if the chat ID stays the same.
  private pending?: { chat?: DeviceInput['localChat']; tool?: string };
  private timer?: ReturnType<typeof setTimeout>;
  private queue = Promise.resolve();
  constructor(
    private readonly plan: EditorPlan,
    private readonly files: Pick<EditorFiles, 'verify' | 'path'>,
    private readonly pool: ThreadPool,
    private readonly backend: (value: EditorBackend | undefined) => void,
    private readonly unavailable: (error: unknown) => void,
    private readonly open = openNative,
    private readonly idleMs: () => number = () => editorIdleDelay(editorMemory(), plan.buffers)
  ) {
    this.target = plan.target;
    this.windowTokens = plan.windowTokens;
    this.sectionEdits = plan.sectionEdits;
    this.sectionInserts = plan.sectionInserts;
    this.pageEvidence = plan.pageEvidence;
  }
  private serialize<T>(task: () => Promise<T>): Promise<T> {
    const next = this.queue.then(task);
    this.queue = next.then(
      () => {},
      () => {}
    );
    return next;
  }
  private run<T>(signal: AbortSignal, task: (signal: AbortSignal) => Promise<T>): Promise<T> {
    const stop = AbortSignal.any([signal, this.lifetime.signal]);
    return this.serialize(async () => {
      stop.throwIfAborted();
      clearTimeout(this.timer);
      try {
        return await task(stop);
      } finally {
        if (this.session?.ended) await this.release();
        if (this.session && !this.lifetime.signal.aborted) {
          const idle = this.idleMs();
          this.timer = setTimeout(() => void this.unload(), this.pending?.tool ? Math.min(idle, 15_000) : idle);
          this.timer.unref?.();
        }
      }
    });
  }
  /** Queue the entire shutdown. A chat arriving as the timer fires must wait
   * for the old process to exit before it can open a replacement. */
  unload() {
    return this.serialize(async () => {
      clearTimeout(this.timer);
      this.pool.trim();
      await this.release();
    });
  }
  private async release() {
    this.pending = undefined;
    const current = this.session;
    this.session = undefined;
    if (current) {
      await current.close();
      this.backend(undefined);
    }
  }
  async close() {
    this.lifetime.abort();
    clearTimeout(this.timer);
    this.pool.stop();
    await this.queue;
    await this.release();
  }
  private async ready(signal: AbortSignal) {
    if (this.session && !this.session.ended) return this.session;
    await this.release();
    const dir = await this.files.verify(this.plan, signal);
    try {
      this.session = await this.open(dir, this.plan, this.cpu, signal);
    } catch (e) {
      if (signal.aborted || this.plan.platform !== 'win32-x64' || this.cpu) throw e;
      this.cpu = true;
      this.session = await this.open(dir, this.plan, true, signal);
    }
    this.backend(this.session.backend);
    return this.session;
  }
  private async restart(signal: AbortSignal) {
    try {
      return await this.ready(signal);
    } catch (error) {
      if (!signal.aborted) this.unavailable(error);
      throw error;
    }
  }
  private tokens(signal: AbortSignal, op: { encode: string } | { decode: number[] }) {
    return this.pool.run<Tokens>('editor-tokens', {
      signal,
      bytes: 128 * 1024 * 1024,
      prepare: () => ({ value: { file: join(this.files.path(this.plan), 'tokenizer.json'), ...op } satisfies TokenTask })
    });
  }
  async load(signal: AbortSignal, mode: 'restore' | 'activate' = 'activate') {
    await this.run(signal, async (stop) => {
      // Check saved files on launch, but don't run the helper or keep the
      // weights resident until an editor request actually needs them.
      if (mode === 'restore') {
        await this.files.verify(this.plan, stop);
        return;
      }
      await this.ready(stop);
      const test = await this.tokens(stop, { encode: '<|im_end|>' });
      if (typeof test === 'string' || test.length !== 1 || test[0] !== QWEN35_EOS) throw new Error('The editor tokenizer could not start.');
    });
  }
  private async encode(prompt: DevicePrompt, signal: AbortSignal) {
    const raw = renderQwen35Prompt(prompt);
    // Even the longest vocabulary pieces cannot fit an unbounded attachment.
    if (raw.length > 4 * 1024 * 1024) throw new Error('This request is too long for the on-device model. Try a shorter selection.');
    const ids = await this.tokens(signal, { encode: raw });
    if (typeof ids === 'string') throw new Error('The editor tokenizer could not read this request.');
    return ids;
  }
  async countInputTokens(prompt: DevicePrompt, signal: AbortSignal) {
    const ids = await this.encode(prompt, signal);
    const { tools, thinking, nearbyTools } = prompt;
    this.encoded.set(prompt.messages, { tools, thinking, nearbyTools, ids });
    return ids.length;
  }
  private async checkpoint(input: DeviceInput, prompt: number[], context: ToolContext, signal: AbortSignal) {
    // Prefer the completed conversation before the current question and
    // changing editor context. Native still checks every token it skips.
    const read = questionBeforeRead(input);
    const question = read ?? input.messages.at(-1);
    const history =
      question?.role === 'user' && (input.localChat?.ask || context === 'continue' || input.messages.length > 2 || !input.tools.length);
    let end = history ? prompt.lastIndexOf(QWEN35_EOS) : -1;
    // Skip the page result and its call to reach the user's end marker.
    if (read) {
      for (let i = 0; i < 2 && end > 0; i++) end = prompt.lastIndexOf(QWEN35_EOS, end - 1);
    }
    // With a nearby menu the checkpoint precedes both blocks. For a
    // pasted question the first block is the text plus editor details.
    const { current, position, tail } = promptToolMenu(input);
    if (end > 0 && current.length) end = prompt.lastIndexOf(QWEN35_EOS, end - 1);
    let checkpoint = end > 0 ? prompt.lastIndexOf(QWEN35_EOS, end - 1) + 1 : 0;
    // A first edit has no completed chat history. Its long system block
    // still survives a change of tools when the menu has its own message.
    if (!checkpoint && current.length && input.messages[0]?.role === 'system') checkpoint = prompt.indexOf(QWEN35_EOS) + 1;
    // A long pasted question is already in replay order. Count only
    // its volatile suffix. A token at the join can merge, so stop just
    // short and let the helper check the actual prefix on the next call.
    const suffix = input.localChat?.ask && question?.role === 'user' ? trailingEditorContext(question.content) : undefined;
    if (suffix && end > 0) {
      const ids = await this.tokens(signal, { encode: suffix });
      if (Array.isArray(ids)) checkpoint = Math.max(checkpoint, end - ids.length - 1);
    }
    if (tail) {
      const systemEnd = prompt.indexOf(QWEN35_EOS);
      if (systemEnd > 0 && checkpoint <= systemEnd + 1) {
        const ids = await this.tokens(signal, { encode: tail });
        if (Array.isArray(ids) && ids.length + 1 < systemEnd) checkpoint = systemEnd - ids.length - 1;
      }
    } else if (!position && checkpoint < 1024 && prompt.length >= 1024 && prompt.length <= EDITOR_CONTEXT && input.tools.length) {
      // For short edits, wireOrder keeps existing tools ahead of newly
      // opened ones, with the shrinking request_tools menu at the end.
      const menu = input.tools.at(-1)?.function.name === 'request_tools' ? input.tools.slice(0, -1) : input.tools;
      const ids = await this.tokens(signal, { encode: renderToolPrefix(menu) });
      if (Array.isArray(ids) && ids.length < prompt.length) checkpoint = ids.length;
    }
    return checkpoint;
  }
  private async infer(
    prompt: number[],
    limit: number,
    signal: AbortSignal,
    input: DeviceInput,
    context?: ToolContext,
    report?: InputProgress
  ) {
    signal.throwIfAborted();
    const engine = await this.restart(signal);
    const generate = async (session: NativeSession) => {
      const send = (...options: [ToolContext?, number?]) =>
        report
          ? session.generate(prompt, limit, signal, options[0], options[1], report)
          : session.generate(prompt, limit, signal, ...options);
      if (!session.supportsToolContext || !context) return send();
      if (session.supportsChatContext && input.localChat) return send(context, await this.checkpoint(input, prompt, context, signal));
      return input.tools.length ? send(context) : send();
    };
    let frame;
    try {
      frame = await generate(engine);
    } catch (error) {
      // A Vulkan driver can accept the weights but fail on the first dispatch.
      // No tokens have been emitted or applied. Retry only inference once.
      if (signal.aborted || engine.backend !== 'vulkan' || this.cpu) throw error;
      this.cpu = true;
      await this.release();
      frame = await generate(await this.restart(signal));
    }
    signal.throwIfAborted();
    return frame;
  }
  private async request(input: DeviceInput, signal: AbortSignal, report?: InputProgress) {
    const pending = this.pending;
    this.pending = undefined;
    const cached = this.encoded.get(input.messages);
    this.encoded.delete(input.messages);
    const prompt =
      cached && cached.thinking === input.thinking && cached.nearbyTools === input.nearbyTools && cached.tools === input.tools
        ? cached.ids
        : await this.encode(input, signal);
    const limit = Math.min(input.maxOutputTokens, this.windowTokens - prompt.length);
    const last = input.messages.at(-1);
    const chat = input.localChat;
    const sameChat = pending?.chat?.opening === chat?.opening && pending?.chat?.id === chat?.id;
    const follow =
      pending &&
      sameChat &&
      (pending.tool
        ? last?.role === 'tool' && last.tool_call_id === pending.tool
        : chat && (last?.role === 'user' || questionBeforeRead(input)));
    const context = !input.thinking && !input.image && (input.tools.length || chat) ? (follow ? 'continue' : 'start') : undefined;
    const generate: Generate = (ids, count) => this.infer(ids, count, signal, input, context, report);
    const retry = last?.role === 'tool' ? () => this.encode({ ...input, thinking: undefined }, signal) : undefined;
    const thought = input.thinking ? await think(prompt, limit, this.windowTokens, generate, retry) : undefined;
    const frame: NativeReply = thought ?? (await generate(prompt, Math.min(limit, EDITOR_OUTPUT)));
    const raw = frame.stop === 'eos' ? await this.tokens(signal, { decode: frame.tokens }) : '';
    if (typeof raw !== 'string') throw new InvalidStudentCall('');
    const reply = parseQwen35Reply(input.thinking ? raw.replace(/^\n+/u, '') : raw, input.tools, frame.stop === 'eos');
    const toolCalls = reply.calls.map((c) => ({ id: randomUUID(), name: c.name, arguments: JSON.stringify(c.arguments) }));
    if (context && frame.stop === 'eos' && this.session?.supportsToolContext) {
      const tool = toolCalls.at(-1)?.id;
      if (tool || (chat && this.session.supportsChatContext && reply.text)) this.pending = { chat, tool };
    }
    const usage = thought
      ? { inputTokens: prompt.length, outputTokens: thought.outputTokens, reasoningTokens: thought.reasoningTokens }
      : {
          inputTokens: prompt.length,
          outputTokens: frame.tokens.length + (frame.stop === 'eos' ? 1 : 0),
          ...(frame.cachedTokens ? { cachedInputTokens: frame.cachedTokens } : {})
        };
    return { type: 'done' as const, stopReason: reply.stopReason, text: reply.text, toolCalls, usage };
  }
  async *generate(input: DeviceInput, signal: AbortSignal, report?: InputProgress): AsyncIterable<ModelEvent> {
    let done;
    try {
      done = await this.run(signal, (stop) => this.request(input, stop, report));
    } catch (e) {
      if (e instanceof Qwen35WireError) throw new InvalidStudentCall('');
      throw e;
    }
    if (signal.aborted || this.lifetime.signal.aborted) return;
    if (done.text) yield { type: 'text', delta: done.text };
    for (const call of done.toolCalls) yield { type: 'tool_call', call };
    yield done;
  }
}
