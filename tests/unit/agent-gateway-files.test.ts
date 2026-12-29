import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { afterEach, expect, it } from 'vitest';
import { closeRigs, rig } from './helpers/agent-gateway';

afterEach(closeRigs);

it('does not disclose an import or copy local files without an answer about those files', async () => {
  const r = await rig({
    answers: {
      'project:reviewContentImport': () => ({ ok: true, rows: [['Saturday', '9 to 5']] }),
      'project:importAssets': () => ({ ok: true, assetIds: ['map'] }),
      'project:locateAsset': () => ({ ok: true })
    }
  });
  const path = join(tmpdir(), 'opening hours.csv');
  const review = () => r.call('studio_read', { operation: 'review_content_import', input: { source: { path } } });
  const paths = [join(tmpdir(), 'map.png'), join(tmpdir(), 'booklet.pdf')];
  const copy = () => r.call('studio_act', { operation: 'import_files', input: { paths } });
  const relink = () => r.call('studio_act', { operation: 'relink_asset', input: { assetId: 'map', path: paths[0] } });
  for (const request of [review, copy, relink]) expect((await request()).isError).toBe(true);
  expect(r.requests).toEqual([]);
  expect(r.asked).toHaveLength(3);
  expect(r.asked[0].detail).toContain(path);
  expect(r.asked[1].detail).toContain(paths[0]);
  expect(r.asked[1].detail).toContain(paths[1]);
  expect(r.asked[2].detail).toContain(paths[0]);
  r.author.answer = (q) => q.choices[0];
  expect((await review()).body.rows).toEqual([['Saturday', '9 to 5']]);
  expect((await copy()).body.assetIds).toEqual(['map']);
  expect((await relink()).body.status).toBe('done');
  expect(r.requests.map((r) => r.channel)).toEqual(['project:reviewContentImport', 'project:importAssets', 'project:locateAsset']);
  expect(r.asked).toHaveLength(6);
});

it('does not resolve a relative project destination against the desktop process', async () => {
  const r = await rig();
  const result = await r.call('studio_act', { operation: 'create_project', input: { parentDir: 'local', name: 'Local' } });
  expect(result.isError).toBe(true);
  expect(result.body.message).toMatch(/absolute path/);
  expect(r.requests).toHaveLength(0);
});

it('only replaces the library copy that the author agreed to replace', async () => {
  let saved = false;
  const r = await rig({
    answers: {
      'project:savedComponents': () => (saved ? [{ name: 'Hours for winter', source: 'component1', digest: 'digest1' }] : []),
      'project:saveComponentToLibrary': () => ({ ok: true })
    }
  });
  const save = () => r.call('studio_act', { operation: 'save_component_to_library', input: { definitionId: 'component1' } });
  expect((await save()).body.status).toBe('done');
  expect(r.requests.at(-1)?.args).toEqual(['component1', r.settings.opening, null]);
  expect(r.asked).toHaveLength(0);
  saved = true;
  expect((await save()).isError).toBe(true);
  expect(r.asked[0].question).toContain('Hours for winter');
  expect(r.requests.at(-1)?.channel).toBe('project:savedComponents');
  r.author.answer = (q) => q.choices[0];
  expect((await save()).body.status).toBe('done');
  expect(r.requests.at(-1)?.args).toEqual(['component1', r.settings.opening, 'digest1']);
});
