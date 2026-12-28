/** An agent names the work once. Studio finds each source and owns every address and operation.
 * Only short pieces of text come back from the writer. The normal edit pipeline previews them together. */
import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { z } from 'zod';
import {
  answerPrompt,
  articleScanLimit,
  clipSource,
  dropsCondition,
  draftText,
  maxDraftSource,
  rewritePrompt,
  sameFigures,
  searchOpening,
  selectSentence,
  sentenceCheck,
  sentencePrompt,
  singleLine,
  sourceEvidence,
  sourceSentences,
  summaryPrompt
} from '@agent/copy-draft';
import { MAX_RESULT_CHARS } from '@agent/result';
import { publishedState } from '@engine/published-state';
import { getTree } from '@engine/tree';
import { pageText } from '@generator/search';
import { isSyncedCollection, siteEntries } from '@shared/collections';
import { previewPage } from '@shared/inspect-target';
import { placementItems, repeatedPartList } from '@shared/item-styles';
import { collectionLanguage, pageLanguage } from '@shared/languages';
import { richTextToPlain } from '@shared/richtext';
import { collectionProtected, pageProtected } from '@shared/route-protection';
import { siteNameIn } from '@shared/site-text';
import { passwordProtected } from '@shared/site-visibility';
import type { ProjectState } from '@shared/types';
import { clipText } from '@shared/visitor-text';
import { selectionOf } from './agent-tools';
import { copyLanguage, localModel, localSession } from './local-assistant';
import { TARGET } from './surface';
import { textAt } from './targets';
import type { CallContext } from './work';

export const maxCopyItems = 12;
export const maxCopyCharacters = 320;
const reviewCharacters = 190;
const size = z.number().int().min(1).max(maxCopyItems);
const instruction = z.string().trim().min(1).max(500);
const field = z.string().trim().min(1).max(200);
const pagination = {
  offset: z.number().int().nonnegative().optional().describe('Continue at nextOffset.'),
  limit: size
    .optional()
    .describe(
      'Up to this many items. Defaults to all named pages or fields, otherwise six. Long sources can return a smaller window with nextOffset.'
    )
};
const common = {
  model: localModel,
  maxCharacters: z
    .number()
    .int()
    .min(10)
    .max(maxCopyCharacters)
    .optional()
    .describe(
      `A hard limit for each draft. Defaults to 160 for search, 220 for excerpts and 300 for rewrites. Set this explicitly to shorten a field longer than ${maxCopyCharacters} characters.`
    )
};
const matchScope = 'Each published source is searched separately. Excludes drafts and layers hidden at every screen size.';
const phrase = z.string().trim().min(1).max(160).optional();
const acrossArticle = z
  .literal(true)
  .optional()
  .describe(
    'Sample up to eight exact statements across each published article of at most 60,000 characters. Use with verbatim excerpts. Omit contains and onlyMatch. Repeat acrossArticle and the returned sample for numbered quotes.'
  );
const replaceExisting = z.boolean().default(false).describe('Include fields that already have their own text.');
const references = z.array(z.string().trim().min(1)).min(1).max(maxCopyItems).optional();
const schema = z.discriminatedUnion('task', [
  z
    .object({
      task: z.enum(['search_descriptions', 'excerpts']),
      pages: references.describe('Published page or entry IDs or routes. Excerpts take entries. Omit all selectors to work in site order.'),
      entries: references.describe('Only the selected published entry IDs or routes, in order. Reject pages. Omit pages and collectionId.'),
      collectionId: z.string().min(1).optional().describe('Limit to entries in one collection. Omit pages and entries.'),
      ...pagination,
      replaceExisting,
      verbatim: z
        .boolean()
        .optional()
        .describe(
          'Choose an exact sentence from the body. With an instruction, check the fact in isolation and require the same answer with the list reversed. Review relevance before saving.'
        ),
      includeChoices: z
        .boolean()
        .optional()
        .describe(
          'With a verbatim model draft, include the original sentences for skipped items marked canRevise when they fit. Choose by number starting at 1.'
        ),
      acrossArticle,
      contains: phrase.describe(
        'With verbatim true, scan up to 60,000 characters for this literal phrase, ignoring case. The default opening covers 3,000 characters. With either, offer up to 18 sentences and 3,000 characters. Check shortenedSource and overLimit. Increase maxCharacters to fit the shortest omitted sentence if it fits the draft limit.'
      ),
      onlyMatch: z
        .literal(true)
        .optional()
        .describe(
          'With verbatim true and contains, copy a complete statement only for a single occurrence in each published source. Excludes drafts and hidden layers. No model. Skip existing text and incomplete searches. Omit instruction and model.'
        ),
      instruction: instruction.optional(),
      ...common
    })
    .strict(),
  z
    .object({
      task: z.literal('rewrite'),
      fields: z
        .array(z.object({ target: TARGET, field }).strict())
        .min(1)
        .max(maxCopyItems)
        .describe('The exact set_text targets and plain text fields, one per item.'),
      ...pagination,
      instruction,
      ...common
    })
    .strict(),
  z
    .object({
      task: z.literal('rewrite_list'),
      target: TARGET.describe('Use the repeated text partId from inspect_element, such as question for an FAQ. Omit itemId.'),
      field: field.describe('The complete list field, such as items.question for an FAQ or plans.name for prices.'),
      instruction,
      ...pagination,
      ...common
    })
    .strict()
]);

