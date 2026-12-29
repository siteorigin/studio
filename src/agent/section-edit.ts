/** A local model can change a single value or list item without sending a whole array back.
 * Its ordinal is only meaningful in the list it just saw, at that revision. */
import { z } from 'zod';
import { richTextToMarkdown, type RichText } from '@shared/richtext';
import { compactNode } from './context';
import { pagesShowing, type ShellPart } from '@shared/page-shell';
import { pageIds, planSectionPick } from '@generator/checks';
import type { ComponentDefinition, InstanceNode, ProjectState } from '@shared/types';
import { propLinkPairs } from '@engine/tree';
import { isDraftPage } from '@engine/published-state';
import { linkableIndexes } from '@shared/archives';
import { contentModeOn } from '@pipeline/content-mode';
import { sameValue } from '@engine/restore';
import { libraryImage } from './asset-tools';
import { definitionRole } from '@engine/insert-role';
import { newId } from '@shared/ids';
import { sectionDefinition } from './macros';
import {
  fieldQuotes,
  quotedHeroCopy,
  quotedIntroduction,
  quotedLabels,
  quotedParagraphs,
  quotedReplacement,
  withoutQuotedText
} from './quoted-text';
import { quotedLinkTarget, unchangedLink } from './local-buttons';
import { newButtonCopy } from './selection-focus';
import { maskCode } from '@shared/chat-mentions';
import { named as pageNamed } from './completeness';
import type { EditOperation } from '@shared/ops';
import { placementItems } from '@shared/item-styles';
import type { ToolHost } from './tool-host';
import { applySelected } from './selection';
import {
  copyOnly,
  includesName,
  inlineParagraph,
  replaceInlineParagraph,
  replaceSamplePassage,
  requestedCopy,
  requestedOpening,
  sameWords,
  starterRewrite
} from './paragraph';
import { toolError, type ToolOutcome } from './result';
import { safeJson } from './sse';
import type { CanonicalItem, ToolCall } from './types';

export const EDIT_SECTION_ARGS = z
  .object({
    nodeId: z.string().min(1),
    action: z.enum(['set', 'move', 'remove', 'append', 'insert']),
    field: z
      .string()
      .min(1)
      .describe(
        'A property like heading, primaryLink or image, a list field like items.title or the list itself for move, remove and insert.'
      ),
    text: z
      .string()
      .optional()
      .describe('For set or append. Exact text, existing page route or ID for a link, library asset ID for an image.'),
    item: z.number().int().positive().optional().describe('Position in the original list, starting at 1. Omit for append or insert.'),
    to: z
      .number()
      .int()
      .positive()
      .optional()
      .describe('Final position starting at 1. Required for move, optional for insert (defaults to the end).'),
    values: z.record(z.string(), z.unknown()).optional().describe('For insert only. All fields of one new list item except its ID.')
  })
  .strict();

// A short form for several plain text fields from the same full page read.
// The menu includes the fields actually identified in that revision only.
export const REWRITE_PAGE_COPY_ARGS = z
  .object({
    heading: z.string().trim().min(1).optional(),
    introduction: z.string().trim().min(1).optional(),
    paragraph: z.string().trim().min(1).optional(),
    quote: z.string().optional()
  })
  .strict();
type Rewrite = z.infer<typeof REWRITE_PAGE_COPY_ARGS>;
type Addresses = Partial<Record<keyof Rewrite, { nodeId: string; field: string; clear?: true; removeNames?: string[] }>>;

const invalid = (message: string) => toolError('INVALID_ARGUMENT', message + ' Nothing was changed.');
const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
interface NamedSection {
  pageId: string;
  route: string;
  nodeId: string;
  heading: string;
}

/** A destination must come from a complete page in this request at the same
 * revision. The source of an edit is still exclusively the latest read. */
function namedSections(items: readonly CanonicalItem[], revision: number, request: string): NamedSection[] {
  const found = new Map<string, NamedSection>();
  const words = request.normalize('NFC').replace(/«\s+/gu, '«').replace(/\s+»/gu, '»');
  const quotes = [
    ['“', '”'],
    ['‘', '’'],
    ['"', '"'],
    ["'", "'"],
    ['«', '»'],
    ['「', '」'],
    ['『', '』']
  ];
  if (!quotes.some(([left]) => words.includes(left))) return [];
  for (let i = items.length - 1; i >= 0; i--) {
    const item = items[i];
    if (item.kind === 'user') break;
    if (item.kind !== 'tool_result' || item.name !== 'read_page' || item.isError) continue;
    const page = safeJson(item.content);
    if (
      !record(page) ||
      page.ok !== true ||
      page.revision !== revision ||
      !record(page.owner) ||
      page.owner.kind !== 'page' ||
      typeof page.owner.id !== 'string' ||
      typeof page.route !== 'string' ||
      page.draft === true ||
      !Array.isArray(page.sections)
    )
      continue;
    const sections = page.sections.filter(record);
    for (const s of sections) {
      if (s.kind !== 'instance' || typeof s.id !== 'string' || !record(s.props) || typeof s.props.heading !== 'string') continue;
      const heading = s.props.heading.trim().normalize('NFC');
      if (
        !heading ||
        (typeof page.title === 'string' && page.title.trim().normalize('NFC') === heading) ||
        !quotes.some(([left, right]) => words.includes(left + heading + right))
      )
        continue;
      const rivals = sections.filter(
        (other) => record(other.props) && typeof other.props.heading === 'string' && other.props.heading.trim().normalize('NFC') === heading
      );
      if (rivals.length === 1) found.set(s.id, { pageId: page.owner.id, route: page.route, nodeId: s.id, heading });
    }
  }
  return [...found.values()];
}

/** Use the link picker's real public ID. A node ID is only a reference into
 * the observed page. The anchor and the link save and undo as one edit. */
function resolvePageLink(state: ProjectState, read: SectionRead, text: string) {
  const section = read.namedSections?.find((s) => text === s.route + '#' + s.nodeId);
  // An index can stand at a draft page's address, where visitors find the index.
  const page = Object.values(state.pages).find((p) =>
    section ? p.id === section.pageId && p.route === section.route : (p.id === text || p.route === text) && !isDraftPage(state, p)
  );
  if (!page) {
    const index = linkableIndexes(state).find((c) => c.route === text || c.id === text);
    return index && { type: 'collection' as const, id: index.id, title: index.name, route: index.route, anchor: undefined, operations: [] };
  }
  if (isDraftPage(state, page)) return;
  const to = { type: 'page' as const, id: page.id, title: page.title };
  if (!section) return { ...to, route: page.route, anchor: undefined, operations: [] };
  const node = page.nodes[section.nodeId];
  if (
    !page.rootIds.includes(section.nodeId) ||
    node?.kind !== 'instance' ||
    typeof node.props.heading !== 'string' ||
    node.props.heading.trim().normalize('NFC') !== section.heading ||
    page.title.trim().normalize('NFC') === section.heading
  )
    return;
  const pick = planSectionPick(state, page.id, node.id);
  if (!pick || (!pick.operations.length && !pageIds(state, page.id).has(pick.anchor))) return;
  return { ...to, route: page.route + '#' + pick.anchor, ...pick };
}

const SECTION_LINK_HELP =
  'For a named section use Whole site. Read its full page first, then the source section. Set text to the offered route and section ID. Ask for the exact heading in quotes if needed.';

export interface SectionRead {
  namedSections?: NamedSection[];
  parallelDefinition?: string;
  /** A quoted passage and the option to add a whole section. */
  passage?: true;
  revision: number;
  pageId: string;
  shared?: ShellPart;
  quotedLabels?: ReadonlySet<string>;
  quotedTarget?: string;
  /** A single section read can be a design reference from a different page. */
  wholePage: boolean;
  /** The model read more than one complete page in this request. */
  confirmRoute?: true;
  props: ReadonlyMap<string, Record<string, unknown>>;
  /** Whole inline paragraphs whose complete child text was visible in this read. */
  paragraphs?: ReadonlyMap<string, string>;
  /** Shorthand for independent pieces of text on this page, scoped by its current read. */
  copy?: Addresses;
  /** The whole outline with unrelated content folded for this text edit. */
  focusedCopy?: boolean;
  /** A heading explicitly requested with its local colors, label or copy. */
  pairedHeading?: { nodeId: string; text: string } & (
    { background: string; color: string } | { eyebrow: string } | { lead: string } | { paragraphs: string[] }
  );
  /** One fully read list the author explicitly asked to replace. */
  listRewrite?: { nodeId: string; field: string; fields: string[]; supplied?: Record<string, string>[] };
  /** Exactly one visible field matched a literal replacement or a verified missing button label. */
  replacement?: { nodeId: string; field: string; text: string; item?: number };
  /** The quoted button exists elsewhere. Do not suggest a new destination for an unrelated empty field. */
  buttonHint?: string;
}

function plainParagraphs(value: unknown): value is RichText {
  return (
    Array.isArray(value) &&
    value.every((block) => block.type === 'p' && block.spans.every((span: object) => Object.keys(span).every((key) => key === 'text')))
  );
}

