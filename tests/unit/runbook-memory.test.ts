import { afterEach, describe, expect, it, vi } from 'vitest';
import Ajv2020 from 'ajv/dist/2020.js';
import { jsonSchema } from '../../src/main/agent-gateway/catalogue';
import { runbookTool } from '../../src/main/project-cli/runbook';
import { guidedEdit, RunbookMemory } from '../../src/main/project-cli/runbook-memory';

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
    const memory = new RunbookMemory();
    const ids = Array.from({ length: 8 }, () => memory.retain({ ...plan }, request).body.prepared as string);
    expect(new Set(ids).size).toBe(8);
    const ajv = new Ajv2020({ strict: false, validateFormats: false });
    const lookup = ajv.compile(runbookTool.inputSchema as object);
    const edit = ajv.compile(jsonSchema(guidedEdit) as object);
    for (const id of ids) {
      expect(id).toMatch(/^r_[\w-]{22}$/);
      const correction = { task: plan.task, prepare: { ...context, reuse: id } };
      expect(lookup(correction)).toBe(true);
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

  it('only remembers an explicit, bounded direct suggestion', () => {
    vi.useFakeTimers();
    const memory = new RunbookMemory();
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
    const memory = new RunbookMemory();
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

  it('preserves requested checks and refuses to move approved copy to a different selector', () => {
    const memory = new RunbookMemory();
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
