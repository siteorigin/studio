/** A fresh read identifies a field. Show the author what a small
 * model would remove, even when it rewrites a list or page instead of calling
 * edit_section. Also check unexpected link destinations, moves, number-only
 * replacements and quoted paragraphs that would be split into a heading and body. */
import { turnSteers } from '@shared/api';
import { spacingProblem } from './selection-spacing';
import { applyOperations } from '@pipeline/apply';
import { linkableIndexes } from '@shared/archives';
import { maskCode } from '@shared/chat-mentions';
import { describeLink } from '@shared/find-content';
import { named } from './completeness';
import { entryTextLosses, LOSS_AUTHOR, lossRefusal, type TextLoss } from './entry-text';
import { mentionedItems } from './local-items';
import { fieldQuotes, quotedLabels, quotedPassages } from './quoted-text';
import { similarHeadingElsewhere } from './local-buttons';
import { paragraphHint } from './section-edit';
import { richTextToPlain, toRichText } from '@shared/richtext';
import { isLocalStudent } from '@shared/ai-students';
import { placementItems } from '@shared/item-styles';
import { treeFor } from '@shared/model';
import type { EditOperation } from '@shared/ops';
import { ownerLabel } from '@shared/owner-label';
import type { ListItem, PageDoc, ProjectState } from '@shared/types';
import type { RunAttempt } from './orchestrator-attempt';
import { refused } from './orchestrator-project';
import { askUser } from './orchestrator-questions';
import { currentPhoneReview, exactPhoneEdit } from './local-component-repairs';

const clean = (s: string) =>
  s
    .replace(/[\s\p{Cc}\p{Cf}]+/gu, ' ')
    .trim()
    .slice(0, 96)
    .replace(/[\uD800-\uDBFF]$/u, '');

function excerpt(fields: Record<string, unknown>) {
  const parts: string[] = [];
  for (const [key, value] of Object.entries(fields)) {
    if (key === 'id' || /^(icon|color|variant|style)$/.test(key) || typeof value !== 'string') continue;
    const part = clean(value);
    if (part) parts.push(part);
    if (parts.length === 2) break;
  }
  return parts.length ? ' “' + parts.join(', ') + '”' : '';
}

type Destination = Pick<PageDoc, 'id' | 'title' | 'route'>;

/** The page a link opens, or the collection index. */
function linkTarget(state: ProjectState, value: unknown): Destination | undefined {
  if (!value || typeof value !== 'object' || !('type' in value) || !('target' in value)) return;
  const id = value.target;
  if (typeof id !== 'string') return;
  if (value.type === 'page') return Object.hasOwn(state.pages, id) ? state.pages[id] : undefined;
  if (value.type !== 'collection' || ('term' in value && value.term)) return;
  const index = linkableIndexes(state).find((c) => c.id === id);
  // Not by its bare ID, which can be a word of the request or part of one ("news", in "newsletter").
  return index && { id: `collection:${index.id}`, title: index.name, route: index.route };
}

function mentioned(text: string, page: Destination) {
  return text.includes(page.id) || (page.route !== '/' && text.includes(page.route)) || named(text, page);
}

type Change = Extract<
  EditOperation,
  {
    type:
      | 'node.move'
      | 'node.remove'
      | 'node.removeKeepContent'
      | 'instance.listRemove'
      | 'instance.listMove'
      | 'instance.setProp'
      | 'instance.resetProp';
  }
>;
function needsReview(before: ProjectState, op: EditOperation, selectedItem?: string): op is Change {
  if (
    op.type === 'node.move' ||
    op.type === 'node.remove' ||
    op.type === 'node.removeKeepContent' ||
    op.type === 'instance.listRemove' ||
    op.type === 'instance.listMove'
  )
    return true;
  if (op.type !== 'instance.setProp' && op.type !== 'instance.resetProp') return false;
  // A page link can arrive as a route, a page ID or a URL object. Inspect the
  // destination the engine actually resolves, including in a single menu cell.
  const node = treeFor(before, op.owner)?.nodes[op.nodeId];
  if (node?.kind !== 'instance') return false;
  const field = before.components[node.definitionId]?.properties[op.prop];
  if (field?.type === 'link') return true;
  if (field?.type === 'string' && op.type === 'instance.setProp') return numberText(op.value);
  if (field?.type !== 'list' || op.type !== 'instance.setProp') return false;
  if (selectedItem && op.itemId === selectedItem) return true;
  return !op.field || field.fields[op.field]?.type === 'link' || (field.fields[op.field]?.type === 'string' && numberText(op.value));
}

