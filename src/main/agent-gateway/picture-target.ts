/** A crop and its legend agree about which placement, part or local item a marker names. */
import { resolveLayoutTargets } from '@agent/layout-targets';
import { codeTextField, codeTextValue } from '@shared/code-text';
import { placementItems, repeatedPartList } from '@shared/item-styles';
import { descOf, resolveRef } from '@shared/model';
import type { ElementRef, ProjectState } from '@shared/types';
import type { CaptureTarget, ListTarget } from '../capture-area';
import type { Look } from './picture';

/** An item ID alone must resolve in exactly one local list, including after a move. */
export function localPictureItem(state: ProjectState, placement: ElementRef, itemId: string) {
  const { node } = resolveRef(state, placement);
  if (node?.kind !== 'instance') return;
  const def = state.components[node.definitionId];
  if (!def) return;
  const lists = Object.keys(def.properties).filter((key) => {
    const prop = def.properties[key];
    return (
      prop.type === 'list' &&
      !prop.feed &&
      !Object.hasOwn(node.listSources ?? {}, key) &&
      placementItems(def, node, key).some((i) => i.id === itemId)
    );
  });
  if (lists.length !== 1) return;
  const list = lists[0];
  const prop = def.properties[list];
  if (prop.type !== 'list') return;
  return { def, list, prop };
}

export function pictureOwner(pageId: string, target: NonNullable<Look['target']>) {
  return target.owner ?? { kind: 'page' as const, id: target.pageId ?? pageId };
}

export function pictureTarget(state: ProjectState, pageId: string, target: Look['target']): CaptureTarget | string | undefined {
  if (!target) return;
  const owner = pictureOwner(pageId, target);
  const { nodeId, itemId, partId } = target;
  const resolved = resolveLayoutTargets(state, pageId, [{ owner, nodeId, partId, itemId: partId ? itemId : undefined }]);
  if (!resolved.ok) return resolved.message.replace('refs[0]', 'target');
  const placement = resolved.targets[0];
  if (!itemId || partId) return descOf(state, placement);
  return rowTarget(state, pageId, placement, itemId, target.field);
}

export function rowTarget(state: ProjectState, pageId: string, placement: ElementRef, itemId: string, field?: string): ListTarget | string {
  const { owner, nodeId } = placement;
  const desc = descOf(state, placement);
  // An edit_list target names a row even when its component exposes only
  // text markers (a timetable), or several independent parts (a gallery).
  // Never infer the rendered order from the list index.
  const unavailable = 'Choose one local list item with inspect_element, or give the repeated partId and itemId.';
  const item = localPictureItem(state, placement, itemId);
  if (!item) return unavailable;
  const { def, list, prop } = item;
  // A timetable can style every title together while still marking the words
  // of each row. Only a real local text field may produce a marker.
  if (field !== undefined) {
    if (def.kind !== 'code') return 'For this component use a repeated partId and itemId, or just the itemId.';
    const text = codeTextField(def.properties, { prop: list, field });
    if ('problem' in text) return text.problem;
    return { ...desc, list, bind: codeTextValue(list + '.' + field, itemId) };
  }
  const parts = Object.keys(def.parts).filter((key) => repeatedPartList(def, key) === list);
  const found = resolveLayoutTargets(
    state,
    pageId,
    parts.map((partId) => ({ owner, nodeId, partId, itemId }))
  );
  if (!found.ok) return unavailable;
  const members = found.targets.map((t) => descOf(state, t));
  if (def.kind === 'code')
    for (const field of Object.keys(prop.fields)) {
      if ('problem' in codeTextField(def.properties, { prop: list, field })) continue;
      members.push({ ...desc, bind: codeTextValue(list + '.' + field, itemId) });
    }
  if (!members.length) return 'This component has no marked parts or text for that item. Choose an area or the section.';
  return { list, members };
}
