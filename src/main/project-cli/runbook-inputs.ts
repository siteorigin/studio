/**
 * Project-specific details stay in this process. Read only the caller's
 * project and page. Check supported edits on a disposable copy. A
 * suggestion never acquires permission to save, import or run code.
 */
import { isDeepStrictEqual } from 'node:util';
import { z } from 'zod';
import {
  COMPARE_LAYOUT_ARGS,
  compareLayoutProblem,
  INSPECT_COMPONENT_ARGS,
  componentInspectionTarget,
  PREVIEW_LAYOUT_ARGS
} from '@agent/layout-args';
import { READ_COMPONENT_ARGS, componentReadProblem } from '@agent/component-args';
import { READ_SOURCE_ARGS, sourceReadProblem } from '@agent/source-args';
import { normalizeRoute, validateRoute } from '@shared/routes';
import { textRevisions } from '../agent-gateway/text-revision-args';
import type { Reply } from '../agent-gateway/gateway';
import { OUTLINE_ARGS, outlineProblem } from '../agent-gateway/outline-args';
import { JOURNEY_ARGS } from '../agent-gateway/journey-args';
import { RESPONSIVE_ARGS } from '../agent-gateway/responsive-args';
import { lookProblem, SURFACE } from '../agent-gateway/surface';
import { inputSources, type InputSource, resolved, slotName } from './runbook-sources';
import { prepareBatch } from './runbook-batch';
import { isFeedback, prepareFeedback } from './runbook-feedback';

const key = z.string().min(1);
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

const pageRef = z.object({ id: key, route: key });
const pageSearch = z.object({
  projectId: key,
  revision: z.number(),
  pageIndex: z.object({ offset: z.literal(0), items: z.array(pageRef) })
});
const project = z.object({
  projectId: key,
  revision: z.number(),
  can: z.object({
    edit: z.boolean(),
    developerMode: z.boolean().optional(),
    localAssistant: z.object({ ready: z.boolean(), model: key.optional() })
  }),
  pages: z.array(pageRef),
  morePages: z.number().int().nonnegative().optional(),
  proposals: z.array(z.object({ id: key, proposalVersion: z.number().int().positive() })),
  editor: z.object({ selected: z.object({ target: SURFACE.studio_look.schema.shape.target }).nullish() }).optional()
});
const contracts = z.object({ operations: z.array(z.object({ id: key, effect: key, previewable: z.boolean().optional() })) });
const baseResult = { projectId: key, revision: z.number() };
const sectionResult = z.discriminatedUnion('status', [
  z.object({
    ...baseResult,
    status: z.literal('matched'),
    componentId: key,
    definitionId: key,
    target: z.object({ pageId: key, nodeId: key, itemId: key.optional() })
  }),
  z.object({
    ...baseResult,
    status: z.literal('choose'),
    pageId: key,
    sections: z
      .array(z.object({ node: key, heading: z.string().optional() }))
      .min(1)
      .max(8),
    moreSections: z.number().int().positive().optional()
  }),
  z.object({
    ...baseResult,
    status: z.literal('choose_item'),
    pageId: key,
    nodeId: key,
    items: z
      .array(z.object({ id: key, index: z.number().int().nonnegative(), label: z.string().optional() }))
      .min(1)
      .max(8),
    moreItems: z.number().int().positive().optional()
  })
]);
// A site starter may replace the home page, shared styles and navigation.
// Count actual roots, including sections with no copy. A page with no
// visible text can still contain a design the owner wants to keep.
const emptyProject = z.object({
  pages: z.tuple([z.object({ id: key, route: z.literal('/'), sections: z.literal(0), draft: z.literal(false).optional() })]),
  morePages: z.literal(0).optional(),
  theme: z.object({ id: key }),
  homePageId: key,
  revision: z.number(),
  projectId: key
});
const emptyContext = z.object({
  pages: z.tuple([z.object({ id: key, route: z.literal('/') })]),
  morePages: z.literal(0).optional(),
  collections: z.array(z.unknown()).length(0),
  proposals: z.array(z.unknown()).length(0),
  fileConflicts: z.array(z.unknown()).length(0).optional()
});
export type Read = (
  tool: 'studio_context' | 'studio_read' | 'studio_describe' | 'studio_edit',
  args: Record<string, unknown>
) => Promise<Reply>;
type Prepare = z.infer<typeof prepare>;
type Guide = z.infer<typeof guide>;

