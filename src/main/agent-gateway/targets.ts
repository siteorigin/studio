/** The same selection on the canvas, in an agent's read and at the point its change runs. */
import { getTree } from '@engine/tree';
import { selectedText, selectionTarget, type SelectionTarget } from '@agent/selection';
import { checkAuthority, pickedItemText, readCodePart, type Authority } from '@agent/scope';
import type { ToolHost } from '@agent/tools';
import { placementItems, repeatedPartList } from '@shared/item-styles';
import type { ComponentDefinition, ElementRef, InstanceNode, ProjectState } from '@shared/types';
import { codePartTexts } from '../codecheck';

/** Never fall back to changing a whole placement when a named item isn't there. */
export function itemProblem(def: ComponentDefinition, node: InstanceNode, partId: string, itemId: string): string | undefined {
  const list = repeatedPartList(def, partId);
  if (!list || !placementItems(def, node, list).some((item) => item.id === itemId) || Object.hasOwn(node.listSources ?? {}, list))
    return 'This part has no such editable item. Check its repeated part and list item IDs with inspect_element.';
}

/** Resolve against the step's input, which can include a component or item just created in a proposal. */
async function resolve(state: ProjectState, target: SelectionTarget): Promise<{ target: SelectionTarget; part?: Authority } | string> {
  const { owner, nodeId, partId, itemId } = target;
  if (!partId) return { target };
  let node;
  try {
    node = getTree(state, owner).nodes[nodeId];
  } catch {
    return 'The target’s owner is no longer here. Read the page or component again.';
  }
  const def = node?.kind === 'instance' ? state.components[node.definitionId] : undefined;
  if (node?.kind !== 'instance' || !def || (partId !== 'root' && !Object.hasOwn(def.parts, partId)))
    return 'This element has no such part. Use inspect_element to find the part to change.';
  const problem = itemId && itemProblem(def, node, partId, itemId);
  if (problem) return problem;
  if (partId === 'root' && !itemId) return { target };
  const texts =
    def.kind === 'code' && !def.tree && typeof def.source === 'string' ? await readCodePart(def.source, partId, codePartTexts) : undefined;
  return {
    target: { ...target, texts },
    part: {
      kind: 'selection',
      owner,
      nodeId,
      label: def.name,
      part: { regionNodeId: def.parts[partId]?.nodeId ?? partId, partId, itemId, texts }
    }
  };
}

/** The selection a tool sees cannot change if the author clicks somewhere else. Its operations stay inside that part. */
export async function targetHost(host: ToolHost, target: SelectionTarget, tool: string): Promise<ToolHost | string> {
  if (target.itemId && !['edit_selected_list', 'style_selected_element', 'set_selected_text'].includes(tool))
    return 'This operation changes the placement. Use edit_list or set_text for one item.';
  if (target.itemId && !target.partId && tool === 'set_selected_text')
    return 'Give the repeated partId with itemId to change its text, or use edit_list.';
  const found = await resolve(host.state(), target);
  if (typeof found === 'string') return found;
  const { part } = found;
  return {
    ...host,
    selection: () => found.target,
    apply: async (...args) => {
      const issue = part && checkAuthority(host.state(), args[0], part, args[4]);
      return issue
        ? {
            ok: false,
            revision: host.revision(),
            error: { code: 'SCOPE_MISMATCH', message: issue + ' Inspect the placement before naming a wider target.', recoverable: true }
          }
        : host.apply(...args);
    }
  };
}

/** The same editable fields for an on-device draft and for the author’s selection. */
export async function textAt(state: ProjectState, target: SelectionTarget) {
  const found = await resolve(state, target);
  if (typeof found === 'string') return found;
  return selectedText(state, found.target) ?? 'The target is no longer available. Read the page again.';
}

/** Small enough to include at startup. Only offer complete values that set_text can round-trip. */
export async function selectedNow(state: ProjectState, ref?: ElementRef | null, selectionText?: string) {
  const selected = selectionTarget(ref);
  if (!selected) return null;
  const { owner, nodeId, itemId, partId, nested } = selected;
  const placement = { owner, nodeId };
  if (selectionText !== undefined) {
    const picked = await pickedItemText(state, ref, selectionText, codePartTexts);
    if (!picked) return { placement, unavailable: 'The selected text could not be verified. Inspect the list and select the item again.' };
    const { prop, field, itemId, text } = picked;
    return {
      target: { ...placement, itemId },
      item: { prop, field, ...(text.length <= 300 ? { text } : { moreText: 'Read this item with inspect_element.' }) },
      next: 'Use edit_list with this target, item.prop, action update and just item.field in fields.'
    };
  }
  if (nested || ref?.slot !== undefined)
    return { placement, ...(nested ? { nested: true } : { slot: ref?.slot }), next: 'Inspect the placement before choosing what to edit.' };
  const text = await textAt(state, selected);
  if (typeof text === 'string') return { placement, unavailable: text };
  const target = { ...placement, ...(partId ? { partId } : {}), ...(itemId ? { itemId } : {}) };
  const fields = Object.entries(text);
  const complete = fields.slice(0, 8).filter(([, value]) => value.length <= 300);
  return {
    target,
    ...(complete.length ? { text: Object.fromEntries(complete) } : {}),
    ...(complete.length < fields.length ? { moreText: 'Use inspect_element for the remaining text.' } : {})
  };
}
