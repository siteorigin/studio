/**
 * What an export says before its files go to anyone: a private .env value written in the website, and pages whose
 * password nothing in an editable project checks. Also the temporary folder an export to a folder leaves when the app
 * ends during it, which the next one there clears.
 */
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  promises as fsp,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, relative } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { partOf } from './controller-parts';

const env = vi.hoisted(() => ({ userData: '', pick: '' }));
vi.mock('electron', () => ({
  app: { isPackaged: false, getPath: () => env.userData, getVersion: () => '0.0.0', getAppPath: () => process.cwd() },
  BrowserWindow: class {},
  shell: { showItemInFolder: () => undefined },
  nativeImage: { createFromPath: () => ({ isEmpty: () => true }) },
  dialog: { showOpenDialog: async () => ({ canceled: false, filePaths: [env.pick] }) },
  utilityProcess: { fork: () => undefined }
}));
// The website build without SvelteKit: each page module becomes the HTML file a static host serves at its address.
vi.mock('../../src/main/runtime/manager', async (original) => ({
  ...(await original<typeof import('../../src/main/runtime/manager')>()),
  dependenciesReady: async () => true,
  buildProject: async (dir: string) => {
    const out = join(dir, 'build');
    const routes = join(dir, 'src/routes');
    if (existsSync(join(dir, 'static'))) cpSync(join(dir, 'static'), out, { recursive: true });
    for (const e of readdirSync(routes, { recursive: true, withFileTypes: true })) {
      if (!e.isFile() || e.name !== '+page.svelte') continue;
      const at = relative(routes, e.parentPath);
      const html = at.endsWith('.html') ? join(out, at) : join(out, at, 'index.html');
      mkdirSync(dirname(html), { recursive: true });
      writeFileSync(html, readFileSync(join(e.parentPath, e.name), 'utf8'));
    }
    return { ok: true, logs: [], exited: false };
  }
}));
vi.mock('../../src/main/runtime/stage', async (original) => {
  const stage = await original<typeof import('../../src/main/runtime/stage')>();
  class KeptTools extends stage.KeptTools {
    override take() {
      return Promise.resolve({ keep: async () => undefined });
    }
  }
  return { ...stage, KeptTools };
});

const { Controller } = await import('../../src/main/controller');
const { ProjectSession } = await import('../../src/main/project/session');
const { createStarterState } = await import('@catalogue/starters');
const { ZipLeftovers } = await import('../../src/main/zip-leftovers');

const KEY = 'crm-9f4c1d7a2b8e';
const dirs: string[] = [];
const controllers: Array<InstanceType<typeof Controller>> = [];
const temp = (name: string) => {
  const d = realpathSync(mkdtempSync(join(tmpdir(), `so-private-notes-${name}-`)));
  dirs.push(d);
  return d;
};
beforeEach(() => {
  env.userData = temp('userdata');
});
afterEach(async () => {
  vi.restoreAllMocks();
  for (const c of controllers.splice(0)) await c.close();
  dirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true }));
});

async function openProject() {
  const dir = temp('project');
  await (await ProjectSession.create(dir, createStarterState('business', 'Bookshop', false))).close();
  writeFileSync(join(dir, '.env'), `CRM_KEY=${KEY}\n`);
  const c = new Controller(() => null);
  c.send = () => undefined;
  partOf(c, 'runtime').startRuntime = async () => undefined;
  controllers.push(c);
  expect((await c.trustAndOpen(dir)).ok).toBe(true);
  await vi.waitFor(() => expect(c.snapshot()).not.toBeNull());
  return c;
}

