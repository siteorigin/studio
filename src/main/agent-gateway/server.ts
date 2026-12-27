/**
 * The app's end of the agent gateway: a local socket (in a folder only this user can open; on Windows, a pipe with an
 * unguessable name) that answers nobody without the token in a file only this user can read, and one Gateway to each connected agent. An
 * agent whose bridge drops and comes back within a while finds its proposals and finished calls as they were.
 */
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { promises as fs } from 'node:fs';
import { createServer, type Server, type Socket } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AgentConnection } from '@shared/api';
import { clientName, isRecord, messageOf, readLines } from '../project-cli/mcp-connection';
import type { Gateway, Reply } from './gateway';
import { CALL, CANCEL, GATEWAY_FILE, GATEWAY_PROTOCOL, HELLO, MAX_LINE, type GatewayFile } from './protocol';
import type { Studio } from './studio';

/** How long a dropped agent's proposals are kept for it to come back to. */
const KEPT_MS = 10 * 60_000;
/** Connected at once, and calls at work for each: more is a client that has gone wrong. */
const MAX_AGENTS = 16;
const MAX_CALLS = 32;
const HELLO_MS = 5000;

interface Session {
  /** Open the tools only for an actual call. A failed load can be retried. */
  gateway?: Promise<Gateway>;
  id: string;
  client: string;
  since: number;
  socket: Socket | null;
  /** Calls off all it has under way, a job its caller no longer waits for included. */
  ended: AbortController;
  forget?: NodeJS.Timeout;
}

export interface GatewayServerOptions {
  studio: Studio;
  /** The app's data folder, where the bridge looks. */
  userData: string;
  /** An agent connected or went. */
  changed?: () => void;
  log?: (message: string) => void;
}

export class GatewayServer {
  private readonly opts: GatewayServerOptions;
  private server: Server | null = null;
  private folder: string | null = null;
  private token = '';
  private readonly sessions = new Map<string, Session>();
  /** Oldest drop first. Only disconnected clients are eligible for early retirement. */
  private readonly droppedSessions = new Set<Session>();
  private readonly sockets = new Set<Socket>();
  /** Turning on and off, one after the other. Quit waits for a pending change even before listen() finishes. */
  private turn: Promise<void> | null = null;
  private accepting = false;
  private generation = 0;

  constructor(opts: GatewayServerOptions) {
    this.opts = opts;
  }

  private enqueue(task: () => Promise<void>): Promise<void> {
    const next: Promise<void> = (this.turn ?? Promise.resolve()).then(task).finally(() => {
      if (this.turn === settled) this.turn = null;
    });
    const settled = next.catch(() => undefined);
    this.turn = settled;
    return next;
  }

  /** Every agent's calls called off and its connection ended, at once: nothing here waits for the disk. */
  private cutOff(): void {
    this.accepting = false;
    for (const s of this.sessions.values()) {
      clearTimeout(s.forget);
      s.socket = null;
      s.ended.abort();
    }
    const hadAgents = this.sessions.size > 0;
    this.sessions.clear();
    this.droppedSessions.clear();
    for (const socket of this.sockets) socket.destroy();
    if (hadAgents) this.opts.changed?.();
  }

  /** Start or stop taking agents, and say so in the file the bridge reads. */
  allow(on: boolean): Promise<void> {
    if (!on) this.cutOff();
    const generation = ++this.generation;
    return this.enqueue(async () => {
      if (!on) {
        await this.stop();
        return this.write({ protocol: GATEWAY_PROTOCOL, allowed: false, socket: null, token: null });
      }
      try {
        if (!this.server) await this.start();
        // An opt-out while the socket was being made already ended all sessions.
        if (this.generation === generation) this.accepting = true;
        await this.write({ protocol: GATEWAY_PROTOCOL, allowed: true, socket: this.address(), token: this.token });
      } catch (error) {
        this.cutOff();
        await this.stop();
        throw error;
      }
    });
  }

  /** The app is quitting: the file goes on saying whether connecting is allowed. */
  close(): Promise<void> {
    this.generation++;
    this.cutOff();
    return this.enqueue(async () => {
      const allowed = !!this.server;
      await this.stop();
      if (allowed) await this.write({ protocol: GATEWAY_PROTOCOL, allowed, socket: null, token: null });
    });
  }

  get open(): boolean {
    return !!this.server || !!this.turn;
  }

  connections(): AgentConnection[] {
    return [...this.sessions.values()].filter((s) => s.socket).map(({ client, since }) => ({ client, since }));
  }

  private address(): string {
    return process.platform === 'win32' ? `\\\\.\\pipe\\siteorigin-studio-${this.folder}` : join(this.folder!, 's');
  }

  private async start(): Promise<void> {
    this.token = randomBytes(32).toString('hex');
    // A folder of its own in the system's temporary one, open to this user alone: the data folder's path can be too
    // long for a socket's.
    this.folder = process.platform === 'win32' ? randomBytes(16).toString('hex') : await fs.mkdtemp(join(tmpdir(), 'sos-'));
    const server = createServer((socket) => this.connected(socket));
    await new Promise<void>((done, failed) => {
      server.once('error', failed);
      server.listen(this.address(), () => {
        server.off('error', failed);
        done();
      });
    });
    server.on('error', (e) => this.opts.log?.(`the socket failed: ${e.message}`));
    this.server = server;
  }

  private async stop(): Promise<void> {
    const server = this.server;
    this.server = null;
    this.token = '';
    if (server) await new Promise<void>((done) => server.close(() => done()));
    if (this.folder && process.platform !== 'win32') await fs.rm(this.folder, { recursive: true, force: true });
    this.folder = null;
    this.opts.changed?.();
  }

