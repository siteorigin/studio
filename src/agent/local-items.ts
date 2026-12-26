/** A name can occur in a list entry as well as a section, for example in
 * the organisation after a person's role. Treat a single match as evidence
 * to show, never as permission to move or rewrite anything. */
import { contentModeOn } from '@pipeline/content-mode';
import { maskCode } from '@shared/chat-mentions';
import { parseCodeTextPath } from '@shared/code-text';
import { placementItems } from '@shared/item-styles';
import type { ListItem, ListProp, ProjectState } from '@shared/types';
import { fieldQuotes } from './quoted-text';
import type { SectionRead } from './section-edit';
import type { SelectionTarget } from './selection';
import { draftText } from './device-recovery';

const words = (s: string) =>
  s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ')
    .trim();

interface Entry {
  item: number;
  label: string;
  start: number;
  end: number;
}

/** Only two different, non-overlapping phrases can locate a pair. The order
 * of the words need not be the order the author wants on the page. */
export function mentionedItems(request: string, list: ListProp, items: readonly unknown[]): Entry[] {
  if (list.feed || items.length < 2) return [];
  const phrase = ' ' + words(request) + ' ';
  const matches: Entry[] = [];
  for (const [index, row] of items.entries()) {
    if (!row || typeof row !== 'object') continue;
    for (const [field, cell] of Object.entries(list.fields)) {
      if (cell.type !== 'string' || !Object.hasOwn(row, field)) continue;
      const value = (row as Record<string, unknown>)[field];
      if (typeof value !== 'string' || value.length > 160) continue;
      for (const part of [value, ...value.split(/[,，]/u).slice(1)]) {
        const label = words(part);
        if (label.length < 4 || !/\p{L}/u.test(label)) continue;
        const start = phrase.indexOf(' ' + label + ' ');
        if (start < 0) continue;
        if (matches.length === 2) return [];
        matches.push({ item: index + 1, label: part.trim(), start, end: start + label.length });
        break;
      }
      if (matches.at(-1)?.item === index + 1) break;
    }
  }
  if (matches.length === 2) {
    matches.sort((a, b) => a.start - b.start);
    if (matches[0].end > matches[1].start) return [];
  }
  return matches;
}

/** Only for a verified click in one plain-text list field. An explicit
 * request to see a literal without applying it can use a draft card.
 * A clearly different destination needs a fresh selection. Never retarget
 * a write, even if another field or row matches the request. */