// A generated count or position can end up as a literal heading. A number
// supplied by the author is a normal edit, even in a multilingual request.
function numberText(value: unknown): value is string {
  return typeof value === 'string' && /\p{Nd}/u.test(value) && /^[\p{Nd}\s.,:%+()/-]+$/u.test(value);
}

function suppliedNumber(request: string, text: string) {
  const query = request.normalize('NFKC');
  const value = text.normalize('NFKC').trim();
  // Avoid taking the 100 in 1000 or 100.5 as confirmation for a new heading.
  for (let i = query.indexOf(value); i >= 0; i = query.indexOf(value, i + 1)) {
    if (/\p{Nd}[.,]?$/u.test(query.slice(Math.max(0, i - 3), i))) continue;
    if (!/^[.,]?\p{Nd}/u.test(query.slice(i + value.length, i + value.length + 3))) return true;
  }
  return false;
}

interface Review {
  removals: string[];
  links: string[];
  moves?: string[];
  orders?: string[];
  replacements?: string[];
  splits?: string[];
  destinations?: string[];
  headings?: string[];
  items?: string[];
}

// A single available field does not mean the author asked to change it.
// Skip review only for a complete instruction with the exact proposed value.
// Unfamiliar wording and rewrites still work after the owner sees the edit.
function exactItemChange(request: string, value: string, field: string, row: ListItem, rows: ListItem[], picked: boolean) {
  if (!value || request.length > 500) return false;
  const quoted = fieldQuotes(request);
  let words: string;
  if (quoted.length === 1 && quoted[0].value === value) {
    words = request.slice(0, quoted[0].start) + '…' + request.slice(quoted[0].end);
  } else if (!quoted.length && field === 'price' && /^\p{Sc}\d+(?:[.,]\d+)*$/u.test(value) && request.trimEnd().endsWith(value)) {
    words = request.trimEnd().slice(0, -value.length) + '…';
  } else return false;
  const command = words
    .trim()
    .toLowerCase()
    .replace(/^please /, '')
    .replace(/[.!]$/, '');
  const change = /^(?:set|change|update|replace|edit|make) (?:just |only )?(.+?) (?:read |say |to |with )?…$/.exec(command);
  const use = /^use … (?:as|for) (.+)$/.exec(command);
  if (field === 'name' && /^rename (?:this|the selected) item to …$/.test(command)) return true;
  const subject = change?.[1] ?? use?.[1];
  if (!subject) return false;
  const name = subject.replace(/^(?:this |the selected |the |selected )(?:card |item )?/, '');
  // A row selected in Layers can expose several strings. Only the verified
  // pointer marker tells us which one “this” or “the selected text” means.
  if (subject === 'this' || subject === 'it' || name === 'text') return picked;
  if (name === field.toLowerCase()) return true;
  const named = /^(\w+) (?:for|of) (?:this|the selected) ([\p{L}\p{N} ]+)$/u.exec(name);
  if (!named || named[1] !== field.toLowerCase()) return false;
  const matches = rows.filter((item) =>
    ['name', 'title', 'label'].some((key) => {
      const label = item[key];
      return typeof label === 'string' && (' ' + label.toLowerCase()).endsWith(' ' + named[2]);
    })
  );
  return matches.length === 1 && matches[0].id === row.id;
}

function* insertedItems(operations: EditOperation[]): Generator<unknown> {
  for (const op of operations) {
    if (op.type === 'instance.listInsert') yield op.item;
    if (op.type !== 'node.insert' || !op.props) continue;
    yield op.props;
    for (const value of Object.values(op.props)) if (Array.isArray(value)) yield* value;
  }
}

