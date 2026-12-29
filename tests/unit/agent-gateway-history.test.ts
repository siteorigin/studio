/** Approval for an ordinary step never authorizes changing protected
 * settings, even when that step is part of a longer trip through History. */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, expect, it } from 'vitest';
import type { EditOperation } from '@shared/ops';
import { closeRigs, rig, type Rig } from './helpers/agent-gateway';

afterEach(closeRigs);
const steps = (r: Rig, operation: 'undo' | 'redo', n = 1) =>
  r.call('studio_act', { operation, input: { steps: n, revision: r.session.revision } });
const rename = (name: string): EditOperation => ({ type: 'site.update', name });
async function hand(r: Rig, label: string, ...operations: EditOperation[]) {
  const changed = await r.session.apply({ operations }, { label, source: 'user', codeAllowed: true });
  expect(changed.ok, changed.error?.message).toBe(true);
}
const restore = async (r: Rig, id: string) => {
  const { files, replaced, others } = (await r.session.reviewVersion(id)).review!;
  return r.call('studio_act', {
    operation: 'restore_version',
    input: { id, revision: r.session.revision, reviewed: { files, replaced, others } }
  });
};
const edit = (r: Rig, name: string, mode = 'apply') =>
  r.call('studio_edit', { mode, changes: [{ operation: 'site.update', input: { name } }] });

async function refused(r: Rig, fn: () => ReturnType<typeof steps>, why: RegExp) {
  const site = structuredClone(r.session.state),
    history = r.session.historyInfo(),
    versions = r.session.versionsInfo(),
    revision = r.session.revision;
  const { body, isError } = await fn();
  expect(isError, JSON.stringify(body)).toBe(true);
  expect(body.message).toMatch(why);
  expect(r.session.state).toEqual(site);
  expect(r.session.historyInfo()).toEqual(history);
  expect(r.session.versionsInfo()).toEqual(versions);
  expect(r.session.revision).toBe(revision);
}

