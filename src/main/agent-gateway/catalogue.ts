/**
 * The agent gateway's catalogue: everything an agent connected to SiteOrigin Studio can do, once. Each entry says what
 * it does, what it takes and what it touches, and every way in (the compact tools, the typed ones, search, the coverage
 * test) is made from these entries, so there is nothing beside them to keep in step.
 */
import { z } from 'zod';

/**
 * What running an entry can do.
 * - read: nothing changes.
 * - edit: the open project changes, as one step Undo takes back; it can be previewed as a proposal first.
 * - act: something Undo does not take back, or that reaches outside the project: files written, a site published,
 *   packages installed, another project opened.
 */
export type Effect = 'read' | 'edit' | 'act';

/** What part of Studio an entry is about: a coarse shelf for browsing, beside search. */
export const AREAS = [
  'project',
  'page',
  'design',
  'component',
  'content',
  'media',
  'seo',
  'check',
  'version',
  'code',
  'data',
  'shop',
  'publish',
  'review',
  'help',
  'app'
] as const;
export type Area = (typeof AREAS)[number];

/** How an entry is carried out. */
export type Kind =
  /** One of the checked tools Studio's own assistant uses (src/agent/tools.ts). */
  | 'tool'
  /** One raw edit operation (shared/ops.ts). */
  | 'operation'
  /** A batch of proposed edits assembled from model suggestions. Always reviewed before saving. */
  | 'draft'
  /** Corrections to the latest batch of drafts in an existing proposal. */
  | 'revision'
  /** A read of the saved or proposed documents. */
  | 'query'
  /** One of the editor's own requests (shared/ipc-contract.ts). */
  | 'request'
  /** The gateway's own. */
  | 'gateway';

export interface Entry {
  /** Stable: agents, scripts and `related` name it. */
  id: string;
  title: string;
  /** The outcome in a line or two: what an agent chooses by. */
  summary: string;
  /** Everything else worth knowing before a call, given by describe alone. */
  detail?: string;
  effect: Effect;
  area: Area;
  kind: Kind;
  /** Works without a project open. */
  anywhere?: true;
  /** Needs Developer mode. */
  code?: true;
  /** Uses the active Studio One model. */
  local?: true;
  /** Can't be worked out on a copy: it applies at once, and is still one Undo. */
  liveOnly?: true;
  /** Words people use for it that its title and summary don't. */
  keywords?: readonly string[];
  related?: readonly string[];
  schema: z.ZodType;
}

export interface Described {
  id: string;
  title: string;
  description: string;
  effect: Effect;
  area: Area;
  how: string;
  input: unknown;
  previewable?: boolean;
  needs?: string[];
  related?: string[];
}

const HOW: Record<Effect, string> = {
  read: 'studio_read with {operation, input}',
  edit: 'studio_edit with {projectId, revision, changes: [{operation, input}]}',
  act: 'studio_act with {operation, input}'
};

export function jsonSchema(schema: z.ZodType): unknown {
  const as = (reused: 'inline' | 'ref') => {
    const { $schema: _dialect, ...rest } = z.toJSONSchema(schema, { io: 'input', unrepresentable: 'any', reused }) as Record<
      string,
      unknown
    >;
    return rest;
  };
  // Read in place while it is short; a long one says each shape it repeats once.
  const whole = as('inline');
  if (JSON.stringify(whole).length < 6000) return whole;
  const shared = as('ref');
  return JSON.stringify(shared).length < JSON.stringify(whole).length ? shared : whole;
}

/** An input is one object or a choice of objects. Keep each branch's required fields with that branch. */
type ObjectInput = { properties?: Record<string, unknown>; required?: string[] };

function inputFields(input: unknown, fields: readonly string[]) {
  const schema = input as ObjectInput & { anyOf?: ObjectInput[]; oneOf?: ObjectInput[]; $defs?: Record<string, unknown> };
  const requested = new Set(fields);
  const missing = new Set(fields);
  // Large schemas share shapes through local $refs. Copy only the definitions a selected field
  // needs, including their dependencies. The selected objects keep their original reference paths.
  const defs = new Map<string, unknown>();
  function includeReferences(value: unknown): void {
    if (!value || typeof value !== 'object' || !schema.$defs) return;
    for (const [key, nested] of Object.entries(value)) {
      if (key === '$ref' && typeof nested === 'string' && nested.startsWith('#/$defs/')) {
        const name = nested.slice('#/$defs/'.length);
        if (defs.has(name) || !Object.hasOwn(schema.$defs, name)) continue;
        const definition = schema.$defs[name];
        defs.set(name, definition);
        includeReferences(definition);
      } else includeReferences(nested);
    }
  }
  function pick({ properties = {}, required }: ObjectInput) {
    const names = Object.keys(properties);
    const selected = names.filter((name) => requested.has(name));
    for (const name of selected) {
      missing.delete(name);
      includeReferences(properties[name]);
    }
    return {
      names,
      ...(required ? { required } : {}),
      ...(selected.length ? { properties: Object.fromEntries(selected.map((name) => [name, properties[name]])) } : {})
    };
  }
  const result = schema.oneOf ? { oneOf: schema.oneOf.map(pick) } : schema.anyOf ? { anyOf: schema.anyOf.map(pick) } : pick(schema);
  return {
    ...result,
    ...(defs.size ? { $defs: Object.fromEntries(defs) } : {}),
    ...(missing.size ? { notFound: [...missing] } : {})
  };
}

export class Catalogue {
  private readonly entries = new Map<string, Entry>();

  constructor(entries: Iterable<Entry>) {
    for (const e of entries) {
      if (this.entries.has(e.id)) throw new Error(`Two operations are called ${e.id}`);
      this.entries.set(e.id, e);
    }
  }

  all(): Entry[] {
    return [...this.entries.values()];
  }

  get(id: string): Entry | undefined {
    return this.entries.get(id);
  }

  /** Omit the full operation guide and schema only when the caller explicitly asks for a subset. */
  describeFields(id: string, fields: readonly string[]) {
    const contract = this.describe(id);
    if (!contract) return undefined;
    const { input, ...rest } = contract;
    return { ...rest, description: this.entries.get(id)!.summary, partial: true, inputFields: inputFields(input, fields) };
  }

  describe(id: string): Described | undefined {
    const e = this.entries.get(id);
    if (!e) return undefined;
    const needs = [
      ...(e.anywhere ? [] : ['an open project']),
      ...(e.code ? ['Developer mode (Settings, General)'] : []),
      ...(e.local ? ['Studio One active on this computer (can.localAssistant)'] : [])
    ];
    return {
      id: e.id,
      title: e.title,
      description: e.detail ? `${e.summary}\n\n${e.detail}` : e.summary,
      effect: e.effect,
      area: e.area,
      how:
        e.kind === 'revision'
          ? 'studio_edit with {proposal, proposalVersion, changes: [{operation, input}]}'
          : e.kind === 'draft'
            ? 'studio_edit with {projectId, revision, mode:"preview", changes: [{operation, input}]}'
            : e.effect === 'act' && !e.anywhere
              ? 'studio_act with {projectId, operation, input}'
              : HOW[e.effect],
      input: jsonSchema(e.schema),
      ...(e.effect === 'edit' ? { previewable: !e.liveOnly } : {}),
      ...(needs.length ? { needs } : {}),
      ...(e.related?.length ? { related: [...e.related] } : {})
    };
  }
}
