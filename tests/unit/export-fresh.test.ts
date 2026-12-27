/** An export nobody was asked about replacing a file for never does, however late that file appears (an agent's exports). */
import { afterEach, expect, it, vi } from 'vitest';
import { mkdtempSync, promises as fs, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { applyOperations } from '@pipeline/apply';
import { createStarterState } from '@catalogue/starters';

const env = vi.hoisted(() => ({ userData: '' }));
vi.mock('electron', () => ({
  app: { getVersion: () => 'test', getPath: () => env.userData, getAppPath: () => process.cwd(), isPackaged: false },
  dialog: {},
  shell: {}
}));
const { Controller } = await import('../../src/main/controller');
const { ProjectSession } = await import('../../src/main/project/session');
const { zipDirectory } = await import('../../src/main/zip');
const { placeNew } = await import('../../src/main/project/fsutil');

const ends: Array<() => unknown> = [];
afterEach(async () => {
  vi.restoreAllMocks();
  for (const end of ends.splice(0).reverse()) await end();
});
const temp = () => {
  const dir = mkdtempSync(join(tmpdir(), 'export-fresh-'));
  ends.push(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
};

it('leaves a file that appears as the archive is about to be put in place', async () => {
  const [src, out] = [temp(), temp()];
  writeFileSync(join(src, 'a.txt'), 'a');
  const zip = join(out, 'site.zip');
  const late = async () => writeFileSync(zip, 'theirs');
  await expect(zipDirectory(src, zip, '', late, undefined, undefined, true)).rejects.toMatchObject({ code: 'EEXIST' });
  expect(readFileSync(zip, 'utf8')).toBe('theirs');
  expect(readdirSync(out)).toEqual(['site.zip']);
  // One the author agreed to replace still is.
  await zipDirectory(src, zip, '', late);
  expect(readFileSync(zip, 'latin1').slice(0, 2)).toBe('PK');
});

it('does the same on a drive with no second names for a file', async () => {
  const out = temp();
  const [tmp, dest] = [join(out, 't'), join(out, 'd')];
  vi.spyOn(fs, 'link').mockRejectedValue(Object.assign(new Error('no links'), { code: 'ENOTSUP' }));
  writeFileSync(tmp, 'ours');
  await placeNew(tmp, dest);
  expect(readFileSync(dest, 'utf8')).toBe('ours');
  writeFileSync(tmp, 'again');
  await expect(placeNew(tmp, dest)).rejects.toMatchObject({ code: 'EEXIST' });
  expect(readFileSync(dest, 'utf8')).toBe('ours');
});

it('leaves the destination alone when a failed copy cannot tell who created it', async () => {
  const out = temp();
  const [tmp, dest] = [join(out, 'pending'), join(out, 'site.zip')];
  writeFileSync(tmp, 'ours');
  vi.spyOn(fs, 'link').mockRejectedValue(Object.assign(new Error('no links'), { code: 'ENOTSUP' }));
  vi.spyOn(fs, 'copyFile').mockImplementation(async () => {
    writeFileSync(dest, 'a file that arrived during the copy');
    throw Object.assign(new Error('drive unavailable'), { code: 'EIO' });
  });
  await expect(placeNew(tmp, dest)).rejects.toMatchObject({ code: 'EIO' });
  expect(readFileSync(dest, 'utf8')).toBe('a file that arrived during the copy');
  expect(readFileSync(tmp, 'utf8')).toBe('ours');
});

it('holds for the project and for a component, and says why', async () => {
  env.userData = temp();
  const [dir, out] = [join(temp(), 'site'), temp()];
  const made = applyOperations(createStarterState('blank', 'Coast', false), [{ type: 'component.create', name: 'Card' } as never]);
  const id = made.results[0].definitionId as string;
  await (await ProjectSession.create(dir, made.state)).close();
  const c = new Controller(() => null);
  c.send = () => undefined;
  ends.push(() => c.close());
  expect((await c.trustAndOpen(dir)).ok).toBe(true);
  const file = join(out, 'taken');
  writeFileSync(file, 'theirs');
  const project = await c.exportSourceTo(file, 'zip', undefined, { fresh: true });
  expect(project).toMatchObject({ ok: false, message: expect.stringMatching(/left as it is/) });
  const component = await c.exportComponent(id, file, true);
  expect(component).toMatchObject({ ok: false, message: expect.stringMatching(/exist/i) });
  expect(readFileSync(file, 'utf8')).toBe('theirs');
  expect(readdirSync(out)).toEqual(['taken']);
  expect(await c.exportComponent(id, join(out, 'card.json'), true)).toMatchObject({ ok: true });
  expect(readdirSync(out)).toEqual(['card.json', 'taken']);
});

it('does not start a second write when a drive reports an I/O failure', async () => {
  const out = temp();
  const [tmp, dest] = [join(out, 'temp'), join(out, 'client.zip')];
  writeFileSync(tmp, 'archive');
  vi.spyOn(fs, 'link').mockRejectedValueOnce(Object.assign(new Error('drive unavailable'), { code: 'EIO' }));
  const copy = vi.spyOn(fs, 'copyFile');
  await expect(placeNew(tmp, dest)).rejects.toMatchObject({ code: 'EIO' });
  expect(copy).not.toHaveBeenCalled();
  expect(readdirSync(out)).toEqual(['temp']);
});