const quotes = z.strictObject({
  task: z.literal('quotes'),
  field: z.enum(['excerpt', 'description']),
  picks: z
    .array(
      z.strictObject({ id: z.string().trim().min(1), sentence: z.number().int().positive(), sample: z.string().length(16).optional() })
    )
    .min(1)
    .max(maxCopyItems)
    .describe(
      'Repeat the verbatim inspection’s maxCharacters and filters. Give entryId or pageId as id, the sentence number starting at 1 and, with acrossArticle, the exact sample string for that entry. Include only documents to change. No model.'
    ),
  acrossArticle,
  contains: phrase.describe('Repeat the literal phrase from the inspection, if any.'),
  replaceExisting,
  maxCharacters: common.maxCharacters
});

export const copyDrafts = {
  id: 'draft_site_copy',
  title: 'Draft a batch of copy, descriptions or excerpts',
  summary:
    'Preview search descriptions, post excerpts or rewritten fields with the local model. Without a model, use quotes to choose by sentence number or onlyMatch for a unique literal phrase. Send alone and review before studio_finish.',
  detail:
    'Check can.localAssistant in studio_context. No tools, downloads or online fallback. Keeps existing descriptions and excerpts unless replaceExisting is true. Use verbatim to choose a sentence without rewording it. Drafts fit 320 characters at most. Set maxCharacters to shorten a longer field. Review each draft against its sourceQuote, verbatim match or previous wording. Check relevance, facts and language. Correct individual changes with revise_copy_drafts on the proposal.',
  kind: 'draft',
  effect: 'edit',
  area: 'content',
  keywords: [
    'local',
    '2b',
    'offline',
    'batch',
    'bulk',
    'delegate',
    'generate',
    'write',
    'locally',
    'snippets',
    'search',
    'assistant',
    'seo',
    'summarize',
    'summaries',
    'metadata',
    'blog',
    'rewrite',
    'shorten',
    'cards',
    'faq',
    'questions',
    'ai',
    'fill',
    'descriptions',
    'excerpts',
    'sentence',
    'quote',
    'verbatim'
  ],
  related: [
    'inspect_copy_batch',
    'revise_copy_drafts',
    'ask_local_assistant',
    'audit_seo',
    'update_page_seo',
    'upsert_collection_entry',
    'set_text'
  ],
  schema: z.discriminatedUnion('task', [...schema.options, quotes])
} as const;

type Request = z.infer<typeof schema>;
type Rewrite = Extract<Request, { task: 'rewrite' | 'rewrite_list' }>;
export interface CopySource {
  id: string;
  task: 'search_descriptions' | 'excerpts';
  verbatim?: boolean;
}
type Change = { operation: 'page.update' | 'entry.update' | 'set_text'; input: Record<string, unknown>; document?: CopySource };
interface Item {
  source: string;
  address: { itemId?: string } | { route: string; pageId: string } | { route: string; collectionId: string; entryId: string };
  prompt:
    | { language: string; task: 'search_descriptions' | 'excerpts'; quoteTitle?: string }
    | { field: string; instruction: string; language: string };
  before?: string;
  skip?: string;
  change: (text: string) => Change;
}

type Plan = { items: Item[]; nextOffset?: number };
function slice<T>(all: T[], { offset = 0, limit = 6 }: { offset?: number; limit?: number }) {
  return { selected: all.slice(offset, offset + limit), ...(offset + limit < all.length ? { nextOffset: offset + limit } : {}) };
}

