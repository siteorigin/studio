/** Send the gateway's positional arguments through the editor's real IPC
 * handlers. An opening, path, source and revision hash are all strings. */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, expect, it, vi } from 'vitest';
import { partOf } from './controller-parts';

const env = vi.hoisted(() => ({ userData: '' }));
vi.mock('electron', () => ({
  app: { isPackaged: false, getPath: () => env.userData, getVersion: () => '0.0.0', getAppPath: () => process.cwd() },
  BrowserWindow: class {},
  dialog: {},
  utilityProcess: {},
  nativeImage: { createFromPath: () => ({ isEmpty: () => true }) },
  shell: { trashItem: async (path: string) => rmSync(path) }
}));
vi.mock('../../src/main/app/preview-requests', () => ({ previewComponents: {}, inspectLayout: {} }));
vi.mock('../../src/main/app/assistant', () => ({ responsiveChecks: {} }));

const { ProjectSession } = await import('../../src/main/project/session');
const { Controller } = await import('../../src/main/controller');
const { createHandle } = await import('../../src/main/ipc-handle');
const { updateSettings } = await import('../../src/main/settings');
const { closeRigs, rig } = await import('./helpers/agent-gateway');
const { Gateway } = await import('../../src/main/agent-gateway/gateway');

const handle = createHandle({
  ipcMain: { handle: () => undefined },
  authorize: () => undefined,
  after: (_authorize, run) => run(),
  trace: () => undefined,
  traced: String,
  quiet: new Set()
});
let controller: InstanceType<typeof Controller>;
vi.doMock('../../src/main/app/services', () => ({
  get controller() {
    return controller;
  }
}));
vi.doMock('../../src/main/app/ipc/handle', () => ({ handle }));
const { registerCodeRequests } = await import('../../src/main/app/ipc/code');
registerCodeRequests();

afterEach(async () => {
  await controller?.close();
  await closeRigs();
  if (env.userData) rmSync(env.userData, { recursive: true, force: true });
});

async function project() {
  env.userData = mkdtempSync(join(tmpdir(), 'studio-code-requests-'));
  const r = await rig({ patience: 30000 });
  await r.session.close();
  const session = await ProjectSession.open(r.session.dir, 'this-window');
  r.studio.session = () => session;
  controller = new Controller(() => null);
  controller.send = () => undefined;
  await partOf<{ attach(s: unknown, workspace: object, runtime: object): Promise<void> }>(controller, 'lifecycle').attach(
    session,
    {},
    { state: 'error', message: 'No preview in this test.' }
  );
  await updateSettings({ developerMode: true });
  r.settings.developerMode = true;
  r.settings.opening = controller.openingKey!;
  mkdirSync(join(session.dir, 'src/lib'), { recursive: true });
  const gateway = new Gateway({ ...r.studio, request: handle.invoke }, { patience: 30000 });
  const signal = new AbortController().signal;
  const { projectId } = (await gateway.call('studio_context', {}, signal)).body;
  const act = async (operation: string, input: object) => (await gateway.call('studio_act', { projectId, operation, input }, signal)).body;
  const read = async (file: string, input: object = {}) =>
    (await gateway.call('studio_read', { operation: 'read_code_file', input: { file, ...input } }, signal)).body;
  const path = (file: string) => join(session.dir, file);
  return { ...r, session, act, read, path };
}

it('renames the open working copy, then creates, reads, saves and deletes its own file with the author', async () => {
  const { session, path, read, act, author, asked } = await project();
  const file = 'src/lib/hours.ts';
  const text = 'export const closing = "17:00";\n';
  const site = session.state.site.name;
  expect(await act('rename_project', { name: 'Harbor hours' })).toMatchObject({ status: 'done' });
  expect(session.state.manifest.workingCopyName).toBe('Harbor hours');
  expect(session.state.site.name).toBe(site);
  expect(await act('create_code_file', { file })).toMatchObject({ status: 'refused' });
  expect(existsSync(path(file))).toBe(false);
  expect(asked.at(-1)?.question).toContain(file);
  author.answer = (q) => q.choices[0];
  const created = await act('create_code_file', { file });
  expect(created, JSON.stringify(created)).toMatchObject({ status: 'done' });
  const empty = await read(file);
  expect(empty).toMatchObject({ text: '', complete: true, hash: expect.any(String) });
  expect(await act('save_code_file', { file, text, hash: empty.hash })).toMatchObject({ status: 'done' });
  expect(asked.at(-1)?.detail).toContain(text.trim());
  expect(readFileSync(path(file), 'utf8')).toBe(text);
  const saved = await read(file);
  expect(saved.text).toBe(text);
  author.answer = () => null;
  expect(await act('delete_code_file', { file, version: saved.version })).toMatchObject({ status: 'refused' });
  expect(asked.at(-1)?.question).toContain('Delete');
  expect(existsSync(path(file))).toBe(true);
  author.answer = () => 'Delete';
  expect(await act('delete_code_file', { file, version: saved.version })).toMatchObject({ status: 'done' });
  expect(existsSync(path(file))).toBe(false);
  expect(asked).toHaveLength(5);
});

