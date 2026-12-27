/**
 * A local MCP server's connection to its client over stdio, whatever it serves: one JSON-RPC 2.0 message per line, each
 * request answered once, an id in use never answered twice, and an end that lets the work running finish. `siteorigin
 * mcp` serves a project folder with it (mcp.ts), and the open app with `--studio` (studio-bridge.ts).
 */

/**
 * The MCP revisions this server speaks, newest first: a client asking for another is offered the newest. Not 2025-03-26,
 * the one revision whose receivers must take JSON-RPC batches.
 */
export const MCP_VERSIONS = ['2025-11-25', '2025-06-18', '2024-11-05'] as const;

/** The largest message accepted, in characters: a batch of operations for a long page fits many times over. */
export const MAX_MESSAGE = 16 * 1024 * 1024;

/**
 * How long answers still being written may hold up the end, once the call running has finished: a client that keeps its
 * output open without reading it never takes them.
 */
export const DRAIN_MS = 5000;

// JSON-RPC error codes, and MCP's for a resource that is not there.
export const PARSE_ERROR = -32700;
export const INVALID_REQUEST = -32600;
export const METHOD_NOT_FOUND = -32601;
export const INVALID_PARAMS = -32602;
export const INTERNAL_ERROR = -32603;
export const RESOURCE_NOT_FOUND = -32002;

/** A display name from the client, never an identity. Keep the same short, single line in the log, Settings, questions and History. */
export function clientName(title: string): string {
  return (
    Array.from(title.replace(/[\s\p{Cc}\p{Bidi_Control}]+/gu, ' ').trim())
      .slice(0, 100)
      .join('') || 'Agent'
  );
}

/**
 * Split a stream into lines, holding at most `max` characters of any one: a longer line is dropped through its
 * newline, unread, and reported once. Ends (once) when the stream ends, closes or fails.
 */
export function readLines(
  input: NodeJS.ReadableStream,
  max: number,
  on: { line(line: string): void; oversized(): void; end(reason: 'end' | 'error'): void }
): void {
  let buffer = '';
  let dropping = false;
  let ended = false;
  const finish = (reason: 'end' | 'error') => {
    if (ended) return;
    ended = true;
    on.end(reason);
  };
  const emit = (line: string) => on.line(line.endsWith('\r') ? line.slice(0, -1) : line);
  input.setEncoding('utf8');
  input.on('data', (chunk: string) => {
    let start = 0;
    for (;;) {
      const nl = chunk.indexOf('\n', start);
      const piece = chunk.slice(start, nl === -1 ? undefined : nl);
      if (dropping) {
        if (nl !== -1) dropping = false;
      } else if (buffer.length + piece.length > max) {
        buffer = '';
        dropping = nl === -1;
        on.oversized();
      } else if (nl === -1) buffer += piece;
      else {
        emit(buffer + piece);
        buffer = '';
      }
      if (nl === -1) break;
      start = nl + 1;
    }
  });
  input.on('end', () => {
    if (buffer && !dropping) emit(buffer);
    buffer = '';
    finish('end');
  });
  input.on('close', () => finish('end'));
  input.on('error', () => finish('error'));
}

export interface ConnectionOptions {
  /** Write one message line to the client; settles once it has been handed on (or could not be). */
  write: (line: string) => Promise<void>;
  /** A lifecycle message, for standard error. */
  log?: (message: string) => void;
  version?: string;
  /** DRAIN_MS, unless a test shortens it. */
  drainMs?: number;
}

/** What a server says of itself as a client connects. */
export interface ServerAbout {
  name: string;
  title: string;
  /** What it is connected to, for the log. */
  to: string;
  instructions: string;
  resources?: true;
}

export type Id = string | number;
export type Message = { jsonrpc: '2.0'; id?: Id; result?: unknown; error?: { code: number; message: string; data?: unknown } };

export const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
/** A string, or an integer JSON.parse keeps exactly (a larger one could stand for two ids). */
const isId = (v: unknown): v is Id => typeof v === 'string' || (typeof v === 'number' && Number.isSafeInteger(v));
export const idKey = (id: Id) => `${typeof id}:${id}`;
export const ok = (id: Id, result: unknown): Message => ({ jsonrpc: '2.0', id, result });
/** An error answer; one to a message whose id could not be read carries none. */
export const fail = (id: Id | null, code: number, message: string, data?: unknown): Message => ({
  jsonrpc: '2.0',
  ...(id === null ? {} : { id }),
  error: { code, message, ...(data === undefined ? {} : { data }) }
});
export const messageOf = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** An answer to send, and the request id it holds while it is worked out and written. */
interface Answer {
  message: Message | null;
  key?: string;
}

/** A call waiting its turn, or running: cancelled, it is not started, or its answer is not sent. */
export interface Call {
  cancelled: boolean;
  /** Called off by its client: told at once, for a call that can stop part way. */
  stop?(): void;
}