// Also check model-proposed writes. A request can be too open-ended for
// direct addressing and still specify a literal replacement unambiguously.
function quotedCopyProblem(state: ProjectState, operations: EditOperation[], request: string) {
  const quotes = fieldQuotes(request);
  if (quotes.length === 1) {
    const [quote] = quotes;
    if (
      !/^(?:please )?(?:set|change|update) the intro(?:duction)?(?: text)? to$/i.test(request.slice(0, quote.start).trim()) ||
      !/^[.!]?$/.test(request.slice(quote.end).trim())
    )
      return;
    if (
      operations.some(
        (op) =>
          op.type === 'instance.setProp' &&
          op.owner.kind === 'page' &&
          (op.prop !== 'lead' || op.nodeId !== state.pages[op.owner.id]?.rootIds[0] || op.value !== quote.value)
      )
    )
      return 'The introduction is the opening section’s lead. Nothing was saved. Read that section, keep its heading and set only the lead to the full quoted text.';
    return;
  }
  if (quotes.length !== 2) return;
  const [old, next] = quotes;
  if (
    !old.value ||
    !next.value ||
    !/\b(?:replace|change|swap)\b/i.test(request.slice(0, old.start)) ||
    !/^\s*(?:with|to|for)\s*$/i.test(request.slice(old.end, next.start))
  )
    return;
  const unsafe = operations.some((op) => {
    if (op.type !== 'instance.setProp' || op.value !== next.value) return false;
    const node = treeFor(state, op.owner)?.nodes[op.nodeId];
    if (node?.kind !== 'instance') return false;
    const def = state.components[node.definitionId];
    const schema = def?.properties[op.prop];
    const previous =
      op.itemId && op.field && schema?.type === 'list'
        ? placementItems(def, node, op.prop).find((item) => item.id === op.itemId)?.[op.field]
        : schema?.type === 'string'
          ? (node.props[op.prop] ?? schema.default)
          : undefined;
    if (typeof previous !== 'string' || previous === old.value || previous === next.value) return false;
    // A bare replacement belongs only in a field whose entire content was
    // the first quote. "Change the heading of …" can instead name a section.
    return previous.includes(old.value) || /\b(?:replace|swap)\s*$/i.test(request.slice(0, old.start));
  });
  if (unsafe)
    return 'That field does not match the original quote exactly. Nothing was saved. Find the quoted words and keep all surrounding text in the replacement.';
}

// A paragraph intended for the page can end up inside an FAQ. Look for
// a single copy repeated in both fields or one quoted sentence cut in two.
function misplacedQuestion(operations: EditOperation[], request: string) {
  const words = (s: string) => s.normalize('NFKC').replace(/\s+/gu, ' ').trim().toLowerCase();
  const sentence = (s: string) =>
    words(s)
      .replace(/ ?[,،、] ?/gu, ' ')
      .replace(/[.!。]+$/u, '')
      .trim();
  let source: string | undefined;
  let quotes: Set<string> | undefined;
  for (const item of insertedItems(operations)) {
    if (!item || typeof item !== 'object' || !('question' in item) || !('answer' in item) || typeof item.question !== 'string') continue;
    const question = words(item.question);
    const answer = words(richTextToPlain(toRichText(item.answer)));
    if (!question || !answer) continue;
    if (question === answer) {
      source ??= words(request);
      const start = source.indexOf(question);
      // Two explicit copies can be intentional.
      if (start < 0 || source.lastIndexOf(question) !== start) continue;
      return 'That would repeat the same text as both the question and the answer.';
    }

    // Do not remove a question mark the author actually supplied between the
    // two parts. A model can invent one at a comma or word boundary.
    quotes ??= new Set(quotedPassages(request).map(sentence));
    const first = question.replace(/[?,؟،、]$/u, '').trimEnd();
    if (!first || !quotes.has(sentence(first + ' ' + answer))) continue;
    return 'That would split one quoted sentence into a question and answer inside the FAQ. Keep the sentence together.';
  }
}

// A new row of cards can have the right titles and descriptions but lose
// the prices. Only compare when the author quoted a label and one price for
// each row, in order. Ignore amounts elsewhere in the request.
function incompletePrices(operations: EditOperation[], request: string) {
  if (!/\p{Sc}/u.test(request) || !operations.some((op) => op.type === 'node.insert')) return false;
  const quoted = [...quotedLabels(request)];
  if (quoted.length < 4) return false;
  function amounts(text: string) {
    const value = text.normalize('NFKC').replace(/(\p{Nd}) +(?=\p{Nd})/gu, '$1');
    const matches = value.match(/\p{Sc}\s*\p{Nd}+(?:[.,]\p{Nd}+)*|(?<![\p{Nd}.,])\p{Nd}+(?:[.,]\p{Nd}+)*\s*\p{Sc}/gu) ?? [];
    return matches.map((m) => m.replace(/\s+/gu, '').replace(/^(\p{Sc})(.+)$/u, '$2$1'));
  }
  function incomplete(rows: unknown) {
    if (!Array.isArray(rows) || rows.length < 2 || rows.length * 2 > quoted.length) return false;
    const labels: number[] = [];
    for (const row of rows) {
      if (!row || typeof row !== 'object') return false;
      const label = row.title ?? row.name ?? row.label;
      if (typeof label !== 'string') return false;
      const at = quoted.indexOf(label.trim());
      if (at < 0 || at <= (labels.at(-1) ?? -1)) return false;
      labels.push(at);
    }
    const prices = labels.map((start, i) => quoted.slice(start + 1, labels[i + 1]).flatMap(amounts));
    if (prices.some((group) => group.length !== 1)) return false;
    return rows.some((row, i) => !Object.values(row).some((value) => typeof value === 'string' && amounts(value).includes(prices[i][0])));
  }
  return operations.some((op) => op.type === 'node.insert' && op.props && Object.values(op.props).some(incomplete));
}

