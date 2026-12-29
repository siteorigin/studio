import { join } from 'node:path';
import { tmpdir } from 'node:os';
import sharp from 'sharp';
import { afterEach, expect, it, vi } from 'vitest';
import { closeRigs, rig } from './helpers/agent-gateway';

afterEach(closeRigs);

it('saves a named review edition only to an explicit new HTML path', async () => {
  const r = await rig();
  const path = join(tmpdir(), 'shop review.html');
  const before = structuredClone(r.session.state);
  const save = vi.fn(async (editionId: string, path: string, _signal: AbortSignal) => ({ ok: true, path, editionId }));
  r.studio.files.exportReviewSheet = save;
  const exportSheet = (input: Record<string, unknown>) => r.call('studio_act', { operation: 'export_review_sheet', input });
  for (const input of [
    { path },
    { editionId: 'book', path: 'file.html' },
    { editionId: 'book', path: path + '.js' },
    { editionId: 'book', path, overwrite: true }
  ])
    expect((await exportSheet(input)).isError).toBe(true);
  expect(save).not.toHaveBeenCalled();
  const reply = await exportSheet({ editionId: 'book', path });
  expect(reply).toMatchObject({ body: { status: 'done', path } });
  expect(save).toHaveBeenCalledExactlyOnceWith('book', path, expect.any(AbortSignal));
  expect(r.session.state).toEqual(before);
  expect(r.requests).toEqual([]);
  expect(r.asked).toEqual([]);
});

async function proposed() {
  const r = await rig();
  const home = r.session.state.pages[r.session.state.site.homePageId];
  const target = { owner: { kind: 'page', id: home.id }, nodeId: home.rootIds[0] };
  const edit = { operation: 'set_text', input: { target, text: 'Arborists <North>', field: 'heading' } };
  const { body } = await r.call('studio_edit', { mode: 'preview', changes: [edit] });
  expect(body.status).toBe('proposed');
  const output = vi.fn<typeof r.studio.files.saveProposalReview>(
    async (_path: string, chunks: AsyncIterable<string>, active: () => boolean) => {
      let text = '';
      for await (const chunk of chunks) text += chunk;
      if (!active()) return 'closed' as const;
      html = text;
      return 'written' as const;
    }
  );
  let html = '';
  r.studio.files.saveProposalReview = output;
  const params = {
    path: join(tmpdir(), 'proof.html'),
    proposal: body.proposal,
    proposalVersion: body.proposalVersion,
    pages: [home.id],
    widths: [390, 1280]
  };
  const save = (args: Record<string, unknown> = {}, signal?: AbortSignal) =>
    r.call('studio_act', { operation: 'export_proposal_review', input: { ...params, ...args } }, signal);
  return { r, home, output, save, params, edit, sheet: () => html };
}

it('compares both versions at the requested widths and leaves the proposal open without saving', async () => {
  const { r, home, output, save, params, sheet } = await proposed();
  const before = structuredClone(r.session.state);
  const shoot = vi.spyOn(r.studio, 'shoot');
  const result = await save();
  expect(result.isError, JSON.stringify(result.body)).not.toBe(true);
  expect(result.body).toMatchObject({
    status: 'done',
    path: params.path,
    saved: false,
    proposal: params.proposal,
    proposalVersion: 1,
    pages: [{ route: home.route, changed: [390, 1280], identical: [] }]
  });
  expect(output).toHaveBeenCalledTimes(1);
  expect(shoot.mock.calls.map((c) => c[1])).toEqual([390, 390, 1280, 1280]);
  expect(sheet().match(/<img /g)).toHaveLength(4);
  expect(sheet()).toContain('data:image/jpeg;base64,');
  expect(sheet()).toContain('Proposed');
  expect(sheet()).toContain('Current');
  expect(sheet()).toContain(result.body.reference);
  expect(sheet()).not.toContain('<script');
  expect(sheet()).not.toContain(params.proposal);
  expect(r.session.state).toEqual(before);
  expect((await r.call('studio_finish', { proposal: params.proposal, proposalVersion: 1, action: 'discard' })).body.status).toBe(
    'discarded'
  );
  expect((await save()).isError).toBe(true);
  expect(output).toHaveBeenCalledTimes(1);
});

it('lists unchanged widths explicitly without inventing a visible difference', async () => {
  const { r, save, sheet } = await proposed();
  const original = r.studio.shoot;
  let identical: ReturnType<typeof original> | undefined;
  r.studio.shoot = (...args) => (identical ??= original(...args));
  const result = await save({ widths: [390] });
  expect(result.body).toMatchObject({ pages: [{ changed: [], identical: [390] }] });
  expect(sheet()).not.toContain('<img ');
  expect(sheet()).toContain('No visible difference');
});

it('never writes a partial sheet after a problem on a later size', async () => {
  const { r, save, sheet } = await proposed();
  const original = r.studio.shoot;
  r.studio.shoot = async (...args) =>
    args[1] === 1280 ? { ok: false, reason: 'failed', detail: 'The page did not settle.' } : original(...args);
  const reply = await save();
  expect(reply.isError).toBe(true);
  expect(reply.body.message).toContain('1280 px. The page did not settle.');
  expect(sheet()).toBe('');
});

