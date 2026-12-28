import { afterEach, expect, it } from 'vitest';
import { generateProject, STYLES_DIR } from '@generator/index';
import { MEDIA_QUERIES } from '@shared/responsive-scopes';
import { closeRigs, findNode, rig, type Rig } from './helpers/agent-gateway';

afterEach(closeRigs);

const operation = 'read_generated_css';
const read = (r: Rig, input: Record<string, unknown>, proposal?: unknown) => r.call('studio_read', { operation, input, proposal });

it('keeps generated CSS behind Developer mode and accepts sheet names instead of file paths', async () => {
  const r = await rig();
  expect((await read(r, { sheet: 'theme' })).body.message).toMatch(/Developer mode/);
  r.settings.developerMode = true;
  for (const input of [
    { sheet: '../other' },
    { sheet: 'site', path: 'src' },
    { sheet: 'route' },
    { sheet: 'route', pageId: 'missing' },
    { sheet: 'tokens', pageId: '/' },
    { sheet: 'global', offset: -1 },
    { sheet: 'site', find: '' }
  ])
    expect((await read(r, input)).isError).toBe(true);
  expect(r.requests).toEqual([]);
});

it('reads the same clean stylesheets as the generator in bounded pieces and can find a rule', async () => {
  const r = await rig();
  r.settings.developerMode = true;
  const files = generateProject(r.session.state);
  for (const sheet of ['tokens', 'theme', 'site', 'components', 'global']) {
    const path = `${STYLES_DIR}/${sheet}.css`;
    const expected = files.get(path)!;
    expect(expected.length).toBeGreaterThan(0);
    const first = (await read(r, { sheet })).body;
    expect(first).toMatchObject({ path, total: expected.length, offset: 0, exists: true });
    expect(first.css).toEqual(expected.slice(0, String(first.css).length));
    expect(String(first.css).length).toBeGreaterThan(0);
    if (first.nextOffset !== undefined) {
      const second = (await read(r, { sheet, hash: first.hash, offset: first.nextOffset })).body;
      expect(second.offset).toEqual(String(first.css).length);
      expect(String(first.css) + second.css).toEqual(expected.slice(0, Number(second.offset) + String(second.css).length));
    }
  }
  const last = files.get(`${STYLES_DIR}/components.css`)!.trimEnd().slice(-90);
  const search = (await read(r, { sheet: 'components', find: last })).body;
  expect(search.found).toBe(true);
  expect(search.css).toContain(last);
  const absent = (await read(r, { sheet: 'components', find: '--this-is-absent' })).body;
  expect(absent.found).toBe(false);
  expect(absent).not.toHaveProperty('css');
});

it('inspects a phone rule before saving, pins subsequent chunks and reports when rules move into site.css', async () => {
  const r = await rig();
  r.settings.developerMode = true;
  const { state } = r.session;
  const pageId = state.site.homePageId;
  const card = findNode(state, pageId, (n) => n.definitionId === 'foundation.features.grid');
  if (!card) throw new Error('Missing features grid');
  const input = { sheet: 'route', pageId };
  const before = (await read(r, input)).body;
  const edit = await r.call('studio_edit', {
    mode: 'preview',
    changes: [
      {
        operation: 'style_element',
        input: {
          target: { pageId, nodeId: card.id, partId: 'grid' },
          scope: 'phone',
          styles: [{ property: 'columns', value: 1 }]
        }
      }
    ]
  });
  const { proposal, proposalVersion } = edit.body;
  const proposed = (await read(r, { ...input, pageId: '/' }, proposal)).body;
  expect(proposed).toMatchObject({ exists: true, saved: false, proposalVersion: 1, splitByRoute: true });
  expect(proposed.hash).not.toBe(before.hash);
  const phone = String(proposed.css).split(`@media ${MEDIA_QUERIES.phone} {`)[1];
  expect(phone?.split('\n}')[0]).toContain('grid-template-columns: repeat(1, minmax(0, 1fr))');
  expect((await read(r, input)).body).toEqual(before);
  const global = (await read(r, { sheet: 'global' })).body;
  const next = await r.call('studio_edit', {
    proposal,
    proposalVersion,
    changes: [{ operation: 'site.update', input: { globalCss: '.price { color: plum }' } }]
  });
  expect(next.body.proposalVersion).toBe(2);
  const merged = (await read(r, input, proposal)).body;
  expect(merged).toMatchObject({ exists: false, splitByRoute: false, proposalVersion: 2 });
  expect(merged.reason).toContain('site.css');
  expect((await read(r, { sheet: 'global', hash: global.hash, offset: 1 }, proposal)).isError).toBe(true);
  const styling = (await read(r, { sheet: 'global' }, proposal)).body;
  expect(styling.css).toContain('.price { color: plum }');
  expect(r.session.state).toBe(state);
});

it('continues through repeated selectors without splitting a Unicode character at either edge', async () => {
  const r = await rig();
  r.settings.developerMode = true;
  const sheet = 'global';
  const initial = (await read(r, { sheet })).body;
  const prefix = '/* ';
  // The leaf straddles the 8000-character cut and the start of the first match's 300-character context.
  const globalCss = prefix + 'a'.repeat(7999 - prefix.length - Number(initial.total)) + '🌿' + 'x'.repeat(295) + ' */\n.leaf{}\n.leaf{}';
  const edit = await r.call('studio_edit', { changes: [{ operation: 'site.update', input: { globalCss } }] });
  expect(edit.body.status, JSON.stringify(edit.body)).toBe('applied');
  const expected = generateProject(r.session.state).get(`${STYLES_DIR}/global.css`)!;
  expect(expected.indexOf('🌿')).toBe(7999);
  const a = (await read(r, { sheet })).body;
  const b = (await read(r, { sheet, hash: a.hash, offset: a.nextOffset })).body;
  expect(String(a.css) + b.css).toEqual(expected);
  expect(a.nextOffset).toBe(expected.indexOf('🌿'));
  const find = '.leaf';
  const match = (await read(r, { sheet, find })).body;
  expect(match.css).toMatch(/^🌿/u);
  expect(match.match).toBe(expected.indexOf(find));
  const next = (await read(r, { sheet, find, hash: match.hash, offset: match.nextOffset })).body;
  expect(next.match).toBe(expected.lastIndexOf(find));
  expect(next).not.toHaveProperty('nextOffset');
});