export function selectedItemReply(
  state: ProjectState,
  target: SelectionTarget,
  request: string
): { summary: string; replacementDraft?: string } | undefined {
  const { texts, owner, itemId } = target;
  if (
    !itemId ||
    texts?.pickedItem !== itemId ||
    texts.paths.length !== 1 ||
    owner.kind !== 'page' ||
    request.length > 560 ||
    maskCode(request) !== request
  )
    return;
  const path = parseCodeTextPath(texts.paths[0]);
  const node = state.pages[owner.id]?.nodes[target.nodeId];
  if (!path?.field || node?.kind !== 'instance') return;
  const def = state.components[node.definitionId];
  const list = def?.properties[path.prop];
  if (list?.type !== 'list' || list.feed || !Object.hasOwn(list.fields, path.field)) return;

  const { field: selected } = path;
  const rows = placementItems(def, node, path.prop);
  const index = rows.findIndex((r) => r.id === itemId);
  if (index < 0) return;
  const quotes = fieldQuotes(request);
  const different = {
    summary: 'A different item is selected. Select the text in the item you want to change and try again. Nothing changed.'
  };
  // The old literal is evidence about the destination. A proposed new
  // literal, including one equal to another row's contents, never is.
  if (quotes.length === 2) {
    const [old, next] = quotes;
    const current = rows[index][selected];
    if (
      /^(?:please )?(?:replace|change|update)\s*$/i.test(request.slice(0, old.start).trim()) &&
      /^(?:with|to)$/i.test(request.slice(old.end, next.start).trim()) &&
      /^[.!]?$/.test(request.slice(next.end).trim()) &&
      typeof current === 'string' &&
      !current.includes(old.value) &&
      rows.some((r) => r[selected] === old.value)
    )
      return different;
    return;
  }
  if (quotes.length > 1) return;
  const quote = quotes[0];
  const command = (quote ? request.slice(0, quote.start) + '…' + request.slice(quote.end) : request)
    .toLowerCase()
    .replaceAll('’', "'")
    .trim()
    .replace(/^please /, '')
    .replace(/\s+/g, ' ')
    .replace(/[.!]$/, '');
  if (quote && draftOnly(command)) {
    const replacementDraft = draftText(quote.value);
    return {
      summary: replacementDraft
        ? 'Here is the proposed text. Nothing changed on the page.'
        : 'The page is unchanged. For a text preview, put just the replacement words in quotes.',
      replacementDraft
    };
  }
  // A question or a comparison between candidates is for the model. For
  // a change, inspect the destination, never the author's supplied text.
  if (command.includes('?')) return;
  const intent = command
    .replace(/^(?:leave|keep) [^.!?,]{1,100}[.! ,] (?:and )?(?=(?:change|edit|update|set|replace)\b)/, '')
    .replace(/\p{Sc}\d+(?:[.,]\d+)*/gu, '…')
    .replace(/\b\d{1,2}(?::\d\d)? ?(?:am|pm)\b/g, '…')
    .replace(/^only /, '');
  const change = /^(?:set|change|replace|update|make|edit|move|rename) (?:only |just )?(.+?)(?: (?:to|with|read|say))? …(?:[,. ]|$)/.exec(
    intent
  );
  const destination =
    change?.[1] ??
    /^put … in (.+?)(?: column)? for this \w+/.exec(intent)?.[1] ??
    /^(.+?)(?: (?:above|below) it)? (?:needs to|should) (?:say|be|read) …$/.exec(intent)?.[1] ??
    /^it's (.+?) that should (?:cost|say|read|be) …/.exec(intent)?.[1];
  if (!destination) return;
  const subject = destination.replace(/^(?:the selected |the |this |its |selected )/, '');
  const keys = Object.keys(list.fields).map((k) => k.toLowerCase());
  const nouns = [...keys, 'item', 'row', 'card', 'class', 'dish', 'heading'];
  const multiple = /^(?:all |both |every |each )(?:(?:the|two|three|four|five|\d+) )?([a-z]+)$/.exec(subject)?.[1];
  if (multiple && nouns.some((key) => multiple === key || multiple === key + 's' || multiple === key + 'es'))
    return { summary: 'Only one field of one item is selected. Select the whole section to change several items. Nothing changed.' };
  const ordinal = /\b(first|second|third|fourth|fifth|last) (?:\w+ )?(\w+)$/.exec(subject);
  if (ordinal && nouns.includes(ordinal[2])) {
    const wanted = ordinal[1] === 'last' ? rows.length - 1 : ['first', 'second', 'third', 'fourth', 'fifth'].indexOf(ordinal[1]);
    if (wanted !== index) return different;
  }
  const [other, second] = mentionedItems(subject, list, rows);
  if (other && !second && other.item !== index + 1 && (other.start === 0 || /\b(?:of|for|on) $/.test(words(subject).slice(0, other.start))))
    return different;

  const field = intent.startsWith('rename ') && keys.includes('name') ? 'name' : subject.replace(/ of (?:this|the selected) item$/, '');
  const picked = selected.toLowerCase();
  if (/^[a-z]+$/.test(field) && keys.includes(field)) {
    if (field === picked) return;
    return { summary: 'Only one field of this item is selected. Select its ' + field + ' and try again. Nothing changed.' };
  }
  const pageField = /^(?:page (title|heading)|(title|heading) (?:at the top of|on) (?:the|this) page)$/.exec(subject);
  if (pageField)
    return { summary: 'Only one item is selected. Select the page ' + (pageField[1] ?? pageField[2]) + ' and try again. Nothing changed.' };
  // In "change the address for the dining room", the words "the dining
  // room" locate the row. They are not the words to be replaced.
  if (
    other &&
    !second &&
    other.item === index + 1 &&
    other.start > 0 &&
    /^(\w+) (?:for|of) (?:the )?$/.test(words(subject).slice(0, other.start)) &&
    words(other.label) === words(String(rows[index][selected])) &&
    !field.startsWith(picked + ' ')
  )
    return { summary: 'The label identifying this item is selected. Select the text to change and try again. Nothing changed.' };
  if (intent.includes('keep the same ' + picked) || intent.includes('leave the ' + picked + ' as it is'))
    return { summary: 'Only the field you asked to keep is selected. Select the text to change and try again. Nothing changed.' };
}