function paragraphRecovery(attempt: RunAttempt, operations: EditOperation[]) {
  if (!attempt.toolCaps.sectionInserts || attempt.rebuild) return '';
  const [op] = operations;
  const single = operations.length === 1 && op.type === 'instance.listInsert' && op.owner.kind === 'page';
  return paragraphHint(attempt.session.state, single ? op.nodeId : undefined);
}

// A section can use its heading and paragraph as separate display fields.
// If both are pieces of a single quotation, let the author see that split.
function splitParagraph(ops: EditOperation[], request: string) {
  const words = (s: string) =>
    s
      .normalize('NFKC')
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ')
      .trim();
  const splits: string[] = [];
  let quotes: Set<string> | undefined;
  for (const op of ops) {
    if (op.type !== 'node.insert' || !op.props || typeof op.props.heading !== 'string' || !op.props.body) continue;
    const heading = op.props.heading.trim();
    if (!heading || heading.length > 160) continue;
    const body = richTextToPlain(toRichText(op.props.body)).trim();
    if (!body || !words(heading) || !words(body)) continue;
    quotes ??= new Set([...quotedLabels(request)].map(words));
    if (quotes.has(words(heading + ' ' + body)))
      splits.push('The heading would be “' + clean(heading) + '” and the paragraph would start with “' + clean(body) + '”.');
  }
  return splits;
}