it('keeps five author steps and the redo stack intact on refusal, even after another edit', async () => {
  const r = await rig();
  for (let i = 1; i <= 5; i++) await hand(r, 'Summer title ' + i, rename('Summer ' + i));
  await refused(r, () => steps(r, 'undo', 5), /user|author/i);
  expect(r.asked).toHaveLength(1);
  expect(JSON.stringify(r.asked[0])).toMatch(/Summer title 1/);
  expect(JSON.stringify(r.asked[0])).toMatch(/Summer title 5/);
  expect((await edit(r, 'Market')).body.status).toBe('applied');
  expect(r.session.historyInfo().entries.filter((e) => e.applied)).toHaveLength(6);
  expect((await steps(r, 'undo')).body.status).toBe('done');
  expect(r.session.state.site.name).toBe('Summer 5');
  expect(r.asked).toHaveLength(1);
});
it('asks for a mixed selection, and again before redoing the author’s part of it', async () => {
  const r = await rig();
  const start = structuredClone(r.session.state);
  await hand(r, 'Winter hours', rename('Evenings'));
  const { body: draft } = await edit(r, 'Saturdays', 'preview');
  expect(
    (await r.call('studio_finish', { proposal: draft.proposal, proposalVersion: draft.proposalVersion, action: 'apply' })).body.status
  ).toBe('applied');
  r.author.answer = () => 'Undo';
  expect((await steps(r, 'undo', 2)).body.status).toBe('done');
  expect(r.asked).toHaveLength(1);
  expect(r.session.state).toEqual(start);
  r.author.answer = () => null;
  await refused(r, () => steps(r, 'redo'), /user|author/i);
  r.author.answer = () => 'Redo';
  expect((await steps(r, 'redo')).body.status).toBe('done');
  expect(r.session.state.site.name).toBe('Evenings');
  expect((await steps(r, 'redo')).body.status).toBe('done');
  expect(r.session.state.site.name).toBe('Saturdays');
  expect(r.asked).toHaveLength(3);
});
it('keeps the exact range the author reviewed if a further edit lands while the question is open', async () => {
  const r = await rig();
  await hand(r, 'Winter hours', rename('Evenings'));
  r.author.answer = async () => {
    await hand(r, 'Later edit', rename('Later'));
    return 'Undo';
  };
  const result = await steps(r, 'undo');
  expect(result.isError).toBe(true);
  expect(r.asked).toHaveLength(1);
  expect(r.session.state.site.name).toBe('Later');
  expect(r.session.historyInfo().entries.every((e) => e.applied)).toBe(true);
});
it('asks before taking back another assistant’s edit, even though both have the same source', async () => {
  const r = await rig();
  expect((await r.session.apply({ operations: [rename('Winter')] }, { source: 'ai', label: 'Chat changed the name' })).ok).toBe(true);
  await refused(r, () => steps(r, 'undo'), /user|author/i);
  expect(r.asked).toHaveLength(1);
});
it('keeps a declined form destination out of Undo and saved versions even with a general yes', async () => {
  const r = await rig();
  const owner = { kind: 'page' as const, id: r.session.state.site.pageOrder.at(-1)! };
  const nodeId = 'n_mail';
  const setting = (prop: string, value: string) => ({ owner, nodeId, prop, value });
  const endpoint = (value: string): EditOperation => ({ type: 'instance.setProp', ...setting('endpoint', value) });
  const earlier = 'https://spring.example/collect';
  await hand(r, 'Place a form', { type: 'node.insert', owner, componentId: 'contact.form', newNodeId: nodeId });
  await hand(r, 'First address', { type: 'instance.setProp', ...setting('provider', 'endpoint') }, endpoint(earlier));
  const saved = await r.session.saveVersion('Spring');
  await hand(r, 'Current address', endpoint('https://summer.example/collect'));
  const direct = await r.call('studio_edit', { changes: [{ operation: 'instance.setProp', input: setting('endpoint', earlier) }] });
  expect(direct.isError).toBe(true);
  expect(r.asked).toHaveLength(1);
  r.author.answer = (q) => q.choices[0];
  await refused(r, () => steps(r, 'undo'), /author|form/i);
  await refused(r, () => restore(r, saved.id!), /author|form/i);
  expect(r.asked).toHaveLength(1);
});
it.each([{ globalCss: '.shop { padding: 2rem }' }, { headCode: '<script src="https://spring.example/shop.js" defer></script>' }])(
  'checks Developer mode on both directions and saved versions for %j',
  async (code) => {
    const r = await rig();
    r.author.answer = (q) => q.choices[0];
    const prop = Object.keys(code)[0];
    await hand(r, 'Design code', { type: 'site.update', ...code });
    const saved = await r.session.saveVersion('Design');
    await hand(r, 'Remove code', { type: 'site.update', [prop]: '' });
    await refused(r, () => steps(r, 'undo'), /Developer mode/);
    await refused(r, () => restore(r, saved.id!), /Developer mode/);
    expect((await r.session.undo()).ok).toBe(true);
    await refused(r, () => steps(r, 'redo'), /Developer mode/);
    expect(r.asked).toHaveLength(0);
    if (prop === 'headCode') {
      expect((await r.session.redo()).ok).toBe(true);
      r.settings.developerMode = true;
      await refused(r, () => steps(r, 'undo'), /author|code/i);
      await refused(r, () => restore(r, saved.id!), /author|code/i);
      expect(r.asked).toHaveLength(0);
    }
  }
);
it('keeps renewed consent when several steps are redone together', async () => {
  const r = await rig();
  r.author.answer = (q) => q.choices[0];
  const integrations = { googleAnalytics: { measurementId: 'G-SUMMER1234' } };
  await hand(r, 'Ask first', { type: 'site.update', privacyConsent: true, integrations });
  await hand(r, 'Without analytics', { type: 'site.update', integrations: { googleAnalytics: null } });
  await hand(r, 'Stop asking', { type: 'site.update', privacyConsent: false });
  await hand(r, 'With analytics', { type: 'site.update', integrations });
  for (let i = 0; i < 3; i++) expect((await r.session.undo()).ok).toBe(true);
  await refused(r, () => steps(r, 'redo', 3), /consent/i);
  expect(r.asked).toHaveLength(0);
});

