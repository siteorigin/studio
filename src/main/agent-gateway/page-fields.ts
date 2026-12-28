/** A short way to edit known fields on several pages. Resolve the whole
 * list before running the first operation, so changing a question doesn't
 * prevent the next row from adjusting its answer. */
import { z } from 'zod';
import { PAGE_SEO_ARGS } from '@agent/seo-tools';
import { previewPage } from '@shared/inspect-target';
import type { ProjectState } from '@shared/types';
import { findSection, sectionQuery } from './find-section';
import { PageWrites } from './page-writes';

const key = z.string().min(1);
const values = z.record(key, z.unknown());
const section = sectionQuery.schema.omit({ offset: true, item: true });
const row = z.union([
  section.extend({ props: values.describe('Changed component properties only.') }),
  section.extend({
    item: sectionQuery.schema.shape.item.unwrap().required(),
    fields: values.describe('Changed fields of that item only.')
  }),
  section.extend({ partId: key, scope: key, styles: values.describe('Style properties by name, e.g. {"textAlign":"center"}.') }),
  z.strictObject({ pageId: section.shape.pageId, seo: PAGE_SEO_ARGS.omit({ pageId: true, structuredData: true }) })
]);

export const editPageFields = {
  id: 'edit_page_fields',
  title: 'Edit fields across pages',
  summary:
    'Preview a batch of changes to known component properties, list items, part styles or page metadata. Match by page route, component ID and exact text. No placement IDs needed for unique matches.',
  detail:
    'Send alone in check or preview mode. All rows match the same starting version. Combine changes to the same item in fields. Use equals to identify one of several sections, or nodeId from find_section. Review the affected pages and use studio_finish to apply or discard.',
  kind: 'draft',
  effect: 'edit',
  area: 'content',
  keywords: ['batch', 'several', 'mixed', 'bulk', 'fields', 'multiple', 'sections', 'phone', 'SEO', 'rows'],
  related: ['find_section', 'inspect_element', 'revise_site_text', 'set_content', 'edit_list', 'style_element', 'update_page_seo'],
  schema: z.strictObject({
    rows: z.array(row).min(1).max(24),
    reviewShared: z
      .boolean()
      .optional()
      .describe('Only with the author’s agreement to review effects outside these pages, such as a description shown in page lists.')
  })
} as const;

type Change = { operation: string; input: Record<string, unknown> };
type Plan = { changes: Change[]; pages: string[] } | { unresolved: Record<string, unknown>[] };

export function planPageFields(state: ProjectState, rows: z.infer<typeof row>[]): Plan | string {
  const writes = new PageWrites();
  const pages = new Set<string>();
  const changes: Change[] = [];
  const unresolved: Record<string, unknown>[] = [];
  for (const [index, r] of rows.entries()) {
    const row = index + 1;
    const ref = r.pageId;
    const page = previewPage(state, ref);
    if (page?.kind !== 'page' || (ref !== page.id && ref !== page.route && ref + '/' !== page.route)) {
      unresolved.push({ row, message: 'Give an exact page ID or route from read_project.' });
      continue;
    }
    const pageId = page.id;
    let change: Change;
    if ('seo' in r) change = { operation: 'update_page_seo', input: { ...r.seo, pageId } };
    else {
      const match = findSection(state, {
        pageId,
        componentId: r.componentId,
        nodeId: r.nodeId,
        equals: r.equals,
        item: 'item' in r ? r.item : undefined
      });
      if (typeof match === 'string' || match.status !== 'matched') {
        unresolved.push({ row, ...(typeof match === 'string' ? { message: match } : match) });
        continue;
      }
      const { target } = match;
      if ('props' in r) change = { operation: 'set_content', input: { target, props: r.props } };
      else if ('item' in r) change = { operation: 'edit_list', input: { target, action: 'update', prop: r.item.list, fields: r.fields } };
      else
        change = {
          operation: 'style_element',
          input: {
            target: { ...target, partId: r.partId },
            scope: r.scope,
            styles: Object.entries(r.styles).map(([property, value]) => ({ property, value }))
          }
        };
    }
    const problem = writes.add(pageId, change, row);
    if (problem) return problem;
    pages.add(pageId);
    changes.push(change);
  }
  return unresolved.length ? { unresolved } : { pages: [...pages], changes };
}
