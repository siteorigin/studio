/** A list title in a whole selection is not the heading of the section.
 * Resolve a precise instruction against the displayed order. Keep the
 * original ID for a rename and submit all changes together. */
import { maskCode } from '@shared/chat-mentions';
import { placementItems } from '@shared/item-styles';
import type { EditOperation } from '@shared/ops';
import type { ListProp, ProjectState } from '@shared/types';
import type { Authority } from './scope';
import { fieldQuotes, withoutQuotedText } from './quoted-text';
import { codePartsHidden } from '@generator/checks';
import { isMenuSection } from '@generator/menu-section';
import { isScheduleSection } from '@generator/schedule-section';
import { itemWords, listInReadingOrder } from './local-items';

/** An open-ended request still benefits from the list editor in the first
 * reply. Use the list's own vocabulary, including on a custom component. */
export function wantsSelectedList(state: ProjectState, authority: Authority, request: string) {
  if (authority.kind !== 'selection' || authority.owner.kind !== 'page' || authority.others?.length) return false;
  const node = state.pages[authority.owner.id]?.nodes[authority.nodeId];
  if (node?.kind !== 'instance') return false;
  const words = ' ' + itemWords(withoutQuotedText(request)) + ' ';
  if (!/ (?:add|insert|append|rename|retitle|move|change|set|update) /.test(words)) return false;
  const names = (noun: string) => !!noun && (words.includes(' ' + noun + ' ') || words.includes(' ' + noun + 's '));
  return Object.entries(state.components[node.definitionId]?.properties ?? {}).some(
    ([prop, field]) =>
      field.type === 'list' &&
      !field.feed &&
      !Object.hasOwn(node.listSources ?? {}, prop) &&
      (names('item') || names(itemWords(field.itemLabel)) || names(itemWords(field.label)))
  );
}

const ordinals = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth'];
const plain = (value: unknown): value is string =>
  typeof value === 'string' && !!value.trim() && value.length <= 160 && !/[\p{Cc}\p{Cf}<>“”]/u.test(value);

