import { afterEach, describe, expect, it, vi } from 'vitest';
import Ajv2020 from 'ajv/dist/2020.js';
import { jsonSchema } from '../../src/main/agent-gateway/catalogue';
import { briefRows } from '../../src/main/agent-gateway/preparation/feedback';
import { runbookTool } from '../../src/main/project-cli/runbook';
import { PreparedEdits } from '../../src/main/agent-gateway/preparation/plans';
import { SURFACE } from '../../src/main/agent-gateway/surface';

const context = { projectId: 'test', revision: 4, reuse: true as const, values: { name: 'Local' } };
const step = { tool: 'studio_edit' as const, operation: 'update_site_brand', input: { siteName: '$name' } };
const guide = { status: 'guide' as const, goal: 'Change a name', steps: [step], verify: 'Read the name.' };
const plan = { task: guide.goal, context, guide, local: false };
const request = { body: { status: 'needs_input', fields: ['name'] } };
afterEach(() => {
  vi.useRealTimers();
});

describe('local runbook references', () => {
  it('advertises the same short opaque reference for corrections, missing values and previews', () => {
    const memory = new PreparedEdits();
    const ids = Array.from({ length: 8 }, () => memory.retain({ ...plan }, request).body.prepared as string);
    expect(new Set(ids).size).toBe(8);
    const ajv = new Ajv2020({ strict: false, validateFormats: false });
    const lookup = ajv.compile(runbookTool.inputSchema as object);
    const edit = ajv.compile(jsonSchema(SURFACE.studio_edit.schema) as object);
    for (const id of ids) {
      expect(id).toMatch(/^r_[\w-]{22}$/);
      const correction = { task: plan.task, prepare: { ...context, reuse: id } };
      expect(lookup(correction)).toBe(true);
      expect(lookup({ fill: { prepared: id, keep: [1, 12] } })).toBe(true);
      expect(lookup({ fill: { prepared: id, inspect: true } })).toBe(true);
      expect(lookup({ fill: { prepared: id, inspect: false } })).toBe(false);
      expect(lookup({ fill: { prepared: id, keep: [13] } })).toBe(false);
      expect(lookup({ fill: { prepared: id, rows: { 1: { text: 'Update' } } } })).toBe(true);
      expect(edit({ projectId: context.projectId, revision: context.revision, mode: 'preview', changes: id })).toBe(true);
      for (const bad of [id.slice(1), id + 'x', 'planning notes']) {
        expect(lookup({ task: plan.task, prepare: { ...context, reuse: bad } })).toBe(false);
        expect(lookup({ fill: { prepared: bad, rows: { 1: { text: 'Update' } } } })).toBe(false);
        expect(edit({ projectId: context.projectId, revision: context.revision, mode: 'preview', changes: bad })).toBe(false);
      }
    }
    expect(JSON.stringify(runbookTool).length).toBeLessThan(3200);
  });

  it('keeps indistinguishable or clipped field addresses and every word around a change', () => {
    const row = {
      row: 1,
      pageId: 'pg_rooms',
      page: '/rooms/',
      section: 'Rooms',
      label: 'Rates',
      prop: 'plans',
      field: 'price',
      nodeId: 'n_room',
      itemId: 'i_12',
      noteId: 'pin1',
      before: 'from ',
      from: '€80',
      after: ' per night',
      to: '€100'
    };
    const next = { ...row, row: 2, nodeId: 'n_second', itemId: 'i_13', noteId: 'pin2' };
    const short = {
      row: 1,
      page: '/rooms/',
      section: 'Rooms',
      label: 'Rates',
      before: 'from ',
      from: '€80',
      after: ' per night',
      to: '€100'
    };
    expect(briefRows([row])).toEqual([short]);
    expect(briefRows([row, next])).toEqual([row, next]);
    const clipped = { ...row, label: 'Plan…' };
    const section = { ...next, section: 'Other…' };
    expect(briefRows([clipped, section])).toEqual([clipped, section]);
    expect(briefRows([{ ...row, label: '' }])).toBeUndefined();
    expect(briefRows([{ ...row, noteId: undefined }])).toBeUndefined();
    expect(row.nodeId).toBe('n_room');
  });

  it('confirms exactly the reviewed draft and shows any different locations, results or checks in full', async () => {
    const memory = new PreparedEdits();
    const preview = {
      projectId: 'test',
      revision: 4,
      mode: 'preview',
      onlyPages: ['prices'],
      changes: [
        { operation: 'revise_site_text', input: { notesVersion: 'b'.repeat(64), items: [{ noteId: 'first', from: '£50', to: '£52' }] } }
      ]
    };
    const revisions = [
      { row: 1, noteId: 'first', pageId: 'prices', nodeId: 'plans', itemId: 'wheel', field: 'price', from: '£50', to: '£52' }
    ];
    const checked = { structure: 'passed', newProblems: [] };
    const affected = { pageIds: ['prices'] };
    const feedback = { proposed: 1 };
    const draft = {
      status: 'proposed',
      saved: false,
      projectId: 'test',
      fromRevision: 4,
      proposal: 'p_example',
      proposalVersion: 1,
      onlyPages: preview.onlyPages,
      revisions,
      checked,
      affected
    };
    async function stage(extra: Record<string, unknown>) {
      const item = { ...plan, context: { ...context, values: { feedback: 'open' } } };
      const review = memory.retain(item, { body: { preview, status: 'review', revisions, checked, affected, feedback } });
      expect(review.body.revisions).toEqual(revisions);
      expect(review.body).not.toHaveProperty('changes');
      const read = vi.fn(async (tool: string, args: Record<string, unknown>) => {
        if (tool === 'studio_context') return { body: context };
        expect(tool).toBe('studio_edit');
        expect(args).toEqual(preview);
        return { body: { ...draft, ...extra } };
      });
      const reply = await memory.preview(review.body.preview as Record<string, unknown>, read);
      expect(read).toHaveBeenCalledTimes(2);
      return reply.body;
    }
    const confirmed = await stage({});
    expect(confirmed).toMatchObject({
      confirmedRows: 1,
      status: 'proposed',
      proposal: 'p_example',
      proposalVersion: 1,
      saved: false,
      checked,
      affected
    });
    expect(confirmed).not.toHaveProperty('revisions');
    for (const diff of [
      { revisions: [{ ...revisions[0], itemId: 'kiln' }] },
      { revisions: [{ ...revisions[0], to: '£55' }] },
      { revisions: [{ ...revisions[0], noteId: 'other' }] },
      { onlyPages: ['prices', 'home'] },
      { fromRevision: 5 },
      { affected: { pageIds: ['prices', 'home'] } },
      { checked: { ...checked, newProblems: ['unverified'] } }
    ]) {
      const other = await stage(diff);
      expect(other).toMatchObject({ ...draft, ...diff, next: expect.stringMatching(/differ/i) });
      expect(other).not.toHaveProperty('confirmedRows');
    }
  });

  it('only remembers an explicit, bounded direct suggestion', () => {
    vi.useFakeTimers();
    const memory = new PreparedEdits();
    for (const p of [
      { ...plan, context: { ...context, reuse: undefined } },
      { ...plan, context: { ...context, values: { large: 'é'.repeat(132000) } } },
      { ...plan, guide: { ...guide, steps: [{ ...step, operation: 'draft_site_copy' }] } },
      { ...plan, guide: { ...guide, steps: [{ ...step, input: { target: '$selection' } }] } }
    ])
      expect(memory.retain(p, request)).toBe(request);
    expect(vi.getTimerCount()).toBe(0);
  });
  it('limits the number and lifetime of unsent plans and replaces only the keys supplied', () => {
    vi.useFakeTimers();
    const memory = new PreparedEdits();
    const ids = Array.from({ length: 9 }, () => memory.retain({ ...plan }, request).body.prepared as string);
    expect(vi.getTimerCount()).toBe(8);
    const use = (id: string) => memory.resume(id, plan.task, { ...context, reuse: id, values: { title: 'Corrected' } }, false);
    expect(use(ids[0])).toBeUndefined();
    vi.advanceTimersByTime(299999);
    expect(use(ids[1])?.context.values).toEqual({ name: 'Local', title: 'Corrected' });
    expect(use(ids[1])).toBeUndefined();
    vi.advanceTimersByTime(1);
    expect(use(ids[8])).toBeUndefined();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('keeps rejected list answers out of the next attempt and cannot fill a pending or expired request', async () => {
    vi.useFakeTimers();
    const memory = new PreparedEdits();
    const targets = [{ page: '/', values: { name: 'First' } }, { page: '/pots/' }];
    const source = {
      ...plan,
      task: ['First', 'Second'],
      guide: { status: 'list' as const, items: ['First', 'Second'].map((task) => ({ task, guide })) },
      context: { projectId: context.projectId, revision: context.revision, reuse: true as const, targets }
    };
    const prepared = memory.retain(source, { body: { status: 'needs_input', missing: [{ row: 2, fields: ['name'] }] } }).body
      .prepared as string;
    const input = { prepared, rows: { 2: { name: 'Potts' } } };
    const refused = { body: { status: 'unavailable', row: 2 } };
    let release!: () => void;
    const waiting = new Promise<void>((resolve) => {
      release = resolve;
    });
    const slow = vi.fn(async () => {
      await waiting;
      return refused;
    });
    const pending = memory.fill(input, slow);
    expect(await memory.fill(input, slow)).toBeUndefined();
    expect(memory.resume(prepared, source.task, source.context, false)).toBeUndefined();
    release();
    expect((await pending)?.body.prepared).toBe(prepared);
    expect(slow).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(299999);
    const last = memory.fill({ prepared, rows: { 2: { name: 'Pots' } } }, async (_task, _guide, options) => {
      expect(options.targets).toEqual([targets[0], { page: '/pots/', values: { name: 'Pots' } }]);
      return refused;
    });
    vi.advanceTimersByTime(1);
    expect(await last).toEqual(refused);
    expect(await memory.fill(input, slow)).toBeUndefined();
    expect(vi.getTimerCount()).toBe(0);
    expect(targets[1]).toEqual({ page: '/pots/' });
  });

  it('preserves requested checks and refuses to move approved copy to a different selector', () => {
    const memory = new PreparedEdits();
    const focus = { componentId: 'hero.split', equals: { field: 'heading', value: 'current' } };
    const values = { node: 'one', current: 'First', text: 'Approved' };
    const saved = { ...plan, guide: { ...guide, focus }, context: { ...context, render: ['/'], values } };
    const id = memory.retain(saved, request).body.prepared as string;
    const update = (values: Record<string, string>) => memory.resume(id, plan.task, { ...context, reuse: id, values }, false);
    expect(update({ node: 'two' })).toBeUndefined();
    expect(update({ current: 'Second' })).toBeUndefined();
    expect(update({ text: 'Corrected' })?.context).toMatchObject({ render: ['/'], values: { ...values, text: 'Corrected' } });
  });
});