function draftOnly(command: string) {
  return (
    /^(?:preview|draft|give me a preview of|show me how (?:it|this) would (?:look|read) (?:as|with)) …(?: here)?[,.]? (?:but )?(?:make no (?:changes|edits)|without (?:changing|saving) (?:it|anything)|do not save(?: it)?)$/.test(
      command
    ) ||
    /^how would … (?:read|look)(?: here)?\? (?:just show me, )?leave it unsaved$/.test(command) ||
    /^show [\w ]{1,80} as … in a draft\. leave (?:the \w+|it) alone$/.test(command)
  );
}

/** Use final positions even if removing the moving item shifts the other
 * entry up by one. Offer both directions. */
function pairHint(first: number, second: number) {
  const before = first < second ? second - 1 : second;
  return `to place item ${first} before item ${second}, use to ${before}. For the position after it, use to ${before + 1}`;
}

// Give the optional arithmetic hint only for relative placement. Simply
// naming two entries (for example in a comparison) is not a direction.
const placement =
  /(?:^| )(?:before|after|ahead of|behind|in front of|above|below|vor|nach|hinter|antes de|después de|delante de|detrás de|avant|après|devant|derrière|prima di|dopo|depois de|voor|na|vóór|قبل|بعد)$/u;

/** Put only validated field coordinates in the tool menu, never text from
 * the question or site. A truncated list gives no position hint. */