// A page request has no selection tools. Offer the local editor one
// placement edit when every requested value is explicit, never a
// change to shared tokens or the component definition.
export function headingEdit(state: ProjectState, pageId: string, request: string, read?: SectionRead): SectionRead['pairedHeading'] {
  if ((read && (read.shared || read.pageId !== pageId)) || contentModeOn(state) || maskCode(request) !== request) return;
  const page = state.pages[pageId];
  if (!page) return;
  const rewrite = quotedParagraphs(request, page.title);
  if (rewrite) {
    const matches = Object.values(page.nodes).filter((node) => node.kind === 'instance' && node.props.heading === rewrite.original);
    const [node] = matches;
    if (matches.length !== 1 || node.kind !== 'instance' || node.locked || !page.rootIds.includes(node.id)) return;
    const fields = state.components[node.definitionId]?.properties;
    if (fields?.heading?.type !== 'string' || fields.heading.format || fields.body?.type !== 'richtext' || fields.body.plainAs) return;
    const body = node.props.body;
    if (!plainParagraphs(body) || body.length !== rewrite.paragraphs.length) return;
    if (read) {
      const seen = read.props.get(node.id);
      if (read.parallelDefinition && read.parallelDefinition !== node.definitionId) return;
      if (seen?.heading !== rewrite.original || seen.body !== richTextToMarkdown(body, state.pages)) return;
    }
    return { nodeId: node.id, text: rewrite.text, paragraphs: rewrite.paragraphs };
  }
  const first = page.nodes[page.rootIds[0]];
  if (first?.kind === 'instance' && !first.locked) {
    const def = state.components[first.definitionId];
    const intro = def && quotedIntroduction(request, page.title, def.name);
    if (intro) {
      if (read?.parallelDefinition && read.parallelDefinition !== first.definitionId) return;
      for (const key of ['heading', 'lead']) {
        const schema = def.properties[key];
        if (
          schema?.type !== 'string' ||
          schema.format ||
          typeof first.props[key] !== 'string' ||
          (read && read.props.get(first.id)?.[key] !== first.props[key])
        )
          return;
      }
      return { nodeId: first.id, ...intro };
    }
  }
  const copy = quotedHeroCopy(request, page.title);
  const words = withoutQuotedText(request);
  if (!copy && (!/\bhero\b/i.test(words) || /\b(?:site[- ]wide|palette|never|don't|don’t|not|avoid)\b/i.test(words))) return;
  const heroes = page.rootIds.filter((id) => {
    const node = page.nodes[id];
    return node?.kind === 'instance' && state.components[node.definitionId]?.category === 'hero';
  });
  if (heroes.length !== 1) return;
  const [nodeId] = heroes;
  const node = page.nodes[nodeId];
  if (
    node.kind !== 'instance' ||
    node.locked ||
    typeof node.props.heading !== 'string' ||
    (read &&
      (read.props.get(nodeId)?.heading !== node.props.heading ||
        (read.parallelDefinition && read.parallelDefinition !== node.definitionId)))
  )
    return;
  const def = state.components[node.definitionId];
  if (def.properties.heading?.type !== 'string' || def.properties.heading.format) return;
  if (copy) {
    if (
      page.rootIds[0] !== nodeId ||
      typeof node.props.eyebrow !== 'string' ||
      def.properties.eyebrow?.type !== 'string' ||
      def.properties.eyebrow.format ||
      (read && read.props.get(nodeId)?.eyebrow !== node.props.eyebrow)
    )
      return;
    return { nodeId, ...copy };
  }
  const root = def.parts.root?.styleControls;
  if (!root?.includes('background') || !root.includes('color')) return;
  const colors = words.match(/#[\da-f]{6}\b/gi);
  if (colors?.length !== 2) return;
  // Existing colors can be supplied as context for a heading-only edit.
  const paint =
    /\b(?:set|change|make|give|use|apply|update|switch|paint)\b[^#.!?]{0,64}\bbackground\b[^#.!?]{0,80}#[\da-f]{6}\b[^#.!?]{0,80}\b(?:text|foreground)\b[^#.!?]{0,80}#[\da-f]{6}\b/i.exec(
      words
    );
  if (!paint || /\b(?:keep|preserve|leave|retain|unchanged)\b/i.test(paint[0])) return;
  const quotes = fieldQuotes(request);
  if (quotes.length !== 1 || !/\b(?:heading|headline|title)\s+(?:to|with)\s*$/i.test(request.slice(0, quotes[0].start))) return;
  return { nodeId, background: colors[0], color: colors[1], text: quotes[0].value };
}

/** A short "change X to Y" with two quoted passages. Never guess between
 * matches, take a section name for a field value, or redirect a write. */
export function quotedField(state: ProjectState, read: SectionRead, request: string): SectionRead['replacement'] {
  if (!read.wholePage || read.shared || read.confirmRoute) return;
  const page = state.pages[read.pageId];
  const replacement = page && quotedReplacement(request, page.title);
  if (!replacement) return;
  let match: SectionRead['replacement'];
  for (const [nodeId, props] of read.props) {
    const node = page.nodes[nodeId];
    for (const [field, value] of Object.entries(props)) {
      if (value !== replacement.original) continue;
      if (match || !node || node.locked) return;
      if (node.kind === 'instance') {
        const schema = state.components[node.definitionId]?.properties[field];
        if (schema?.type !== 'string' || schema.format || (node.props[field] ?? schema.default) !== value) return;
      } else if (node.kind !== 'text' || field !== 'text' || node.rich || node.link || node.text !== value) return;
      match = { nodeId, field, text: replacement.text };
    }
  }
  // The receipt may have been shortened. A second occurrence outside
  // it would make this a choice for the author, even on a whole-page read.
  if (!match) return;
  for (const node of Object.values(page.nodes)) {
    if (node.kind === 'text' && node.text === replacement.original && node.id !== match.nodeId) return;
    if (node.kind !== 'instance') continue;
    const schema = state.components[node.definitionId]?.properties;
    for (const [field, prop] of Object.entries(schema ?? {})) {
      if (node.id === match.nodeId && field === match.field) continue;
      if ((node.props[field] ?? prop.default) === replacement.original) return;
    }
  }
  return match;
}

/** Resolve shorthand from the actual page. Even a complete read can be shortened
 * in the model's context. A partial field or a different first section never
 * licenses a rewrite. Ambiguous targets stay with the regular section editor. */
export function pageCopyFields(state: ProjectState, read: SectionRead, request: string): Addresses | undefined {
  if (!read.wholePage || read.shared || read.confirmRoute || !read.paragraphs?.size) return;
  const page = state.pages[read.pageId];
  if (!page) return;
  const fields: Addresses = {};
  const first = page.nodes[page.rootIds[0]];
  if (first?.kind === 'instance') {
    const shown = read.props.get(first.id);
    const opening = requestedOpening(request);
    for (const prop of ['heading', 'lead'] as const) {
      if (!opening[prop]) continue;
      const schema = state.components[first.definitionId]?.properties[prop];
      if (
        first.locked ||
        schema?.type !== 'string' ||
        schema.format ||
        typeof shown?.[prop] !== 'string' ||
        shown[prop] !== (first.props[prop] ?? schema.default)
      )
        return;
      fields[prop === 'heading' ? 'heading' : 'introduction'] = { nodeId: first.id, field: prop };
    }
  }
  for (const { nodeId, field, original, clear, removeNames } of requestedCopy(page, request)) {
    if (read.props.get(nodeId)?.[field] !== original) return;
    fields[field === 'paragraph' ? 'paragraph' : 'quote'] = { nodeId, field, clear, removeNames };
  }
  // Fold a separate sample line into a two-paragraph replacement only
  // for a verified, untouched starter. The author reviews the full draft
  // and the cleared line before the paragraph's layers can be removed.
  if (fields.quote && fields.heading && fields.introduction && replaceSamplePassage(request) && starterRewrite(state, read.pageId, request))
    fields.quote.clear = true;
  if (fields.paragraph && (fields.quote || fields.heading || fields.introduction)) return fields;
}

/** A small editor can lift entire paragraphs from nearby starter sections.
 * For a fresh rewrite show the full outline, expanding only the requested
 * text. Work from the serialized receipt, never a hidden field in the site.
 * An individual section can still be read in full. */
export function focusPageCopy(state: ProjectState, pageId: string, item: CanonicalItem, request: string): CanonicalItem {
  if (item.kind !== 'tool_result' || item.name !== 'read_page' || item.isError || !copyOnly(request)) return item;
  const read = latestSectionRead([item]);
  if (!read?.wholePage || read.pageId !== pageId) return item;
  const fields = pageCopyFields(state, read, request);
  if (!fields?.paragraph || !fields.introduction) return item;
  const data = JSON.parse(item.content);
  const expand = (node: Record<string, unknown>): Record<string, unknown> => {
    const { id, kind, tag, locked } = node;
    const summary = { id, kind, tag, locked };
    if (id === fields.quote?.nodeId) return { ...summary, text: node.text };
    if (id === fields.paragraph?.nodeId && Array.isArray(node.children)) {
      // Keep every word, layer ID, and whether the span is styled. Avoid
      // repeating formatting tokens for every two or three words of a story.
      const children = node.children
        .filter(record)
        .map(({ id, kind, tag, text, styles }) => ({ id, kind, tag, text, ...(styles ? { styled: true } : {}) }));
      return { ...summary, children };
    }
    if (kind === 'element' && Array.isArray(node.children)) {
      const children = node.children
        .filter(record)
        .map(expand)
        .filter((n) => n.text !== undefined || n.children !== undefined);
      if (children.length) return { ...summary, children };
    }
    if (kind === 'instance' && id === fields.introduction?.nodeId && record(node.props))
      return { ...summary, props: { ...(fields.heading ? { heading: node.props.heading } : {}), lead: node.props.lead } };
    return summary;
  };
  const content = JSON.stringify({
    ok: true,
    revision: read.revision,
    owner: data.owner,
    title: data.title,
    route: data.route,
    sections: data.sections.map(expand),
    focusedCopy: true,
    note: 'Only the requested text is expanded. These are the old words to replace. Write a new introduction and a distinct next paragraph based on the author’s request.'
  });
  if (content.length >= item.content.length) return item;
  const focused = { ...item, content };
  const visible = latestSectionRead([focused]);
  return visible && pageCopyFields(state, visible, request) ? focused : item;
}

/** During drafting, identify the verified starter fields by purpose and ID.
 * A small model can otherwise reproduce entire fictional events from the old
 * text. Keep the original read receipt and revision intact for validation. */
export function draftingView(state: ProjectState, items: CanonicalItem[], request: string, literal = false): CanonicalItem[] {
  const read = latestSectionRead(items);
  if (!read) return items;
  const last = items.findLastIndex((item) => item.kind === 'tool_result' && item.name === 'read_page');
  const original = items[last];
  if (original?.kind !== 'tool_result') return items;
  if (literal) {
    // The tool lists one ID. Avoid competing IDs in the read the model
    // sees. Retain the unmodified receipt for validation and later steers.
    const match = quotedField(state, read, request);
    if (!match) return items;
    const { nodeId, field } = match;
    const content = JSON.stringify({
      ok: true,
      revision: read.revision,
      pageId: read.pageId,
      matchingField: { nodeId, field, text: read.props.get(nodeId)?.[field] }
    });
    return content.length < original.content.length ? items.with(last, { ...original, content }) : items;
  }
  if (!read.focusedCopy || !starterRewrite(state, read.pageId, request)) return items;
  const fields = pageCopyFields(state, read, request);
  if (!fields?.paragraph || !fields.introduction) return items;
  const content = JSON.stringify({
    ok: true,
    revision: read.revision,
    owner: { kind: 'page', id: read.pageId },
    starterFields: Object.fromEntries(
      Object.entries(fields).map(([key, { nodeId, field, clear }]) => [key, { nodeId, field, action: clear ? 'clear' : 'replace' }])
    ),
    note: 'Compose from the facts in the request. For brief copy with few facts, write one sentence in each field. Introduction restates the author’s service in their words. Paragraph asks the visitor a short question about their own plans. For example, for bicycle lessons: We teach adults to repair bicycles. What would you like to fix on your bike?'
  });
  if (content.length >= original.content.length) return items;
  return items.with(last, { ...original, content });
}

/** Outline IDs identify sections. Text inside a layout has its own ID. Give the
 * model only addresses that were present in its read, never user-authored text
 * in a tool instruction, and never infer a write from a section or a label. */
export function pageCopyHint(state: ProjectState, read: SectionRead, request: string) {
  const page = state.pages[read.pageId];
  if (!page || read.shared) return '';
  const targets = requestedCopy(page, request).filter(({ nodeId, field, original }) => read.props.get(nodeId)?.[field] === original);
  if (!targets.length) return '';
  const fields = targets.map(
    ({ nodeId, field, clear, removeNames }) =>
      `nodeId ${nodeId} field ${field}` +
      (clear ? ' (if this is the requested line, set text to "")' : removeNames ? ' (write new words without the names)' : '')
  );
  return (
    ' Check these separate text layers from the read: ' +
    fields.join(', ') +
    '. Use the layer IDs. Send all requested set calls together. Write distinct paragraphs about the process the author described, using their facts.'
  );
}

function wrongContainer(read: SectionRead, field: string) {
  if (field !== 'paragraph' || !read.paragraphs?.size) return;
  return invalid(
    'The section is a container. For field "paragraph" choose the correct text layer by nodeId from ' +
      [...read.paragraphs.keys()].slice(0, 8).join(', ') +
      '. Resend all requested fields together.'
  );
}

/** The menu only advertises destinations the model saw. On execution also
 * check the component's schema, the matched item ID and the stored value. */
function linkFields(props: Record<string, unknown>) {
  const links = new Set<string>();
  const isLink = (value: unknown) => record(value) && ownPage(value) && typeof value.target === 'string' && simpleLink(value);
  for (const [key, value] of Object.entries(props)) {
    if (isLink(value)) links.add(key);
    if (!Array.isArray(value)) continue;
    for (const row of value) {
      if (!record(row)) continue;
      for (const [cell, v] of Object.entries(row)) if (isLink(v)) links.add(key + '.' + cell);
    }
  }
  return [...links];
}

/** Share the same destinations the editor can actually save. Offer the whole
 * route list or none of it so a long site never loses its later pages. */
function sharedDestinations(state: ProjectState, read: SectionRead) {
  const pages = Object.values(state.pages).filter((page) => !isDraftPage(state, page));
  if (!pages.length || pages.length > 24) return;
  const routes = [...pages, ...linkableIndexes(state)].map((page) => page.route);
  for (const section of read.namedSections ?? []) {
    if (pages.some((page) => page.id === section.pageId && page.route === section.route)) routes.push(section.route + '#' + section.nodeId);
  }
  if (JSON.stringify(routes).length <= 768) return routes;
}

/** Keep a single, explicitly mentioned page visible on follow-ups.
 * A title can also name the source. It never authorizes a write. */
export function sharedPageHint(state: ProjectState, read: SectionRead, request: string) {
  if (!read.shared || read.namedSections?.length || !sharedDestinations(state, read)) return '';
  const text = maskCode(request).replace(/`[^`]*`/gu, ' ');
  const matches = Object.values(state.pages).filter((page) => pageNamed(text, page));
  if (matches.length !== 1) return '';
  const [page] = matches;
  if (isDraftPage(state, page) || page.route.length > 120 || !/^\/(?:[\p{L}\p{N}_-]+\/)*$/u.test(page.route)) return '';
  return ' This request mentions ' + page.route + '. Check the intended destination against this request before setting text.';
}

/** Offer the positions visible in this read. The generic integer schema's large
 * safe-integer maximum can get copied as a literal "last item". The actual
 * row and destination are still checked against the chosen list on execution. */
export function sectionEditProperties(read: SectionRead, base: Record<string, unknown>, state?: ProjectState) {
  let last = -1;
  for (const props of read.props.values()) {
    for (const value of Object.values(props)) if (Array.isArray(value)) last = Math.max(last, value.length);
  }
  const fields: Record<string, unknown> = { ...base, nodeId: { type: 'string', enum: [...read.props.keys()] } };
  if (read.shared) {
    const links = [...read.props.values()].flatMap(linkFields);
    fields.action = { type: 'string', enum: ['set'] };
    fields.field = { type: 'string', enum: links };
    const routes = state && sharedDestinations(state, read);
    if (routes) fields.text = { type: 'string', enum: routes };
    delete fields.to;
    delete fields.values;
    if (last > 0) fields.item = { type: 'integer', minimum: 1, maximum: last };
    else delete fields.item;
    return fields;
  }
  if (last < 1) {
    fields.action = { type: 'string', enum: last < 0 ? ['set'] : ['set', 'append', 'insert'] };
    delete fields.item;
  } else fields.item = { type: 'integer', minimum: 1, maximum: last };
  if (last < 0) {
    delete fields.to;
    delete fields.values;
  } else fields.to = { type: 'integer', minimum: 1, maximum: last + 1 };
  return fields;
}

function anotherPageRead(items: readonly CanonicalItem[], end: number, pageId: string) {
  for (let i = end - 1; i >= 0; i--) {
    const item = items[i];
    if (item.kind === 'user') break;
    if (item.kind !== 'tool_result' || item.name !== 'read_page' || item.isError) continue;
    const data = safeJson(item.content);
    if (
      record(data) &&
      data.ok === true &&
      Array.isArray(data.sections) &&
      typeof data.route === 'string' &&
      record(data.owner) &&
      data.owner.kind === 'page' &&
      typeof data.owner.id === 'string' &&
      data.owner.id !== pageId
    )
      return true;
  }
  return false;
}

// A model can look up a section and the definition of another section
// in the same turn. A separate lookup can be a deliberate reference.
function parallelDefinition(items: readonly CanonicalItem[], index: number, revision: number) {
  let start = index;
  while (items[start - 1]?.kind === 'tool_result') start--;
  let id: string | undefined;
  for (let i = start; i < items.length; i++) {
    const item = items[i];
    if (item.kind !== 'tool_result') break;
    if (i === index || item.isError) continue;
    if (item.name === 'read_page') return;
    if (item.name !== 'read_component') continue;
    if (id) return;
    const data = safeJson(item.content);
    if (!record(data) || data.ok !== true || data.revision !== revision || typeof data.definitionId !== 'string') return;
    id = data.definitionId;
  }
  return id;
}

/** Several focused reads in one reply describe one snapshot. Keep their visible fields together
 * only when every receipt belongs to that same page and revision. A later reply replaces them. */
function withSiblings(items: readonly CanonicalItem[], end: number, last: SectionRead): SectionRead {
  if (last.wholePage || last.shared) return last;
  let at = end;
  while (at > 0 && items[at - 1].kind === 'tool_result' && end - at < 8) at--;
  const turn = items[at - 1];
  if (at === end || turn?.kind !== 'assistant' || turn.toolCalls.length !== end - at + 1) return last;
  const props = new Map<string, Record<string, unknown>>();
  const paragraphs = new Map<string, string>();
  for (const [i, call] of turn.toolCalls.entries()) {
    const item = items[at + i];
    if (call.name !== 'read_page' || item.kind !== 'tool_result' || item.name !== call.name || item.callId !== call.id) return last;
    const read = at + i === end ? last : latestSectionRead([item]);
    if (!read || read.wholePage || read.shared || read.pageId !== last.pageId || read.revision !== last.revision) return last;
    for (const [nodeId, fields] of read.props) {
      if (props.has(nodeId)) return last;
      props.set(nodeId, fields);
    }
    read.paragraphs?.forEach((text, id) => paragraphs.set(id, text));
  }
  return { ...last, props, ...(paragraphs.size ? { paragraphs } : {}) };
}

/** Only the current request's last actual read_page result. User and assistant text never count. */
export function latestSectionRead(items: readonly CanonicalItem[], authorRequest?: string): SectionRead | undefined {
  for (let i = items.length - 1; i >= 0; i--) {
    const item = items[i];
    if (item.kind === 'user') return;
    if (item.kind !== 'tool_result' || (item.name !== 'read_page' && item.name !== 'edit_section')) continue;
    const data = safeJson(item.content);
    if (item.name === 'edit_section' && (item.isError || !record(data) || !data.node)) continue;
    if (item.isError) return;
    if (
      !record(data) ||
      data.ok !== true ||
      !record(data.owner) ||
      typeof data.owner.id !== 'string' ||
      typeof data.revision !== 'number' ||
      !Number.isSafeInteger(data.revision)
    )
      return;
    const shared = data.owner.kind === 'shell' && (data.owner.id === 'header' || data.owner.id === 'footer') ? data.owner.id : undefined;
    const pageId = shared ? data.pageId : data.owner.id;
    if (typeof pageId !== 'string' || (shared ? data.sections !== undefined : data.owner.kind !== 'page')) return;
    const props = new Map<string, Record<string, unknown>>();
    // Only descend through actual layout children. Never turn an ID or a field
    // buried in a prop, a repeated template or a shared shell into a page target.
    const paragraphs = new Map<string, string>();
    const visible = Array.isArray(data.sections) ? [...data.sections] : [data.node];
    for (const n of visible) {
      if (!record(n) || typeof n.id !== 'string') continue;
      if (!shared && n.kind === 'element' && Array.isArray(n.children) && !n.locked) {
        visible.push(...n.children);
        if (
          n.tag === 'p' &&
          !n.link &&
          n.children.length > 0 &&
          n.children.length <= 32 &&
          n.children.every(
            (c: unknown) => record(c) && c.kind === 'text' && c.tag === 'span' && !c.link && !c.locked && typeof c.text === 'string'
          ) &&
          n.children.some((c: Record<string, unknown>) => !c.styles && !c.styled)
        ) {
          if (props.has(n.id)) return;
          const paragraph = n.children.map((c: Record<string, unknown>) => c.text).join('');
          paragraphs.set(n.id, paragraph);
          props.set(n.id, { paragraph });
        }
      }
      // A standalone text layer (e.g. a pull quote) has no component props. A span
      // inside a styled paragraph is only addressable as part of that paragraph.
      if (!shared && n.kind === 'text' && n.tag !== 'span' && !n.locked && !n.link && typeof n.text === 'string') {
        if (props.has(n.id)) return;
        props.set(n.id, { text: n.text });
      }
      if (n.kind !== 'instance' || !record(n.props)) continue;
      if (props.has(n.id)) return;
      if (shared && !linkFields(n.props).length) return;
      props.set(n.id, n.props);
    }
    const wholePage = Array.isArray(data.sections) && data.node === undefined && typeof data.route === 'string';
    if (props.size || wholePage) {
      const read: SectionRead = { revision: data.revision, pageId, props, wholePage, ...(shared ? { shared } : {}) };
      if (wholePage && data.focusedCopy === true) read.focusedCopy = true;
      if (paragraphs.size) read.paragraphs = paragraphs;
      if (!wholePage && !shared) read.parallelDefinition = parallelDefinition(items, i, read.revision);
      if (shared && authorRequest) {
        const text = maskCode(authorRequest.normalize('NFC'));
        read.quotedLabels = quotedLabels(text);
        const target = quotedLinkTarget(text);
        if (target) read.quotedTarget = target;
      }
      if (authorRequest && [...props.values()].some((value) => linkFields(value).length > 0)) {
        const named = namedSections(items, read.revision, authorRequest);
        if (named.length) read.namedSections = named;
      }
      if (wholePage && anotherPageRead(items, i, read.pageId)) read.confirmRoute = true;
      return withSiblings(items, i, read);
    }
    return;
  }
}

/** Insert one placement on the page that was read. Never match by component type:
 * the author can have several instances, each with its own content. */
export const ADD_SECTION_ARGS = z
  .object({
    componentId: z.string().min(1).describe('A section componentId in the theme, or a project section definition ID.'),
    props: z.record(z.string(), z.unknown()).describe('The new section’s property values. Omit item IDs.'),
    route: z.string().min(1).optional().describe('The destination page route. Read that whole page last.'),
    after: z.string().min(1).optional().describe('A section ID from the page, "start", or "end" (default).')
  })
  .strict();

export const MOVE_SECTION_ARGS = z
  .object({
    nodeId: z.string().min(1).describe('Existing section ID on the page you just read.'),
    after: z.string().min(1).describe('A different section ID on that page, "start", or "end".')
  })
  .strict();

/** Resolve the destination against the exact read. The engine removes a moved node before applying the index. */
function destination(host: ToolHost, after: string, { moving, route }: { moving?: string; route?: string }) {
  const read = host.sectionRead?.();
  if (!read?.wholePage) return invalid('Read the destination page with read_page and no nodeId first.');
  if (read.revision !== host.revision()) return toolError('STALE_REVISION', 'Read the page again. The site has changed.');
  const state = host.state();
  const page = Object.hasOwn(state.pages, read.pageId) ? state.pages[read.pageId] : undefined;
  if (!page) return invalid('Read the destination page again.');
  if (!moving && (read.confirmRoute || route !== undefined) && route !== page.route)
    return invalid(
      'Confirm the destination route. Call read_page on the destination without nodeId, then pass its exact route to add_section.'
    );
  if (moving && (!read.props.has(moving) || !page.rootIds.includes(moving))) return invalid('Choose a section on this page.');
  if (after === moving) return invalid('Choose a different section to move this one after.');
  const roots = moving ? page.rootIds.filter((id) => id !== moving) : page.rootIds;
  let index = roots.length;
  if (after === 'start') index = 0;
  else if (after !== 'end') {
    if (!read.props.has(after) || !roots.includes(after)) return invalid('Use a section ID from the page you just read, "start" or "end".');
    index = roots.indexOf(after) + 1;
  }
  return { page, index, state };
}

export async function moveSection(
  { nodeId, after }: z.infer<typeof MOVE_SECTION_ARGS>,
  host: ToolHost,
  callId: string
): Promise<ToolOutcome> {
  const to = destination(host, after, { moving: nodeId });
  if (!('page' in to)) return to;
  const { page, index } = to;
  const receipt = { pageId: page.id, route: page.route, nodeId, position: index + 1 };
  if (page.rootIds[index] === nodeId) {
    // A different instance can already be in the requested position. Repeat
    // only its heading from the current read so the model can check the choice.
    const heading = host.sectionRead?.()?.props.get(nodeId)?.heading;
    return {
      ok: true,
      content: {
        ...receipt,
        changed: false,
        ...(typeof heading === 'string' && heading.length <= 160 ? { heading } : {}),
        note: 'Nothing moved. Check this section and position against the request. If you chose the wrong instance, read the whole page and try the intended section.'
      }
    };
  }
  const op: EditOperation = { type: 'node.move', owner: { kind: 'page', id: page.id }, nodeId, index };
  const result = await applySelected([op], host, 'Move section', callId);
  return result.ok ? { ...result, content: { ...result.content, ...receipt } } : result;
}

export async function addSection(
  { componentId, props, route, after = 'end' }: z.infer<typeof ADD_SECTION_ARGS>,
  host: ToolHost,
  callId: string
): Promise<ToolOutcome> {
  const to = destination(host, after, { route });
  if (!('page' in to)) return to;
  const { page, index, state } = to;
  const design = sectionDefinition(state, componentId);
  if (!design || (design.def.owner === 'project' && definitionRole(state, design.def.id) === 'element'))
    return invalid('Choose a section from search_components. Read its fields with read_component.');
  // A body-only paragraph should not acquire the theme's example headline
  // and eyebrow. Preserve explicit values and all required fields.
  if ('componentId' in design.ref && componentId === 'content.text' && Object.hasOwn(props, 'body')) {
    for (const field of ['eyebrow', 'heading']) {
      const schema = design.def.properties[field];
      if (schema?.type === 'string' && !schema.required && !Object.hasOwn(props, field)) props = { ...props, [field]: '' };
    }
  }
  const nodeId = newId('n');
  const op: EditOperation = { type: 'node.insert', owner: { kind: 'page', id: page.id }, index, newNodeId: nodeId, ...design.ref, props };
  const result = await applySelected([op], host, 'Add ' + design.def.name, callId);
  return result.ok
    ? { ...result, content: { ...result.content, pageId: page.id, route: page.route, nodeId, componentId, position: index + 1 } }
    : result;
}

/** Shared navigation can affect many pages. Only the explicit read of a visible
 * shared node grants a handle, and only an existing page destination can move. */
async function setSharedLink(
  read: SectionRead,
  seen: Record<string, unknown>,
  a: z.infer<typeof EDIT_SECTION_ARGS>,
  host: ToolHost,
  callId: string
): Promise<ToolOutcome> {
  const { nodeId, field, action, text, item } = a;
  const state = host.state();
  const part = read.shared;
  if (!part || !host.deviceSections?.sharedLinks || !pagesShowing(state, part, nodeId).some((p) => p.id === read.pageId))
    return invalid('Read a visible shared section in whole-site mode.');
  const tree = state.site.shell[part];
  const node = tree.nodes[nodeId];
  if (
    !tree.rootIds.includes(nodeId) ||
    node?.kind !== 'instance' ||
    action !== 'set' ||
    !text ||
    a.values !== undefined ||
    a.to !== undefined
  )
    return invalid('Only set a shared link to an existing page.');
  const [prop, cell, ...extra] = field.split('.');
  const def = state.components[node.definitionId];
  const schema = def && Object.hasOwn(def.properties, prop) && def.properties[prop];
  if (!schema || !Object.hasOwn(seen, prop) || extra.length) return invalid('Use the link field from the shared section.');
  let original: unknown, shown: unknown;
  let slot: { itemId: string; field: string } | undefined;
  if (schema.type === 'link' && cell === undefined) {
    if (item !== undefined)
      return invalid('This field is one button. Omit item when changing it. For a menu entry use its list field and position instead.');
    original = node.props[prop] ?? schema.default;
    shown = seen[prop];
  } else if (
    schema.type === 'list' &&
    !schema.feed &&
    !Object.hasOwn(node.listSources ?? {}, prop) &&
    item &&
    cell &&
    Object.hasOwn(schema.fields, cell) &&
    schema.fields[cell].type === 'link'
  ) {
    const rows = placementItems(def, node, prop),
      list = seen[prop];
    if (
      !Array.isArray(list) ||
      rows.length !== list.length ||
      !rows[item - 1] ||
      rows.some((r, i) => !record(list[i]) || list[i].id !== r.id)
    )
      return invalid('Read the complete menu and choose a position starting at 1.');
    const row = rows[item - 1];
    slot = { itemId: row.id, field: cell };
    original = row[cell] ?? schema.fields[cell].default;
    shown = list[item - 1][cell];
  } else return invalid('Choose a page link. Only menu links take an item number.');
  if (!record(original) || !ownPage(original) || !sameValue(original, shown) || !simpleLink(original))
    return invalid('Choose a complete page link without custom settings.');
  const target = resolvePageLink(state, read, text);
  if (!target) {
    // A heading is not an address. Point back to a reference the author named
    // and the model saw, without accepting a bare heading or guessing a link.
    const headings = read.namedSections?.filter((s) => s.heading === text.trim().normalize('NFC'));
    if (headings?.length === 1) {
      const address = headings[0].route + '#' + headings[0].nodeId;
      if (resolvePageLink(state, read, address))
        return invalid('For that section, retry edit_section with text set to ' + JSON.stringify(address) + '.');
    }
    if (text.includes('#')) return invalid(SECTION_LINK_HELP);
    const routes = sharedDestinations(state, read);
    return invalid(
      routes
        ? 'Keep the label. Set text to the requested destination route from this list ' + JSON.stringify(routes) + '.'
        : 'Use a non-draft page ID or exact route from read_project.'
    );
  }
  if (read.quotedLabels?.size) {
    // Compare only visible labels on the same shared placement. A quoted
    // destination is not the name of the control to change. Never retarget.
    const matches: { prop: string; item?: number }[] = [];
    const named = (value: unknown) => {
      if (typeof value !== 'string') return false;
      const label = value.trim().normalize('NFC');
      return (
        read.quotedLabels?.has(label) &&
        label !== target.title.trim().normalize('NFC') &&
        label !== target.route &&
        !read.namedSections?.some((s) => s.heading === label)
      );
    };
    for (const [key, spec] of Object.entries(def.properties)) {
      if (!Object.hasOwn(seen, key)) continue;
      if (spec.type === 'link' && named(seen[key.replace(/Link$/u, '') + 'Label'])) matches.push({ prop: key });
      const rows = seen[key];
      if (spec.type !== 'list' || !Array.isArray(rows) || !Object.values(spec.fields).some((cell) => cell.type === 'link')) continue;
      const name = spec.titleField;
      if (!name) continue;
      rows.forEach((row, i) => {
        if (record(row) && named(row[name])) matches.push({ prop: key, item: i + 1 });
      });
    }
    if (matches.length === 1 && (matches[0].prop !== prop || matches[0].item !== item)) {
      const identified = matches[0].item ? 'menu item ' + matches[0].item : 'a single button without an item number';
      return invalid(
        'That would target a different link. The quoted label matches ' + identified + '. Check the intended link before retrying.'
      );
    }
  }
  // A bare route opens the top of the page, even if the button
  // already points to it. Do not invent an anchor from a section ID.
  if (!target.anchor && target.type === 'page' && read.quotedTarget) {
    const page = state.pages[target.id];
    const heading = read.quotedTarget;
    if (
      page.title.trim().normalize('NFC') !== heading &&
      page.rootIds.some((id) => {
        const section = page.nodes[id];
        return (
          section?.kind === 'instance' &&
          typeof section.props.heading === 'string' &&
          section.props.heading.trim().normalize('NFC') === heading
        );
      })
    ) {
      const targets = read.namedSections?.filter((s) => s.pageId === target.id && s.heading === heading);
      const address = targets?.length === 1 ? target.route + '#' + targets[0].nodeId : undefined;
      if (address && resolvePageLink(state, read, address))
        return invalid(
          'That opens the top of the page. For the requested section, retry edit_section with text set to ' + JSON.stringify(address) + '.'
        );
      return invalid(
        'That opens the top of the page. Use read_page on the full destination page first, then read this shared section again. Use the offered section destination. Ask if the heading is ambiguous.'
      );
    }
  }
  const context = { shared: part, nodeId, field, ...(item ? { item } : {}) };
  if (!target.anchor && original.type === target.type && original.target === target.id)
    return { ok: true, content: { ...context, ...unchangedLink(target.id, target.route) } };
  const value = { ...original, type: target.type, target: target.id, ...(target.anchor ? { anchor: target.anchor } : {}) };
  const result = await applySelected(
    [...target.operations, { type: 'instance.setProp', owner: { kind: 'shell', id: part }, nodeId, prop, ...slot, value }],
    host,
    `Edit ${part} link`,
    callId
  );
  return result.ok ? { ...result, content: { ...result.content, ...context, target: target.id, destination: target.route } } : result;
}

/** A link to a page or a collection's index of the site's own. */
const ownPage = (link: Record<string, unknown>) => link.type === 'page' || link.type === 'collection';

function simpleLink(original: Record<string, unknown>) {
  return Object.keys(original).every((k) => ['type', 'target', 'newTab', 'rel', 'count'].includes(k));
}

export function paragraphHint(state: ProjectState, nodeId?: string, pageRead = false) {
  const design = sectionDefinition(state, 'content.text');
  const read = pageRead ? '' : 'read the whole page and ';
  const start = ' For a paragraph after that section, ' + read + 'use add_section with ';
  if (!design || !('componentId' in design.ref) || !Object.hasOwn(design.def.properties, 'body'))
    return start + 'a text component from search_components.';
  const after = nodeId && /^[\w-]{1,64}$/u.test(nodeId) ? `after "${nodeId}"` : 'after set to the section ID';
  return start + `componentId "content.text", ${after} and just props.body.`;
}

type SectionEdit = z.infer<typeof EDIT_SECTION_ARGS>;

// Only an unambiguous, empty button slot. Never infer pairings from names
// like primaryLabel and primaryLink or overwrite existing link settings.
function emptyDestination(def: ComponentDefinition, node: InstanceNode, label: string) {
  const pair = propLinkPairs(def).find((p) => p.text === label);
  if (!pair || def.properties[pair.link]?.type !== 'link') return;
  const value = node.props[pair.link] ?? def.properties[pair.link].default;
  if (record(value) && value.type === 'none') return pair.link;
}

/** A page edit may have set just the destination of a previously empty
 * button. Only point to a label when the design binds it to that one link.
 * A link-only request or a pre-existing empty button is not an omission. */
export function missingButtonLabel(before: ProjectState, after: ProjectState, pageId: string, request: string) {
  const copy = newButtonCopy(request);
  const page = after.pages[pageId];
  if (!copy || !page || !before.pages[pageId]) return;
  const missing = [];
  for (const nodeId of page.rootIds) {
    const old = before.pages[pageId].nodes[nodeId];
    const node = page.nodes[nodeId];
    if (old?.kind !== 'instance' || node?.kind !== 'instance' || old.definitionId !== node.definitionId) continue;
    const def = after.components[node.definitionId];
    if (!def || node.locked) continue;
    for (const { text, link } of propLinkPairs(def)) {
      const label = def.properties[text];
      const to = node.props[link];
      if (
        label.type === 'string' &&
        !label.format &&
        (old.props[text] ?? label.default) === '' &&
        (node.props[text] ?? label.default) === '' &&
        record(to) &&
        typeof to.target === 'string' &&
        (to.type === 'page'
          ? Object.hasOwn(after.pages, to.target)
          : to.type === 'collection' && Object.hasOwn(after.collections, to.target)) &&
        emptyDestination(def, old, text) === link
      )
        missing.push({ nodeId, field: text, text: copy.label, target: to.target, ...(to.type === 'collection' ? { index: true } : {}) });
    }
  }
  if (missing.length === 1) return missing[0];
}

/** Collect independent text fields from one revision, or exactly the label
 * and destination of one new page button. Existing links, list positions,
 * anchors, shared content and structure still require a separate call. */
export async function editPageCopy(calls: ToolCall[], host: ToolHost): Promise<ToolOutcome[] | undefined> {
  if (calls.length < 2 || calls.length > 8 || !calls.every((call) => call.name === 'edit_section')) return;
  const read = host.sectionRead?.();
  if (!read || read.shared || read.revision !== host.revision()) return;
  const state = host.state();
  const page = state.pages[read.pageId];
  if (!page) return;
  const assignments: SectionEdit[] = [];
  let link: SectionEdit | undefined;
  for (const call of calls) {
    const parsed = EDIT_SECTION_ARGS.safeParse(safeJson(call.arguments));
    if (!parsed.success) return;
    const { nodeId, field, action, text, item, to, values } = parsed.data;
    if (action !== 'set' || text === undefined || item !== undefined || to !== undefined || values !== undefined) return;
    const node = page.nodes[nodeId];
    if (!read.props.has(nodeId) || !node) {
      const hint = wrongContainer(read, field);
      if (hint) return calls.map(() => hint);
      return;
    }
    const schema = node.kind === 'instance' ? state.components[node.definitionId]?.properties[field] : undefined;
    const plain = node.kind === 'text' && field === 'text';
    if (schema?.type === 'link' && calls.length === 2 && !link) link = parsed.data;
    else if (
      !plain &&
      schema?.type !== 'richtext' &&
      !(schema?.type === 'string' && !schema.format) &&
      !(field === 'paragraph' && read.paragraphs?.has(nodeId))
    )
      return;
    assignments.push(parsed.data);
  }
  if (link) {
    const label = assignments.find((a) => a !== link);
    const node = page.nodes[link.nodeId];
    if (!label || label.nodeId !== link.nodeId || node.kind !== 'instance' || !label.text?.trim()) return;
    const def = state.components[node.definitionId];
    if ((node.props[label.field] ?? def.properties[label.field]?.default) !== '' || emptyDestination(def, node, label.field) !== link.field)
      return;
    // Check the destination before a rejected link can protect the label
    // from a subsequent, correctly paired retry.
    const target = link.text && resolvePageLink(state, read, link.text);
    if (!target || target.anchor)
      return calls.map(() => invalid('Choose the ID or route of an existing, non-draft page for this button. Send both fields again.'));
  }
  return commitCopy(read, assignments, host, calls[0].id, !!link);
}

/** One model decision, one reviewed operation batch and one Undo. A shorthand
 * field cannot reach anything its own explicit edit_section call couldn't. */
export async function rewritePageCopy(args: Rewrite, host: ToolHost, callId: string): Promise<ToolOutcome> {
  const read = host.sectionRead?.();
  if (!read || read.shared || !read.wholePage || !read.copy) return invalid('Read the complete page before rewriting its text.');
  if (read.revision !== host.revision()) return toolError('STALE_REVISION', 'Read the page again. The site has changed.');
  const required = Object.keys(read.copy) as (keyof Rewrite)[];
  if (required.some((key) => args[key] === undefined))
    return invalid('Send the full rewrite in one call. Include all these fields: ' + required.join(', ') + '.');
  if (read.copy.quote?.clear && args.quote !== '')
    return invalid('Include quote: "" for the requested removal. Send the complete rewrite again.');
  const assignments: SectionEdit[] = [];
  const fields = Object.keys(args) as (keyof Rewrite)[];
  for (const key of fields) {
    const text = args[key];
    const target = read.copy[key];
    if (text === undefined || !target) return invalid('Supply only the fields offered for this page.');
    if (!target.clear && !text.trim()) return invalid('Write the replacement words. Omit fields the author wants to keep.');
    if (read.copy.paragraph?.removeNames?.some((name) => includesName(text, name)))
      return invalid('The replacement still includes a name the author wants removed. Send the whole rewrite again without the names.');
    if (!target.clear && text.trim() === read.props.get(target.nodeId)?.[target.field])
      return invalid('The ' + key + ' still has its original wording. Send the whole rewrite with new words in every field.');
    assignments.push({ action: 'set', nodeId: target.nodeId, field: target.field, text });
  }
  if (!assignments.length) return invalid('Give the replacement text for each field you want to change.');
  if (args.introduction && args.paragraph && sameWords(args.introduction, args.paragraph))
    return invalid('The second paragraph repeats the first. Write two distinct paragraphs and send the complete rewrite again.');
  const [saved] = await commitCopy(read, assignments, host, callId);
  if (!saved.ok) return saved;
  const note = saved.mutated
    ? 'The text was saved together.' +
      (read.copy.quote?.clear ? ' The quote was cleared.' : '') +
      ' These fields are finished. Report the saved changes now unless the author requested other work.'
    : 'These fields already have that wording. Nothing changed.';
  return {
    ...saved,
    content: {
      revision: host.revision(),
      fields,
      ...(read.copy.quote?.clear ? { clearedQuote: true } : {}),
      changed: !!saved.mutated,
      note
    }
  };
}

async function commitCopy(
  read: SectionRead,
  assignments: SectionEdit[],
  host: ToolHost,
  callId: string,
  linkedButton = false
): Promise<ToolOutcome[]> {
  const reject = (error: ToolOutcome) => assignments.map(() => error);
  const ops: EditOperation[] = [];
  const proposed: ToolOutcome[] = [];
  // The exact heading already writes the author's paragraphs. A model may
  // echo that same body in a second call. Acknowledge it in either order,
  // but only after validating the entire pair as one edit.
  const pair = read.pairedHeading;
  let repeatedBody: SectionEdit | undefined;
  if (pair && 'paragraphs' in pair) {
    repeatedBody = assignments.find((a) => a.field === 'body');
    if (
      assignments.length !== 2 ||
      !assignments.some((a) => a.field === 'heading') ||
      repeatedBody?.nodeId !== pair.nodeId ||
      repeatedBody.text !== pair.paragraphs.join('\n\n')
    )
      return reject(invalid('Set the exact heading in text. Studio will apply all supplied paragraphs with it.'));
  }
  for (const [index, a] of assignments.entries()) {
    if (a === repeatedBody) {
      proposed.push({ ok: true, content: { nodeId: a.nodeId, field: a.field, action: a.action } });
      continue;
    }
    if (assignments.slice(0, index).some((b) => a.nodeId === b.nodeId && a.field === b.field))
      return reject(invalid('Send just one replacement for each field.'));
    const result = await oneSectionEdit(
      a,
      host,
      callId,
      async (changes) => {
        ops.push(...changes);
        return { ok: true, content: { nodeId: a.nodeId, field: a.field, action: a.action } };
      },
      linkedButton
    );
    if (!result.ok) return reject(result);
    proposed.push(result);
  }
  if (read.revision !== host.revision()) return reject(toolError('STALE_REVISION', 'Read the page again. The site has changed.'));
  if (!ops.length) return proposed;
  const saved = await applySelected(ops, host, linkedButton ? 'Add linked button' : 'Edit page text', callId);
  if (!saved.ok) return reject(saved);
  return proposed.map((part, i) => ({
    ...(i === 0 ? saved : {}),
    ok: true,
    content: {
      ...part.content,
      revision: saved.content.revision,
      appliedTogether: assignments.length,
      ...(linkedButton ? { linkedButton: true } : {})
    }
  }));
}

export function editSection(a: SectionEdit, host: ToolHost, callId: string) {
  return oneSectionEdit(a, host, callId, applySelected);
}

async function oneSectionEdit(
  a: SectionEdit,
  host: ToolHost,
  callId: string,
  write: typeof applySelected,
  linkedButton = false
): Promise<ToolOutcome> {
  const read = host.sectionRead?.();
  const { nodeId, action, field, text, item, to, values } = a;
  const seen = read?.props.get(nodeId);
  if (!read) return invalid('Read this section with read_page first.');
  if (read.revision !== host.revision()) return toolError('STALE_REVISION', 'Read the page again. The site has changed.');
  if (read.buttonHint) return invalid(read.buttonHint);
  const match = read.replacement;
  if (
    match &&
    (nodeId !== match.nodeId ||
      field !== match.field ||
      action !== 'set' ||
      text !== match.text ||
      item !== match.item ||
      to !== undefined ||
      values !== undefined)
  )
    return invalid('Set only the offered field to the exact requested words.');
  if (!seen) return wrongContainer(read, field) ?? invalid('Read this section with read_page first.');
  if (read.shared) return setSharedLink(read, seen, a, host, callId);
  const state = host.state(),
    page = Object.hasOwn(state.pages, read.pageId) ? state.pages[read.pageId] : undefined;
  const node = page && Object.hasOwn(page.nodes, nodeId) ? page.nodes[nodeId] : undefined;
  if (!page || !node) return invalid('Choose a section on that page.');
  if (node.kind === 'text') {
    if (node.locked || node.rich || node.tag === 'span' || node.link || typeof node.text !== 'string' || node.text !== seen.text)
      return invalid('Read the complete plain text layer first.');
    if (field !== 'text' || action !== 'set' || text === undefined || item !== undefined || to !== undefined || values !== undefined)
      return invalid('Set field "text" to the new words on this layer.');
    if (text === node.text) return { ok: true, content: { changed: false, field, nodeId, note: 'The text already has those words.' } };
    return write(
      [{ type: 'node.setContent', owner: { kind: 'page', id: page.id }, nodeId, field: 'text', value: text }],
      host,
      'Edit text',
      callId
    );
  }
  if (node.kind === 'element' && read.paragraphs?.has(nodeId)) {
    const group = inlineParagraph(page, node);
    if (!group || read.paragraphs.get(nodeId) !== group.value) return invalid('Read the complete paragraph first.');
    if (field !== 'paragraph' || action !== 'set' || text === undefined || item !== undefined || to !== undefined || values !== undefined)
      return invalid('Set field "paragraph" to the complete replacement text.');
    if (group.value === text)
      return { ok: true, content: { changed: false, field, nodeId, note: 'The paragraph already has those words.' } };
    const ops = replaceInlineParagraph({ kind: 'page', id: page.id }, group, text);
    if (!ops)
      return invalid('Set "paragraph" to the new words, not an empty string. Write a distinct paragraph that develops the introduction.');
    return write(ops, host, 'Replace paragraph', callId);
  }
  if (node.kind !== 'instance') return invalid('Choose a section on that page.');
  const [prop, part, ...rest] = field.split('.');
  const def = state.components[node.definitionId];
  const schema = def && Object.hasOwn(def.properties, prop) ? def.properties[prop] : undefined;
  if (def?.owner === 'project' && !Object.keys(def.properties).length)
    return invalid(
      'This project component has no editable fields on the page. Changing its definition affects every placement. Ask before changing shared content.'
    );
  if (!schema || !Object.hasOwn(seen, prop) || rest.length || part === '') return invalid('Use the field shown in the section props.');
  const reference = read.parallelDefinition;
  if (reference && reference !== node.definitionId && action === 'set' && !part && schema.type === 'string') {
    const matches = Object.keys(page.nodes).filter((id) => {
      const section = page.nodes[id];
      return section?.kind === 'instance' && section.definitionId === reference;
    });
    if (matches.length === 1 && /^[\w-]{1,64}$/u.test(matches[0]) && state.components[reference]?.properties[prop]?.type === 'string')
      return invalid(
        'The section you read uses a different component from the one you looked up at the same time. ' +
          'That component is on this page at nodeId "' +
          matches[0] +
          '". Read the intended section again with read_page before editing it.'
      );
  }
  const base = { owner: { kind: 'page' as const, id: page.id }, nodeId, prop };
  // Sending the value from read_page proves only that it is still there. It
  // does not prove that it matches the replacement the author asked for.
  const sameText = (): ToolOutcome => ({
    ok: true,
    content: {
      changed: false,
      nodeId,
      field,
      ...(item !== undefined ? { item } : {}),
      note: 'Nothing changed. You sent the existing text. Check the requested wording and position. If different, send the new text with edit_section.'
    }
  });
  const rejectField = (reason: string) => {
    // Some small models retry "set primaryLink" as "set primaryLabel". Only
    // protect the paired label on this instance, including after a reread.
    if (schema.type === 'link' && action === 'set' && host.macros) {
      const labels = (host.macros.protectedButtonLabels ??= []);
      for (const label of new Set([prop.replace(/Link$/, '') + 'Label', prop + 'Label'])) {
        if (Object.hasOwn(def.properties, label) && def.properties[label].type === 'string')
          labels.push({ pageId: page.id, nodeId, label });
      }
    }
    return invalid(reason);
  };
  // A small model may send the whole list back in values. Never copy rows or IDs,
  // and show the fields of one item so the caller can repair its own arguments.
  const newRow = () =>
    schema.type === 'list' && !schema.feed && !Object.hasOwn(node.listSources ?? {}, prop)
      ? invalid(
          `Use action "insert" with field "${prop}". Put one new row directly in values. Supply ${Object.keys(schema.fields)
            .map((name) => `values.${name}`)
            .join(
              ', '
            )}. Omit id, the list wrapper and the top-level arguments item and text. Use to for its position starting at 1, or omit to for the end.` +
            (read.passage && schema.fields.question && schema.fields.answer ? paragraphHint(state, nodeId, true) : '')
        )
      : invalid('Choose an editable list to insert a new item.');
  if (read.pairedHeading) {
    const pair = read.pairedHeading;
    const exact =
      nodeId === pair.nodeId && action === 'set' && field === 'heading' && text === pair.text && item === undefined && to === undefined;
    if ('paragraphs' in pair) {
      if (!exact || values !== undefined)
        return invalid('Set the exact heading in text. Studio will apply all supplied paragraphs with it.');
      const body = pair.paragraphs.map((copy) => ({ type: 'p', spans: [{ text: copy }] }));
      const result = await write(
        [
          { type: 'instance.setProp', ...base, value: pair.text },
          { type: 'instance.setProp', ...base, prop: 'body', value: body }
        ],
        host,
        'Edit heading and paragraphs',
        callId
      );
      if (result.ok) Object.assign(result.content, { nodeId, text: pair.text, paragraphs: body.length });
      return result;
    }
    const retry =
      'eyebrow' in pair
        ? 'Set the exact heading in text and the line above it in values.eyebrow together.'
        : 'lead' in pair
          ? 'Set the exact heading in text and the introduction in values.lead together.'
          : 'Send the exact heading and both requested colors together.';
    if (!exact || !values) return invalid(retry);
    if (!('background' in pair)) {
      const [prop, value] = 'eyebrow' in pair ? ['eyebrow', pair.eyebrow] : ['lead', pair.lead];
      if (Object.keys(values).length !== 1 || values[prop] !== value) return invalid(retry);
      const result = await write(
        [
          { type: 'instance.setProp', ...base, value: text },
          { type: 'instance.setProp', ...base, prop, value }
        ],
        host,
        'lead' in pair ? 'Edit heading and introduction' : 'Edit hero heading and label',
        callId
      );
      if (result.ok) Object.assign(result.content, pair);
      return result;
    }
    if (Object.keys(values).length !== 2 || values.background !== pair.background || values.color !== pair.color) return invalid(retry);
    const style = { type: 'node.setStyle' as const, owner: base.owner, nodeId, scope: 'base' as const };
    const ops: EditOperation[] = [
      { type: 'instance.setProp', ...base, value: text },
      { ...style, property: 'background', value: pair.background },
      { ...style, property: 'color', value: pair.color }
    ];
    // Buttons, cards and link strips can have their own painted surfaces.
    for (const partId of ['heading', 'lead', 'eyebrow']) {
      const controls = def.parts[partId]?.styleControls;
      if (controls?.includes('color') && !controls.includes('background'))
        ops.push({ ...style, partId, property: 'color', value: pair.color });
    }
    const result = await write(ops, host, 'Edit hero heading and colors', callId);
    if (result.ok) Object.assign(result.content, pair);
    return result;
  }
  if (read.listRewrite) {
    const target = read.listRewrite;
    if (target.supplied && values !== undefined) return invalid('The complete list is already supplied. Omit values.');
    const replacement = target.supplied ?? values?.rows;
    if (
      schema.type !== 'list' ||
      schema.feed ||
      Object.hasOwn(node.listSources ?? {}, prop) ||
      nodeId !== target.nodeId ||
      field !== target.field ||
      action !== 'set' ||
      item !== undefined ||
      to !== undefined ||
      text !== undefined ||
      (values !== undefined && Object.keys(values).length !== 1) ||
      !Array.isArray(replacement) ||
      replacement.length < 3 ||
      replacement.length > 40
    )
      return invalid(
        target.supplied
          ? 'Set only the offered list. Omit text and values.'
          : 'Send the whole replacement in values.rows, between 3 and 40 items.'
      );
    const supplied: Record<string, unknown>[] = [];
    for (const [index, row] of replacement.entries()) {
      if (
        !record(row) ||
        Object.keys(row).length !== target.fields.length ||
        target.fields.some((key) => !Object.hasOwn(row, key) || typeof row[key] !== 'string')
      )
        return invalid('Row ' + (index + 1) + ' needs exactly these text fields: ' + target.fields.join(', ') + '.');
      supplied.push(row);
    }
    // Reserve IDs for existing titles before assigning the remaining slots
    // in order. Otherwise a moved item can appear in the removal review.
    const previous = placementItems(def, node, prop);
    const title = schema.titleField;
    const used = new Set<string>();
    const matched = supplied.map((row) => {
      if (!title || !row[title]) return;
      const match = previous.find((old) => !used.has(old.id) && old[title] === row[title]);
      if (match) used.add(match.id);
      return match;
    });
    const remaining = previous.filter((row) => !used.has(row.id));
    const rows = supplied.map((row, index) => {
      const slot = matched[index] ?? remaining.shift();
      return slot ? { ...row, id: slot.id } : row;
    });
    return write([{ type: 'instance.setProp', ...base, value: rows }], host, 'Replace ' + schema.label, callId);
  }
  if (action === 'append' && schema.type === 'list' && (values !== undefined || Object.keys(schema.fields).length !== 1)) return newRow();
  if (action === 'insert') {
    if (!values || item !== undefined || text !== undefined || part !== undefined) return newRow();
  } else if (
    values !== undefined ||
    (action === 'set' || action === 'append') !== (text !== undefined) ||
    (action === 'move') !== (to !== undefined)
  )
    return rejectField('Supply text only for set and append. Supply to for move. Only insert takes values.');
  let op: EditOperation;
  let prepare: EditOperation[] = [];
  let receipt: Record<string, unknown> = {};
  if (action === 'set' && (schema.type === 'link' || schema.type === 'image')) {
    const alt = schema.type === 'image' && part === 'alt';
    if (schema.type === 'link' && text !== undefined && !text.trim())
      return rejectField(
        'An empty destination cannot clear a page link. To redirect it, set text to a page route or ID. To remove a list entry, first read the section containing that list and check the item. Keep the button label.'
      );
    if (item !== undefined || text === undefined || (!alt && (part !== undefined || !text)))
      return rejectField(
        schema.type === 'image'
          ? `Set ${prop} to a library asset ID or ${prop}.alt to the alt text. Omit item.`
          : 'Set the whole link field. Omit item.'
      );
    const original = node.props[prop] ?? schema.default;
    if (!record(original) || !sameValue(seen[prop], original)) return rejectField('Read the complete field first.');
    if (schema.type === 'image') {
      if (typeof original.alt !== 'string') return rejectField('Choose an image field of this section.');
      if (alt) {
        if (!libraryImage(state, original.assetId)) return invalid('Choose an image already placed in this section.');
        if (original.decorative && text) return invalid('This image is marked as decorative. Screen readers will ignore its alt text.');
        if (original.alt === text) return sameText();
        receipt = { assetId: original.assetId, alt: text };
        op = { type: 'instance.setProp', ...base, value: { ...original, alt: text } };
      } else {
        const image = libraryImage(state, text);
        if (!image) return rejectField('Use the asset ID of an image in the library. Look it up with search_assets.');
        receipt = { assetId: image.id, alt: original.alt };
        if (original.assetId === image.id) return { ok: true, content: { ...receipt, changed: false } };
        receipt.note = `Kept the previous alt text. To change it, read this section again and set ${prop}.alt.`;
        op = { type: 'instance.setProp', ...base, value: { ...original, assetId: image.id } };
      }
    } else {
      const target = resolvePageLink(state, read, text);
      if (!target)
        return rejectField(
          text.includes('#')
            ? SECTION_LINK_HELP
            : 'Use a non-draft page ID or exact route in text. Check read_project. Keep the button label.'
        );
      if ((!ownPage(original) && original.type !== 'none') || !simpleLink(original))
        return rejectField('This link has its own destination settings. Leave it in place and ask the author to review the link.');
      receipt = { target: target.id, destination: target.route };
      if (!target.anchor && original.type === target.type && original.target === target.id)
        return { ok: true, content: { nodeId, field, ...unchangedLink(target.id, target.route) } };
      prepare = target.operations;
      op = {
        type: 'instance.setProp',
        ...base,
        value: { ...original, type: target.type, target: target.id, ...(target.anchor ? { anchor: target.anchor } : {}) }
      };
    }
  } else if (schema.type === 'richtext' && action === 'set' && text !== undefined && part === undefined && item === undefined) {
    const original = node.props[prop] ?? schema.default;
    // read_page shows Markdown. Do not flatten formatting, links or embedded media
    // when a local editor replaces plain paragraphs.
    if (schema.plainAs || !plainParagraphs(original))
      return invalid('This field contains formatted content. Keep it intact and ask the author to edit it in Inspector.');
    if (seen[prop] !== richTextToMarkdown(original, state.pages)) return invalid('Read the complete field first.');
    if (seen[prop] === text) return sameText();
    op = { type: 'instance.setProp', ...base, value: text };
  } else if (
    schema.type === 'string' &&
    !schema.format &&
    typeof text === 'string' &&
    action === 'set' &&
    part === undefined &&
    item === undefined
  ) {
    if (seen[prop] !== (node.props[prop] ?? schema.default)) return invalid('Read the complete field first.');
    if (seen[prop] === text) return sameText();
    if (!linkedButton && seen[prop] === '' && text.trim()) {
      const destination = emptyDestination(def, node, prop);
      if (destination)
        return invalid(
          'This button has no destination and would be hidden. Set ' +
            destination +
            ' to the page first, or send set calls for both the label and destination together.'
        );
    }
    op = { type: 'instance.setProp', ...base, value: text };
  } else if (schema.type === 'list' && !schema.feed && !Object.hasOwn(node.listSources ?? {}, prop)) {
    const rows = placementItems(def, node, prop);
    const shown = seen[prop];
    if (!Array.isArray(shown) || shown.length !== rows.length || rows.some((r, i) => !record(shown[i]) || shown[i].id !== r.id))
      return invalid(
        read.wholePage
          ? 'Read this section by nodeId for the complete list.'
          : 'The complete list did not fit. Leave it intact and ask the author to edit it directly.'
      );
    const index = item === undefined ? -1 : item - 1;
    const row = rows[index];
    if (action === 'insert' && values) {
      const position = to ?? rows.length + 1;
      if (position > rows.length + 1) return invalid('Choose a position from 1 to ' + (rows.length + 1) + '.');
      // listInsert normally fills absent fields from the component defaults. Do not
      // let an incomplete model response quietly publish a sample address or link.
      const fields = Object.keys(schema.fields);
      if (Object.hasOwn(values, 'id') || Object.keys(values).length !== fields.length || fields.some((k) => !Object.hasOwn(values, k)))
        return newRow();
      if (fields.every((k) => typeof values[k] === 'string' && !values[k].trim())) return invalid('Give the new item some content.');
      receipt = { position };
      op = { type: 'instance.listInsert', ...base, item: values, index: position - 1 };
    } else if (action === 'append' ? item !== undefined : !row) return invalid('Count items from 1. Omit item for append or insert.');
    else if (action === 'move' || action === 'remove') {
      if (part !== undefined) return invalid('Use the list name alone for move and remove.');
      if (action === 'move') {
        if (!to || to > rows.length) return invalid('Use a final position in this list, starting at 1.');
        if (item === to) return { ok: true, content: { changed: false } };
        op = { type: 'instance.listMove', ...base, itemId: row.id, index: to - 1 };
      } else op = { type: 'instance.listRemove', ...base, itemId: row.id };
    } else {
      const sub = part && Object.hasOwn(schema.fields, part) ? schema.fields[part] : undefined;
      if (!part || sub?.type !== 'string' || sub.format || typeof text !== 'string') {
        const fields = Object.entries(schema.fields)
          .filter(([, s]) => s.type === 'string' && !s.format)
          .map(([k]) => prop + '.' + k);
        return invalid(
          fields.length
            ? 'Use a text field on this list: ' + fields.slice(0, 8).join(', ') + '. Check the section ID first.'
            : 'This list has no editable plain text fields. Check the section and property.'
        );
      }
      if (action === 'append') {
        if (!text.trim()) return invalid('Append needs nonempty text.');
        op = { type: 'instance.listInsert', ...base, item: { [part]: text } };
      } else {
        const original = shown[index];
        if (!record(original) || typeof original[part] !== 'string' || original[part] !== (row[part] ?? sub.default))
          return invalid('Read the complete item first.');
        if (original[part] === text) return sameText();
        op = { type: 'instance.setProp', ...base, itemId: row.id, field: part, value: text };
      }
    }
  } else return invalid('Choose a text field or an editable list. For a single field use set and omit item.');
  const result = await write([...prepare, op], host, `Edit ${schema.label}`, callId);
  // A successful heading edit otherwise retires edit_section just before
  // the model sends the following paragraph. Return a fresh focused read at
  // the committed revision, never extend the lifetime of the old snapshot.
  if (
    result.ok &&
    action === 'set' &&
    item === undefined &&
    !read.replacement &&
    !read.parallelDefinition &&
    Object.values(def.properties).some((s) => s.type === 'richtext') &&
    result.content.revision === host.revision()
  ) {
    const current = host.state();
    const updated = current.pages[page.id];
    if (updated?.nodes[nodeId]?.kind === 'instance') {
      const next = compactNode(current, updated, nodeId, 0, base.owner);
      if (JSON.stringify(next).length <= 4000) receipt = { ...receipt, owner: base.owner, node: next };
    }
  }
  return result.ok
    ? { ...result, content: { ...result.content, ...receipt, pageId: page.id, route: page.route, nodeId, field, action } }
    : result;
}
