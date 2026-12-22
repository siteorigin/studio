/** Short-lived, rate-limited loopback stand-in for the Help API. Never packaged with Studio. */
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { once } from 'node:events';
import { HELP_QUESTION_MAX_BYTES as maxBytes, HELP_ANSWER_MAX_BYTES, helpQuestion, helpReply } from '../../src/shared/help-docs/online';
import type { HelpResponder } from './answer';

const route = '/v1/help';

async function read(req: IncomingMessage) {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > maxBytes) return;
    chunks.push(chunk);
  }
  const value = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)));
  return helpQuestion.parse(value);
}

export async function serveHelp(respond: HelpResponder, port = 0) {
  let calls: number[] = [];
  const stopped = new AbortController();
  let pending = 0;
  const server = createServer({ requestTimeout: 10000, headersTimeout: 5000 }, (req, res) => {
    void handle(req, res).catch(() => res.destroy());
  });
  async function handle(req: IncomingMessage, res: ServerResponse) {
    const end = (code: number, body: unknown = {}) => {
      if (res.destroyed) return;
      res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', Connection: 'close' });
      res.end(JSON.stringify(body));
    };
    // The Electron main process contacts the loopback listener directly. Web pages have no access.
    const addr = server.address();
    if (
      !addr ||
      typeof addr === 'string' ||
      req.headers.host !== '127.0.0.1:' + addr.port ||
      req.headers.origin !== undefined ||
      req.headers['sec-fetch-site'] !== undefined
    )
      return end(403);
    if (req.url !== route) return end(404);
    if (req.method !== 'POST') return end(405);
    if (req.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') return end(415);
    if (Number(req.headers['content-length']) > maxBytes) return end(413);
    const now = Date.now();
    calls = calls.filter((time) => time > now - 60_000);
    if (pending >= 4 || calls.length >= 12) {
      res.setHeader('Retry-After', '60');
      return end(429);
    }
    pending++;
    const gone = new AbortController();
    res.once('close', () => gone.abort());
    const signal = AbortSignal.any([gone.signal, stopped.signal, AbortSignal.timeout(26000)]);
    try {
      const input = await read(req).catch(() => null);
      if (!input) return end(input === null ? 400 : 413);
      signal.throwIfAborted();
      // Several uploads may finish in the same tick. Claim a place only after validating the body.
      if (calls.length >= 12) {
        res.setHeader('Retry-After', '60');
        return end(429);
      }
      calls.push(Date.now());
      const reply = helpReply.parse(await respond(input, signal));
      signal.throwIfAborted();
      if (Buffer.byteLength(JSON.stringify(reply)) > HELP_ANSWER_MAX_BYTES) return end(502);
      end(200, reply);
    } catch {
      // No raw provider responses, credentials or questions in the logs or error body.
      end(signal.aborted ? 504 : 502);
    } finally {
      pending--;
    }
  }
  server.listen(port, '127.0.0.1');
  await once(server, 'listening');
  const addr = server.address();
  if (!addr || typeof addr === 'string') throw new Error('No Help listener.');
  return {
    url: 'http://127.0.0.1:' + addr.port + route,
    close: async () => {
      stopped.abort();
      const done = once(server, 'close');
      server.close();
      server.closeAllConnections();
      await done;
    }
  };
}