it('keeps a version of the author’s work before an approved Undo, even after the next edit replaces Redo', async () => {
  const r = await rig();
  await hand(r, 'Spring title', rename('Kelp Forest'));
  const saved = structuredClone(r.session.state);
  r.author.answer = (q) => q.choices[0];
  const undone = await steps(r, 'undo');
  expect(undone.body.status, JSON.stringify(undone.body)).toBe('done');
  const backup = r.session.versionsInfo().list.find((v) => v.name.includes('agent'));
  expect(backup).toBeDefined();
  expect((await edit(r, 'Rock pools')).body.status).toBe('applied');
  expect(r.session.historyInfo().canRedo).toBe(false);
  const result = await restore(r, backup!.id);
  expect(result.body.status, JSON.stringify(result.body)).toBe('done');
  expect(r.session.state.site.name).toBe(saved.site.name);
  expect(r.session.state.pages).toEqual(saved.pages);
});

it('counts a successful component import receipt as its own, only in the same opening', async () => {
  const r = await rig();
  r.studio.files.importComponent = async () =>
    r.session.apply({ operations: [rename('With a ticker')] }, { label: 'Imported ticker', source: 'user' });
  const imported = await r.call('studio_act', { operation: 'import_component', input: { path: join(r.session.dir, 'ticker.json') } });
  expect(imported.body, JSON.stringify(imported.body)).toMatchObject({ status: 'done', entryId: expect.any(String) });
  expect((await steps(r, 'undo')).body.status).toBe('done');
  expect(r.asked).toHaveLength(0);
  expect((await steps(r, 'redo')).body.status).toBe('done');
  expect(r.asked).toHaveLength(0);
  // An opening can contain the same history as its predecessor.
  r.settings.opening = 'new-opening';
  const signal = new AbortController().signal;
  const { projectId } = (await r.gateway.call('studio_context', {}, signal)).body;
  await refused(
    r,
    () => r.gateway.call('studio_act', { projectId, operation: 'undo', input: { steps: 1, revision: r.session.revision } }, signal),
    /user|author/i
  );
  expect(r.asked).toHaveLength(1);
});

it('checks Developer mode again after the author reviews an endpoint and keeps the code out of the tool reply', async () => {
  const r = await rig();
  const path = 'src/routes/api/lead/+server.ts';
  const file = join(r.session.dir, path);
  const next = 'export const POST = () => new Response("new registration");\n';
  await r.session.beginRun('run_lead');
  expect(await r.session.writeRunFiles('run_lead', [{ path, expected: null, next }])).toEqual({ ok: true });
  expect(await r.session.completeRun('Registration endpoint')).toBe(true);
  await refused(r, () => steps(r, 'undo'), /Developer mode/);
  expect(r.asked).toHaveLength(0);
  r.settings.developerMode = true;
  await refused(r, () => steps(r, 'undo'), /user|author/i);
  expect(readFileSync(file, 'utf8')).toBe(next);
  expect(r.asked.at(-1)?.detail).toContain('Remove ' + path);
  expect(r.asked.at(-1)?.detail).toContain('will not restore the server files');
  r.author.answer = () => 'Undo';
  expect((await steps(r, 'undo')).body.status).toBe('done');
  expect(existsSync(file)).toBe(false);
  r.author.answer = () => {
    r.settings.developerMode = false;
    return 'Redo';
  };
  await refused(r, () => steps(r, 'redo'), /Developer mode/);
  expect(r.asked.at(-1)?.detail).toContain('Restore ' + path);
  expect(r.asked.at(-1)?.detail).toContain(next.trim());
  expect(existsSync(file)).toBe(false);
  r.settings.developerMode = true;
  r.author.answer = () => 'Redo';
  const redone = await steps(r, 'redo');
  expect(redone.body.status, JSON.stringify(redone.body)).toBe('done');
  expect(readFileSync(file, 'utf8')).toBe(next);
  expect(JSON.stringify(redone)).not.toContain('new registration');
});