function instruction(request: string) {
  if (request.length > 500 || request.includes('#') || maskCode(request) !== request) return;
  const quotes = fieldQuotes(request);
  if (!quotes.length || quotes.length > 3 || !quotes.every((q) => plain(q.value))) return;
  // Preserve author copy, including words such as "and add", verbatim.
  let words = request;
  for (let i = quotes.length - 1; i >= 0; i--) {
    const { start, end } = quotes[i];
    words = words.slice(0, start) + '#' + i + words.slice(end);
  }
  const [change, add, ...rest] = words
    .trim()
    .replace(/[.!]$/, '')
    .replace(/\s+/gu, ' ')
    .replace(/^please /i, '')
    .split(/(?:,? and |\.\s+)(?:then )?/i);
  if (rest.length) return;
  const match = /^(?:rename|retitle|change|set) (?:the )?([a-z]+) ([a-z]+)(?: title| name)? to #0$/i.exec(change);
  if (!match || (!/^(?:rename|retitle) /i.test(change) && !/ (?:title|name) to #0$/i.test(change))) return;
  const noun = match[2].toLowerCase();
  const ordinal = match[1].toLowerCase();
  if (ordinal !== 'last' && !ordinals.includes(ordinal)) return;
  const rename = { noun, ordinal, title: quotes[0].value };
  if (add === undefined) return { ...rename, insert: undefined };
  const next = /^(?:add|append) (?:a |an |the )?(?:(\w+) )?([a-z]+) ((?:named|called|titled|with|about) .+)$/i.exec(add);
  if (!next || next[2].toLowerCase() !== noun) return;
  const position = next[1]?.toLowerCase();
  if (position && position !== 'new' && !ordinals.includes(position)) return;
  const explicit = /^(?:named|called|titled|with (?:the )?title) #1(?: with (?:the )?description #2)?$/i.test(next[3]);
  // A short topic can be shown for approval as a title. It is never a
  // source of facts for a generated description.
  const topic = /^about (\p{L}[\p{L}\p{M}-]*(?: \p{L}[\p{L}\p{M}-]*){0,3})$/iu.exec(next[3])?.[1];
  if (!topic && !explicit) return;
  const title = topic ? topic.replace(/^\p{Ll}/u, (c) => c.toUpperCase()) : quotes[1].value;
  return { ...rename, insert: { position, title, description: quotes[2]?.value, suggest: !!topic, append: /^append /i.test(add) } };
}

// Don't fill a plan's price, a person's details or a form control from
// examples. Limit inserts to simple rows with an optional description.
function newItem(list: ListProp, field: string, title: string, description?: string) {
  const item: Record<string, string> = { [field]: title };
  for (const [key, schema] of Object.entries(list.fields)) {
    if (key === field || schema.type === 'icon') continue;
    if (schema.type === 'image' && !schema.default.assetId && !schema.default.alt) continue;
    if (schema.type === 'link' && schema.default.type === 'none') continue;
    if (schema.type !== 'string' || schema.format) return;
    if (key === 'description') item[key] = description ?? '';
    else if (schema.default) return;
  }
  if (description && !Object.hasOwn(item, 'description')) return;
  return item;
}

/** A topic is not business copy. During review the author can add the
 * exact line to the same batch instead of accepting a title alone. */
export function listDescription(answer: string) {
  const text = answer.trim();
  if (text.length > 162 || text !== maskCode(text)) return;
  const [line, other] = fieldQuotes(text);
  if (!line || other || line.start || line.end !== text.length || !plain(line.value) || line.value !== text.slice(1, -1)) return;
  return line.value;
}

export function listTitleEdit(state: ProjectState, authority: Authority, request: string, description?: string) {
  if (authority.kind !== 'selection' || authority.part || authority.others?.length || authority.owner.kind !== 'page') return;
  const parsed = instruction(request);
  if (!parsed) return;
  const { owner, nodeId } = authority;
  const node = state.pages[owner.id]?.nodes[nodeId];
  if (node?.kind !== 'instance' || node.locked) return;
  const def = state.components[node.definitionId];
  if (!def) return;
  const { noun, ordinal, title, insert } = parsed;
  const lists = Object.entries(def.properties).filter(
    ([, p]) => p.type === 'list' && (noun === 'item' || p.itemLabel.toLowerCase() === noun)
  );
  if (lists.length !== 1) return;
  const [prop, list] = lists[0];
  if (list.type !== 'list' || list.feed || list.pageTeaser || list.maxTopLevel || Object.hasOwn(node.listSources ?? {}, prop)) return;
  const field = list.titleField;
  if (!field || !Object.hasOwn(list.fields, field) || list.fields[field].type !== 'string' || list.fields[field].format) return;
  const rows = placementItems(def, node, prop);
  const shown = node.props[prop] ?? list.default;
  if (
    !Array.isArray(shown) ||
    rows.length !== shown.length ||
    rows.some((row, i) => !row.id || row.id !== shown[i]?.id) ||
    new Set(rows.map((r) => r.id)).size !== rows.length
  )
    return;
  const visible = listInReadingOrder(def, node, prop, rows);
  const index = ordinal === 'last' ? visible.length - 1 : ordinals.indexOf(ordinal);
  const row = visible[index];
  if (!row) return { notice: 'There is no ' + ordinal + ' ' + noun + ' here.' };
  if ((isMenuSection(def) || isScheduleSection(def)) && codePartsHidden(def, node, ['item', field], row.id))
    return { notice: 'That item’s title is hidden. Show it before renaming it.' };
  const previous = row[field];
  if (!plain(previous)) return;
  const operations: EditOperation[] = [];
  const base = { owner, nodeId, prop };
  const details: string[] = [];
  const same = (other: unknown, value: string) => typeof other === 'string' && other.trim().toLowerCase() === value.toLowerCase();
  let duplicate = false;
  let offerDescription = false;
  if (previous !== title) {
    operations.push({ type: 'instance.setProp', ...base, itemId: row.id, value: { [field]: title } });
    details.push('Item ' + (index + 1) + ' changes from “' + previous + '” to “' + title + '”.');
    duplicate = rows.some((r) => r.id !== row.id && same(r[field], title));
  }
  if (insert) {
    if (!plain(insert.title) || field === 'description') return;
    const at = insert.position && insert.position !== 'new' ? ordinals.indexOf(insert.position) : rows.length;
    if (at > rows.length || (insert.append && at !== rows.length))
      return { notice: 'The next position in this list is ' + (rows.length + 1) + '.' };
    if (visible.length !== rows.length || isMenuSection(def))
      return { notice: 'This list groups or hides some items. Select where the new item belongs first.' };
    if (list.max !== undefined && rows.length >= list.max) return { notice: 'This list is full.' };
    const item = newItem(list, field, insert.title, insert.description ?? description);
    if (!item) return;
    offerDescription = insert.suggest && Object.hasOwn(item, 'description') && !item.description;
    operations.push({ type: 'instance.listInsert', ...base, index: at, item });
    details.push(
      'Item ' +
        (at + 1) +
        ' is “' +
        insert.title +
        '”' +
        (item.description ? ' with “' + item.description + '”.' : Object.hasOwn(item, 'description') ? ' with no description.' : '.')
    );
    duplicate ||= same(title, insert.title) || rows.some((r) => r.id !== row.id && same(r[field], insert.title));
  }
  if (!operations.length) return { notice: 'That item already has this title.' };
  if (duplicate) details.push('Two items will have the same title.');
  return { operations, details: details.join(' '), confirm: duplicate || !!insert?.suggest, offerDescription };
}
