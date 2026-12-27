/** Contracts shared by the gateway and its optional service client. */
import { z } from 'zod';
import { SURFACE } from '../surface';

const key = z.string().min(1);
export const slotName = (value: unknown) => (typeof value === 'string' && /^\$[a-zA-Z]\w*$/.test(value) ? value.slice(1) : undefined);

const name = z.string().regex(/^[A-Za-z][\w.]{0,79}$/);
const input = z.record(z.string(), z.json());
const short = z.string().trim().min(1).max(500);
const step = z.union([
  z.strictObject({
    tool: z.literal('studio_look'),
    input: input.refine((v) => !Object.hasOwn(v, 'proposal') || v.proposal === '$proposal')
  }),
  z.strictObject({
    tool: z.literal('studio_read'),
    operation: z.enum([
      'inspect_outline',
      'inspect_layout',
      'compare_layout',
      'inspect_component',
      'read_component',
      'read_source',
      'check_journey',
      'check_responsive'
    ]),
    proposal: z.literal('$proposal'),
    input
  }),
  // A guide can describe how to select answers. The caller must choose
  // numbered quotations after inspecting this revision in Studio.
  z
    .strictObject({ tool: z.enum(['studio_read', 'studio_edit']), operation: name, input })
    .refine(({ operation, input }) => operation !== 'draft_site_copy' || (input.task !== 'quotes' && !('picks' in input)))
]);
export const guide = z.strictObject({
  status: z.literal('guide'),
  goal: short,
  requires: z.strictObject({ blank: z.literal(true), theme: z.string().regex(/^[a-z0-9][\w.-]{0,79}$/i) }).optional(),
  fields: z.record(name, short).optional(),
  focus: z
    .strictObject({
      componentId: name,
      route: short.optional(),
      equals: z.strictObject({ field: name, value: name }).optional(),
      item: z.strictObject({ list: name, field: name }).optional()
    })
    .optional(),
  steps: z
    .array(step)
    .min(1)
    .max(8)
    .refine((steps) => steps.every(permitted)),
  verify: short
});
const values = z.record(name, z.unknown()).optional();
// A connection-local reference to an unsaved plan, distinct from proposal IDs.
export const preparedId = z.string().regex(/^r_[\w-]{22}$/);
export const prepare = z.strictObject({
  projectId: key,
  revision: z.number().int().nonnegative(),
  render: SURFACE.studio_edit.schema.shape.render.describe('Page IDs or routes. Device drafts wait for preview.'),
  reuse: z
    .union([z.literal(true), preparedId])
    .optional()
    .describe('True keeps a direct plan for 5 min. Revise by ID or send preview to studio_edit.'),
  page: key.optional().describe('Limit to page ID or route.'),
  targets: z
    .array(z.strictObject({ page: key, values }))
    .min(2)
    .max(8)
    .optional()
    .describe('One per task in order. Omit outer page and values.'),
  reviewShared: z.literal(true).optional().describe('Review wider effects.'),
  values: values.describe('Omit $. Give node ID, item ID or exact label. For quotes use instruction or contains with onlyMatch true.')
});

// Keep automatic structural checks to ordinary authoring. In particular,
// never start a model, fetch resources, edit code or run an action on lookup.
export const automatic = new Set([
  'set_text',
  'revise_site_text',
  'set_content',
  'style_element',
  'edit_list',
  'update_page_seo',
  'update_site_seo',
  'update_site_brand',
  'page.update',
  'entry.update',
  'page.create',
  'page.duplicate',
  'redirect.add',
  'upsert_page_with_sections',
  'upsert_collection_entry',
  'edit_entry_text',
  'define_collection',
  'collection.update',
  'update_archive_seo',
  'collection.createTerm',
  'asset.update',
  'update_project_brief'
]);
// Read effects can include network access and importing local files. Only
// suggest explicitly supported inspections, including on plain lookups.
const inspections = new Set([
  'audit_performance',
  'audit_seo',
  'check_journey',
  'check_launch',
  'check_responsive',
  'compare_layout',
  'find_references',
  'find_section',
  'inspect_component',
  'inspect_copy_batch',
  'inspect_element',
  'inspect_layout',
  'inspect_outline',
  'inspect_styles',
  'inspect_unresolved_shopify_bindings',
  'list_collection_entries',
  'list_history',
  'list_notes',
  'list_review_editions',
  'list_saved_components',
  'list_saved_styles',
  'list_themes',
  'list_versions',
  'publishing_status',
  'read_collection_entry',
  'read_component',
  'read_layout',
  'read_page',
  'read_project',
  'read_site_authors',
  'read_source',
  'review_version',
  'search_assets',
  'search_components',
  'search_help',
  'search_site_content',
  'validate_project',
  'view_asset'
]);

function permitted(s: z.infer<typeof step>) {
  if (s.tool === 'studio_look') return true;
  if (s.tool === 'studio_edit') return automatic.has(s.operation) || s.operation === 'draft_site_copy';
  if (s.operation === 'ask_local_assistant') return !!slotName(s.input.question);
  return inspections.has(s.operation);
}

export const changeList = z.strictObject({
  status: z.literal('list'),
  items: z
    .array(z.strictObject({ task: z.string().min(1).max(500), guide }))
    .min(2)
    .max(8)
});

export const pick = z.strictObject({ matchId: z.string().min(1).max(1000) });

export const fillList = z
  .strictObject({
    prepared: preparedId,
    inspect: z.literal(true).optional(),
    keep: z.array(z.number().int().min(1).max(12)).min(1).max(12).optional(),
    // A task list has eight rows. Copy changes can ask for up to twelve
    // locations, each a single match ID.
    rows: z
      .record(z.string().regex(/^(?:[1-9]|1[0-2])$/), z.record(z.string(), z.unknown()))
      .refine(
        (rows) => Object.keys(rows).every((row) => Number(row) <= 8) || Object.values(rows).every((row) => pick.safeParse(row).success)
      )
      .optional()
  })
  .refine((a) => [a.keep, a.rows, a.inspect].filter((v) => v !== undefined).length === 1);

const edit = SURFACE.studio_edit.schema;
export const guidedEdit = edit.extend({
  changes: z.union([edit.shape.changes, preparedId.describe('Use the exact preview from studio_runbook.')])
});