export abstract class McpConnection<O extends ConnectionOptions = ConnectionOptions> {
  protected readonly opts: O;
  protected abstract readonly about: ServerAbout;
  /** The client's own name, once it has said it. */
  protected client = '';
  private initialized = false;
  /** Some transports can now identify the client to the app, before its first tool call. */
  protected onInitialize?(): void;
  protected ending: Promise<void> | null = null;
  /** The call running now, if any: what the end waits for. */
  protected running: Promise<unknown> | null = null;
  private readonly inFlight = new Set<Promise<void>>();
  /** Calls not yet answered, by request id. */
  protected readonly calls = new Map<string, Call>();
  /** Request ids whose answers are still being worked out or written: one reused meanwhile would be ambiguous. */
  private readonly live = new Set<string>();

  constructor(opts: O) {
    this.opts = opts;
  }

  /** Answer a request other than `ping` and `initialize`. Null: it was cancelled, and gets no answer. */
  protected abstract answer(id: Id, method: string, params: Record<string, unknown>): Promise<Message | null> | Message;

  protected log(message: string) {
    this.opts.log?.(`siteorigin mcp: ${message}`);
  }

  /** Take one line from the client. */
  handle(line: string): void {
    if (this.ending || !line.trim()) return;
    this.track(this.receive(line));
  }

  /** A line longer than MAX_MESSAGE arrived and was dropped unread (readLines). */
  oversized(): void {
    if (this.ending) return;
    this.track(
      Promise.resolve({ message: fail(null, INVALID_REQUEST, `A message may be at most ${MAX_MESSAGE} characters; that one was dropped.`) })
    );
  }

  private track(answer: Promise<Answer>) {
    const work = answer.then(
      async ({ message, key }) => {
        try {
          if (message) await this.opts.write(JSON.stringify(message));
        } catch (e) {
          this.log(`an answer could not be written: ${messageOf(e)}`);
        } finally {
          // The id is free again only once its answer has been written.
          if (key) this.live.delete(key);
        }
      },
      (e: unknown) => this.log(`a message could not be answered: ${messageOf(e)}`)
    );
    this.inFlight.add(work);
    void work.finally(() => this.inFlight.delete(work));
  }

  private async receive(line: string): Promise<Answer> {
    const answer = (message: Message | null): Answer => ({ message });
    let msg: unknown;
    try {
      msg = JSON.parse(line);
    } catch {
      return answer(fail(null, PARSE_ERROR, 'The line is not JSON.'));
    }
    if (Array.isArray(msg)) return answer(fail(null, INVALID_REQUEST, 'Batches are not supported: send one message per line.'));
    if (!isRecord(msg)) return answer(fail(null, INVALID_REQUEST, 'A message is a JSON-RPC 2.0 object ("jsonrpc": "2.0").'));
    // An id still in use is dropped before anything could be answered under it: every answer would carry the same id as
    // the first request's.
    if (isId(msg.id) && this.live.has(idKey(msg.id))) {
      this.log(`request id ${JSON.stringify(msg.id)} is still in use; the message reusing it was dropped`);
      return answer(null);
    }
    const readable = isId(msg.id) ? msg.id : null;
    if (msg.jsonrpc !== '2.0') return answer(fail(readable, INVALID_REQUEST, 'A message is a JSON-RPC 2.0 object ("jsonrpc": "2.0").'));
    if (typeof msg.method !== 'string') {
      // An answer to a request: this server sends none, so there is nothing to match it to.
      if ('result' in msg || 'error' in msg) return answer(null);
      return answer(fail(readable, INVALID_REQUEST, 'A request or notification has a "method".'));
    }
    if (!('id' in msg)) {
      this.notification(msg.method, msg.params);
      return answer(null);
    }
    if (!isId(msg.id)) return answer(fail(null, INVALID_REQUEST, 'A request\'s "id" is a string or an integer.'));
    const key = idKey(msg.id);
    this.live.add(key);
    if (msg.params !== undefined && !isRecord(msg.params)) return { message: fail(msg.id, INVALID_PARAMS, '"params" is an object.'), key };
    return { message: await this.request(msg.id, msg.method, msg.params ?? {}), key };
  }

  private notification(method: string, params: unknown) {
    if (method !== 'notifications/cancelled') return;
    const id = isRecord(params) ? params.requestId : undefined;
    const call = isId(id) ? this.calls.get(idKey(id)) : undefined;
    if (!call) return;
    // Waiting, it is never started. Running, it runs on to its end (a write is written whole or put back), and the
    // client gets no answer to it.
    call.cancelled = true;
    call.stop?.();
    this.log(`request ${JSON.stringify(id)} was canceled by the client; it is not answered`);
  }

  private async request(id: Id, method: string, params: Record<string, unknown>): Promise<Message | null> {
    if (method === 'ping') return ok(id, {});
    if (method === 'initialize') return this.initialize(id, params);
    if (!this.initialized) return fail(id, INVALID_REQUEST, 'Send "initialize" first.');
    return this.answer(id, method, params);
  }

