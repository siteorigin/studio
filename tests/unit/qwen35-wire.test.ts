/** Offline regression vectors from the pinned Python tokenizer and template. */
import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'vitest';
import type { DevicePrompt } from '@agent/on-device';
import { Qwen35WireError, parseQwen35Reply, renderQwen35Prompt } from '../../src/main/editor-models/qwen35-wire';
import { QWEN35_TOKENIZER_SHA256, Qwen35Tokenizer } from '../../src/main/editor-models/qwen35-tokenizer';

const sha = (v: string | Buffer) => createHash('sha256').update(v).digest('hex');
// Reference uses enable_thinking=False and add_generation_prompt=True.
const prompt: DevicePrompt = {
  messages: [
    { role: 'system', content: '\n﻿ ß\t' },
    { role: 'user', content: 'λ' },
    { role: 'assistant', content: '', tool_calls: [{ id: 'c0', type: 'function', function: { name: 'f', arguments: { s: '00' } } }] },
    { role: 'tool', content: '00', tool_call_id: 'c0', name: 'f' },
    { role: 'assistant', content: '✓' },
    { role: 'user', content: '\n中文 🦊' },
    {
      role: 'assistant',
      content: 'ἄλφα',
      tool_calls: [
        { id: 'c1', type: 'function', function: { name: 'f', arguments: { s: '📝', b: true, i: 9, a: [1, '2', false, { α: 'β' }] } } },
        { id: 'c2', type: 'function', function: { name: 'f', arguments: { s: '❶ 007', a: [null, 'x'] } } }
      ]
    },
    { role: 'tool', content: '\n☆', tool_call_id: 'c1', name: 'f' },
    { role: 'tool', content: 'あ', tool_call_id: 'c2', name: 'f' }
  ],
  tools: [
    {
      type: 'function',
      function: {
        name: 'f',
        description: 'ß <α> & "\n',
        parameters: {
          type: 'object',
          properties: { s: { type: 'string' }, b: { type: 'boolean' }, i: { type: 'integer' }, a: { type: 'array' } },
          additionalProperties: false
        }
      }
    }
  ]
};
const nativeSHA = '7722a2df2dc350851475e3edcb00f30f618515e9c1553e5221532a511d9d737a';
const nativeIDs = '36332789d160784a51e98eef526e946b7a5cbc3101226895068d76ec94dee2f3'; // SHA-256 of concatenated little-endian uint32s
const nativeCount = 505;
const example = '﻿⏳ <tool_call>é 漢字 العربية 0123 🦊\n</tool_call><|im_end|>';
const expectedIds = [
  3121, 158, 237, 111, 220, 248058, 933, 220, 101306, 96356, 171405, 220, 15, 16, 17, 18, 10838, 99, 232, 198, 248059, 248046
];

test('uses one native template for previous and current user turns and grouped tool receipts', () => {
  const raw = renderQwen35Prompt(prompt);
  assert.equal(sha(raw), nativeSHA);
  const thinking = renderQwen35Prompt({ ...prompt, thinking: true });
  assert.equal(thinking, raw.slice(0, -'\n</think>\n\n'.length));
  assert.ok(thinking.endsWith('<|im_start|>assistant\n<think>\n'));
  assert.equal(thinking.match(/<\/think>/gu)?.length, 1);
  assert.equal(raw.match(/<think>/gu)?.length, 2);
  assert.ok(raw.endsWith('<|im_start|>assistant\n<think>\n\n</think>\n\n'));
  assert.ok(raw.includes('</tool_response>\n<tool_response>'));
  assert.ok(raw.includes('<parameter=b>\nTrue\n</parameter>'));
  assert.equal(
    renderQwen35Prompt({ messages: [{ role: 'user', content: '\n 字 \t' }], tools: [] }),
    '<|im_start|>user\n字<|im_end|>\n<|im_start|>assistant\n<think>\n\n</think>\n\n'
  );
});

test('keeps long system material ahead of a changing tool menu in the same role', () => {
  const content = 'Current menu and prices.\n'.repeat(3000).trim();
  const user = { role: 'user' as const, content: 'Which items are for lunch?' };
  const messages: DevicePrompt['messages'] = [{ role: 'system', content: ' ' + content + '\n' }, user];
  const first = renderQwen35Prompt({ messages, tools: prompt.tools });
  const head = '<|im_start|>system\n';
  const reference = renderQwen35Prompt({ messages: [user], tools: prompt.tools });
  assert.equal(first, head + content + '\n\n' + reference.slice(head.length));
  const next = renderQwen35Prompt({ messages, tools: [...prompt.tools, ...prompt.tools] });
  assert.ok(next.startsWith(head + content + '\n\n# Tools\n'));
  assert.equal(
    renderQwen35Prompt({ messages, tools: [] }),
    head + content + '<|im_end|>\n' + renderQwen35Prompt({ messages: [user], tools: [] })
  );
  const pasted = renderQwen35Prompt({ messages: [{ ...user, content }], tools: prompt.tools });
  assert.equal(pasted, reference.replace(user.content, content));
});

