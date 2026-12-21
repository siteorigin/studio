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
async function run(prompt, toolContext) {
  const start = performance.now();
  child.stdin.write(JSON.stringify({ id: ++id, prompt, limit: 96, toolContext }) + '\n');
  const reply = await read();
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
try {
  const hello = await read();
  assert.equal(hello.toolContext, true);
  const samples = [];
  for (const rows of benchmark ? [80, 500] : [80]) {
    if (benchmark) await measure(rows);
    for (let i = 0; i < (benchmark ? 3 : 1); ++i) samples.push(await measure(rows));
  }
  console.log(JSON.stringify({ backend: hello.backend, context: hello.context, samples }));
} finally {
  child.stdin.end();
  child.kill();
}