/** Expand the placement's own item IDs, never a feed, a binding or every copy of a component. */
function listFields(state: ProjectState, input: Extract<Rewrite, { task: 'rewrite_list' }>) {
  const target = selectionOf(input.target);
  if (typeof target === 'string') return target;
  if (!target.partId || target.itemId) return 'Choose one repeated partId and omit itemId.';
  let node;
  try {
    node = getTree(state, target.owner).nodes[target.nodeId];
  } catch {
    return 'The owner is no longer here. Check inspect_element.';
  }
  const def = node?.kind === 'instance' && state.components[node.definitionId];
  const list = def && repeatedPartList(def, target.partId);
  if (def && !list && def.properties[target.partId]?.type === 'list') {
    const parts = Object.keys(def.parts).filter((id) => repeatedPartList(def, id) === target.partId);
    return (
      target.partId +
      ' names the list. Choose the repeated text partId for ' +
      input.field +
      (parts.length ? ' from ' + parts.slice(0, 12).join(', ') : '') +
      '. Check inspect_element.'
    );
  }
  if (!list || !def || node.kind !== 'instance' || Object.hasOwn(node.listSources ?? {}, list) || !input.field.startsWith(list + '.'))
    return 'Choose a repeated part with its own editable list field. Check inspect_element.';
  const { selected, nextOffset } = slice(placementItems(def, node, list), input);
  return { fields: selected.map(({ id }) => ({ target: { ...input.target, itemId: id }, field: input.field })), nextOffset };
}

async function rewrites(state: ProjectState, input: Rewrite): Promise<Plan | string> {
  const plan = input.task === 'rewrite' ? { fields: input.fields, nextOffset: undefined } : listFields(state, input);
  if (typeof plan === 'string') return plan;
  const items: Item[] = [];
  const seen = new Set<string>();
  for (const { target: at, field } of plan.fields) {
    const target = selectionOf(at);
    if (typeof target === 'string') return target;
    if (target.itemId && !target.partId) return 'Give the repeated partId with the itemId.';
    const current = await textAt(state, target);
    if (typeof current === 'string') return current;
    if (!Object.hasOwn(current, field))
      return 'There is no editable ' + field + ' on item ' + (items.length + 1) + '. Check inspect_element.';
    const id = JSON.stringify([target.owner.kind, target.owner.id, target.nodeId, target.itemId, field]);
    if (seen.has(id)) return 'Give each field only once.';
    seen.add(id);
    const source = current[field];
    items.push({
      address: target.itemId ? { itemId: target.itemId } : {},
      source,
      prompt: { field, instruction: input.instruction, language: copyLanguage(state, target.owner) },
      before: source,
      change: (text) => ({ operation: 'set_text', input: { target, field, text } })
    });
  }
  return { items, nextOffset: plan.nextOffset };
}

function documents(site: ProjectState, input: Exclude<Request, Rewrite>): Plan | string {
  const items: Item[] = [];
  const seen = new Set<string>();
  const { pages, entries, collectionId } = input;
  const named = entries ?? pages;
  if ((entries && pages) || (named && collectionId)) return 'Choose one of pages, entries or collectionId.';
  if (passwordProtected(site.site)) return 'This site is password protected. Choose specific text fields to rewrite.';
  if (collectionId && !Object.hasOwn(site.collections, collectionId)) return 'Unknown collection. Check studio_context.';
  const excerpts = input.task === 'excerpts';
  const ids = named ?? [
    ...(!excerpts && !collectionId ? site.site.pageOrder : []),
    ...siteEntries(site)
      .filter((e) => !collectionId || collectionId === e.collection.settings.id)
      .map((e) => e.entry.id)
  ];
  const { selected, nextOffset } = named ? { selected: named, nextOffset: undefined } : slice(ids, input);
  const entriesOnly = excerpts || !!entries;
  for (const ref of selected) {
    const at = previewPage(site, ref);
    if (!at || at.kind === 'archive' || (entriesOnly && at.kind !== 'entry'))
      return 'Choose a published ' + (entriesOnly ? 'entry' : 'page or entry') + ' for item ' + (items.length + 1) + '.';
    const { id, route, title } = at;
    if (seen.has(id)) return 'Give each document only once.';
    seen.add(id);
    const document = { id, task: input.task, verbatim: input.verbatim };
    const promptFor = (language: string) => ({ language, task: input.task, quoteTitle: input.verbatim ? title : undefined });
    const words = (language: string, body: string) => {
      if (input.verbatim) return body;
      if (!body.trim()) return '';
      // Page titles can be navigation labels. Prefer the visitor's actual opening for a search description.
      if (excerpts) return [title, body].join('\n');
      return [siteNameIn(site.site, language), searchOpening(body)].join('\n');
    };
    if (at.kind === 'page') {
      const page = site.pages[id];
      const language = pageLanguage(site.site, page);
      const skip = pageProtected(site, page) ? 'protected' : undefined;
      items.push({
        address: { route: clipText(route, 160), pageId: id },
        prompt: promptFor(language),
        skip,
        before: page.seo?.description,
        source: skip ? '' : words(language, pageText(site, page, { keepRepeats: input.verbatim })),
        change: (description) => ({ operation: 'page.update', input: { pageId: id, description }, document })
      });
    } else {
      const { collectionId } = at;
      const collection = site.collections[collectionId];
      const entry = collection.entries[id];
      const language = collectionLanguage(site, collection.settings);
      const skip = collectionProtected(collection.settings)
        ? 'protected'
        : isSyncedCollection(collection.settings)
          ? 'synced collection'
          : undefined;
      items.push({
        address: { route: clipText(route, 160), collectionId, entryId: id },
        prompt: promptFor(language),
        skip,
        before: excerpts ? entry.excerpt : entry.seo?.description,
        // The search index includes the layout, reading time, publication date and previous
        // excerpt. A writer can mistake those for facts about the event in the article.
        source: skip ? '' : words(language, (!excerpts && !input.verbatim && entry.excerpt?.trim()) || richTextToPlain(entry.body)),
        change: (text) => ({
          operation: 'entry.update',
          input: { collectionId, entryId: id, [excerpts ? 'excerpt' : 'description']: text },
          document
        })
      });
    }
  }
  return { items, nextOffset };
}

