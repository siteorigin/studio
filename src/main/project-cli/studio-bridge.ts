/**
 * `siteorigin mcp --studio`: SiteOrigin Studio itself as a local MCP server, for an agent to work on whatever project its
 * user has open. This end speaks MCP over stdio. Reusable plans and deferred results stay briefly in memory.
 * Each local operation goes to the running app over a local socket
 * (src/main/agent-gateway/protocol.ts), found afresh whenever there is no connection, so the app can be started,
 * restarted or given another project while the agent stays connected.
 */
import { randomUUID } from 'node:crypto';
import { promises as fs } from 'node:fs';
import { connect, type Socket } from 'node:net';
import { join } from 'node:path';
import { jsonSchema } from '../agent-gateway/catalogue';
import { GATEWAY_FILE, GATEWAY_FILE_SCHEMA, GATEWAY_PROTOCOL, MAX_LINE, MAX_RETRY_KEYS, RETRY_KEYS_FULL } from '../agent-gateway/protocol';
import { INSTRUCTIONS, SURFACE, preparedId, retryKey } from '../agent-gateway/surface';
import type { Reply } from '../agent-gateway/gateway';
import { runbookService, runbookTool } from './runbook';
import { RunbookJobs } from './runbook-jobs';
import {
  fail,
  idKey,
  INVALID_PARAMS,
  isRecord,
  McpConnection,
  messageOf,
  METHOD_NOT_FOUND,
  ok,
  readLines,
  type Call,
  type ConnectionOptions,
  type Id,
  type Message,
  type ServerAbout
} from './mcp-connection';

export interface StudioBridgeOptions extends ConnectionOptions {
  /** The app's data folder (appUserData). */
  userData: string;
}

const CONNECT_MS = 5000;

/** Why the app can't be reached, in words the agent passes on. */
class Unreachable extends Error {}

const TOOLS = Object.entries(SURFACE).map(([name, t]) => ({
  name,
  title: t.title,
  description: t.description,
  inputSchema: jsonSchema(t.schema),
  annotations: { title: t.title, ...t.annotations }
}));
const GUIDED_TOOLS = [...TOOLS, runbookTool];

interface Waiting {
  answer(reply: Reply): void;
  lost(): void;
}

interface Link {
  socket: Socket;
  waiting: Map<number, Waiting>;
}

export class StudioBridge extends McpConnection<StudioBridgeOptions> {
  private readonly runbook = runbookService(process.env, (message) => this.log(message));
  // Only this bridge can stop the job ID returned by Studio. A guide's
  // Read callback never gains access to studio_act.
  private readonly jobs = new RunbookJobs(undefined, (job) =>
    this.send('studio_act', { operation: 'cancel_job', input: { job } }, { cancelled: false })
  );
  protected readonly about: ServerAbout = {
    name: 'siteorigin-studio',
    title: 'SiteOrigin Studio',
    to: 'SiteOrigin Studio',
    instructions: INSTRUCTIONS
  };
  private readonly session = randomUUID();
  private link: Promise<Link> | null = null;
  private asked = 0;
  // A fresh Studio connection has no record of the old one's calls. Keep just the
  // keys and their connection numbers so a retry cannot turn into a new change.
  private generation = 0;
  private readonly keys = new Map<string, number>();

  protected override onInitialize() {
    // When Studio is available, Settings can show the connection now.
    // Tool discovery still works with Studio closed. The next call retries.
    void this.connected().catch(() => undefined);
  }

  protected answer(id: Id, method: string, params: Record<string, unknown>): Promise<Message | null> | Message {
    if (method === 'tools/list') return ok(id, { tools: this.runbook ? GUIDED_TOOLS : TOOLS });
    if (method === 'tools/call') return this.callTool(id, params);
    return fail(id, METHOD_NOT_FOUND, `There is no method "${method.slice(0, 100)}".`);
  }

  private async callTool(id: Id, params: Record<string, unknown>): Promise<Message | null> {
    const { name, arguments: args = {} } = params;
    const lookup = name === runbookTool.name && this.runbook;
    if (typeof name !== 'string' || (!lookup && !Object.hasOwn(SURFACE, name)))
      return fail(id, INVALID_PARAMS, `There is no tool "${String(name).slice(0, 100)}": tools/list lists them.`);
    if (!isRecord(args)) return fail(id, INVALID_PARAMS, '"arguments" is an object.');
    const call: Call = { cancelled: false };
    this.calls.set(idKey(id), call);
    try {
      const read = (tool: string, input: Record<string, unknown>) => this.send(tool, input, call);
      const check = name === 'studio_read' && args.operation === 'check_job' && Object.keys(args).length === 2;
      const stop = name === 'studio_act' && args.operation === 'cancel_job' && SURFACE.studio_act.schema.safeParse(args).success;
      const job = (check || stop) && isRecord(args.input) && Object.keys(args.input).length === 1 ? args.input.job : undefined;
      let reply: Reply;
      if (lookup) reply = await this.jobs.run(call, read, (next) => lookup.run(args, call, next));
      else if (name === 'studio_edit' && typeof args.changes === 'string') {
        if (!preparedId.safeParse(args.changes).success)
          reply = {
            isError: true,
            body: {
              status: 'invalid',
              changed: false,
              message: 'Send changes as an array of edits or use the exact prepared preview. Do not encode the array as a string.'
            }
          };
        else if (args.mode !== 'preview' || !args.projectId || args.revision === undefined)
          reply = {
            isError: true,
            body: {
              status: 'unavailable',
              changed: false,
              message: 'The prepared edit expired or the request changed. Use the exact preview.'
            }
          };
        else reply = await this.jobs.run(call, read, (next) => next('studio_edit', args));
      } else if (typeof job === 'string' && job.startsWith('rj_')) reply = stop ? this.jobs.cancel(job) : await this.jobs.check(job);
      else reply = await read(name, args);
      return call.cancelled ? null : ok(id, result(reply));
    } finally {
      this.calls.delete(idKey(id));
    }
  }