export function itemPositionHint(state: ProjectState, read: SectionRead, request: string) {
  if (read.shared) return '';
  const page = state.pages[read.pageId];
  const query = maskCode(request).replace(/`[^`]*`/gu, ' ');
  const hints: string[] = [];
  for (const [nodeId, props] of read.props) {
    const node = page?.nodes[nodeId];
    if (node?.kind !== 'instance' || !/^[\w-]{1,64}$/u.test(nodeId)) continue;
    const def = state.components[node.definitionId];
    if (!def) continue;
    for (const [key, shown] of Object.entries(props)) {
      const list = def.properties[key];
      if (!/^[\w-]{1,64}$/u.test(key) || list?.type !== 'list' || list.feed || Object.hasOwn(node.listSources ?? {}, key)) continue;
      if (!Array.isArray(shown) || shown.length < 2 || shown.length > 40) continue;
      const rows = placementItems(def, node, key);
      if (rows.length !== shown.length || rows.some((row, i) => row.id !== shown[i]?.id)) continue;
      const [match, other] = mentionedItems(query, list, shown);
      if (!match) continue;
      if (other && !placement.test(words(query).slice(match.end, other.start).trim())) continue;
      const detail = other ? pairHint(match.item, other.item) : 'item ' + match.item + ' of ' + rows.length;
      hints.push(nodeId + ', field ' + key + ', ' + detail);
      if (hints.length > 2) return '';
    }
  }
  return hints.length
    ? ' Matching entries use nodeId ' +
        hints.join(' and ') +
        '. To reorder one item use action move with item and to. move_section moves the whole section.'
    : '';
}

/** A selection such as "Item names" can style every row without granting
 * access to any one item's copy. Only suggest a wider scope for a unique
 * literal in this placement, and recheck the address after a fresh read. */
export function quotedItem(state: ProjectState, pageId: string, nodeId: string, request: string, read?: SectionRead) {
  const node = state.pages[pageId]?.nodes[nodeId];
  if (node?.kind !== 'instance' || node.locked || request.length > 560 || maskCode(request) !== request) return;
  const pair = fieldQuotes(request);
  if (pair.length !== 2) return;
  const [old, next] = pair;
  const before = request.slice(0, old.start);
  if (
    /\b(?:never|not|don't|don’t)\b/i.test(before) ||
    !old.value ||
    !next.value ||
    old.value === next.value ||
    !/\b(?:rename|(?:replace|change|set|update)\b[^.!?]{0,50}\b(?:name|title|text|label))\s*$/i.test(before) ||
    !/^\s*(?:to|with)\s*$/i.test(request.slice(old.end, next.start)) ||
    !/^[.!\s]*(?:(?:leave|keep) [^.!?]*unchanged[.!\s]*)?$/i.test(request.slice(next.end))
  )
    return;
  const def = state.components[node.definitionId];
  if (!def) return;
  const rename = /\b(?:rename|name|title|label)\s*$/i.test(before);
  let match;
  for (const [key, list] of Object.entries(def.properties)) {
    if (list.type !== 'list' || list.feed || Object.hasOwn(node.listSources ?? {}, key)) continue;
    // A price or description can be an exact, unique match too. For a
    // rename the list must identify which field names an item.
    const fields = Object.entries(list.fields);
    const title = list.titleField ?? (fields.length === 1 ? fields[0][0] : undefined);
    const rows = placementItems(def, node, key);
    const shown = read?.props.get(nodeId)?.[key];
    for (const [index, row] of rows.entries()) {
      for (const [cell, schema] of fields) {
        if (rename && cell !== title) continue;
        if (schema.type !== 'string' || schema.format || row[cell] !== old.value) continue;
        if (
          match ||
          (read &&
            (!Array.isArray(shown) ||
              shown.length !== rows.length ||
              rows.some((r, i) => r.id !== shown[i]?.id) ||
              shown[index]?.[cell] !== old.value))
        )
          return;
        match = { nodeId, field: key + '.' + cell, item: index + 1, text: next.value };
      }
    }
  }
  return match;
}

/** Locate one explicitly named plain-text list for a read. Never route this
 * shorthand to feeds, links, media or styled rows. */
export function namedList(state: ProjectState, pageId: string, request: string) {
  const match =
    /(?:^|[.!?]\s+)(?:please )?replace (?:only )?(?:the )?([^.!?:\n]{1,80}?) (items|rows|points|entries) with:\s*([^\n]+)/i.exec(request);
  if (!match || contentModeOn(state) || maskCode(request) !== request) return;
  const heading = words(match[1]);
  const page = state.pages[pageId];
  if (!heading || !page) return;
  const matches = Object.values(page.nodes).filter(
    (n) => n.kind === 'instance' && typeof n.props.heading === 'string' && words(n.props.heading) === heading
  );
  const [node] = matches;
  if (matches.length !== 1 || node.kind !== 'instance' || node.locked || node.itemOverrides) return;
  const def = state.components[node.definitionId];
  const field = match[2].toLowerCase();
  const list = def?.properties[field];
  if (
    list?.type !== 'list' ||
    list.feed ||
    Object.hasOwn(node.listSources ?? {}, field) ||
    !Object.values(list.fields).every((s) => s.type === 'string' && !s.format)
  )
    return;
  const fields = Object.keys(list.fields);
  const rows = placementItems(def, node, field);
  if (!fields.length || !rows.length || rows.some((r) => fields.some((k) => typeof r[k] !== 'string'))) return;
  const before = request.slice(0, match.index).trim();
  const after = request.slice(match.index + match[0].length).trim();
  const supplied = !after && (!before || priceListIntro(before, page.title)) ? pricedRows(match[3], fields, rows) : undefined;
  if (!supplied && !/;.*;/.test(match[3])) return;
  return { node, field, fields, rows, supplied };
}

// A list can follow a short instruction to create it on this page. An example,
// a condition or a request for another page must never become a ready-made edit.
function priceListIntro(before: string, title: string) {
  const command = /^(?:on (?:the )?(.+?)(?: page)?, )?(?:please )?(?:create|write|prepare|update|rewrite) ([^.!?;\n]{1,160})$/iu.exec(
    before
  );
  return (
    !!command &&
    (!command[1] || command[1].toLowerCase() === title.toLowerCase()) &&
    !/\b(?:example|sample|if|unless|without|don't|don’t|not|except|keep|instead|draft|suggestion)\b/iu.test(command[2])
  );
}

// Separate trailing instructions from the last description only when they
// do not contain more prices or ask us to keep old row data.
function afterPrices(sentence: string) {
  if (/[\p{Sc}—–]|\b(?:market price|price on request|instead|unless|except|replace|add|insert)\b/iu.test(sentence)) return false;
  if (/^(?:keep|leave) [^;]+ unchanged$/iu.test(sentence))
    return !/\b(?:items?|rows?|prices?|names?|descriptions?|tags?|badges?|categor(?:y|ies)|order)\b/iu.test(sentence);
  if (/^(?:remove|clear|drop) (?:\w+ ){0,4}(?:tags|badges)\b/iu.test(sentence)) return !/\bkeep\b/iu.test(sentence);
  return /^(?:check|review|report|verify) [^;]+$/iu.test(sentence);
}

/** Grouped price lists can be pasted as "Category — Name $5, detail; Name $6, detail."
 * Keep the author's strings instead of asking a small model to transcribe a long
 * JSON array. Only offer this for a complete, unambiguous match to the existing
 * columns and categories. A different format still gets the regular row editor. */
export function pricedRows(source: string, fields: string[], previous: readonly ListItem[]) {
  const tags = fields.includes('tags');
  if (
    source.length > 8000 ||
    fields.length !== (tags ? 5 : 4) ||
    !['category', 'name', 'price', 'description'].every((key) => fields.includes(key)) ||
    /[\n\r<>]/u.test(source)
  )
    return;
  const categories = new Set(previous.map((row) => row.category));
  const names = new Set<string>();
  const rows: Record<string, string>[] = [];
  let finished = false;
  for (const sentence of source.trim().replace(/\.$/, '').split(/\.\s+/u)) {
    const group = /^([^.;—–]{1,80})\s+[—–]\s+(.+)$/u.exec(sentence);
    if (!group) {
      if (!rows.length || !afterPrices(sentence)) return;
      finished = true;
      continue;
    }
    const category = group[1].trim();
    if (finished || !categories.has(category)) return;
    for (const cell of group[2].split(';')) {
      const entry =
        /^([^,\p{Sc}—–]{1,160}?)(?:\s+(\p{Sc}\s?\d{1,6}(?:\.\d{1,2})?)|,\s*(market price|price on request)),\s*([^\p{Sc}—–]+)$/iu.exec(
          cell.trim()
        );
      if (!entry || rows.length === 40) return;
      const name = entry[1].trim();
      const description = entry[4].trim();
      const key = words(name);
      if (!key || !description || names.has(key) || (tags && previous.some((row) => row.tags && words(String(row.name)) === key))) return;
      names.add(key);
      const row: Record<string, string> = { category, name, price: entry[2] ?? entry[3], description };
      if (tags) row.tags = '';
      rows.push(row);
    }
  }
  return rows.length >= 3 ? rows : undefined;
}

/** Require a complete and current read of the same list before offering a write. */
export function listRewrite(state: ProjectState, read: SectionRead, request: string) {
  if (read.shared || read.wholePage || read.props.size !== 1) return;
  const target = namedList(state, read.pageId, request);
  if (!target) return;
  const { node, field, fields, rows } = target;
  const props = read.props.get(node.id);
  const shown = props?.[field];
  if (
    props?.heading !== node.props.heading ||
    !Array.isArray(shown) ||
    rows.length !== shown.length ||
    rows.some((r, i) => shown[i]?.id !== r.id || fields.some((k) => shown[i][k] !== r[k]))
  )
    return;
  return { nodeId: node.id, field, fields, supplied: target.supplied };
}