/** An extension or merge can keep both a new heading and a description of the old one.
 * Check each retained draft against the same published text and language as its preview. */
export function reviewCopySources(
  sources: readonly CopySource[],
  preview: ProjectState,
  next: ProjectState,
  extension?: { previous: readonly CopySource[]; manual: boolean }
) {
  if (!sources.length || preview === next) return sources;
  const before = publishedState(preview);
  const after = publishedState(next);
  const retained: CopySource[] = [];
  const previous = extension && new Set(extension.previous);
  for (const source of sources) {
    // A fresh draft has no earlier review to invalidate.
    if (previous && !previous.has(source)) {
      retained.push(source);
      continue;
    }
    const { id, task, verbatim } = source;
    const read = (site: ProjectState) => {
      const plan = documents(site, { task, verbatim, pages: [id], replaceExisting: true });
      if (typeof plan === 'string') return null;
      const item = plan.items[0];
      return item && !item.skip && 'task' in item.prompt
        ? { text: item.source, language: item.prompt.language, title: item.prompt.quoteTitle, draft: item.before }
        : null;
    };
    const expected = read(before);
    const actual = read(after);
    // A normal edit can explicitly replace both an article and its excerpt.
    // A correction by number still depends on its original sentence list.
    if (extension?.manual && expected && actual && expected.draft !== actual.draft) continue;
    if (!expected || !actual || actual.text !== expected.text || actual.language !== expected.language || actual.title !== expected.title) {
      if (extension) {
        const field = task === 'excerpts' ? 'excerpt' : 'search description';
        const next = actual ? 'Replace both together or start a fresh preview.' : 'Start a fresh preview without this draft.';
        return `The proposed ${field} for ${id} relies on the previous source. The proposal is unchanged. ${next}`;
      }
      return `The source for ${id} changed since the copy preview. Nothing was applied. Read the document again and draft from the current revision.`;
    }
    retained.push(source);
  }
  return retained;
}