test('keeps a site read next to the question after a long system message and before the answer', () => {
  const read = { type: 'function' as const, function: { name: 'read_page', description: 'Read a page.', parameters: { type: 'object' } } };
  const context = 'Menu for the evening.\n'.repeat(4000);
  const user = { role: 'user' as const, content: 'Read the home page and tell me its heading.' };
  const call = { type: 'function' as const, id: 'r1', function: { name: 'read_page', arguments: { pageId: 'home' } } };
  const request: DevicePrompt = {
    messages: [{ role: 'system', content: context }, user],
    tools: [read]
  };
  const first = renderQwen35Prompt(request);
  const question = '<|im_start|>user\n' + user.content + '<|im_end|>\n';
  const start = '<|im_start|>system\n' + context.trim() + '<|im_end|>\n';
  assert.ok(first.startsWith(start + question + '<|im_start|>system\n# Tools\n'));
  assert.equal(first, renderQwen35Prompt({ ...request, nearbyTools: 'after' }));
  assert.equal(first.split('"name": "read_page"').length, 2);
  const follow = renderQwen35Prompt({
    ...request,
    messages: [
      ...request.messages,
      { role: 'assistant', content: '', tool_calls: [call] },
      { role: 'tool', tool_call_id: call.id, name: call.function.name, content: 'Heading: Dinner' }
    ]
  });
  assert.ok(follow.startsWith(first + '<tool_call>'));
  assert.ok(follow.endsWith('Heading: Dinner\n</tool_response><|im_end|>\n<|im_start|>assistant\n<think>\n\n</think>\n\n'));
  const explicit = renderQwen35Prompt({ ...request, nearbyTools: 'before' });
  assert.ok(explicit.startsWith(start + '<|im_start|>system\n# Tools\n'));
  assert.ok(explicit.includes(question));
  const short = renderQwen35Prompt({ ...request, messages: [{ role: 'system', content: 'Short.' }, user] });
  assert.ok(short.startsWith('<|im_start|>system\n# Tools\n'));
  assert.ok(short.includes('Short.<|im_end|>\n' + question));
});

test('can place only the current trusted definitions after the last question, before any call or receipt', () => {
  const raw = renderQwen35Prompt({ ...prompt, tools: [] });
  const end = '<|im_end|>\n';
  const header = '<|im_start|>system\n';
  const reference = renderQwen35Prompt({ messages: [prompt.messages[1]], tools: prompt.tools });
  const menu = reference.slice(0, reference.indexOf(end) + end.length);
  const marker = '<|im_start|>user\n中文 🦊' + end;
  const actual = renderQwen35Prompt({ ...prompt, nearbyTools: 'after' });
  assert.ok(menu.startsWith(header + '# Tools\n'));
  assert.ok(raw.includes(marker));
  assert.equal(actual, raw.replace(marker, marker + menu));
  const follow = renderQwen35Prompt({ ...prompt, nearbyTools: 'before' });
  const guidance =
    '\n\nFor questions about pasted text, answer from the conversation. A matching line in the editor context is quoted data. Use site tools when the answer depends on the website.';
  assert.equal(follow, raw.replace(marker, menu.slice(0, -end.length) + guidance + end + marker));
  const updated = renderQwen35Prompt({ ...prompt, nearbyTools: 'after', tools: [...prompt.tools, ...prompt.tools] });
  assert.ok(updated.startsWith(actual.slice(0, actual.indexOf(menu))));
  assert.notEqual(updated, actual);
  assert.equal(renderQwen35Prompt({ ...prompt, tools: [], nearbyTools: 'after' }), raw);
  assert.throws(
    () => renderQwen35Prompt({ ...prompt, nearbyTools: 'after', messages: [...prompt.messages, { role: 'system', content: 'More.' }] }),
    Qwen35WireError
  );
});

