/**
 * Resolve a placement against the actual page or proposal. A page summary can
 * lose sections, clip headings, and show only the first few list items.
 */
import { z } from 'zod';
import { childLists } from '@engine/tree';
import { previewPage } from '@shared/inspect-target';
import { placementItems } from '@shared/item-styles';
import { placementValue } from '@shared/prop-rules';
import type { InstanceNode, ProjectState } from '@shared/types';

const key = z.string().min(1);
const args = z.strictObject({
  pageId: key.describe('Page ID or route.'),
  componentId: key.describe('Component ID from search_components or read_page.'),
  nodeId: key.optional().describe('Use an ID from sections to confirm one placement.'),
  equals: z.strictObject({ field: key, value: z.string() }).optional().describe('Require this entire text property to match.'),
  item: z
    .strictObject({ list: key, field: key, value: key.optional() })
    .optional()
    .describe('Match a row ID or the entire value of its named field. Omit value for a list of choices.'),
  offset: z.number().int().nonnegative().optional()
});

const take = 8;
const headingLimit = 100;
function hint(value: string) {
  const letters = Array.from(value);
  return letters.length > headingLimit ? letters.slice(0, headingLimit - 1).join('') + '…' : value;
}

export function findSection(state: ProjectState, { pageId, componentId, nodeId, equals, item, offset = 0 }: z.infer<typeof args>) {
  const page = previewPage(state, pageId);
  if (page?.kind !== 'page') return 'Use a page ID or page route from read_project.';
  const tree = state.pages[page.id];
  const candidates: InstanceNode[] = [];
  // Walk in document order, including slot contents. A component definition's
  // internal nodes are not placements in the page.
  const visit = (id: string) => {
    const node = tree.nodes[id];
    if (node.kind === 'instance' && (!nodeId || id === nodeId) && state.components[node.definitionId]?.componentId === componentId)
      candidates.push(node);
    for (const group of childLists(node)) group.ids.forEach(visit);
  };
  tree.rootIds.forEach(visit);
  const value = (node: InstanceNode, field: string) => {
    const def = state.components[node.definitionId];
    if (!Object.hasOwn(def.properties, field) || Object.hasOwn(node.listSources ?? {}, field)) return;
    return placementValue(def, node, field);
  };
  if (!candidates.length) return 'Choose a placement of this component on the requested page.';
  const sections = equals ? candidates.filter((node) => value(node, equals.field) === equals.value) : candidates;
  // Keep a human choice when a repeated section's label would be clipped.
  // A shortened hint is never evidence that a value matched.
  if (candidates.length > 1 && (sections.length !== 1 || (equals && Array.from(equals.value).length > headingLimit))) {
    const matches = sections.length > 1 ? sections : candidates;
    const choices = matches.slice(offset, offset + take).map((node) => {
      const heading = value(node, 'heading');
      if (typeof heading !== 'string' || !heading) return { node: node.id };
      return { node: node.id, heading: hint(heading) };
    });
    const nextOffset = offset + choices.length;
    return {
      status: 'choose' as const,
      pageId: page.id,
      sections: choices,
      ...(nextOffset < matches.length ? { moreSections: matches.length - nextOffset, nextOffset } : {})
    };
  }
  if (sections.length !== 1) return 'The expected text does not match this section. Read its current value with inspect_element.';
  const [node] = sections;
  const target = { pageId: page.id, nodeId: node.id };
  const found = { status: 'matched' as const, componentId, definitionId: node.definitionId };
  if (!item) return { ...found, target };
  const def = state.components[node.definitionId];
  const schema = Object.hasOwn(def.properties, item.list) ? def.properties[item.list] : undefined;
  if (schema?.type !== 'list' || schema.feed || Object.hasOwn(node.listSources ?? {}, item.list))
    return 'Inspect the list source with inspect_element.';
  const rows = placementItems(def, node, item.list)
    .map((row, index) => ({
      id: row.id,
      index,
      label: Object.hasOwn(row, item.field) ? row[item.field] : undefined
    }))
    .filter((row) => item.value === undefined || row.id === item.value || (item.value.trim() && row.label === item.value));
  if (!rows.length) return 'Supply one matching list item ID. Omit item.value in find_section to see choices.';
  if (rows.length === 1 && item.value !== undefined) return { ...found, target: { ...target, itemId: rows[0].id } };
  const items = rows.slice(offset, offset + take).map(({ id, index, label }) => ({
    id,
    index,
    ...(typeof label === 'string' && label ? { label: hint(label) } : {})
  }));
  const nextOffset = offset + items.length;
  return {
    status: 'choose_item' as const,
    ...target,
    items,
    ...(nextOffset < rows.length ? { moreItems: rows.length - nextOffset, nextOffset } : {})
  };
}

export const sectionQuery = {
  id: 'find_section',
  title: 'Find a placed component on one page',
  summary:
    'Resolve a section and optionally a list item by ID or exact text, even inside a container. If several match, repeat with nodeId or item.value set to the chosen ID. Use nextOffset for more choices.',
  area: 'page' as const,
  keywords: ['nested', 'placement', 'label', 'item', 'instance'],
  related: ['read_page', 'inspect_element', 'edit_list', 'set_text'],
  schema: args,
  read: findSection
};