  private async send(tool: string, args: Record<string, unknown>, call: Call): Promise<Reply> {
    let link: Link;
    try {
      link = await this.connected();
    } catch (e) {
      return { body: { status: 'unavailable', message: messageOf(e) }, isError: true };
    }
    if (call.cancelled) return { body: {} };
    const key = args.key === undefined ? undefined : retryKey.safeParse(args.key).data;
    if (key !== undefined) {
      const previous = this.keys.get(key);
      if (previous !== undefined && previous !== this.generation)
        return {
          isError: true,
          body: {
            status: 'refused',
            changed: 'unknown',
            repeated: true,
            message: 'This key belonged to an earlier connection. Check the project and the destination before making any new change.'
          }
        };
      if (previous === undefined && this.keys.size >= MAX_RETRY_KEYS)
        return { isError: true, body: { status: 'refused', changed: false, message: RETRY_KEYS_FULL } };
      this.keys.set(key, this.generation);
    }
    const id = ++this.asked;
    return new Promise<Reply>((done) => {
      call.stop = () => link.socket.write(`${JSON.stringify({ cancel: id })}\n`);
      link.waiting.set(id, {
        answer: done,
        lost: () =>
          done({
            body: {
              status: 'unknown',
              message:
                'Studio closed the connection before answering, so a change may or may not have been made. Read studio_context to see before trying again. Retry a keyed call only with the same key and arguments on this bridge. If Studio lost its record, the bridge will refuse the retry.'
            },
            isError: true
          })
      });
      link.socket.write(`${JSON.stringify({ id, tool, args })}\n`);
    });
  }

  /** The connection there is, or a new one. */
  private connected(): Promise<Link> {
    if (this.link) return this.link;
    const made = this.open();
    this.link = made;
    // A newer connection may have taken its place by the time this one ends.
    const over = () => {
      if (this.link === made) this.link = null;
    };
    const disconnected = () => {
      if (this.link === made) this.jobs.disconnected();
      over();
    };
    made.then(({ socket }) => (socket.destroyed ? disconnected() : socket.once('close', disconnected)), over);
    return made;
  }

  private async open(): Promise<Link> {
    const file = await fs
      .readFile(join(this.opts.userData, GATEWAY_FILE), 'utf8')
      .then((t) => GATEWAY_FILE_SCHEMA.parse(JSON.parse(t)))
      .catch(() => null);
    if (!file?.allowed)
      throw new Unreachable(
        'SiteOrigin Studio doesn’t let agents connect yet. Ask the user to open Studio and turn on "Let AI agents on this computer connect" in Settings, General.'
      );
    const closed = 'SiteOrigin Studio isn’t running. Ask the user to open it, then try again.';
    if (!file.socket || !file.token) throw new Unreachable(closed);
    if (file.protocol !== GATEWAY_PROTOCOL)
      throw new Unreachable(
        'This connection is from another release of SiteOrigin Studio. Ask the user to copy the setup again from Settings, General.'
      );
    const { socket: address, token } = file;
    return new Promise<Link>((done, failed) => {
      const socket = connect(address);
      const waiting = new Map<number, Waiting>();
      let welcomed = false;
      const timer = setTimeout(() => socket.destroy(), CONNECT_MS);
      socket.on('error', () => undefined);
      socket.on('connect', () =>
        socket.write(`${JSON.stringify({ hello: GATEWAY_PROTOCOL, token, session: this.session, client: this.client || 'An agent' })}\n`)
      );
      socket.on('close', () => {
        clearTimeout(timer);
        for (const w of waiting.values()) w.lost();
        failed(new Unreachable(closed));
      });
      readLines(socket, MAX_LINE, {
        oversized: () => socket.destroy(),
        end: () => undefined,
        line: (line) => {
          let message: { welcome?: string; resumed?: boolean; refused?: string; id?: number; reply?: Reply };
          try {
            message = JSON.parse(line) as typeof message;
          } catch {
            return void socket.destroy();
          }
          if (!welcomed) {
            clearTimeout(timer);
            if (message.welcome === undefined) {
              failed(new Unreachable(message.refused ?? closed));
              return void socket.destroy();
            }
            if (!message.resumed) this.generation++;
            welcomed = true;
            this.log(`connected to SiteOrigin Studio ${message.welcome}`);
            return done({ socket, waiting });
          }
          if (message.refused) {
            this.log(message.refused);
            return void socket.destroy();
          }
          const w = message.id === undefined ? undefined : waiting.get(message.id);
          if (!w || !message.reply) return;
          waiting.delete(message.id!);
          w.answer(message.reply);
        }
      });
    });
  }

  override async end(reason: string): Promise<void> {
    this.jobs.close();
    await super.end(reason);
    const link = await this.link?.catch(() => null);
    link?.socket.destroy();
  }
}

/** Clients can use the fields directly or read the same JSON as text. Each picture follows its own label. */
function result({ body, images = [], isError }: Reply) {
  return {
    structuredContent: body,
    content: [
      { type: 'text', text: JSON.stringify(body) },
      ...images.flatMap(({ label, image }) => [
        { type: 'text', text: label },
        { type: 'image', data: image.data, mimeType: image.mediaType }
      ])
    ],
    ...(isError ? { isError: true } : {})
  };
}
