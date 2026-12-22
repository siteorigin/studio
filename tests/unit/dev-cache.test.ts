/**
 * `npm run dev` in two checkouts at once: a worktree may link its node_modules to another checkout's, and Vite keeps
 * the packages it prepares for the browser there by default. The second dev server then replaced the files the first
 * was serving, so the editor loaded a second copy of React and stopped ("Cannot read properties of null").
 */
import { relative, resolve, sep } from 'node:path';
import { resolveConfig } from 'vite';
import { describe, expect, it } from 'vitest';
import config from '../../electron.vite.config';

const { root, cacheDir } = (config as unknown as { renderer: { root: string; cacheDir?: string } }).renderer;

describe('the editor’s dev server', () => {
  it('keeps its prepared packages in its own checkout, outside a node_modules another may share', async () => {
    const resolved = await resolveConfig({ configFile: false, root, cacheDir }, 'serve');
    const [top, ...rest] = relative(resolve('.'), resolve(resolved.cacheDir)).split(sep);
    expect(top).toBe('.tmp');
    // Plugins (React's refresh among them) pass over what is in a folder of this name, as they should these packages.
    expect(rest).toContain('node_modules');
  });
});