const unavailable = (message: string): Reply => ({ body: { status: 'unavailable', message } });
const stale = () => unavailable('The project or revision changed. Read studio_context again.');

// Keep automatic structural checks to ordinary authoring. In particular,
// never start a model, fetch resources, edit code or run an action on lookup.
const automatic = new Set([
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

const evidence = z.object({
  projectId: key,
  revision: z.number(),
  status: z.literal('checked'),
  saved: z.literal(false),
  revisions: z.array(z.looseObject({ row: z.number().int(), from: z.string(), to: z.string(), pageId: key, nodeId: key })).optional(),
  checked: z.object({ structure: z.literal('passed'), newProblems: z.array(z.unknown()) }),
  rendered: z
    .looseObject({
      complete: z.boolean(),
      review: z.boolean(),
      pages: z.array(z.looseObject({ page: key }))
    })
    .optional(),
  affected: z.looseObject({ pageIds: z.array(key), createdPages: z.array(z.unknown()).optional() })
});

type DirectPlan = {
  preview: {
    projectId: string;
    revision: number;
    mode: 'preview';
    onlyPages?: string[];
    changes: Array<{ operation: string; input: Record<string, unknown> }>;
  };
  details: Record<string, unknown> & {
    sources?: InputSource[];
    suggestedChecks?: { afterChanges: number; step: Guide['steps'][number] }[];
  };
  review: boolean;
  pages?: string[];
};

async function lookupPage(ctx: z.infer<typeof project>, selector: string, read: Read) {
  // Match either spelling of a complete path without converting partial
  // titles, IDs or malformed paths into a different valid address.
  if (selector.startsWith('/') && !selector.endsWith('/')) selector += '/';
  const exact = (p: z.infer<typeof pageRef>) => p.id === selector || p.route === selector;
  let matches = ctx.pages.filter(exact);
  if (!matches.length && ctx.morePages) {
    // pageIndex returns exact IDs and routes ahead of partial matches. One
    // local read is enough even if the page has hundreds of descendants.
    const reply = await read('studio_read', { operation: 'read_project', input: { sections: ['pageIndex'], pageQuery: selector } });
    if (reply.isError) return reply;
    const found = pageSearch.safeParse(reply.body);
    if (!found.success || found.data.projectId !== ctx.projectId || found.data.revision !== ctx.revision) return stale();
    matches = found.data.pageIndex.items.filter(exact);
  }
  return matches.length === 1 ? matches[0] : unavailable('Give an exact page ID or route from read_project with sections ["pageIndex"].');
}

export async function bindGuide(
  opts: Prepare,
  allowLocal: boolean,
  lookup: (local: boolean) => Promise<Guide | undefined>,
  read: Read
): Promise<Reply | DirectPlan> {
  const { projectId, revision, values = {} } = opts;
  const start = await read('studio_context', {});
  if (start.isError) return start;
  const ctx = project.safeParse(start.body);
  if (!ctx.success || ctx.data.projectId !== projectId || ctx.data.revision !== revision) return stale();
  const { can, editor } = ctx.data;
  const fresh = async () => {
    const latest = project.safeParse((await read('studio_context', {})).body);
    return latest.success && latest.data.projectId === projectId && latest.data.revision === revision ? latest.data : undefined;
  };
  const exact = values.onlyMatch === true;
  let local = allowLocal && can.localAssistant.ready && values.replacements === undefined && !exact;
  let found = await lookup(local);
  if (!found) return unavailable('No guide. Continue with studio_find.');
  if (local && found.steps.some((s) => s.tool === 'studio_edit' && s.operation === 'draft_site_copy')) {
    const current = await fresh();
    if (!current) return stale();
    if (!current.can.localAssistant.ready || current.can.localAssistant.model !== can.localAssistant.model) {
      const direct = await lookup(false);
      if (!direct || direct.goal !== found.goal) return unavailable('Studio One changed. Continue with local false.');
      found = direct;
      local = false;
    }
  }
  const { goal, focus, steps, verify, requires, fields: hints } = found;
  // A service can suggest checking replacements but cannot supply a
  // phrase, page or match ID. The caller must supply the complete list.
  const revisions = steps.some((s) => s.tool === 'studio_edit' && s.operation === 'revise_site_text');
  const feedback = revisions && !focus && !requires && isFeedback(steps);
  if (['feedback', 'reviewFile', 'briefReview'].some((field) => Object.hasOwn(values, field)) && !feedback)
    return unavailable('Choose a feedback guide to review notes.');
  if (!feedback && revisions && (steps.length !== 1 || focus || requires || !isDeepStrictEqual(steps[0].input, { items: '$items' })))
    return unavailable('Use one revise_site_text step with the local items.');
  // A source review returns steps for the client. Never fetch code or
  // prepare a change on the assumption that the caller reviewed it.
  const source = steps.some((s) => s.tool === 'studio_read' && s.operation === 'read_source');
  const codeUnavailable = () => unavailable('Reading component source requires Developer mode. Use read_component for the design.');
  if (source && !can.developerMode) return codeUnavailable();
  if (source && steps.some((s) => s.tool === 'studio_edit')) return unavailable('Review the source before planning edits locally.');
  const builds = steps.filter((s) => s.tool === 'studio_edit' && s.operation === 'upsert_page_with_sections');
  if (builds.length > 1 && !requires)
    return unavailable('Review multi-page edits with studio_describe before building on an existing site.');
  if (requires) {
    const empty = emptyContext.safeParse(start.body);
    const message =
      'Use a blank project with the ' + requires.theme + ' theme, one empty home page, no collections and no pending proposals.';
    if (!empty.success || opts.page || focus) return unavailable(message);
    const details = await read('studio_read', { operation: 'read_project', input: {} });
    if (details.isError) return details;
    const blank = emptyProject.safeParse(details.body);
    if (!blank.success) return unavailable(message);
    const info = blank.data;
    if (info.projectId !== projectId || info.revision !== revision || info.pages[0].id !== empty.data.pages[0].id) return stale();
    if (info.theme.id !== requires.theme || info.homePageId !== info.pages[0].id) return unavailable(message);
  }
  const operations = steps.flatMap((s) => (s.tool === 'studio_look' ? [] : [s.operation]));
  if (operations.length) {
    const described = await read('studio_describe', { operations: [...new Set(operations)], fields: [] });
    const list = contracts.safeParse(described.body);
    if (
      described.isError ||
      !list.success ||
      steps.some(
        (s) =>
          s.tool !== 'studio_look' &&
          !list.data.operations.some(
            (op) => op.id === s.operation && 'studio_' + op.effect === s.tool && (s.tool !== 'studio_edit' || op.previewable !== false)
          )
      )
    )
      return unavailable('A suggested operation is unavailable. Use studio_find.');
  }
  // Keep answers separate from addresses. In particular "$heading" can
  // name the text being supplied and the target of a write in the same step.
  const selectedSteps = steps.filter((s) => s.input.target === '$selection');
  const reserved = [
    'page',
    ...(selectedSteps.length ? [] : ['selection']),
    ...(opts.page ? ['route', 'owner'] : []),
    ...(focus ? ['target', 'ref', 'section', 'definition'] : [])
  ];
  const collision = reserved.find((key) => Object.hasOwn(values, key));
  if (collision)
    return unavailable(
      'values.' + collision + ' is supplied by Studio here. Use prepare.page for a page and values.node or values.item for a placement.'
    );
  const bindings = new Map<string, unknown>();
  const missing = (fields: string[]): Reply => {
    const notes = Object.entries(hints ?? {}).filter(([field]) => fields.includes(field));
    return { body: { status: 'needs_input', goal, fields, ...(notes.length ? { hints: Object.fromEntries(notes) } : {}), verify } };
  };
  if (feedback) {
    if (!Object.hasOwn(values, 'feedback')) return missing(['feedback']);
    if (!can.edit) return unavailable('Editing is disabled for this project.');
  }
  const requested = opts.page ? await lookupPage(ctx.data, opts.page, read) : undefined;
  if (requested && 'body' in requested) return requested;
  if (feedback) return prepareFeedback(opts, requested?.id, { goal, verify }, read, checkPlan);
  let pageId: string | undefined;
  if (requested) {
    const { id, route } = requested;
    if (focus?.route && route !== focus.route) return unavailable('The selected page does not match this guide.');
    pageId = id;
    const owner = { kind: 'page', id };
    bindings.set('page', id).set('route', route).set('owner', owner);
    if (focus) {
      const { equals: match, item } = focus;
      const expected = match ? values[match.value] : undefined;
      if (Object.hasOwn(values, 'node') && (typeof values.node !== 'string' || !values.node.trim()))
        return unavailable('Choose a section ID from find_section.');
      if (match && expected !== undefined && typeof expected !== 'string') return unavailable('Supply the exact text to match.');
      if (item && values.item !== undefined && typeof values.item !== 'string') return unavailable('Supply a list item ID or label.');
      const result = await read('studio_read', {
        operation: 'find_section',
        input: {
          pageId,
          componentId: focus.componentId,
          ...(values.node !== undefined ? { nodeId: values.node } : {}),
          ...(match && expected !== undefined ? { equals: { field: match.field, value: expected } } : {}),
          ...(item ? { item: { ...item, value: values.item } } : {})
        }
      });
      if (result.isError) return typeof result.body.message === 'string' ? unavailable(result.body.message) : result;
      const current = sectionResult.safeParse(result.body);
      if (!current.success) return unavailable('Check the section with find_section.');
      const { data } = current;
      if (data.projectId !== projectId || data.revision !== revision) return stale();
      if (data.status === 'choose') {
        if (data.pageId !== pageId) return stale();
        return {
          body: {
            ...missing(['node']).body,
            sections: data.sections,
            ...(data.moreSections ? { moreSections: data.moreSections } : {}),
            hints: { node: 'Choose a section ID. Use find_section for more placements. Ask the author if uncertain.' }
          }
        };
      }
      if (data.status === 'choose_item') {
        if (!item || data.pageId !== pageId || (values.node !== undefined && values.node !== data.nodeId)) return stale();
        const message = 'Choose the item ID. Use find_section for more choices. Ask the author if uncertain.';
        const request = values.item === undefined ? { ...missing(['item']).body, hints: { item: message } } : unavailable(message).body;
        return { body: { ...request, items: data.items, ...(data.moreItems ? { moreItems: data.moreItems } : {}) } };
      }
      if (match && expected === undefined) return missing([match.value]);
      if (item && values.item === undefined) return missing(['item']);
      const { nodeId, itemId } = data.target;
      if (
        data.target.pageId !== pageId ||
        data.componentId !== focus.componentId ||
        (values.node !== undefined && values.node !== nodeId) ||
        !!item !== !!itemId
      )
        return stale();
      bindings
        .set('node', nodeId)
        .set('section', data.componentId)
        .set('definition', data.definitionId)
        .set('target', { pageId, nodeId })
        .set('ref', { owner, nodeId })
        .set('heading', { owner, nodeId, partId: 'heading' });
      if (itemId) bindings.set('item', itemId);
    }
  } else if (focus) return missing(['page']);
  if (selectedSteps.length) {
    const target = editor?.selected?.target;
    if (
      target?.owner?.kind !== 'page' ||
      (pageId && pageId !== target.owner.id) ||
      selectedSteps.some(
        (s) =>
          s.tool === 'studio_edit' && s.operation === 'set_text' && (target.itemId || !target.partId || target.partId !== s.input.field)
      )
    )
      return unavailable('Select the requested part on its page, then read studio_context again.');
    // The caller may narrow the selection to a known placement or exact
    // part. Studio still supplies the actual selected target.
    if (
      values.selection !== undefined &&
      !isDeepStrictEqual(values.selection, target) &&
      !isDeepStrictEqual(values.selection, { owner: target.owner, nodeId: target.nodeId })
    )
      return unavailable('values.selection does not match the active selection. Read studio_context again.');
    // A click changes the selection without changing the project revision.
    if (!isDeepStrictEqual((await fresh())?.editor?.selected, editor?.selected))
      return unavailable('The selection changed. Read studio_context again.');
    pageId = target.owner.id;
    bindings.set('selection', target);
  }
  const fields = new Set<string>();
  // Substitute complete values once. A literal "$price" in user copy is data.
  const bound = JSON.parse(JSON.stringify(steps), (_k, value: unknown) => {
    const slot = slotName(value);
    if (!slot) return value;
    if (resolved(bindings, slot, _k)) return bindings.get(slot);
    if (Object.hasOwn(values, slot)) return values[slot];
    fields.add(slot);
    return value;
  }) as Guide['steps'];
  if (fields.size) return missing([...fields]);
  let proposal: z.infer<typeof project>['proposals'][number] | undefined;
  for (const step of bound) {
    const id = step.tool === 'studio_look' ? step.input.proposal : 'proposal' in step ? step.proposal : undefined;
    if (id !== undefined) {
      // The service can only request a slot. The client chooses an open
      // draft here and sees its version again before following the steps.
      proposal = ctx.data.proposals.find((p) => p.id === id);
      if (!proposal || id !== values.proposal) return unavailable('Choose an open proposal from studio_context as values.proposal.');
    }
    if (step.tool === 'studio_read') {
      if (step.operation === 'inspect_component') {
        const args = INSPECT_COMPONENT_ARGS.strict().safeParse(step.input);
        if (!args.success) return unavailable('Check the inspect_component inputs and supplied values for this step.');
        const target = componentInspectionTarget(args.data);
        if ('error' in target) return unavailable('Check inspect_component. ' + target.error);
      }
      if (step.operation === 'read_component') {
        const args = READ_COMPONENT_ARGS.strict().safeParse(step.input);
        if (!args.success) return unavailable('Check the read_component inputs and supplied values for this step.');
        const problem = componentReadProblem(args.data);
        if (problem) return unavailable('Check read_component. ' + problem);
      }
      if (step.operation === 'read_source') {
        const args = READ_SOURCE_ARGS.strict().safeParse(step.input);
        if (!args.success) return unavailable('Check the read_source inputs and supplied values for this step.');
        const problem = sourceReadProblem(args.data);
        if (problem) return unavailable('Check read_source. ' + problem);
      }
      if (step.operation === 'check_journey' && !JOURNEY_ARGS.safeParse(step.input).success)
        return unavailable('Check the check_journey inputs and supplied values for this step.');
      if (step.operation === 'inspect_outline') {
        const args = OUTLINE_ARGS.safeParse(step.input);
        if (!args.success) return unavailable('Check the inspect_outline inputs and supplied values for this step.');
        const problem = outlineProblem(args.data, id !== undefined);
        if (problem) return unavailable('Check inspect_outline. ' + problem);
      }
      if (step.operation === 'inspect_layout' && !PREVIEW_LAYOUT_ARGS.strict().safeParse(step.input).success)
        return unavailable('Check the inspect_layout inputs and supplied values for this step.');
      if (step.operation === 'check_responsive') {
        const args = RESPONSIVE_ARGS.safeParse(step.input);
        if (!args.success || (args.data.compare && id === undefined))
          return unavailable('Check the check_responsive inputs. Comparing with the starting revision needs a proposal.');
      }
      if (step.operation === 'compare_layout') {
        const args = COMPARE_LAYOUT_ARGS.safeParse(step.input);
        if (!args.success) return unavailable('Check the compare_layout inputs and supplied values for this step.');
        const problem = compareLayoutProblem(args.data, id !== undefined);
        if (problem) return unavailable('Check compare_layout. ' + problem);
      }
    }
    if (step.tool !== 'studio_look') continue;
    const parsed = SURFACE.studio_look.schema.safeParse(step.input);
    if (!parsed.success) return unavailable('Check the studio_look inputs and supplied values for this step.');
    const problem = lookProblem(parsed.data);
    if (problem) return unavailable('Check studio_look. ' + problem);
    step.input = parsed.data;
  }
  const changes = bound.flatMap((s) => (s.tool === 'studio_edit' ? [{ operation: s.operation, input: s.input }] : []));
  if (revisions) {
    const input = textRevisions.safeParse(changes[0].input);
    if (!input.success) return unavailable('Supply each requested replacement with from, to and an optional page or matchId.');
    if (pageId && !opts.reviewShared) changes[0].input.items = input.data.items.map((item) => ({ page: pageId, ...item }));
  }
  if (values.proposal !== undefined && !proposal)
    return unavailable('This guide does not inspect the selected proposal. Use studio_read or studio_look with its ID.');
  if (proposal && changes.length) return unavailable('Review a proposal separately from preparing edits.');
  if (requires && builds.length) {
    const routes = new Set<string>();
    for (const change of changes) {
      if (change.operation !== 'upsert_page_with_sections') continue;
      const slug = change.input.slug;
      if (typeof slug !== 'string' || !slug.trim()) return unavailable('Supply a page address for every page.');
      const route = slug.trim().toLowerCase() === 'home' ? '/' : normalizeRoute(slug);
      if (validateRoute(route) || routes.has(route)) return unavailable('Supply a different valid address for each page. Home uses /.');
      routes.add(route);
    }
    if (!routes.has('/')) return unavailable('The site guide needs a home page.');
  }
  const checks = bound.filter((s) => s.tool !== 'studio_edit');
  const batch = checks.find((s) => s.tool === 'studio_read' && s.operation === 'inspect_copy_batch');
  if (exact && !batch) return unavailable('Use onlyMatch with a verbatim copy batch.');
  let summary;
  if (batch) {
    if (checks.length !== 1 || changes.length > 1 || (changes.length && (!local || changes[0].operation !== 'draft_site_copy')))
      return unavailable('Inspect one copy batch at a time.');
    const prepared = await prepareBatch({ projectId, revision, values, goal, verify }, batch.input, changes[0]?.input, (input) =>
      read('studio_read', { operation: 'inspect_copy_batch', input })
    );
    if (prepared.reply) return prepared.reply;
    if (prepared.changes) changes.push(...prepared.changes);
    if (prepared.draft) changes[0] = { operation: 'draft_site_copy', input: prepared.draft };
    summary = prepared.summary;
  }
  if (!changes.length) {
    const current = await fresh();
    if (!current) return stale();
    if (source && !current.can.developerMode) return codeUnavailable();
    if (proposal && !current.proposals.some((p) => p.id === proposal.id && p.proposalVersion === proposal.proposalVersion))
      return unavailable('The proposal changed. Read studio_context again.');
    return {
      body: {
        status: 'ready',
        goal,
        steps: checks,
        verify,
        projectId,
        revision,
        ...(proposal ? { proposal: proposal.id, proposalVersion: proposal.proposalVersion } : {})
      }
    };
  }
  if (!can.edit) return unavailable('Editing is disabled for this project.');
  if (!local && !exact && changes.some((s) => s.operation === 'draft_site_copy')) return unavailable('Continue without local drafting.');
  const preview = {
    projectId,
    revision,
    mode: 'preview' as const,
    ...(pageId && !opts.reviewShared ? { onlyPages: [pageId] } : {}),
    changes
  };
  const origins = batch ? undefined : inputSources(found, bindings, values);
  let afterChanges = 0;
  const suggestedChecks = bound.flatMap((step) => {
    if (step.tool === 'studio_edit') {
      afterChanges++;
      return [];
    }
    // A copy batch already performed its inspection during preparation.
    return step === batch ? [] : [{ afterChanges, step }];
  });

  const details = {
    goal,
    verify,
    ...origins?.details,
    ...(summary ? { batch: summary } : {}),
    ...(suggestedChecks.length ? { suggestedChecks } : {})
  };
  const review = !!(origins?.review || summary?.omitted?.length || summary?.shortenedItems?.length || summary?.nextOffset !== undefined);
  if (!changes.every((s) => automatic.has(s.operation))) {
    if (changes.length !== 1 || changes[0].operation !== 'draft_site_copy')
      return unavailable('Use studio_describe to plan this operation locally.');
    const current = await fresh();
    if (!current) return stale();
    if (!current.can.edit) return unavailable('Editing is disabled for this project.');
    if (!exact) {
      if (!current.can.localAssistant.ready || current.can.localAssistant.model !== can.localAssistant.model)
        return unavailable('Studio One changed. Repeat with local false.');
      if (current.can.localAssistant.model) changes[0].input.model = current.can.localAssistant.model;
    }
    return {
      body: {
        status: review ? 'review' : 'ready',
        saved: false,
        ...details,
        preview: opts.render ? { ...preview, render: opts.render } : preview,
        next: exact
          ? 'Send preview to studio_edit to review the exact quotes and skipped items.'
          : 'No draft generated. Review the instruction, then send preview to studio_edit to draft locally.'
      }
    };
  }
  return {
    preview,
    details,
    review,
    ...(pageId ? { pages: [pageId] } : {})
  };
}

export async function prepareGuide(opts: Prepare, allowLocal: boolean, lookup: (local: boolean) => Promise<Guide | undefined>, read: Read) {
  const plan = await bindGuide(opts, allowLocal, lookup, read);
  return 'body' in plan ? plan : checkPlan(plan, opts.render, read);
}

/** Check a complete bound plan just once, including the interaction of its changes. */
export async function checkPlan(plan: DirectPlan, render: Prepare['render'], read: Read): Promise<Reply> {
  const { preview, pages } = plan;
  const { projectId, revision } = preview;
  const result = await read('studio_edit', { ...preview, mode: 'check', ...(render ? { render } : {}) });
  if (result.isError || result.body.status === 'running') return result;
  if (result.body.status === 'unchanged') return plan.review ? { body: { ...plan.details, ...result.body } } : result;
  const editing = preview.changes[0]?.operation === 'revise_site_text';
  if (editing && result.body.status === 'needs_input') {
    if (
      result.body.projectId !== projectId ||
      result.body.revision !== revision ||
      result.body.saved !== false ||
      !Array.isArray(result.body.unresolved)
    )
      return unavailable('Check the wording on the current revision.');
    return { body: { ...plan.details, ...result.body } };
  }
  const parsed = evidence.safeParse(result.body);
  if (!parsed.success || parsed.data.projectId !== projectId || parsed.data.revision !== revision)
    return unavailable('Could not verify the edit. Read studio_context again.');
  const { checked, affected, rendered, revisions } = parsed.data;
  if (editing) {
    const input = textRevisions.parse(preview.changes[0].input);
    if (
      !revisions ||
      revisions.length !== input.items.length ||
      revisions.some(
        (r, i) => r.row !== i + 1 || r.from !== input.items[i].from || r.to !== input.items[i].to || r.noteId !== input.items[i].noteId
      )
    )
      return unavailable('Could not verify each replacement. Try a shorter list.');
  }
  if (
    render &&
    !isDeepStrictEqual(
      rendered?.pages.map((p) => p.page),
      [...new Set(render)]
    )
  )
    return unavailable('Could not verify the requested pages. Check them with check_responsive on a preview.');
  return {
    body: {
      status:
        checked.newProblems.length ||
        (rendered && (!rendered.complete || rendered.review)) ||
        plan.review ||
        (pages && (affected.createdPages?.length || affected.pageIds.some((id) => !pages.includes(id))))
          ? 'review'
          : 'ready',
      ...plan.details,
      ...(editing ? { revisions } : {}),
      preview,
      checked,
      affected,
      ...(rendered ? { rendered } : {}),
      saved: false,
      next: [
        plan.details.unusedValues || plan.details.sources?.some((s) => s.review || s.siteWide)
          ? 'Check unused values, service fields marked for review and site-wide effects against the request.'
          : undefined,
        rendered?.review
          ? 'Check the render findings or missing measurements. Use check_responsive on a preview for full details.'
          : 'Checked on a disposable copy. Review the changes and scope before sending preview to studio_edit.'
      ]
        .filter(Boolean)
        .join(' ')
    }
  };
}