it('shows the actual server file, requires an answer and rechecks the disk after an approval', async () => {
  const { read, act, path, asked, author } = await project();
  const file = 'src/hooks.server.ts';
  const before = 'export const title = "Summer";\n';
  writeFileSync(path(file), before);
  const { hash } = await read(file);
  const text = 'export const title = "Autumn";\n';
  const save = () => act('save_code_file', { file, hash, text });
  expect(await save()).toMatchObject({ status: 'refused' });
  expect(asked).toHaveLength(1);
  expect(asked[0].question).toContain(file);
  expect(asked[0].detail).toContain(text.trim());
  expect(readFileSync(path(file), 'utf8')).toBe(before);
  const newer = 'export const title = "Winter";\n';
  author.answer = (q) => {
    writeFileSync(path(file), newer);
    return q.choices[0];
  };
  expect(await save()).toMatchObject({ status: 'refused' });
  expect(readFileSync(path(file), 'utf8')).toBe(newer);
  expect(await save()).toMatchObject({ status: 'refused' });
  expect(asked).toHaveLength(2);
});

it('reads every character of a long file in versioned slices and patches without replacing unseen lines', async () => {
  const { read, act, path, asked, author } = await project();
  const file = 'src/lib/catalogue.ts';
  const start = 'export const quantity = 3;\n';
  const tail = 'export function remaining() { return quantity; }\n';
  const before = start + '// ' + 'a🪴\t"\\'.repeat(8700) + '\n' + tail;
  writeFileSync(path(file), before);
  const first = await read(file);
  expect(first).toMatchObject({ offset: 0, nextOffset: expect.any(Number), complete: false, version: expect.any(String) });
  expect(first).not.toHaveProperty('hash');
  expect(first).not.toHaveProperty('truncated');
  const { version } = first;
  let copy = '';
  let page = first;
  for (let i = 0; i < 20; i++) {
    expect(page.offset).toBe(copy.length);
    expect(page.version).toBe(version);
    expect(page.text).not.toMatch(/[\ud800-\udbff]$/);
    expect(page).not.toHaveProperty('hash');
    expect(JSON.stringify(page).length).toBeLessThan(24000);
    copy += page.text;
    if (page.nextOffset === undefined) break;
    page = await read(file, { offset: page.nextOffset, version });
  }
  expect(copy).toBe(before);
  author.answer = (q) => q.choices[0];
  expect(await act('save_code_file', { file, hash: version, text: first.text })).toMatchObject({ status: 'refused' });
  expect(asked).toHaveLength(0);
  const patch = (find: string, replace: string) => act('patch_code_file', { file, version, changes: [{ find, replace }] });
  for (const find of ['nothing to see', 'a🪴']) expect(await patch(find, 'replaced')).toMatchObject({ status: 'refused' });
  expect(asked).toHaveLength(0);
  expect(readFileSync(path(file), 'utf8')).toBe(before);
  const changed = start.replace('= 3', '= 7');
  const patched = await patch(start, changed);
  expect(patched, JSON.stringify(patched)).toMatchObject({ status: 'done' });
  expect(asked).toHaveLength(1);
  expect(asked[0].detail).toContain(changed.trim());
  expect(readFileSync(path(file), 'utf8')).toBe(before.replace(start, changed));
  expect(await read(file, { offset: first.nextOffset, version })).toMatchObject({ status: 'refused' });
  expect(await patch(tail, '')).toMatchObject({ status: 'refused' });
  expect(asked).toHaveLength(1);
});

it('asks before running project tests, while the built-in compiler does not execute project code', async () => {
  const r = await rig({ answers: { 'project:runCheck': async () => ({ ok: false, message: 'Test stand-in.' }) } });
  r.settings.developerMode = true;
  const start = (task: string) => r.call('studio_act', { operation: 'run_project_check', input: { task } });
  expect((await start('test')).body.status).toBe('refused');
  expect(r.asked).toHaveLength(1);
  expect(r.asked[0].detail).toContain('npm test');
  expect(r.requests).toEqual([]);
  await start('svelte');
  expect(r.asked).toHaveLength(1);
  expect(r.requests).toEqual([{ channel: 'project:runCheck', args: [r.settings.opening, 'svelte'] }]);
  r.author.answer = () => 'Run tests';
  await start('test');
  expect(r.asked).toHaveLength(2);
  expect(r.requests.at(-1)).toEqual({ channel: 'project:runCheck', args: [r.settings.opening, 'test'] });
});
