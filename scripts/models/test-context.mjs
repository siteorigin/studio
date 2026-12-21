// Run against a staged native helper and matching model, without a Studio installation.
import assert from 'node:assert/strict';
import { dirname, resolve } from 'node:path';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { Qwen35Tokenizer } from '../../src/main/editor-models/qwen35-tokenizer.ts';
import { parseQwen35Reply, renderQwen35Prompt } from '../../src/main/editor-models/qwen35-wire.ts';

const [file, engine, ...args] = process.argv.slice(2);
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
const messages = [
  {
    role: 'system',
    content:
      'You are a website editor. Read the page with read_page before answering.\n' +
      Array.from({ length: 80 }, (_, i) => 'Menu item ' + i + ' is available for dinner at Tide and Table.').join('\n')
  },
  { role: 'user', content: 'Use read_page to check the Home page (pageId home). What is its heading? Reply with only the heading.' }
];
const prompt = () => tokenizer.encode(renderQwen35Prompt({ messages, tools }));
const child = spawn(resolve(engine), args, { cwd: dirname(resolve(engine)), stdio: ['pipe', 'pipe', 'inherit'] });
const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
const read = async () => JSON.parse((await lines.next()).value);
let id = 0;
async function run(prompt, toolContext) {
  const start = performance.now();
  child.stdin.write(JSON.stringify({ id: ++id, prompt, limit: 96, toolContext }) + '\n');
  const reply = await read();
  assert.equal(reply.id, id);
  console.log(
    toolContext ?? 'fresh',
    prompt.length,
    'input tokens,',
    reply.cachedTokens,
    'cached,',
    Math.round(performance.now() - start),
    'ms'
  );
  assert.equal(reply.stop, 'eos');
  return reply;
}
try {
  const hello = await read();
  console.log(hello.backend);
  assert.equal(hello.toolContext, true);
  const initial = prompt();
  const first = await run(initial, 'start');
  assert.equal(first.cachedTokens, 0);
  const { calls } = parseQwen35Reply(tokenizer.decode(first.tokens), tools, true);
  assert.deepEqual(calls, [{ name: 'read_page', arguments: { pageId: 'home' } }]);
  messages.push(
    { role: 'assistant', content: '', tool_calls: [{ type: 'function', id: 'a', function: calls[0] }] },
    { role: 'tool', tool_call_id: 'a', name: 'read_page', content: 'Heading: From tide to table, made by hand' }
  );
  const next = prompt();
  const warm = await run(next, 'continue');
  assert.ok(warm.cachedTokens >= initial.length);
  const cold = await run(next);
  assert.equal(cold.cachedTokens, 0);
  assert.deepEqual(warm.tokens, cold.tokens);
  assert.ok(warm.tokens.length > 0);
  await run(initial, 'start');
  const changed = next.slice();
  changed[initial.length - 12] = 198;
  assert.notEqual(changed[initial.length - 12], next[initial.length - 12]);
  assert.equal((await run(changed, 'continue')).cachedTokens, 0);
} finally {
  child.stdin.end();
  child.kill();
}