export function localReviewDetails(
  before: ProjectState,
  operations: EditOperation[],
  request: string,
  selected?: { id: string; picked?: string }
): Review {
  const selectedItem = selected?.id;
  const changes = operations.filter((op): op is Change => needsReview(before, op, selectedItem));
  const removals: string[] = [],
    links: string[] = [];
  const review: Review = { removals, links };
  const splits = splitParagraph(operations, request);
  if (splits.length) review.splits = splits;
  if (!changes.length) return review;
  const { state: after } = applyOperations(before, operations);
  const seen = new Set<string>();
  function checkNumber(label: string, previous: unknown, proposed: unknown) {
    if (typeof previous !== 'string' || !previous.trim() || previous === proposed || !numberText(proposed)) return;
    const value = clean(proposed);
    if (suppliedNumber(request, proposed)) return;
    (review.replacements ??= []).push(label + ' would change from “' + clean(previous) + '” to “' + value + '”.');
  }
  function checkLink(label: string, previous: unknown, proposed: unknown) {
    const from = linkTarget(before, previous);
    const to = linkTarget(after, proposed);
    if (!from || (from.id === to?.id && from.route === to.route)) return;
    // A buried link edit can be unrelated to any page in the request. Check
    // a new page against the author's words even if the old one wasn't named.
    if (to ? mentioned(request, to) : !mentioned(request, from)) return;
    const target = (page: Destination) => clean(page.title) + ' (' + clean(page.route) + ')';
    const destination = to ? target(to) : clean(describeLink(after, proposed));
    links.push(label + ' would change from ' + target(from) + ' to ' + destination + '.');
  }
  for (const op of changes) {
    const { owner, nodeId } = op;
    const tree = treeFor(before, owner);
    const node = tree?.nodes[nodeId];
    if (!node || !tree) continue;
    const next = treeFor(after, owner)?.nodes[nodeId];
    const def = node.kind === 'instance' ? before.components[node.definitionId] : undefined;
    const where = clean(ownerLabel(before, owner)) + (owner.kind === 'page' ? ' (' + clean(before.pages[owner.id].route) + ')' : '');
    const index = tree.rootIds.indexOf(nodeId);
    const label = where + ', ' + (index < 0 ? '' : 'section ' + (index + 1) + ', ') + clean(node.name || def?.name || node.kind);
    const key = JSON.stringify([
      owner.kind,
      owner.id,
      nodeId,
      'prop' in op ? ['prop', op.prop] : op.type === 'node.move' ? 'move' : 'remove'
    ]);
    if (seen.has(key)) continue;
    seen.add(key);
    if (op.type === 'node.move') {
      const to = treeFor(after, owner)?.rootIds.indexOf(nodeId) ?? -1;
      if (!def || node.kind !== 'instance' || index < 0 || to < 0 || to === index) continue;
      for (const [key, list] of Object.entries(def.properties)) {
        if (list.type !== 'list' || list.feed || Object.hasOwn(node.listSources ?? {}, key)) continue;
        const rows = placementItems(def, node, key);
        const matches = mentionedItems(request, list, rows);
        if (!matches.length) continue;
        const namedRows = matches.map((m) => 'item ' + m.item + ' (“' + clean(m.label) + '”)').join(' and ');
        (review.moves ??= []).push(
          label +
            ' would move to position ' +
            (to + 1) +
            '. Your request mentions ' +
            namedRows +
            '. All ' +
            rows.length +
            ' items would move together.'
        );
        break;
      }
      continue;
    }
    if (!('prop' in op)) {
      if (!next) removals.push(label + (node.kind === 'instance' ? excerpt(node.props) : ''));
      continue;
    }
    if (!def || node.kind !== 'instance' || next?.kind !== 'instance') continue;
    const field = def.properties[op.prop];
    if (field?.type === 'string') {
      checkNumber(label + ', ' + clean(field.label || op.prop), node.props[op.prop] ?? field.default, next.props[op.prop] ?? field.default);
      continue;
    }
    if (field?.type === 'link') {
      checkLink(label + ', ' + clean(field.label || op.prop), node.props[op.prop] ?? field.default, next.props[op.prop] ?? field.default);
      continue;
    }
    if (field?.type !== 'list') continue;
    const rows = placementItems(def, node, op.prop);
    const ordered = placementItems(def, next, op.prop);
    const kept = new Map(ordered.map((row) => [row.id, row]));
    // Moving a neighbouring row can produce exactly the requested order. Compare
    // the other rows by ID in the final list, independent of the operation chosen.
    if (
      rows.length === ordered.length &&
      rows.some((row, i) => row.id !== ordered[i].id) &&
      rows.every((row) => kept.has(row.id)) &&
      !Object.hasOwn(node.listSources ?? {}, op.prop)
    ) {
      const [match, other] = mentionedItems(request, field, rows);
      if (match && other) {
        // Two named rows may be a move relative to a neighbour. Show the
        // proposed positions if they would still be apart, or if unrelated
        // rows would change order. Never infer a direction from the wording.
        const first = rows[match.item - 1].id;
        const second = rows[other.item - 1].id;
        const a = ordered.findIndex((row) => row.id === first) + 1;
        const b = ordered.findIndex((row) => row.id === second) + 1;
        const unrelated = (row: { id: string }) => row.id !== first && row.id !== second;
        const rest = ordered.filter(unrelated);
        if (Math.abs(a - b) !== 1 || rows.filter(unrelated).some((row, i) => row.id !== rest[i].id)) {
          (review.orders ??= []).push(
            label +
              ', ' +
              clean(field.label || op.prop) +
              '. “' +
              clean(match.label) +
              '” would be in position ' +
              a +
              ' and “' +
              clean(other.label) +
              '” in position ' +
              b +
              '.'
          );
        }
      } else if (match) {
        const namedId = rows[match.item - 1].id;
        const others = ordered.filter((row) => row.id !== namedId);
        if (rows.filter((row) => row.id !== namedId).some((row, i) => row.id !== others[i].id)) {
          const position = ordered.findIndex((row) => row.id === namedId) + 1;
          (review.orders ??= []).push(
            label +
              ', ' +
              clean(field.label || op.prop) +
              '. You mentioned item ' +
              match.item +
              ' (“' +
              clean(match.label) +
              '”). It would ' +
              (position === match.item ? 'stay in' : 'move to') +
              ' position ' +
              position +
              '. The order of other items would also change.'
          );
        }
      }
    }
    const cells = Object.entries(field.fields).filter(([, cell]) => cell.type === 'link' || cell.type === 'string');
    rows.forEach((row, i) => {
      const proposed = kept.get(row.id);
      if (proposed && !cells.length) return;
      const item = label + ', ' + clean(field.label || op.prop) + ', item ' + (i + 1) + excerpt(row);
      if (!proposed) {
        removals.push(item);
        return;
      }
      for (const [name, cell] of cells) {
        const previous = row[name] ?? cell.default;
        const value = proposed[name] ?? cell.default;
        if (
          row.id === selectedItem &&
          cell.type === 'string' &&
          previous !== value &&
          typeof value === 'string' &&
          !exactItemChange(request, value, name, row, rows, selected?.picked === op.prop + '.' + name)
        ) {
          (review.items ??= []).push(
            item + ', ' + clean(cell.label || name) + '\nFrom “' + String(previous ?? '') + '”\nTo “' + value + '”'
          );
          continue;
        }
        const check = cell.type === 'link' ? checkLink : checkNumber;
        check(item + ', ' + clean(cell.label || name), previous, value);
      }
    });
  }
  return review;
}

