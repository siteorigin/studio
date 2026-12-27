/** A change list binds independent, page-scoped edits to one revision. The
 * service never chooses a page, node or item ID. Only the local editor can
 * tell whether two different requests would write the same field. */
import { z } from 'zod';
import { PageWrites } from '../page-writes';
import type { Reply } from '../gateway';
import { bindGuide, checkPlan, type Read } from './bind';
import { slotName, type changeList, type guide, type prepare } from './args';
import type { InputSource } from './sources';

type Guide = z.infer<typeof guide>;
type Change = { operation: string; input: Record<string, unknown> };
const refuse = (message: string): Reply => ({ body: { status: 'unavailable', message } });
const name = z.string().regex(/^[a-zA-Z][\w.]{0,79}$/);
const itemChoices = z.object({
  items: z
    .array(z.object({ id: z.string(), index: z.number().int().nonnegative(), label: z.string().optional() }))
    .min(1)
    .max(8),
  moreItems: z.number().int().positive().optional(),
  hints: z.object({ item: z.string() })
});
const choices = z.object({
  sections: z
    .array(z.object({ node: z.string(), heading: z.string().optional() }))
    .min(2)
    .max(8),
  moreSections: z.number().int().positive().optional(),
  hints: z.object({ node: z.string() })
});
type Missing = { row: number; goal: string; fields: string[]; hints?: Record<string, string> } & Partial<
  Pick<z.infer<typeof choices>, 'sections' | 'moreSections'> & Pick<z.infer<typeof itemChoices>, 'items' | 'moreItems'>
>;
const pageNode = z.strictObject({ pageId: z.literal('$page'), nodeId: z.literal('$node') });
const fields = z.record(name, z.json());
const pageFields = new Set(['title', 'navLabel', 'showHeader', 'showFooter', 'preferStaticHtml']);
const internal = new Set(['owner', 'page', 'route', 'target', 'node', 'section', 'definition', 'ref', 'heading', 'selection', 'item']);

// A mismatched suggestion may be valid on its own but silently drop part
// of the request. Count only the actual edit and its local selectors.
function requestedFields({ focus, steps }: Guide) {
  const required = new Set<string>();
  if (focus?.item) required.add('item');
  if (focus?.equals) required.add(focus.equals.value);
  const collect = (value: unknown, field?: string) => {
    if (value && typeof value === 'object') Object.entries(value).forEach(([key, v]) => collect(v, key));
    const slot = slotName(value);
    if (slot && (!internal.has(slot) || (slot === 'heading' && field !== 'target'))) required.add(slot);
  };
  for (const step of steps) if (step.tool === 'studio_edit') collect(step.input);
  return required;
}

// Check the unbound shape first. Resolution may substitute values for
// placeholders, never an arbitrary selector, action or destination.
function supported(g: Guide) {
  if (
    g.requires ||
    g.steps.some(
      (s) =>
        s.tool === 'studio_look' ||
        s.input.target === '$selection' ||
        'proposal' in s ||
        (s.tool === 'studio_read' && !['read_page', 'inspect_element', 'inspect_styles'].includes(s.operation))
    )
  )
    return false;
  const changes = g.steps.filter((s) => s.tool === 'studio_edit');
  const [change] = changes;
  if (changes.length !== 1 || change.tool !== 'studio_edit') return false;
  const { operation, input } = change;
  if (operation === 'page.update' || operation === 'update_page_seo')
    return (
      !g.focus &&
      input.pageId === '$page' &&
      (operation !== 'page.update' || Object.keys(input).every((k) => k === 'pageId' || pageFields.has(k)))
    );
  if (!g.focus) return false;
  if (operation === 'edit_list') {
    if (!g.focus.item || g.focus.item.list !== input.prop) return false;
    return z
      .strictObject({
        target: pageNode.extend({ itemId: z.literal('$item') }),
        action: z.literal('update'),
        prop: name,
        fields
      })
      .safeParse(input).success;
  }
  if (g.focus.item) return false;
  if (operation === 'set_text')
    return (
      !!g.focus.equals &&
      g.focus.equals.field === 'heading' &&
      z.strictObject({ target: z.literal('$heading'), field: z.literal('heading'), text: z.string() }).safeParse(input).success
    );
  if (operation === 'set_content')
    return z
      .strictObject({
        target: z.union([z.literal('$target'), pageNode]),
        props: fields.optional(),
        variants: fields.optional(),
        anchor: z.string().optional(),
        appear: z.string().optional()
      })
      .safeParse(input).success;
  if (operation === 'style_element')
    return z
      .strictObject({
        target: pageNode.extend({ partId: name }),
        scope: z.string().regex(/^[a-z][a-z-]*$/),
        styles: z
          .array(z.strictObject({ property: name, value: z.json() }))
          .min(1)
          .max(12)
      })
      .safeParse(input).success;
  return false;
}

