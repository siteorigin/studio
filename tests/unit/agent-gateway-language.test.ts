import type { ToolConfirmation } from '../../src/agent/tool-confirmation';
import { Answers } from '../../src/main/agent-gateway/signals';
import { confirmTool } from '../../src/main/agent-gateway/tool-question';
import { askInStudio } from '../../src/main/agent-gateway/author-dialog';
import { siteQuestion } from '../../src/main/agent-gateway/site-question';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { afterEach, expect, it } from 'vitest';
import { setNativeLocale } from '../../src/main/i18n';
import { closeRigs, rig } from './helpers/agent-gateway';

afterEach(async () => {
  await setNativeLocale('en');
  await closeRigs();
});

it.each([
  ['ar', /[\u0600-\u06ff]/, 'استيراد الملفات'],
  ['zh-CN', /[一-鿿]/, '导入文件'],
  ['zh-TW', /[一-鿿]/, '匯入檔案']
] as const)('asks for a decision in the editor’s current language (%s)', async (locale, script, button) => {
  const r = await rig();
  r.settings.developerMode = true;
  await setNativeLocale(locale);
  const path = join(tmpdir(), 'maps', 'town {name}.jpg');
  const conflict = 'siteorigin/components/header.json';
  const call = (operation: string, input: unknown) => r.call('studio_act', { operation, input });
  expect((await call('import_files', { paths: [path] })).isError).toBe(true);
  expect((await call('dismiss_conflict', { path: conflict, choice: 'remove' })).isError).toBe(true);
  expect(
    (await r.call('studio_edit', { changes: [{ operation: 'site.update', input: { headCode: '<meta name="sample" content="value">' } }] }))
      .isError
  ).toBe(true);
  expect(r.requests).toEqual([]);
  expect(r.asked).toHaveLength(3);
  for (const prompt of r.asked) {
    expect(prompt.question).toMatch(script);
    expect(prompt.detail).toMatch(script);
  }
  expect(r.asked[0].choices[0]).toBe(button);
  expect(r.asked[0].detail).toContain(path);
  expect(r.asked[1].question).toContain(conflict);
  expect(r.session.historyInfo().canUndo).toBe(false);
});

it('names each destination and every file in the review, even beyond a short message box', async () => {
  const address = 'https://search.example.org/';
  const load = 'https://widget.example.org/latest.js';
  const client = 'Studio trial';
  const last = 'unused@example.org';
  const destinations = Array.from({ length: 80 }, (_, i) => `town${i}@map.example`);
  const { title, detail, choices } = siteQuestion({
    id: 'one',
    operations: 'form',
    changes: destinations.map((value, i) => ({
      kind: 'setting',
      name: 'Get in touch',
      definitionId: 'contact',
      prop: 'mail',
      label: 'Contact email',
      value,
      was: last,
      key: String(i)
    })),
    search: { before: null, after: address },
    consent: { loads: ['forms.example'] },
    widgets: { added: [{ hosts: ['widget.example.org'], scripts: [load] }] },
    comments: { added: [{ collection: 'trail notes', provider: 'remark42', hosts: ['visits.example'] }] }
  });
  const pages: string[] = [];
  const answer = await askInStudio({ question: title, detail, client, choices }, new AbortController().signal, async (options) => {
    expect(options.message).toContain('site settings');
    expect(options.detail).toContain(client);
    pages.push(options.detail!);
    const buttons = options.buttons!;
    expect(buttons[options.defaultId!]).toBe('Cancel');
    expect(options.defaultId).toBe(options.cancelId);
    expect(options.noLink).toBe(true);
    const i = buttons.indexOf('Read more');
    return { response: i === -1 ? options.cancelId! : i };
  });
  expect(pages.length).toBeGreaterThan(1);
  expect(answer).toBeNull();
  for (const entry of [...destinations, last, address, load, 'forms.example', 'visits.example']) expect(pages.join('\n')).toContain(entry);
});

it('keeps the original buttons while navigating a long request in Arabic', async () => {
  await setNativeLocale('ar');
  const request = {
    client: 'My tools',
    question: '界'.repeat(380) + 'verify-end',
    choices: ['نشر', 'Cancel'],
    detail: 'تفاصيل\n'.repeat(17)
  };
  const sequence = ['قراءة المزيد', 'السابق', 'نشر'];
  let n = 0;
  const answer = await askInStudio(request, new AbortController().signal, async (opts) => {
    expect(opts.buttons![opts.cancelId!]).toBe('إلغاء');
    if (n === 0 || n === 2) expect(opts.detail).toContain('verify-end');
    const response = opts.buttons!.indexOf(sequence[n++]);
    expect(response).toBeGreaterThanOrEqual(0);
    return { response };
  });
  expect(answer).toBe(request.choices[0]);
  expect(n).toBe(3);
});

