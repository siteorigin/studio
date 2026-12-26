/** A heading over several entries can be computed, with no inline text
 * marker. Never pick an entry from the heading or its position. The owner
 * can choose one complete replacement, including the old and new text. */
import { sourceHash } from '@pipeline/apply';
import { placementItems } from '@shared/item-styles';
import type { EditOperation } from '@shared/ops';
import type { ProjectState } from '@shared/types';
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