// In a whole-site request a model can read a valid page and then insert
// supplied copy there even though the referenced section is on another page.
// Do not infer a different destination or silently move the author's edit.
function checkInsertionPage(state: ProjectState, operations: EditOperation[], request: string): string | undefined {
  const inserts = operations.filter((op) => op.type === 'node.insert');
  if (inserts.length !== 1) return;
  const op = inserts[0];
  if (op.owner.kind !== 'page' || op.parentId || !op.props) return;
  const target = state.pages[op.owner.id];
  if (!target) return;
  const body = op.props.body ? richTextToPlain(toRichText(op.props.body)).trim() : '';
  const heading = typeof op.props.heading === 'string' ? op.props.heading.trim() : '';
  const copy = body || heading;
  if (!copy || !request.includes(copy)) return;
  const instruction = request.replaceAll(copy, ' ');
  if (mentioned(instruction, target)) return;

  // Quoted section headings and standalone acronyms can be identified
  // without interpreting the rest of the sentence in a particular language.
  const labels = quotedLabels(instruction);
  for (const token of instruction.match(/[\p{L}\p{N}\p{M}]+/gu) ?? []) {
    if (/^\p{Lu}{2,10}$/u.test(token)) labels.add(token);
  }
  if (!labels.size) return;
  let other: { page: PageDoc; label: string } | undefined;
  for (const page of Object.values(state.pages)) {
    for (const id of page.rootIds) {
      const n = page.nodes[id];
      if (n?.kind !== 'instance') continue;
      const label = [n.name, state.components[n.definitionId]?.name, n.props.heading].find(
        (text): text is string => typeof text === 'string' && labels.has(text.trim())
      );
      if (!label) continue;
      if (page.id === target.id || (other && other.page.id !== page.id)) return;
      other = { page, label };
    }
  }
  if (!other) return;
  const pageName = (p: PageDoc) => clean(p.title) + ' (' + clean(p.route) + ')';
  return (
    '“' +
    clean(other.label) +
    '” is on ' +
    pageName(other.page) +
    '. This would add a ' +
    (body ? 'paragraph' : 'heading') +
    ' to ' +
    pageName(target) +
    ' beginning “' +
    clean(copy) +
    '”.'
  );
}

function reviewQuestion({
  items = [],
  moves = [],
  orders = [],
  replacements = [],
  splits = [],
  destinations = [],
  headings = [],
  removals,
  links
}: Review) {
  const extra = [moves, orders, replacements, splits, destinations, headings, items].filter((list) => list.length);
  if (extra.length) {
    if (links.length || removals.length || extra.length > 1)
      return ['Apply these changes to the site?', 'Keep the site as it is', 'Apply changes'] as const;
    if (items.length) return ['Change just this item?', 'Keep the original', 'Change this item'] as const;
    if (headings.length) return ['Replace this heading?', 'Keep the heading', 'Replace heading'] as const;
    if (destinations.length) return ['Add this section on the proposed page?', 'Cancel', 'Add section'] as const;
    if (splits.length) return ['Use part of your quoted text as a heading?', 'Cancel', 'Use heading'] as const;
    if (orders.length) return ['Change the order of these items?', 'Keep the order', 'Reorder items'] as const;
    if (moves.length)
      return [
        moves.length === 1 ? 'Move the whole section?' : 'Move these whole sections?',
        'Keep the order',
        moves.length === 1 ? 'Move section' : 'Move sections'
      ] as const;
    return [
      replacements.length === 1 ? 'Replace this text with a number?' : 'Use numbers in these text fields?',
      'Keep the text',
      'Replace text'
    ] as const;
  }
  if (!links.length) return ['Remove this content from the site?', 'Keep the content', 'Remove content'] as const;
  if (removals.length)
    return ['Change links and remove this content?', 'Keep the site as it is', 'Change links and remove content'] as const;
  if (links.length === 1) return ['Change where this link goes?', 'Keep the link', 'Change the link'] as const;
  return ['Change where these links go?', 'Keep the links', 'Change the links'] as const;
}

