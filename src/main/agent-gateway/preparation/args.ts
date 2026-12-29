/** Contracts shared by the gateway and its optional service client. */
import { z } from 'zod';
import { SURFACE, preparedId } from '../surface';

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
      'check_responsive',
      'review_site_layout'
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
// Live editor selections are always resolved locally, including a reference
// in the list that compare_layout measures. They cannot be reused later.
export function usesSelection(s: z.infer<typeof step>) {
  return (
    s.input.target === '$selection' ||
    (s.tool === 'studio_read' && s.operation === 'compare_layout' && Array.isArray(s.input.refs) && s.input.refs.includes('$selection'))
  );
}

export const guide = z
  .strictObject({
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
  })
  .refine(({ steps, focus, requires }) => {
    // The caller supplies every row, including its page and selectors.
    // Never accept a second change or a wider scope in this template.
    const fields = steps.find((s) => s.tool === 'studio_edit' && s.operation === 'edit_page_fields');
    return (
      !fields || (steps.length === 1 && !focus && !requires && Object.keys(fields.input).length === 1 && fields.input.rows === '$rows')
    );
  });
const values = z.record(name, z.unknown()).optional();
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
  values: values.describe(
    'Omit $. Give node ID, item ID or exact label. For quotes use instruction, acrossArticle for excerpts, or contains with onlyMatch true.'
  )
});

// Keep automatic structural checks to ordinary authoring. In particular,
// never start a model, fetch resources, edit code or run an action on lookup.
export const automatic = new Set([
  'set_text',
  'revise_site_text',
  'edit_page_fields',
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
  'review_site_layout',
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
  // A continuation belongs to the local review. Start a guide from the first batch.
  if (s.operation === 'review_site_layout') return !Object.hasOwn(s.input, 'cursor');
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

export const lookupTask = z.union([
  short,
  z
    .array(short)
    .min(2)
    .max(8)
    .refine((tasks) => tasks.join('').length <= 500)
]);
export const guideContext = z.object({
  projectId: key,
  revision: z.number(),
  can: z.object({
    edit: z.boolean(),
    developerMode: z.boolean().optional(),
    localAssistant: z.object({ ready: z.boolean(), model: key.optional() })
  }),
  proposals: z.array(z.object({ id: key, proposalVersion: z.number().int().positive() })),
  editor: z.object({ selected: z.object({ target: SURFACE.studio_look.schema.shape.target }).nullish() }).optional()
});
export const expected = z.strictObject({
  proposalVersion: z.number().int().positive().nullable().optional(),
  selection: SURFACE.studio_look.schema.shape.target.nullish()
});
export function useDevice(options: z.infer<typeof prepare>, allow: boolean, ready: boolean) {
  const { values } = options;
  return allow && ready && !options.targets && values?.replacements === undefined && values?.onlyMatch !== true;
}
export const guideRequest = z.union([
  z.strictObject({ fill: fillList }),
  z.strictObject({
    task: lookupTask,
    local: z.boolean().optional(),
    prepare,
    template: z.union([guide, changeList]).optional(),
    expected: expected.optional(),
    model: key.optional().describe('Expected Studio One model for a local draft.')
  })
]);

export function helperAdvice(found: z.infer<typeof guide>, allow: boolean, ready: boolean, context?: z.infer<typeof prepare>) {
  const operations = found.steps.flatMap((s) => (s.tool === 'studio_look' ? [] : [s.operation]));
  if (operations.includes('draft_site_copy') || operations.includes('ask_local_assistant')) {
    if (!ready) return false;
    return context
      ? { mode: 'local', reason: 'Review the batch. If Studio One stops, repeat with local false.' }
      : { mode: 'conditional', reason: 'Check can.localAssistant.ready first. If false, repeat with local false.' };
  }
  if (operations.includes('inspect_copy_batch'))
    return {
      mode: 'direct',
      reason:
        context?.values?.onlyMatch === true
          ? 'Studio can find unique literal matches without a model.'
          : allow && !ready && context?.values?.replacements === undefined
            ? 'Studio One is unavailable. Supply the answers directly.'
            : 'Use your own answers. Skip Studio One.'
    };
  if (allow) return { mode: 'direct', reason: 'This task needs no local model.' };
}
