// Run against a staged native helper and matching model, without a Studio installation.
import assert from 'node:assert/strict';
import { dirname, resolve } from 'node:path';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { Qwen35Tokenizer } from '../../src/main/editor-models/qwen35-tokenizer.ts';
import { parseQwen35Reply, renderQwen35Prompt } from '../../src/main/editor-models/qwen35-wire.ts';

const [file, engine, ...args] = process.argv.slice(2);
// Pass --benchmark before the helper's own arguments for a repeatable, local
// comparison. Keep timing samples private until every response has passed.
const benchmark = args[0] === '--benchmark';
if (benchmark) args.shift();
const long = args[0]?.startsWith('--long=') ? Number(args.shift().slice(7)) : undefined;
if (long !== undefined)
  assert.ok(!benchmark && [64, 128, 160, 192, 224, 256].includes(long), 'Expected --long with a 64, 128, 160, 192, 224 or 256K allocation');
const tokenizer = Qwen35Tokenizer.fromJSON(readFileSync(file, 'utf8'));
const tools = [
  {
    type: 'function',
    function: {
      name: 'read_page',
      description: 'Read the Home page.',
      parameters: { type: 'object', properties: { pageId: { type: 'string' } }, required: ['pageId'] }
    }
  }
];
const fixture = (rows) => [
  {
    role: 'system',
    content:
      'You are a website editor. Read the page with read_page before answering.\n' +
      Array.from({ length: rows }, (_, i) => 'Menu item ' + i + ' is available for dinner at Tide and Table.').join('\n')
  },
  { role: 'user', content: 'Use read_page to check the Home page (pageId home). What is its heading? Reply with only the heading.' }
];
const prompt = (messages) => tokenizer.encode(renderQwen35Prompt({ messages, tools }));
const child = spawn(resolve(engine), args, { cwd: dirname(resolve(engine)), stdio: ['pipe', 'pipe', 'inherit'] });
const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
const read = async () => JSON.parse((await lines.next()).value);
let id = 0;
async function run(prompt, toolContext, chatCheckpoint) {
  const start = performance.now();
  child.stdin.write(JSON.stringify({ id: ++id, prompt, limit: 96, toolContext, chatCheckpoint }) + '\n');
  let reply = await read();
  let previous = 0;
  while (Object.hasOwn(reply, 'processed')) {
    assert.equal(reply.id, id);
    assert.ok(Number.isSafeInteger(reply.processed) && reply.processed > previous && reply.processed <= prompt.length + 96);
    previous = reply.processed;
    reply = await read();
  }
  if (prompt.length > 24576 && !reply.cachedTokens) assert.ok(previous > 0, 'missing prefill progress');
  const ms = Math.round(performance.now() - start);
  assert.equal(reply.id, id);
  assert.equal(reply.stop, 'eos');
  assert.ok(Array.isArray(reply.tokens) && reply.tokens.length > 0);
  assert.ok(Number.isSafeInteger(reply.cachedTokens) && reply.cachedTokens >= 0 && reply.cachedTokens < prompt.length);
  return { input: prompt.length, cached: reply.cachedTokens, ms, tokens: reply.tokens };
}
function metric({ input, cached, ms }) {
  return { input, cached, ms };
}
async function measure(rows) {
  const messages = fixture(rows);
  const initial = prompt(messages);
  const first = await run(initial, 'start');
  assert.equal(first.cached, 0);
  const { calls } = parseQwen35Reply(tokenizer.decode(first.tokens), tools, true);
  assert.deepEqual(calls, [{ name: 'read_page', arguments: { pageId: 'home' } }]);
  messages.push(
    { role: 'assistant', content: '', tool_calls: [{ type: 'function', id: 'a', function: calls[0] }] },
    { role: 'tool', tool_call_id: 'a', name: 'read_page', content: 'Heading: From tide to table, made by hand' }
  );
  const next = prompt(messages);
  const warm = await run(next, 'continue');
  assert.ok(warm.cached >= initial.length);
  const cold = await run(next);
  assert.equal(cold.cached, 0);
  assert.deepEqual(warm.tokens, cold.tokens);

  await run(initial, 'start');
  // A changed tool definition at the very front invalidates all saved state.
  const other = next.slice();
  other[12] = 198;
  assert.notEqual(other[12], next[12]);
  assert.equal((await run(other, 'continue')).cached, 0);

  // Change just the last menu row. No engine may reuse a single token
  // beyond the divergence, even if the tool call or result still matches.
  messages[0].content = messages[0].content.replace('item ' + (rows - 1) + ' is available', 'item ' + (rows - 1) + ' is ready');
  const changed = prompt(messages);
  const common = initial.findIndex((token, i) => token !== changed[i]);
  assert.ok(common > initial.length / 2);
  await run(initial, 'start');
  const partial = await run(changed, 'continue');
  assert.ok(partial.cached <= common);
  const fresh = await run(changed);
  assert.equal(fresh.cached, 0);
  assert.deepEqual(partial.tokens, fresh.tokens);
  return { rows, common, first: metric(first), warm: metric(warm), cold: metric(cold), partial: metric(partial), fresh: metric(fresh) };
}
// A completed answer can keep one checkpoint for the next request in
// this chat. Inserting a different earlier message must always miss.
async function chat() {
  const messages = fixture(80);
  const first = await run(prompt(messages), 'start', 1100);
  assert.equal(first.cached, 0);
  const { calls } = parseQwen35Reply(tokenizer.decode(first.tokens), tools, true);
  assert.deepEqual(calls, [{ name: 'read_page', arguments: { pageId: 'home' } }]);
  messages.push(
    { role: 'assistant', content: '', tool_calls: [{ type: 'function', id: 'a', function: calls[0] }] },
    { role: 'tool', tool_call_id: 'a', name: 'read_page', content: 'Heading: From tide to table, made by hand' }
  );
  const answer = await run(prompt(messages), 'continue', 1100);
  assert.ok(answer.cached >= first.input);
  const heading = tokenizer.decode(answer.tokens);
  assert.match(heading, /From tide to table, made by hand/);
  messages.push({ role: 'assistant', content: heading }, { role: 'user', content: 'Repeat that heading. Use the answer you just gave.' });
  const next = prompt(messages);
  const kept = await run(next, 'continue', 1100);
  assert.ok(kept.cached >= 768 && kept.cached <= 1100);
  // Rewinding to the same boundary again must restore the original
  // recurrent state. An earlier continuation must not mutate that copy.
  const repeated = await run(next, 'continue', 1100);
  assert.equal(repeated.cached, kept.cached);
  assert.deepEqual(repeated.tokens, kept.tokens);
  const fresh = await run(next, 'start', 1100);
  assert.equal(fresh.cached, 0);
  assert.deepEqual(kept.tokens, fresh.tokens);
  const other = next.slice();
  other[12] = 198;
  assert.notEqual(other[12], next[12]);
  assert.equal((await run(other, 'continue', 1100)).cached, 0);
  return metric(kept);
}

