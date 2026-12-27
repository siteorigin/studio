/** A heading over several entries can be computed, with no inline text
 * marker. Never pick an entry from the heading or its position. The owner
 * can choose one complete replacement, including the old and new text. */
import { sourceHash } from '@pipeline/apply';
import { placementItems } from '@shared/item-styles';
import type { EditOperation } from '@shared/ops';
import type { ListProp, ProjectState } from '@shared/types';
import type { Authority } from './scope';
import { fieldQuotes } from './quoted-text';

export interface ItemChoice {
  position: number;
  label: string;
  previous: string;
  operation: Extract<EditOperation, { type: 'instance.setProp' }>;
}

const plain = (s: unknown): s is string =>
  typeof s === 'string' && !!s.trim() && s === s.trim() && s.length <= 80 && !/[\p{Cc}\p{Cf}<>“”]/u.test(s);

/** An author who clicked one title may explicitly name a second field
 * on that same row. Accept only a complete paired instruction. Values
 * come from the author and must survive together as one update. */
export function namedItemEdits(list: ListProp, clicked: string, request: string) {
  const title = list.titleField;
  if (!title || request.length > 420 || request.includes('#') || /[\r\n`]/.test(request)) return;
  const quotes = fieldQuotes(request);
  if (quotes.length > 2 || quotes.some((q) => !plain(q.value) || request.slice(q.start + 1, q.end - 1) !== q.value)) return;
  let command = request;
  for (let i = quotes.length - 1; i >= 0; i--) command = command.slice(0, quotes[i].start) + '#' + i + command.slice(quotes[i].end);
  const match =
    /^(?:please )?(?:rename|retitle) (?:this|the selected) ([\p{L} -]+?) to (#[01]|[\p{L}\p{N}][\p{L}\p{M}\p{N}+&-]*),? and (?:(?:set|change|update) )?its ([\p{L} -]+?) to (#[01]|\p{Sc}\d{1,9}(?:[.,]\d{1,2})?)[.!]?$/iu.exec(
      command.trim().replace(/\s+/g, ' ')
    );
  if (!match || !['item', list.itemLabel.toLowerCase()].includes(match[1].toLowerCase())) return;
  const second = match[3].toLowerCase();
  const keys = Object.keys(list.fields).filter((key) => key.toLowerCase() === second || list.fields[key].label.toLowerCase() === second);
  if (keys.length !== 1 || keys[0] === title || (clicked !== title && clicked !== keys[0])) return;
  const value = (word: string) => (word.startsWith('#') ? quotes[Number(word[1])].value : word);
  if (!match[4].startsWith('#') && !/^(?:price|cost|fee|amount|rate)$/.test(second)) return;
  const update = { [title]: value(match[2]), [keys[0]]: value(match[4]) };
  for (const [key, text] of Object.entries(update)) {
    const field = list.fields[key];
    if (!plain(text) || field?.type !== 'string' || field.format || text.length > (field.maxLength ?? Infinity)) return;
  }
  return update;
}

export function groupedChoices(state: ProjectState, authority: Authority, request: string) {
  if (authority.kind !== 'selection' || authority.owner.kind !== 'page' || authority.others?.length || request.length > 240) return;
  const { owner, nodeId, part } = authority;
  if (!part?.partId || part.partId === 'root' || part.itemId || part.nested || !part.texts || part.texts.paths.length) return;
  const quotes = fieldQuotes(request);
  if (quotes.length !== 1 || !plain(quotes[0].value)) return;
  const { start, end, value } = quotes[0];
  const match = /^(?:please )?(?:set|change|replace|update) (?:this|the selected) ([a-z]+) (?:to|with)$/i.exec(
    request.slice(0, start).trim()
  );
  const field = part.partId;
  if (!match || match[1].toLowerCase() !== field.toLowerCase() || !/^[.!]?$/.test(request.slice(end).trim())) return;
  const instance = state.pages[owner.id]?.nodes[nodeId];
  if (instance?.kind !== 'instance' || instance.locked) return;
  const def = state.components[instance.definitionId];
  if (
    def?.kind !== 'code' ||
    def.tree ||
    !def.source ||
    sourceHash(def.source) !== part.texts.sourceHash ||
    !Object.hasOwn(def.parts, field) ||
    def.parts[field].nodeId !== part.regionNodeId
  )
    return;

  const candidates = Object.entries(def.properties).filter(([, p]) => p.type === 'list' && Object.hasOwn(p.fields, field));
  if (candidates.length !== 1) return;
  const [prop, list] = candidates[0];
  if (list.type !== 'list' || list.feed || Object.hasOwn(instance.listSources ?? {}, prop)) return;
  const schema = list.fields[field];
  if (schema.type !== 'string' || schema.format) return;
  const values = Object.hasOwn(instance.props, prop) ? instance.props[prop] : list.default;
  const rows = placementItems(def, instance, prop);
  // Never pick from a filtered or ambiguous subset. The owner's answer
  // identifies both an ordinal on screen and one stable ID at apply time.
  if (!Array.isArray(values) || rows.length !== values.length || new Set(rows.map((r) => r.id)).size !== rows.length) return;
  const choices: ItemChoice[] = [];
  for (const [index, row] of rows.entries()) {
    const previous = row[field];
    if (!row.id || !plain(previous)) return;
    if (previous === value) continue;
    const title = list.titleField && row[list.titleField];
    const label = 'Item ' + (index + 1) + (plain(title) && title !== previous ? ', ' + title : '');
    choices.push({
      position: index + 1,
      label,
      previous,
      operation: { type: 'instance.setProp', owner, nodeId, prop, itemId: row.id, field, value }
    });
  }
  if (!choices.length) return;
  return { field, value, choices };
}