// Show the actual text being substituted when several styled spans become
// one paragraph. Only describe this known batch shape, never treat arbitrary
// component settings or code as copy. The full removal list still follows.
function proposedCopy(before: ProjectState, operations: EditOperation[]) {
  const fields: { label: string; text: string }[] = [];
  let replacedSpan = false;
  for (const op of operations) {
    if (op.type === 'node.remove' || op.type === 'node.rename') {
      const node = treeFor(before, op.owner)?.nodes[op.nodeId];
      if (node?.kind !== 'text' || node.tag !== 'span') return;
      continue;
    }
    if (op.type === 'node.setContent') {
      if (op.field === 'tag') continue;
      const node = treeFor(before, op.owner)?.nodes[op.nodeId];
      if (node?.kind !== 'text' || op.field !== 'text' || typeof op.value !== 'string') return;
      if (node.tag === 'span') replacedSpan = true;
      fields.push({ label: node.tag === 'span' ? 'Paragraph' : 'Separate text', text: op.value });
    } else if (op.type === 'instance.setProp' && (op.prop === 'heading' || op.prop === 'lead') && typeof op.value === 'string') {
      fields.push({ label: op.prop === 'heading' ? 'Heading' : 'Introduction', text: op.value });
    } else return;
  }
  return replacedSpan ? fields : undefined;
}

/** An entry's lost paragraphs as the question lists them: the first few in their own words, then how many more. */
function lostText(l: TextLoss): string[] {
  const shown = l.removed.slice(0, 5).map((text) => '“' + clean(l.title) + '”: “' + clean(text) + '”');
  const more = l.removed.length - shown.length;
  if (more > 0) shown.push('“' + clean(l.title) + '”: ' + more + ' more ' + (more === 1 ? 'part' : 'parts') + ' of the text');
  if (l.replaced) shown.push('“' + clean(l.title) + '” would go from ' + l.wordsBefore + ' to ' + l.wordsAfter + ' words');
  return shown;
}

/** Whether this step's own menu has the tool for one paragraph: only a run about one entry is given it. */
export const offersTextTool = (attempt: RunAttempt) => attempt.current.tools.some((t) => t.name === 'edit_entry_text');