it('rejects missing or repeated pages, an invalid version or an unsafe output before rendering', async () => {
  const { r, home, save, output } = await proposed();
  const shoot = vi.spyOn(r.studio, 'shoot');
  for (const input of [
    { path: 'any.html' },
    { path: join(tmpdir(), 'file.js') },
    { proposalVersion: undefined },
    { proposalVersion: 2 },
    { pages: [] },
    { pages: [home.id, home.route] },
    { pages: [home.id, '/missing-page/'] },
    { widths: [390, 390] },
    { widths: [100] }
  ]) {
    expect((await save(input)).isError, JSON.stringify(input)).toBe(true);
  }
  expect(shoot).not.toHaveBeenCalled();
  expect(output).not.toHaveBeenCalled();
});

it('prevents an older document from passing for the current site', async () => {
  const { r, save, edit, output } = await proposed();
  const written = await r.call('studio_edit', { changes: [edit] });
  expect(written.isError).not.toBe(true);
  const result = await save();
  expect(result.isError).toBe(true);
  expect(result.body.message).toMatch(/project changed|revision/i);
  expect(output).not.toHaveBeenCalled();
});

it('refuses a new file if the project closed after rendering and before the final write', async () => {
  const { r, save, sheet, output } = await proposed();
  output.mockImplementationOnce(async (_path, chunks, active) => {
    for await (const chunk of chunks) expect(typeof chunk).toBe('string');
    r.settings.opening = null;
    expect(active()).toBe(false);
    return 'closed';
  });
  expect((await save()).isError).toBe(true);
  expect(sheet()).toBe('');
});

it('reports a collision instead of overwriting an existing review', async () => {
  const { output, save } = await proposed();
  output.mockResolvedValueOnce('taken');
  const result = await save();
  expect(result.isError).toBe(true);
  expect(result.body.message).toContain('already');
});

it('keeps distant edits legible without rendering either page twice or showing the unchanged middle', async () => {
  const { r, save, sheet } = await proposed();
  const height = 2850;
  const canvas = sharp({ create: { width: 390, height, channels: 3, background: 'white' } });
  const plain = await canvas.clone().png().toBuffer();
  const marked = await canvas
    .composite(
      [140, 196, 2572].map((top) => ({
        input: { create: { width: 72, height: 11, channels: 3 as const, background: 'navy' } },
        left: 60,
        top
      }))
    )
    .png()
    .toBuffer();
  let n = 0;
  r.studio.shoot = async () => ({ ok: true, height, copy: null, png: n++ === 0 ? marked : plain });
  const result = await save({ widths: [390] });
  expect(result.body).toMatchObject({ pages: [{ changed: [390], identical: [] }] });
  expect(n).toBe(2);
  expect(sheet()).toContain('Detail 1 of 2');
  expect(sheet()).toContain('Detail 2 of 2');
  const images = [...sheet().matchAll(/data:image\/jpeg;base64,([^"]+)/g)];
  expect(images).toHaveLength(4);
  for (const [, data] of images) {
    const { height } = await sharp(Buffer.from(data, 'base64')).metadata();
    expect(height).toBeLessThan(300);
  }
});

it('keeps all new content when a page grows several screens past its original end', async () => {
  const { r, save, sheet } = await proposed();
  let n = 0;
  r.studio.shoot = async (_url, width) => {
    const height = n++ ? 200 : 3600;
    const png = await sharp({ create: { width, height, channels: 3, background: 'white' } })
      .png()
      .toBuffer();
    return { ok: true, height, copy: null, png };
  };
  const result = await save({ widths: [390] });
  expect(result.body).toMatchObject({ pages: [{ changed: [390], identical: [] }] });
  expect(n).toBe(2);
  expect(sheet()).toContain('The current page ends above this area.');
  expect(sheet().match(/<img /g)).toHaveLength(4);
});

it('keeps a page edge close to the change so a header or footer is not cut in half', async () => {
  const { r, save, sheet } = await proposed();
  const height = 940;
  const canvas = sharp({ create: { width: 390, height, channels: 3, background: 'white' } });
  const plain = await canvas.clone().png().toBuffer();
  const ink = { create: { width: 90, height: 16, channels: 3 as const, background: 'teal' } };
  const marked = await canvas
    .composite([
      { input: ink, top: 72, left: 125 },
      { input: ink, top: 852, left: 125 }
    ])
    .png()
    .toBuffer();
  let n = 0;
  r.studio.shoot = async () => ({ ok: true, height, copy: null, png: n++ ? plain : marked });
  expect((await save({ widths: [390] })).isError).not.toBe(true);
  const images = [...sheet().matchAll(/data:image\/jpeg;base64,([^"]+)/g)];
  expect(images).toHaveLength(4);
  for (const [, data] of images) {
    const { width, height } = await sharp(Buffer.from(data, 'base64')).metadata();
    expect(width).toBe(390);
    expect(height).toBe(72 + 16 + 36);
  }
});