/** Inspect and draft from the very same snapshot, skip rules and complete sentences. */
async function copyPlan(state: ProjectState, input: Request) {
  const rewriting = input.task === 'rewrite' || input.task === 'rewrite_list';
  const contains = rewriting ? undefined : input.contains;
  const exact = !rewriting && input.onlyMatch;
  const sample = rewriting ? undefined : input.acrossArticle;
  if (sample && (input.task !== 'excerpts' || !input.verbatim || contains || exact))
    return 'Use acrossArticle with verbatim excerpts. Omit contains and onlyMatch.';
  if (!rewriting && input.includeChoices && (!input.verbatim || exact))
    return 'Use includeChoices with a verbatim model draft. Omit onlyMatch.';
  if (exact && (!input.verbatim || !contains || input.instruction || input.model || input.replaceExisting))
    return 'Use onlyMatch with verbatim true and contains. Omit instruction, model and replaceExisting.';
  if (!rewriting && contains && !input.verbatim) return 'Use contains with verbatim true to filter complete sentences.';
  const plan = rewriting ? await rewrites(state, input) : documents(publishedState(state), input);
  if (typeof plan === 'string') return plan;
  const { task } = input;
  const limit = input.maxCharacters ?? (task === 'search_descriptions' ? 160 : task === 'excerpts' ? 220 : 300);
  // Validate the entire explicit list above, including duplicate addresses
  // across windows. A collection or repeated list was sliced at its source.
  const { offset = 0 } = input;
  const named = input.task === 'rewrite' || (!rewriting && !!(input.pages || input.entries));
  const { selected, nextOffset } = named
    ? slice(plan.items, { offset, limit: input.limit ?? plan.items.length })
    : { selected: plan.items, nextOffset: plan.nextOffset };
  const rows = selected.map((item, index) => {
    let skip = item.skip;
    if (!skip && !rewriting && !input.replaceExisting && item.before?.trim()) skip = 'already written';
    if (!skip && !item.source.trim()) skip = 'no source text';
    if (!skip && sample && item.source.length > articleScanLimit) skip = 'article over 60,000 characters';
    if (!skip && rewriting && item.source.length > maxDraftSource) skip = 'choose a shorter field';
    if (!skip && rewriting && item.source.length > maxCopyCharacters && input.maxCharacters === undefined)
      skip = `over ${maxCopyCharacters} characters. Set maxCharacters to shorten it or use set_text for a longer rewrite`;
    const window =
      !skip && 'quoteTitle' in item.prompt && item.prompt.quoteTitle !== undefined
        ? sourceSentences(item.source, limit, item.before, { contains, acrossArticle: sample, title: item.prompt.quoteTitle })
        : undefined;
    const choices = window?.sentences;
    const source = choices ? choices.join('\n') : clipSource(item.source, maxDraftSource);
    const shortened = !skip && (window ? window.shortened : source.length < item.source.length);
    const where = {
      item: index + 1,
      ...item.address,
      ...(shortened ? { shortenedSource: true as const } : {}),
      ...(window?.overLimit ? { overLimit: window.overLimit } : {})
    };
    if (exact && shortened) skip = 'incomplete search';
    else if (choices && !choices.length) skip = window?.overLimit ? 'over the character limit' : 'no suitable sentence';
    else if (exact && choices && contains) {
      // A second hit in a question or overlong sentence still makes a literal request ambiguous.
      const body = item.source.normalize().toLowerCase();
      const phrase = contains.normalize().toLowerCase();
      if (body.indexOf(phrase) !== body.lastIndexOf(phrase)) skip = 'multiple matches';
    }
    return { item, where, source, skip, choices };
  });
  // Even without sources in this call, leave room to inspect all choices
  // later. Use JSON lengths so escaped characters count towards the cap.
  // Reserve space for the envelope, skip reasons and replacement operations.
  let room = MAX_RESULT_CHARS - 2000;
  for (const [i, { item, where, choices, source, skip }] of rows.entries()) {
    room -= JSON.stringify(where).length + 100;
    if (!skip) {
      room -= JSON.stringify(choices ?? source).length;
      const replacement = choices ? Math.max(...choices.map((line) => JSON.stringify(line).length)) : limit * 2;
      room -= JSON.stringify(item.change('')).length + replacement + 50;
    }
    if (room >= 0) continue;
    if (!i) return 'This source is too long to review. Choose a shorter field or narrow the sentence filter.';
    return { rows: rows.slice(0, i), limit, rewriting, nextOffset: offset + i };
  }
  return { rows, limit, rewriting, nextOffset };
}

// The letter records which source was shown (a writer may have seen an
// excerpt or a verbatim sentence in the body). Match the full source, not
// only its clipped display. A list field includes its owner and item ID.
const digest = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('base64url').slice(0, 16);
function copyOrigin(row: Item) {
  const { operation, input, document } = row.change('');
  const context = [row.prompt.language, 'task' in row.prompt ? row.prompt.quoteTitle : undefined];
  return (document?.verbatim ? 'v' : 'w') + digest([operation, input, row.before, row.source, context]);
}

export function keepCopySources(prior: readonly CopySource[], fresh: CopySource[]) {
  return prior.filter((old) => !fresh.some((s) => s.id === old.id && s.task === old.task)).concat(fresh);
}

/** Re-read a direct writer's source before preview and keep the same
 * dependencies for a later merge as a local draft would. */
export async function writerSources(
  state: ProjectState,
  changes: Array<{ operation: string; input: Record<string, unknown>; fromCopy?: string }>
) {
  const sources: CopySource[] = [];
  const seen = new Set<string>();
  const published = publishedState(state);
  for (const [index, { operation, input, fromCopy }] of changes.entries()) {
    const stale = 'The copy source for change ' + (index + 1) + ' changed. Repeat inspect_copy_batch and review the current items.';
    if (!fromCopy || seen.has(fromCopy)) return stale;
    seen.add(fromCopy);
    let row: Item | undefined;
    if (operation === 'set_text') {
      const check = schema.safeParse({
        task: 'rewrite',
        fields: [{ target: input.target, field: input.field }],
        instruction: 'Read this field.'
      });
      if (!check.success || check.data.task !== 'rewrite') return stale;
      const plan = await rewrites(state, check.data);
      if (typeof plan === 'string') return stale;
      row = plan.items[0];
    } else if (operation === 'page.update' || operation === 'entry.update') {
      const id = operation === 'page.update' ? input.pageId : input.entryId;
      if (typeof id !== 'string') return stale;
      const plan = documents(published, {
        task: input.excerpt === undefined ? 'search_descriptions' : 'excerpts',
        pages: [id],
        replaceExisting: true,
        verbatim: fromCopy[0] === 'v'
      });
      if (typeof plan === 'string') return stale;
      row = plan.items[0];
    }
    if (!row || row.skip || fromCopy !== copyOrigin(row)) return stale;
    const text = input.text ?? input.excerpt ?? input.description;
    if (typeof text !== 'string') return stale;
    const change = row.change(text);
    if (change.operation !== operation || !isDeepStrictEqual(input, change.input)) return stale;
    if (change.document) sources.push(change.document);
  }
  return sources;
}
const answerItem = z
  .string()
  .regex(/^[1-9][0-9]?-[A-Za-z0-9_-]{16}$/)
  .describe('Copy item from the inspection exactly. It identifies the field, source and sentence choices in this window.');