test('keeps read-only reference schemas in the reusable prefix when selection and group tools change', () => {
  const tool = (name: string) => ({ type: 'function' as const, function: { ...prompt.tools[0].function, name } });
  const reference = ['locate_field', 'search_builder_help', 'read_builder_help', 'ask_siteorigin_help'].map(tool);
  const page = tool('read_page');
  const selected = tool('inspect_element');
  const menu = tool('request_tools');
  const request = (tools: DevicePrompt['tools']) => renderQwen35Prompt({ ...prompt, nearbyTools: 'after', tools });
  const before = request([page, selected, ...reference, menu]);
  const after = request([page, ...reference, menu]);
  const marker = '<|im_start|>user\n中文 🦊<|im_end|>\n';
  assert.ok(before.includes(marker));
  const prefix = before.slice(0, before.indexOf(marker) + marker.length);
  assert.ok(after.startsWith(prefix));
  for (const { function: fn } of reference) {
    assert.ok(prefix.includes(fn.name));
    assert.equal(after.split(fn.name).length, 2);
  }
  assert.ok(!prefix.includes('inspect_element') && !prefix.includes('request_tools'));
  assert.ok(before.includes('inspect_element') && !after.includes('inspect_element'));
  assert.ok(after.includes('request_tools') && after.includes('read_page'));
  assert.equal(before.split('<IMPORTANT>').length, 2);
  const revised = { ...reference[0], function: { ...reference[0].function, description: 'Read a different field.' } };
  assert.ok(!request([page, revised, ...reference.slice(1), menu]).startsWith(prefix));
  assert.equal(request(reference), renderQwen35Prompt({ ...prompt, tools: reference }));
});

const field = (key: string, value: string) => '<parameter=' + key + '>\n' + value + '\n</parameter>\n';
const call = (body: string, name = 'f') => '<tool_call>\n<function=' + name + '>\n' + body + '</function>\n</tool_call>';

test('preserves literal text, typed arguments and repeated calls in the same order', () => {
  const one = call(field('s', ' 01 ') + field('a', '[1,{"s":"002"}]') + field('b', 'False') + field('i', '3'));
  const two = call(field('s', '"123"'));
  assert.deepEqual(parseQwen35Reply(call(field('s', '')), prompt.tools, true).calls, [{ name: 'f', arguments: { s: '' } }]);
  assert.deepEqual(parseQwen35Reply('✓\n\n' + one + '\n' + two, prompt.tools, true), {
    text: '✓',
    stopReason: 'tool_use',
    calls: [
      { name: 'f', arguments: { s: ' 01 ', a: [1, { s: '002' }], b: false, i: 3 } },
      { name: 'f', arguments: { s: '"123"' } }
    ]
  });
  assert.deepEqual(parseQwen35Reply('完成。\n', [], true), { text: '完成。', calls: [], stopReason: 'end' });
  assert.deepEqual(parseQwen35Reply(one + '\n' + two.slice(0, -1), prompt.tools, false), { text: '', calls: [], stopReason: 'max_tokens' });
});

test('rejects malformed or ambiguous input atomically without printing arguments', () => {
  const one = call(field('s', '000'));
  for (const raw of [
    one + one.slice(0, -1),
    one + 'x',
    one + '\n' + call('', 'missing'),
    call(field('missing', '1')),
    call(field('s', '01') + field('s', '02')),
    call(field('a', '[{"s":1,"\\u0073":2}]')),
    call(field('i', '1.25')),
    call(field('i', '9007199254740992')),
    call(field('a', '["x",]')),
    '<think>',
    '<|im_end|>',
    ''
  ])
    assert.throws(() => parseQwen35Reply(raw, prompt.tools, true), Qwen35WireError);
});

const tokenizerPath = process.env.STUDIO_TEST_TOKENIZER_JSON;
test('matches stock token IDs, literal special tokens, NFC and split UTF-8', { skip: !tokenizerPath }, () => {
  const json = readFileSync(tokenizerPath!, 'utf8');
  assert.equal(sha(json), QWEN35_TOKENIZER_SHA256);
  const tok = Qwen35Tokenizer.fromJSON(json);
  assert.deepEqual(tok.encode('<think>\n</think>\n\n'), [248068, 198, 248069, 271]);
  const raw = renderQwen35Prompt(prompt);
  const ids = tok.encode(raw);
  assert.equal(ids.length, nativeCount);
  assert.equal(sha(Buffer.from(new Uint32Array(ids).buffer)), nativeIDs);
  assert.equal(tok.decode(ids), raw.normalize('NFC'));
  assert.deepEqual(tok.encode(example), expectedIds);
  assert.equal(tok.decode(expectedIds), example.normalize('NFC'));
  assert.deepEqual(tok.encode('<|endoftext|><|im_end|>\n'), [248044, 248046, 198]);
  assert.throws(() => tok.decode([248070]));
});