export async function approveLocalChanges(attempt: RunAttempt, operations: EditOperation[], revision: number) {
  if (!attempt.ad.onDevice && !isLocalStudent(attempt.teacher)) return null;
  const { session, run } = attempt;
  const stale = () => refused(attempt, 'STALE_REVISION', 'The site changed. Read it again. Nothing was changed.', true);
  if (session.revision !== revision) return stale();
  const offer = attempt.current?.phoneStyles;
  const phone = currentPhoneReview(attempt);
  if (offer && (!phone || phone.offer !== offer || offer.revision !== revision)) return stale();
  if (phone) {
    if (typeof phone.request === 'string')
      return refused(attempt, 'SCOPE_MISMATCH', 'Only a check was requested. Nothing was changed.', false);
    if (!offer || !exactPhoneEdit(phone, offer.styles, operations))
      return refused(attempt, 'SCOPE_MISMATCH', 'Use the full set of phone styles tested together. Nothing was changed.', true);
  }
  // The words an entry would lose. The first write that drops paragraphs while changing others is sent back, since a
  // small model often sends the one paragraph it changed as the whole text; the next is the author's to allow.
  const losses = entryTextLosses(session.state, operations);
  const unsaid = losses.find((l) => l.replaced && !attempt.textLossTold.has(`${l.collectionId}/${l.entryId}`));
  if (unsaid) {
    attempt.textLossTold.set(`${unsaid.collectionId}/${unsaid.entryId}`, { was: unsaid.was, words: unsaid.wordsAfter });
    return refused(attempt, 'INVALID_ARGUMENT', lossRefusal(unsaid, { textTool: offersTextTool(attempt), asks: true }), true, LOSS_AUTHOR);
  }
  let review;
  try {
    const request = maskCode(attempt.userMsg.text);
    if (
      attempt.ad.onDevice &&
      !attempt.teacher &&
      !attempt.delegation &&
      attempt.authority.kind === 'selection' &&
      !attempt.authority.others?.length &&
      attempt.selected &&
      !turnSteers(attempt.msg).length &&
      attempt.current?.selectionFocus?.name !== 'set_selected_style'
    ) {
      const issue = await spacingProblem(attempt.host, attempt.selected, attempt.userMsg.text, operations, revision);
      if (issue) return refused(attempt, 'INVALID_ARGUMENT', 'Nothing was saved. ' + issue, true);
    }
    if (incompletePrices(operations, request))
      return refused(
        attempt,
        'INVALID_ARGUMENT',
        'The list does not include the quoted prices in the matching rows. Nothing was saved. Check the fields with read_component. Keep each price with its label and description.',
        true
      );
    if (!turnSteers(attempt.msg).length && !attempt.msg.questions?.length) {
      const conflict = quotedCopyProblem(session.state, operations, request);
      if (conflict) return refused(attempt, 'INVALID_ARGUMENT', conflict, true);
    }
    const problem = misplacedQuestion(operations, request);
    if (problem)
      return refused(
        attempt,
        'INVALID_ARGUMENT',
        problem +
          ' Nothing was saved.' +
          paragraphRecovery(attempt, operations) +
          ' For a new question use a separate answer supplied by the author.',
        true
      );
    const part = attempt.authority.kind === 'selection' ? attempt.authority.part : undefined;
    const selected = part?.itemId
      ? {
          id: part.itemId,
          picked: part.texts?.pickedItem === part.itemId && part.texts.paths.length === 1 ? part.texts.paths[0] : undefined
        }
      : undefined;
    review = localReviewDetails(session.state, operations, request, selected);
    for (const l of losses) review.removals.push(...lostText(l));
    if (
      attempt.toolCaps.sectionEdits &&
      !attempt.selected &&
      !attempt.delegation &&
      (attempt.authority.kind === 'site' || attempt.authority.kind === 'page')
    ) {
      const match = similarHeadingElsewhere(session.state, request, operations);
      if (match) {
        if (!attempt.checkedSimilarHeading) {
          attempt.checkedSimilarHeading = true;
          return refused(
            attempt,
            'INVALID_ARGUMENT',
            'Nothing changed. The proposed heading differs by one word from another section. Read nodeId ' +
              match.other.id +
              ' with read_page. Compare both sections against the request before editing.',
            true
          );
        }
        review.headings = [
          clean(match.page) +
            ', section ' +
            match.section +
            ' would change from “' +
            clean(match.previous) +
            '” to “' +
            clean(match.proposed) +
            '”. Another section on this page already says “' +
            clean(match.other.value) +
            '”.'
        ];
      }
    }
    if (attempt.authority.kind === 'site' && !attempt.delegation) {
      const warning = checkInsertionPage(session.state, operations, request);
      if (warning) review.destinations = [warning];
    }
  } catch (err) {
    return refused(attempt, 'VALIDATION_FAILED', err instanceof Error ? err.message : 'Check the proposed changes.', true);
  }
  const { removals, links, moves = [], orders = [], replacements = [], splits = [], destinations = [], headings = [] } = review;
  const lines = [
    ...(review.items ?? []),
    ...moves,
    ...orders,
    ...replacements,
    ...splits,
    ...destinations,
    ...headings,
    ...links,
    ...removals.map((text) =>
      moves.length || orders.length || replacements.length || splits.length || destinations.length || headings.length
        ? 'Remove ' + text
        : text
    )
  ];
  if (!lines.length) return null;
  if (attempt.delegation) return refused(attempt, 'SCOPE_MISMATCH', 'These changes need the project owner.', false);
  if (lines.length > 12)
    return refused(attempt, 'INVALID_ARGUMENT', 'Propose at most 12 items at a time so the author can review each one.', true);
  const draft = removals.length && lines.length === removals.length ? proposedCopy(session.state, operations) : undefined;
  const [question, keep, allow] = draft
    ? [
        removals.length === 1 ? 'Replace the text and remove one layer?' : 'Replace the text and remove ' + removals.length + ' layers?',
        'Keep original text',
        'Replace text'
      ]
    : reviewQuestion(review);
  if (operations.length > 1) lines.push('This is part of a batch of ' + operations.length + ' changes.');
  const answer = await askUser(
    attempt,
    question,
    [keep, allow],
    false,
    undefined,
    run.status === 'awaiting-input' ? 'running' : run.status,
    undefined,
    { detail: lines.join('\n'), proposedCopy: draft }
  );
  if (attempt.work.aborted) return refused(attempt, 'CANCELLED', 'Canceled', false);
  if (answer !== allow) {
    attempt.declinedLocalChange = true;
    return refused(
      attempt,
      'SCOPE_MISMATCH',
      'The author did not confirm the change. Make no more changes in this request.',
      false,
      'You chose to keep the original.'
    );
  }
  return session.revision === revision ? null : stale();
}
