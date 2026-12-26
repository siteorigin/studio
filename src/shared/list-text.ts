import { repeatedPartList } from './item-styles';
import { codeTextShown, codeTextTarget, refExists } from './model';
import type { ElementRef, ProjectState } from './types';

/** A pointer can identify a field inside a row, even when every row has
 * the same styles. If the selected part also identifies a row, both the
 * list and the item must agree. Layers alone has no text marker. */
export function selectedListText(state: ProjectState, ref: ElementRef | null | undefined, bind: string | undefined) {
  if (
    !ref?.partId ||
    ref.partId === 'root' ||
    ref.owner.kind !== 'page' ||
    ref.instancePath.length !== 1 ||
    ref.slot !== undefined ||
    typeof bind !== 'string' ||
    !bind ||
    bind.length > 600 ||
    !refExists(state, ref)
  )
    return;
  const node = state.pages[ref.owner.id]?.nodes[ref.instancePath[0]];
  if (node?.kind !== 'instance') return;
  const def = state.components[node.definitionId];
  if (def?.kind !== 'code' || def.tree || !def.source) return;
  const at = codeTextTarget(state, { ctx: 'page:' + ref.owner.id, node: node.id, bind });
  if (!at?.itemId || !at.field || at.rich) return;
  const { prop, field, itemId, label } = at;
  const repeated = repeatedPartList(def, ref.partId);
  if (repeated) {
    if (repeated !== prop || ref.itemPath?.length !== 1 || ref.itemPath[0] !== itemId) return;
  } else if (ref.itemPath?.length) return;
  const list = def.properties[prop];
  const schema = list?.type === 'list' && !list.feed ? list.fields[field] : undefined;
  const text = codeTextShown(state, at);
  if (schema?.type !== 'string' || schema.format || typeof text !== 'string') return;
  return { node, def, partId: ref.partId, source: def.source, prop, field, itemId, label, text };
}