export async function prepareList(opts: z.infer<typeof prepare>, list: z.infer<typeof changeList>, read: Read): Promise<Reply> {
  const { projectId, revision, targets, render } = opts;
  const { items } = list;
  if (targets?.length !== items.length || !items.every(({ guide }) => supported(guide)))
    return refuse('Use one direct page edit per target. Prepare other tasks separately.');

  // Reuse immutable reads only within this request. The final dry run checks
  // the project and revision again and enforces the union of the chosen pages.
  const cache = new Map<string, Promise<Reply>>();
  const snapshot: Read = (tool, args) => {
    const key = JSON.stringify([tool, args]);
    if (!cache.has(key)) cache.set(key, read(tool, args));
    return cache.get(key)!;
  };
  const changes: Change[] = [];
  const sources: InputSource[] = [];
  let review = !!opts.reviewShared;
  const suggestedChecks: { afterChanges: number; step: Guide['steps'][number] }[] = [];
  const missing: Missing[] = [];
  const selected = new Set<string>();
  const writes = new PageWrites();
  for (const [index, item] of items.entries()) {
    const row = index + 1;
    const { values = {} } = targets[index];
    const requested = requestedFields(item.guide);
    if (Object.keys(values).some((key) => !requested.has(key) && !(key === 'node' && item.guide.focus)))
      return {
        body: { status: 'unavailable', row, message: 'The supplied fields do not match this edit. Check the task and its values.' }
      };
    const plan = await bindGuide({ projectId, revision, ...targets[index] }, false, async () => item.guide, snapshot);
    if ('body' in plan) {
      if (plan.isError || plan.body.status !== 'needs_input') return { ...plan, body: { ...plan.body, row } };
      // A selector (such as an item label) can be required before the
      // single-guide binder asks for text. Collect both in one round trip.
      const choice = choices.or(itemChoices).safeParse(plan.body);
      const pick = choice.success ? choice.data : undefined;
      const fields = [...requested].filter((k) => !Object.hasOwn(values, k));
      if (pick && 'sections' in pick && !requested.has('node')) fields.unshift('node');
      if (!fields.length) return refuse('Check the guide inputs for row ' + row + '.');
      const hints = Object.entries({ ...item.guide.fields, ...pick?.hints }).filter(([field]) => fields.includes(field));
      missing.push({ row, goal: item.guide.goal, ...pick, fields, ...(hints.length ? { hints: Object.fromEntries(hints) } : {}) });
      continue;
    }
    const page = plan.preview.onlyPages?.[0];
    if (!page || plan.preview.changes.length !== 1) return refuse('Choose a page for each edit.');
    const [change] = plan.preview.changes;
    const problem = writes.add(page, change, row);
    if (problem) return refuse(problem);
    selected.add(page);
    review ||= plan.review;
    sources.push(...(plan.details.sources ?? []));
    for (const check of plan.details.suggestedChecks ?? [])
      suggestedChecks.push({ ...check, afterChanges: check.afterChanges + changes.length });
    changes.push(change);
  }
  if (missing.length)
    return {
      body: {
        status: 'needs_input',
        missing,
        next: 'Supply the missing values in prepare.targets. Keep all rows in the same order. Row numbers start at 1.'
      }
    };
  const pages = [...selected];
  return checkPlan(
    {
      preview: { projectId, revision, mode: 'preview', ...(opts.reviewShared ? {} : { onlyPages: pages }), changes },
      details: {
        goals: items.map((item) => item.guide.goal),
        sources,
        ...(suggestedChecks.length ? { suggestedChecks } : {}),
        verify: 'Review each change in order. Check the affected pages at phone and desktop widths before saving together.'
      },
      pages,
      review
    },
    render,
    read
  );
}