describe('what an export says before it is shared', () => {
  it('names a private variable whose value is in the website, and its file, never the value', async () => {
    const c = await openProject();
    env.pick = temp('out');
    const clean = await c.exportStatic('folder');
    expect(clean, clean.message).toMatchObject({ ok: true });
    expect(JSON.stringify(clean)).not.toContain('CRM_KEY');
    expect(
      (await c.apply({ operations: [{ type: 'page.create', pageId: 'pg_visit01', title: `Visit ${KEY}`, route: '/visit/' }] })).ok
    ).toBe(true);
    env.pick = temp('out');
    const r = await c.exportStatic('folder');
    expect(r, r.message).toMatchObject({ ok: true });
    // What it says of the variable; its other notes may name the page by its title.
    const said = r.warnings.filter((w) => w.includes('CRM_KEY'));
    expect(said).toEqual([expect.stringMatching(/^The value of CRM_KEY in \.env is written in /)]);
    expect(said.join()).not.toContain(KEY);
  });

  it('says that an editable project leaves its password protected pages open', async () => {
    const c = await openProject();
    const said = async (name: string) => {
      const r = await c.exportSourceTo(join(temp('out'), name), 'folder');
      expect(r, r.message).toMatchObject({ ok: true });
      return JSON.stringify(r);
    };
    expect(await said('open')).not.toContain('Some pages are password protected');
    const made = await c.apply({
      operations: [
        { type: 'page.create', pageId: 'pg_prices01', title: 'Prices', route: '/prices/' },
        { type: 'page.update', pageId: 'pg_prices01', passwordProtected: true }
      ]
    });
    expect(made.ok).toBe(true);
    expect(await said('protected')).toContain(
      'Some pages are password protected, but the editable project doesn’t check the password itself: in a website built from it, anyone with their address can open them.'
    );
  });
});

describe('an export to a folder the app ended during', () => {
  it('leaves no temporary folder once the project is exported there again, and touches no other', async () => {
    const c = await openProject();
    const out = temp('out');
    const dest = join(out, 'site');
    const rename = fsp.rename.bind(fsp);
    const copies = [env.userData, out].map((dir) => ({ dir, copy: join(temp('killed'), 'copy') }));
    // What is on disk just before the temporary folder is renamed into place.
    const spy = vi.spyOn(fsp, 'rename').mockImplementation(async (from, to) => {
      if (to === dest) for (const { dir, copy } of copies) cpSync(dir, copy, { recursive: true });
      return rename(from, to);
    });
    expect((await c.exportSourceTo(dest, 'folder')).ok).toBe(true);
    spy.mockRestore();
    for (const { dir, copy } of copies) {
      rmSync(dir, { recursive: true, force: true });
      cpSync(copy, dir, { recursive: true });
    }
    const left = readdirSync(out).filter((n) => n.endsWith('.tmp'));
    expect(left).toHaveLength(1);
    const other = 'site.0d2f6f0e-3b1c-4c55-9a3e-2f6b8f0f4a11.tmp';
    mkdirSync(join(out, other));
    writeFileSync(join(out, other, 'mine.txt'), 'someone else’s');

    const r = await c.exportSourceTo(join(out, 'site-2'), 'folder');
    expect(r, r.message).toMatchObject({ ok: true });
    expect(readdirSync(out).sort()).toEqual(['site', other, 'site-2'].sort());
    expect(readFileSync(join(out, other, 'mine.txt'), 'utf8')).toBe('someone else’s');
  });

  it('removes a temporary folder only where it was made, never a copy of it elsewhere', async () => {
    const leftovers = new ZipLeftovers(() => env.userData, 'folder');
    const [made, elsewhere] = [temp('made'), temp('elsewhere')];
    let left = '';
    await leftovers.during(join(made, 'site'), async (tmp) => {
      mkdirSync((left = tmp));
      writeFileSync(join(tmp, 'index.html'), 'draft');
    });
    const copy = join(elsewhere, basename(left));
    cpSync(left, copy, { recursive: true });
    expect(await leftovers.clear(elsewhere)).toEqual([]);
    expect(existsSync(join(copy, 'index.html'))).toBe(true);
    // Still recorded where it was made, and cleared there.
    expect(await leftovers.clear(made)).toEqual([]);
    expect(existsSync(left)).toBe(false);
    expect(existsSync(copy)).toBe(true);
  });
});