export const batchSchema = z.strictObject({
  request: schema.describe('A draft_site_copy request. Inspects eligible fields without calling a model.'),
  sources: z.boolean().optional().describe('Include the source text or numbered sentences for each eligible item.'),
  replacements: z
    .array(
      z.union([
        z.strictObject({ item: answerItem, text: z.string().trim().min(1).max(maxCopyCharacters) }),
        z.strictObject({ item: answerItem, sentence: z.number().int().positive() }),
        z.strictObject({ item: answerItem, skip: z.literal(true) })
      ])
    )
    .min(1)
    .max(maxCopyItems)
    .optional()
    .describe(
      'Copy each eligible item ID from this window exactly once. For verbatim tasks keep the same limits and filters and choose a sentence number starting at 1. Use {item, skip:true} to leave a field untouched. Pass changes unchanged to studio_edit.'
    )
});

/** No model, edits, proposals or draft answers. The same targets work for an
 * external writer that supplies the wording or selects a sentence by number. */
export async function inspectCopyBatch(state: ProjectState, { request, sources, replacements }: z.infer<typeof batchSchema>) {
  const plan = await copyPlan(state, request);
  if (typeof plan === 'string') return plan;
  const items = [];
  const changes = [];
  const skipped = [];
  const omitted: string[] = [];
  for (const { item, where, source, skip, choices } of plan.rows) {
    if (skip) {
      skipped.push({ ...where, reason: skip });
      continue;
    }
    const fromCopy = copyOrigin(item);
    // A page of replacements must keep its order. Individual quotes
    // can be selected in any order, so bind their samples separately.
    const sample = request.task === 'excerpts' && request.acrossArticle ? digest([fromCopy, plan.limit, choices]) : undefined;
    const ref =
      where.item +
      '-' +
      digest([fromCopy, where.item, request.offset ?? 0, request.limit, plan.limit, request.instruction, choices, sample]);
    items.push({
      ...where,
      item: ref,
      ...(sources && sample ? { sample } : {}),
      ...(sources ? (choices ? { sentences: choices } : { source }) : {})
    });
    if (!replacements) continue;
    const answer = replacements.find((r) => r.item === ref);
    if (!answer)
      return `Missing or changed item ${where.item}. Repeat inspect_copy_batch with the same request and copy each item ID exactly.`;
    if ('skip' in answer) {
      omitted.push(ref);
      continue;
    }
    const text = 'sentence' in answer ? choices?.[answer.sentence - 1] : choices ? undefined : answer.text;
    if (!text || !singleLine(text) || text.length > plan.limit)
      return choices
        ? `Choose one listed sentence for item ${where.item}.`
        : `Give one line of up to ${plan.limit} characters for item ${where.item}.`;
    if (text === item.before?.trim()) continue;
    const { operation, input } = item.change(text);
    changes.push({ operation, input, fromCopy });
  }
  if (replacements && replacements.length !== items.length) return 'Supply each eligible item exactly once. Leave skipped items out.';
  return {
    task: request.task,
    ...(request.task === 'excerpts' && request.acrossArticle ? { acrossArticle: true } : {}),
    ...('contains' in request && request.contains ? { matchScope } : {}),
    items,
    skipped,
    maxCharacters: plan.limit,
    ...(omitted.length ? { omitted } : {}),
    ...(plan.nextOffset === undefined ? {} : { nextOffset: plan.nextOffset }),
    ...(replacements ? { changes } : {})
  };
}

/** Use the same eligibility, filtering and ordering as inspect_copy_batch. */
function quoteRequest(request: z.infer<typeof quotes>): Request {
  return {
    task: request.field === 'excerpt' ? 'excerpts' : 'search_descriptions',
    pages: request.picks.map((p) => p.id),
    verbatim: true,
    acrossArticle: request.acrossArticle,
    contains: request.contains,
    replaceExisting: request.replaceExisting,
    maxCharacters: request.maxCharacters
  };
}

