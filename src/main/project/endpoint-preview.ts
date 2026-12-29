/** SvelteKit collects added and removed routes after Vite sees the files.
 * Wait for the dev route table before sending an approved endpoint test.
 * Even a probe with OPTIONS could run the site's own hooks. */
import { readFile, stat } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { projectFile } from './code-files';

async function previewLists(dir: string, ids: string[]) {
  const file = await projectFile(dir, '.svelte-kit/generated/dev/app-manifest.js');
  if (!file.ok || (await stat(file.abs)).size > 16 * 1024 * 1024) return false;
  // Only read the array SvelteKit emits. Never import project JavaScript here.
  const source = await readFile(file.abs, 'utf8');
  const table = /^export const routes\s*=\s*(\[[\s\S]*?\n\]);/m.exec(source);
  if (!table) return false;
  const routes: unknown = JSON.parse(table[1]);
  if (!Array.isArray(routes)) return false;
  const endpoints = new Set(routes.filter((r) => r?.endpoint === true).map((r) => r.id));
  return ids.every((id) => endpoints.has(id));
}

export async function waitForPreviewEndpoints(dir: string, files: string[], live: () => boolean, timeoutMs = 5000): Promise<boolean> {
  // Manifest IDs include route groups, unlike public URLs.
  const ids = files.map((file) => '/' + file.split('/').slice(2, -1).join('/'));
  const until = Date.now() + timeoutMs;
  while (live()) {
    if (await previewLists(dir, ids).catch(() => false)) return live();
    if (Date.now() >= until) return false;
    await delay(50);
  }
  return false;
}