  private initialize(id: Id, params: Record<string, unknown>): Message {
    if (this.initialized) return fail(id, INVALID_REQUEST, 'This connection is already initialized.');
    const asked = params.protocolVersion;
    if (typeof asked !== 'string' || !asked)
      return fail(id, INVALID_PARAMS, '"protocolVersion" is the MCP revision the client speaks, such as "2025-11-25".');
    if (!isRecord(params.capabilities)) return fail(id, INVALID_PARAMS, '"capabilities" is an object: what the client supports.');
    const info = params.clientInfo;
    if (!isRecord(info) || typeof info.name !== 'string' || !info.name || typeof info.version !== 'string')
      return fail(id, INVALID_PARAMS, '"clientInfo" is { "name", "version" }: the client\'s own.');
    this.initialized = true;
    const title = typeof info.title === 'string' && info.title.trim() ? info.title : info.name;
    this.client = clientName(title);
    this.onInitialize?.();
    const version = (MCP_VERSIONS as readonly string[]).includes(asked) ? asked : MCP_VERSIONS[0];
    this.log(`${this.client} connected (MCP ${version}) to ${this.about.to}`);
    return ok(id, {
      protocolVersion: version,
      capabilities: { tools: { listChanged: false }, ...(this.about.resources ? { resources: { listChanged: false } } : {}) },
      serverInfo: { name: this.about.name, title: this.about.title, version: this.opts.version ?? '0.0.0' },
      instructions: this.about.instructions
    });
  }

  /**
   * End: take nothing more, start nothing that is waiting, and let the project call running finish (a write is written
   * whole or put back, its lock let go), then let the answers being written go out for a moment. Every call gets the
   * same promise.
   */
  end(reason: string): Promise<void> {
    this.ending ??= (async () => {
      this.log(`${reason}${this.running ? '; finishing the call that is running' : ''}`);
      // However long it takes: a write is never cut short.
      await this.running?.catch(() => undefined);
      let timer: ReturnType<typeof setTimeout> | undefined;
      await Promise.race([
        Promise.allSettled([...this.inFlight]),
        new Promise((r) => (timer = setTimeout(r, this.opts.drainMs ?? DRAIN_MS)))
      ]);
      clearTimeout(timer);
    })();
    return this.ending;
  }
}

export interface McpIo {
  stdin: NodeJS.ReadableStream;
  stdout: NodeJS.WritableStream;
  stderr: NodeJS.WritableStream;
  /** Where SIGINT, SIGTERM and SIGHUP arrive: the process. */
  signals: Pick<NodeJS.EventEmitter, 'on' | 'off'>;
}

const SIGNAL_EXIT: Record<string, number> = { SIGHUP: 129, SIGINT: 130, SIGTERM: 143 };

/** Serve the client on `io` until it goes or a signal comes; settles with the exit code. */
export function serve(io: McpIo, serverOf: (opts: Pick<ConnectionOptions, 'write' | 'log'>) => McpConnection): Promise<number> {
  let gone = false;
  // A client that stopped reading standard error does not end the session: lifecycle messages are dropped from then on.
  let quiet = false;
  io.stderr.on('error', () => (quiet = true));
  const server = serverOf({
    write: (line) =>
      new Promise<void>((done) => {
        if (gone) return done();
        try {
          io.stdout.write(`${line}\n`, () => done());
        } catch {
          done();
        }
      }),
    log: (message) => {
      if (!quiet) io.stderr.write(`${message}\n`);
    }
  });

  return new Promise<number>((settled) => {
    let code = 0;
    let finishing = false;
    const settle = () => {
      for (const [signal, handler] of handlers) io.signals.off(signal, handler);
      settled(code);
    };
    const finish = (reason: string, exit = 0) => {
      if (finishing) return;
      finishing = true;
      code = exit;
      void server.end(reason).then(() => {
        if (gone) return settle();
        // Settled once standard output has taken the last answer, and soon regardless.
        const timer = setTimeout(settle, 2000);
        io.stdout.write('', () => {
          clearTimeout(timer);
          settle();
        });
      });
    };
    // Held until the end: a signal while the call running finishes does not cut it short either, and is said in the
    // exit code.
    const handlers = Object.keys(SIGNAL_EXIT).map(
      (signal) =>
        [
          signal,
          () => {
            if (finishing) code = SIGNAL_EXIT[signal];
            finish(`got ${signal}`, SIGNAL_EXIT[signal]);
          }
        ] as const
    );
    for (const [signal, handler] of handlers) io.signals.on(signal, handler);
    io.stdout.on('error', () => {
      gone = true;
      finish('the client stopped reading');
    });
    readLines(io.stdin, MAX_MESSAGE, {
      line: (line) => server.handle(line),
      oversized: () => server.oversized(),
      end: (reason) => finish(reason === 'error' ? "the client's input failed" : 'the client closed its input', reason === 'error' ? 1 : 0)
    });
  });
}