  private async write(file: GatewayFile): Promise<void> {
    const path = join(this.opts.userData, GATEWAY_FILE);
    const next = `${path}.${process.pid}.tmp`;
    await fs.mkdir(this.opts.userData, { recursive: true });
    await fs.rm(next, { force: true });
    try {
      await fs.writeFile(next, `${JSON.stringify(file)}\n`, { mode: 0o600, flag: 'wx' });
      await fs.rename(next, path);
    } catch (error) {
      await fs.rm(next, { force: true });
      throw error;
    }
  }

  private connected(socket: Socket): void {
    if (!this.accepting) {
      socket.destroy();
      return;
    }
    this.sockets.add(socket);
    let session: Session | null = null;
    const calls = new Map<number, AbortController>();
    const send = (message: unknown) => {
      if (!socket.destroyed) socket.write(`${JSON.stringify(message)}\n`);
    };
    const rejectCall = (id: number, message: string) => send({ id, reply: { body: { status: 'refused', message }, isError: true } });
    const refuse = (message: string) => {
      if (!socket.destroyed) socket.end(`${JSON.stringify({ refused: message })}\n`);
    };
    const late = setTimeout(() => refuse('No greeting came.'), HELLO_MS);
    socket.on('error', () => undefined);
    socket.on('close', () => {
      clearTimeout(late);
      this.sockets.delete(socket);
      for (const c of calls.values()) c.abort();
      if (session?.socket === socket) this.dropped(session);
    });
    readLines(socket, MAX_LINE, {
      oversized: () => socket.destroy(),
      end: () => undefined,
      line: (line) => {
        if (!this.accepting || socket.destroyed || socket.writableEnded) return;
        let message: unknown;
        try {
          message = JSON.parse(line);
        } catch {
          if (session) return send({ refused: 'The call must be a JSON object on one line.' });
          return socket.destroy();
        }
        if (!session) {
          clearTimeout(late);
          const hello = HELLO.safeParse(message);
          if (!hello.success)
            return refuse(
              'This is another release’s connection. Use the command Studio shows in Settings, General, and restart the agent.'
            );
          if (!this.known(hello.data.token)) return refuse('The token is not this app’s.');
          const resumed = this.sessions.has(hello.data.session);
          session = this.admit(hello.data.session, hello.data.client, socket);
          return session ? send({ welcome: this.opts.studio.version, resumed }) : refuse('Too many agents are connected.');
        }
        const cancel = CANCEL.safeParse(message);
        if (cancel.success) return calls.get(cancel.data.cancel)?.abort();
        // An unnumbered diagnostic cannot be mistaken for the result of the original request.
        const id = isRecord(message) ? message.id : undefined;
        if (typeof id !== 'number' || !Number.isSafeInteger(id)) return send({ refused: 'A call needs an integer ID.' });
        if (calls.has(id)) return send({ refused: 'That call ID is already in use. Wait for its answer.' });
        const call = CALL.safeParse(message);
        if (!call.success) return rejectCall(id, 'A call needs an id, a tool name and its args.');
        const { tool, args } = call.data;
        if (calls.size >= MAX_CALLS) return rejectCall(id, 'Too many calls are at work. Wait for their answers.');
        const stop = new AbortController();
        calls.set(id, stop);
        // Revoking access must reach even a queued call synchronously.
        // Its refusal can settle before socket.close calls off the rest.
        const signal = AbortSignal.any([stop.signal, session.ended.signal]);
        void this.gateway(session)
          .then((gateway) => gateway.call(tool, args, signal))
          .catch((e: unknown): Reply => ({ body: { status: 'failed', message: messageOf(e) }, isError: true }))
          .then((reply) => {
            calls.delete(id);
            send({ id, reply });
          });
      }
    });
  }

  private gateway(session: Session): Promise<Gateway> {
    session.gateway ??= import('./gateway')
      .then((m) => new m.Gateway(this.opts.studio, { ended: session.ended.signal, client: session.client }))
      .catch((error: unknown) => {
        delete session.gateway;
        throw error;
      });
    return session.gateway;
  }

  private known(token: string): boolean {
    const [a, b] = [Buffer.from(token), Buffer.from(this.token)];
    return !!this.token && a.length === b.length && timingSafeEqual(a, b);
  }

  private admit(id: string, client: string, socket: Socket): Session | null {
    const back = this.sessions.get(id);
    if (!back?.socket && this.sessions.size - this.droppedSessions.size >= MAX_AGENTS) return null;
    if (back) {
      clearTimeout(back.forget);
      this.droppedSessions.delete(back);
      const old = back.socket;
      back.socket = socket;
      old?.destroy();
      this.opts.changed?.();
      return back;
    }
    client = clientName(client);
    const ended = new AbortController();
    const session: Session = {
      id,
      ended,
      client,
      since: Date.now(),
      socket
    };
    this.sessions.set(id, session);
    this.opts.log?.(`${client} connected`);
    this.opts.changed?.();
    return session;
  }

  private forget(session: Session): void {
    if (!this.droppedSessions.delete(session)) return;
    clearTimeout(session.forget);
    this.sessions.delete(session.id);
    session.ended.abort();
  }

  private dropped(session: Session): void {
    session.socket = null;
    this.droppedSessions.add(session);
    if (this.droppedSessions.size > MAX_AGENTS) this.forget(this.droppedSessions.values().next().value!);
    session.forget = setTimeout(() => this.forget(session), KEPT_MS);
    session.forget.unref();
    this.opts.changed?.();
  }
}
