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