function documentAddress(at: Item['address']) {
  if ('entryId' in at) return { entryId: at.entryId };
  if ('pageId' in at) return { pageId: at.pageId };
  return {};
}

/** Build the edits in memory. The model never chooses where they go or what happens to them. */
export async function prepareCopy(
  state: ProjectState,
  request: z.infer<typeof copyDrafts.schema>,
  ctx: CallContext,
  current: () => boolean
) {
  const picks = request.task === 'quotes' ? request.picks : undefined;
  const input = request.task === 'quotes' ? quoteRequest(request) : request;
  const device = picks || ('onlyMatch' in input && input.onlyMatch) ? undefined : localSession(ctx, input.model);
  if (typeof device === 'string') return device;
  const plan = await copyPlan(state, input);
  if (typeof plan === 'string') return plan;
  if (picks && plan.rows.length !== picks.length)
    return 'Too many sources to review at once. Send the first ' + plan.rows.length + ' picks, then inspect the remaining documents.';
  const { task, instruction } = input;
  const { rewriting, limit } = plan;
  const changes: Change[] = [];
  const drafts: Array<{ item: number; route?: string; text: string; shortenedSource?: true }> = [];
  const skipped: Array<{ item: number; route?: string; reason: string; before?: string; canRevise?: true }> = [];
  // Keep the address, never the rejected answer. A partial batch can then be finished by
  // number without another read of the whole placement or another call to the model.
  const gaps = new Map<number, Change>();
  const sentences = new Map<number, string[]>();
  const selections: Array<{ row: (typeof plan.rows)[number]; text: string }> = [];
  let requests = 0;
  let checks = 0;
  let orderChecks = 0;
  for (const row of plan.rows) {
    const { item, where, source, skip: reason, choices } = row;
    ctx.signal.throwIfAborted();
    if (!current()) return 'The project changed during drafting. Read studio_context again.';
    const skip = (reason: string, retry = false) => {
      const editable = retry && rewriting && item.source.length <= reviewCharacters && singleLine(item.source);
      if (editable) gaps.set(where.item, item.change(item.source));
      if (retry && choices?.length) gaps.set(where.item, item.change(choices[0]));
      else if (retry && !rewriting) gaps.set(where.item, item.change(''));
      skipped.push({ ...where, reason, ...(editable ? { before: item.source } : {}) });
    };
    if (reason) {
      skip(reason);
      continue;
    }
    if (choices) sentences.set(where.item, choices);
    const title = 'quoteTitle' in item.prompt ? item.prompt.quoteTitle : undefined;
    let text: string | null | undefined;
    if (picks) {
      const pick = picks[where.item - 1];
      const { entryId, pageId } = documentAddress(where);
      if (pick.id !== (entryId ?? pageId)) return 'Use the entryId or pageId from inspect_copy_batch for item ' + where.item + '.';
      const sample = input.task === 'excerpts' && input.acrossArticle ? digest([copyOrigin(item), plan.limit, choices]) : undefined;
      if (pick.sample !== sample)
        return 'Use the same acrossArticle setting, maxCharacters and sample from inspect_copy_batch for item ' + where.item + '.';
      text = choices?.[pick.sentence - 1];
      if (!text) return 'Choose a listed sentence for item ' + where.item + ' from inspect_copy_batch.';
    } else if (!device) text = choices?.[0];
    // A single candidate needs only the relevance check.
    else if (instruction && choices?.length === 1) text = choices[0];
    else {
      let request;
      if ('field' in item.prompt) request = rewritePrompt(item.prompt.field, source, item.prompt.instruction, item.prompt.language, limit);
      else if (choices && title !== undefined) {
        request = instruction ? answerPrompt(instruction, choices, title) : sentencePrompt(title, choices);
      } else request = summaryPrompt(item.prompt.task, source, item.prompt.language, instruction, limit);
      requests++;
      const result = await device.answer(request.system, request.prompt);
      if ('error' in result) {
        if (!result.incomplete) return 'Item ' + where.item + '. ' + result.error;
        skip('incomplete model answer', true);
        continue;
      }
      text = choices ? selectSentence(choices, result.reply) : draftText(result.reply);
    }
    if (!text || !singleLine(text)) {
      skip(choices ? (text === null ? 'no matching sentence' : 'invalid sentence number') : 'expected one plain text answer', true);
      continue;
    }
    if (device && instruction && choices) {
      ctx.signal.throwIfAborted();
      if (!current()) return 'The project changed during drafting. Read studio_context again.';
      const check = sentenceCheck(instruction, text);
      checks++;
      requests++;
      const checked = await device.answer(check.system, check.prompt);
      if ('error' in checked) {
        if (!checked.incomplete) return 'Item ' + where.item + '. ' + checked.error;
        skip('incomplete model answer', true);
        continue;
      }
      if (!/^yes[.!]?$/i.test(checked.reply)) {
        skip('unconfirmed sentence', true);
        continue;
      }
      if (choices.length > 1) {
        // A positional guess can pass the relevance check. Require the same
        // words in both orders, retaining the original numbers for review.
        ctx.signal.throwIfAborted();
        if (!current()) return 'The project changed during drafting. Read studio_context again.';
        const reversed = choices.toReversed();
        const retry = answerPrompt(instruction, reversed, title);
        requests++;
        orderChecks++;
        const second = await device.answer(retry.system, retry.prompt);
        if ('error' in second) {
          if (!second.incomplete) return 'Item ' + where.item + '. ' + second.error;
          skip('incomplete model answer', true);
          continue;
        }
        if (selectSentence(reversed, second.reply) !== text) {
          skip('inconsistent selection', true);
          continue;
        }
      }
    }
    if (text.length > limit) {
      skip('over the character limit', true);
      continue;
    }
    if (text === item.before?.trim()) {
      skip('unchanged', true);
      continue;
    }
    if (!choices && dropsCondition(source, text)) {
      skip('check the omitted condition', true);
      continue;
    }
    if (!sameFigures(source, text, rewriting)) {
      skip('check the numbers');
      continue;
    }
    selections.push({ row, text });
  }
  // A question can match the same boilerplate in many articles. Flag the
  // first match too, so a different article order cannot make it a fact.
  // Explicit literal rules are evaluated independently in each document.
  const answers = selections.map(({ text }) => text.normalize().toLowerCase());
  for (const [i, { row, text }] of selections.entries()) {
    const { item, where, source, choices } = row;
    const duplicate = answers.indexOf(answers[i]) < i || (choices && instruction && answers.lastIndexOf(answers[i]) > i);
    if (device && !rewriting && duplicate) {
      if (choices) gaps.set(where.item, item.change(choices[0]));
      skipped.push({ ...where, reason: 'duplicate suggestion' });
      continue;
    }
    const evidence = rewriting
      ? { before: clipText(source, reviewCharacters), ...(source.length > reviewCharacters ? { shortenedBefore: true } : {}) }
      : sourceEvidence(source, text);
    // A caller who supplied the ID has already seen the full address in
    // inspect_copy_batch. Echo the ID and the actual words for approval.
    const address = picks ? { item: where.item, shortenedSource: where.shortenedSource, ...documentAddress(where) } : where;
    drafts.push({ ...address, text, ...evidence });
    changes.push(item.change(text));
  }
  if (!current()) return 'The project changed during drafting. Read studio_context again.';
  skipped.sort((a, b) => a.item - b.item);
  if (picks && skipped.length) return `Cannot quote item ${skipped[0].item} (${skipped[0].reason}). Inspect the batch again.`;
  // An all-skipped batch creates no proposal. Its numbers cannot address an earlier batch.
  if (changes.length) for (const row of skipped) if (gaps.has(row.item)) row.canRevise = true;
  const review = {
    task,
    ...(input.task === 'excerpts' && input.acrossArticle ? { acrossArticle: true } : {}),
    ...('contains' in input && input.contains ? { matchScope } : {}),
    ...(plan.rows.some((row) => row.where.overLimit) ? { maxCharacters: limit } : {}),
    ...(device ? { model: device.model } : picks ? { selected: true } : { onlyMatch: true }),
    requests,
    ...(checks ? { checks } : {}),
    ...(orderChecks ? { orderChecks } : {}),
    drafts,
    skipped,
    ...(changes.length && gaps.size
      ? {
          next: sentences.size
            ? 'Use inspect_copy_choices on this proposal for canRevise items. Send just the exceptions as {item, sentence} in revise_copy_drafts.'
            : 'Fill any canRevise item with revise_copy_drafts on this proposal. Send only the exceptions.'
        }
      : !changes.length && gaps.size && sentences.size
        ? { next: 'No draft to revise. Use inspect_copy_batch with sources true to check the original sentences directly.' }
        : {}),
    ...(plan.nextOffset !== undefined ? { nextOffset: plan.nextOffset } : {})
  };
  const withChoices =
    'includeChoices' in input && input.includeChoices && changes.length && gaps.size
      ? {
          ...review,
          skipped: skipped.map((row) => (row.canRevise ? { ...row, sentences: sentences.get(row.item) } : row)),
          next: 'Use {item, sentence} in revise_copy_drafts to fill gaps. Sentence numbers start at 1.'
        }
      : undefined;
  return { changes, review, limit, gaps, sentences, withChoices };
}
