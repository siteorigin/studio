/**
 * The search of a website for the private values in the project's .env files: which values are searched for, where they
 * are found, and what the author is told, which names the variable and the file and never holds the value.
 */
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createStarterState } from '@catalogue/starters';

vi.mock('electron', () => ({
  app: { isPackaged: false, getPath: () => tmpdir(), getAppPath: () => process.cwd() },
  dialog: {},
  shell: {}
}));

const { allowPrivateValues, envValueNotes, privateValuesStop, tellingValue, websiteFiles } = await import('../../src/main/env-in-website');
const { readPrivateEnvValues } = await import('../../src/main/project/endpoint-env');

const KEY = 'crm-9f4c1d7a2b8e';
const site = createStarterState('business', 'Riverside Pottery', false).site;
const dirs: string[] = [];
const folder = (files: Record<string, string | Buffer>) => {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'so-env-website-')));
  dirs.push(dir);
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), text);
  }
  return dir;
};
afterEach(() => dirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })));

const notes = (project: string, website: string, what: 'publish' | 'export' | 'push' = 'export') =>
  envValueNotes(project, () => websiteFiles(website), site, what);

describe('the values searched for', () => {
  it('are the private ones, whichever .env file sets them', async () => {
    const dir = folder({
      '.env': `CRM_KEY=${KEY}\nPUBLIC_MAP=pk-open-to-all\nMAP_AGAIN=pk-open-to-all\nJOINED=\${CRM_KEY}-more\nPRICE='cost-\\$45-each'\n`,
      '.env.production': `CRM_KEY=${KEY}\nMAIL_KEY=mail-77aa88bb\n`
    });
    expect(await readPrivateEnvValues(dir)).toEqual({
      values: [
        { name: 'CRM_KEY', from: '.env', value: KEY },
        { name: 'PRICE', from: '.env', value: 'cost-$45-each' },
        { name: 'MAIL_KEY', from: '.env.production', value: 'mail-77aa88bb' }
      ],
      unread: []
    });
  });

  it.each([KEY, 'https://hooks.example.com/T024/B7x9', 'postgres://ann:9f4c1d@db.example.com/shop', 'correct horse battery'])(
    'include %s',
    (value) => expect(tellingValue(value, site)).toBe(true)
  );

  it.each([
    'short',
    'Production',
    'localhost',
    '20261224',
    'eu-west-1',
    'https://api.example.com',
    'smtp.example.com:587',
    'hello@example.com',
    '/api/contact',
    'xxxxxxxxxx',
    'riverside pottery'
  ])('leave out %s, which a website may well say', (value) => expect(tellingValue(value, site)).toBe(false));
});

describe('what the author is told', () => {
  it('names the variable and the files, never the value', async () => {
    const project = folder({ '.env': `CRM_KEY=${KEY}\nUNUSED_KEY=unused-1a2b3c4d\n` });
    const page = `<p>${KEY}</p>`;
    const website = folder({
      'about/index.html': page,
      'about/index.html.gz': gzipSync(page),
      '_app/a.js': `const k="${KEY}"`,
      'b.html': 'ok'
    });
    const said = await notes(project, website);
    expect(said).toHaveLength(1);
    expect(said[0]).toMatch(/^The value of CRM_KEY in \.env is written in (_app\/a\.js|about\/index\.html) and 1 more file, which go out/);
    expect(said.join()).not.toContain(KEY);
    const pushed = await notes(project, folder({ 'src/lib/crm.ts': page }), 'push');
    expect(pushed).toEqual([expect.stringContaining('written in src/lib/crm.ts, which was pushed to the repository')]);
  });

  it('names a compressed file that holds a value its original doesn’t', async () => {
    const project = folder({ '.env': `CRM_KEY=${KEY}\n` });
    const website = folder({ 'settings.json': '{}', 'settings.json.gz': gzipSync(`{"key":"${KEY}"}`) });
    expect(await notes(project, website)).toEqual([expect.stringContaining('written in settings.json.gz, ')]);
  });

  it('never repeats a file name that holds the value', async () => {
    const said = await notes(folder({ '.env': `CRM_KEY=${KEY}\n` }), folder({ [`${KEY}.html`]: 'ok' }));
    expect(said).toEqual([expect.stringContaining('written in [secret].html')]);
    expect(said.join()).not.toContain(KEY);
  });

  it('is nothing for a website without them, or a project without a .env file', async () => {
    const website = folder({ 'index.html': `<p>${KEY}</p>` });
    expect(await notes(folder({}), website)).toEqual([]);
    expect(await notes(folder({ '.env': 'CRM_KEY=another-5e6f7a8b\n' }), website)).toEqual([]);
  });
});

describe('the author’s choice to go ahead', () => {
  const state = createStarterState('business', 'Riverside Pottery', false);
  const session = (dir: string) => ({ dir, state }) as unknown as Parameters<typeof privateValuesStop>[1];
  const stop = async (userData: string, s: ReturnType<typeof session>, website: string) =>
    (await privateValuesStop(userData, s, () => websiteFiles(website), site, 'publish')).stop;

  it('is asked with every variable and every file it allows', async () => {
    const names = Array.from({ length: 7 }, (_, i) => `KEY_${i}`);
    const text = names.map((n) => `${n.toLowerCase()}-9f4c1d7a`).join(' ');
    const project = folder({ '.env': names.map((n) => `${n}=${n.toLowerCase()}-9f4c1d7a\n`).join('') });
    const found = await stop(folder({}), session(project), folder({ 'a.html': text, 'b.html': text, 'c.html': text }));
    expect(found!.ids).toHaveLength(21);
    expect(found!.lines).toHaveLength(7);
    for (const [i, line] of found!.lines.entries())
      for (const said of [names[i], 'a.html', 'b.html', 'c.html']) expect(line).toContain(said);
  });

  it('is kept on this computer for that folder: neither the project nor a copy of it carries it', async () => {
    const env = { '.env': `CRM_KEY=${KEY}\n` };
    const [project, copy, website, userData] = [folder(env), folder(env), folder({ 'a.html': KEY }), folder({})];
    const s = session(project);
    expect(await allowPrivateValues(userData, s, (await stop(userData, s, website))!.ids)).toBe(true);
    expect(await stop(userData, s, website)).toBeNull();
    expect(readdirSync(project)).toEqual(['.env']);
    expect(await stop(userData, session(copy), website)).not.toBeNull();
    expect(await stop(folder({}), session(project), website)).not.toBeNull();
    expect(readFileSync(join(userData, 'private-values.json'), 'utf8')).not.toContain(KEY);
  });
});