it('drops an answer after the agent has disconnected, including on another page', async () => {
  const stopped = new AbortController();
  const question = { question: 'Proceed?', choices: ['Do it'], detail: 'several lines 🚃\r\n'.repeat(40) };
  let calls = 0;
  const answer = await askInStudio(question, stopped.signal, async (opts) => {
    if (++calls === 1) return { response: opts.buttons!.indexOf('Read more') };
    stopped.abort();
    return { response: 0 };
  });
  expect(answer).toBeNull();
  expect(calls).toBe(2);
  await expect(
    askInStudio(question, stopped.signal, async () => {
      throw new Error('Already closed');
    })
  ).resolves.toBeNull();
});

const scenarios: [ToolConfirmation, string[], string][] = [
  [{ kind: 'testEndpoint', method: 'POST', path: '/api/trade' }, ['发送', '不发送'], 'POST /api/trade'],
  [
    {
      kind: 'saveEndpoint',
      path: 'src/routes/api/trade/+server.js',
      route: '/api/trade',
      change: { added: 3, removed: 1 },
      origins: ['https://orders.example'],
      fresh: ['https://orders.example'],
      elsewhere: true,
      names: ['ORDER_ID'],
      unnamed: true
    },
    ['保存', '不保存'],
    'https://orders.example'
  ],
  [{ kind: 'deleteEndpoint', path: 'order.js', route: '/api/trade' }, ['删除', '保留'], '/api/trade'],
  [{ kind: 'demo', from: 'Spring', name: 'Autumn', domain: 'mock.shop' }, ['连接', '不连接'], 'Spring'],
  [{ kind: 'install', domain: 'sample.test', files: ['+server.js'], variables: ['ORDER_ID'] }, ['安装', '不安装'], 'ORDER_ID'],
  [
    {
      kind: 'connect',
      review: {
        collection: 'Orders',
        kind: 'json',
        created: true,
        after: { host: 'orders.example', where: 'https://orders.example/api' },
        secrets: ['ORDER_ID'],
        missing: ['ORDER_ID'],
        changes: []
      }
    },
    ['连接', '不连接'],
    'https://orders.example/api'
  ],
  [
    {
      kind: 'withdraw',
      source: 'Head office',
      collection: 'Orders',
      withdrawal: { removal: 'unpublish', entries: 10, published: 8, titles: ['Caligo'], token: 'private name' }
    },
    ['保留记录', '转为草稿'],
    'Caligo'
  ],
  [
    { kind: 'removeFiles', files: [{ name: 'Road.pdf', count: 4, labels: ['Map'], lost: false }] },
    ['保留文件和引用', '先替换再删除', '删除文件并移除引用'],
    'Road.pdf'
  ],
  [
    { kind: 'removeFiles', files: [{ name: 'Plan.jpg', count: 2, labels: ['Projects'], lost: true }] },
    ['保留文件和引用', '删除文件并移除引用'],
    'Projects'
  ],
  [
    { kind: 'clearControls', controls: [{ name: 'Width', component: 'Heading', places: ['Contact'], placements: 1 }] },
    ['保留这些值', '清除'],
    'Contact'
  ]
];

it.each(scenarios)('maps every translated button back to its original decision for %j', async (facts, expected, fact) => {
  await setNativeLocale('zh-CN');
  const ids = expected.map((_, index) => 'choice ' + index);
  for (const [i, label] of expected.entries()) {
    const answers = new Answers(async (q) => {
      expect(q.choices).toEqual(expected);
      expect(q.question).toMatch(/[一-鿿]/);
      expect(q.question + ' ' + q.detail).toContain(fact);
      expect(q.detail).not.toContain('private name');
      if (facts.kind === 'saveEndpoint') {
        expect(q.detail).toContain('order calculation');
        expect(q.detail).toContain('ORDER_ID');
      }
      return label;
    });
    expect(await confirmTool(answers, 'request', ids, 'order calculation', facts)).toBe(ids[i]);
  }
});

it('does not guess if labels or the language change before an answer comes back', async () => {
  await setNativeLocale('ar');
  const [facts] = scenarios[0];
  const answers = new Answers(async (q) => {
    expect(q.question).toMatch(/[\u0600-\u06ff]/);
    await setNativeLocale('en');
    return q.choices[1];
  });
  await expect(confirmTool(answers, 'test', ['yes'], undefined, facts)).rejects.toThrow(/all the choices/);
  expect(await confirmTool(answers, 'test', ['yes', 'no'], undefined, facts)).toBe('no');
  await setNativeLocale('zh-TW');
  await expect(confirmTool(new Answers(async () => 'yes'), 'test', ['yes', 'no'], undefined, facts)).rejects.toThrow(/receive a choice/);
});