// Exercise a real near-full window, including the larger-than-1-MiB
// wire frame at 256K. Keep the tool result inside the same window.
async function large(window) {
  let rows = Math.floor(window / 17);
  const target = window - 200;
  for (let i = 0; i < 3; i++) rows += Math.floor((target - prompt(fixture(rows)).length) / 17);
  const messages = fixture(rows);
  const initial = prompt(messages);
  assert.ok(initial.length > window - 256 && initial.length <= window - 160);
  if (window === 262144) assert.ok(JSON.stringify(initial).length > 1048576);
  const first = await run(initial, 'start', 0);
  assert.equal(first.cached, 0);
  const { calls } = parseQwen35Reply(tokenizer.decode(first.tokens), tools, true);
  assert.deepEqual(calls, [{ name: 'read_page', arguments: { pageId: 'home' } }]);
  messages.push(
    { role: 'assistant', content: '', tool_calls: [{ type: 'function', id: 'a', function: calls[0] }] },
    { role: 'tool', tool_call_id: 'a', name: 'read_page', content: 'Heading: From tide to table, made by hand' }
  );
  const next = prompt(messages);
  assert.ok(next.length + 96 <= window);
  const warm = await run(next, 'continue', 0);
  assert.ok(warm.cached >= initial.length);
  assert.match(tokenizer.decode(warm.tokens), /From tide to table, made by hand/);
  // A different result for the same tool must replace the old suffix.
  // Exercise both quantized attention and recurrent rewind, then rewind
  // again to make sure neither result contaminated the saved position.
  messages.at(-1).content = 'Heading: Supper on the harbour';
  const changed = prompt(messages);
  const common = next.findIndex((token, i) => token !== changed[i]);
  assert.ok(common >= initial.length && changed.length + 96 <= window);
  const updated = await run(changed, 'continue', 0);
  assert.ok(updated.cached >= initial.length - 2048 && updated.cached <= common);
  assert.match(tokenizer.decode(updated.tokens), /Supper on the harbour/);
  const restored = await run(next, 'continue', 0);
  assert.ok(restored.cached >= initial.length - 2048 && restored.cached <= common);
  assert.deepEqual(restored.tokens, warm.tokens);
  return { first: metric(first), warm: metric(warm), updated: metric(updated), restored: metric(restored) };
}

try {
  const hello = await read();
  assert.equal(hello.toolContext, true);
  const samples = [];
  if (long) {
    assert.equal(hello.context, 262144);
    samples.push(await large(long * 1024));
    // The big allocation and any different weight placement must give
    // way to an independent short conversation using this same process.
    samples.push({ chat: await chat() });
  } else
    for (const rows of benchmark ? [80, 500] : [80]) {
      if (benchmark) await measure(rows);
      for (let i = 0; i < (benchmark ? 3 : 1); ++i) samples.push(await measure(rows));
    }
  if (!benchmark && !long) {
    assert.equal(hello.chatContext, true);
    assert.equal(hello.context, 262144);
    assert.ok(samples[0].partial.cached >= 768);
    samples.push({ chat: await chat() });
  }
  console.log(JSON.stringify({ backend: hello.backend, context: hello.context, samples }));
} finally {
  child.stdin.end();
  child.kill();
}
