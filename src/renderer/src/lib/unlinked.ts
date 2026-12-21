/** Buttons without a destination or without words, as the Inspector flags them: the site leaves them out. */
import type { OwnerRef, ProjectState } from '@shared/types';
import type { EditOperation } from '@shared/ops';
import { unlabelledButtonsAt, unlinkedButtonsAt, type PlacementField, type UnlabelledButton, type UnlinkedButton } from '@generator/checks';
import { treeFor } from '@shared/model';

/** Said in amber under the link of a button with none chosen yet, and on its closed list item: nothing has failed. */
export const NO_LINK_NOTE = 'Visitors won’t see this button until it has a link.';

/**
 * What a button's link field says: a warning while none is chosen, or an error once one was and doesn't work; "hide"
 * only when it can be.
 */
export const unlinkedNote = (b: Pick<UnlinkedButton, 'hide' | 'broken'>): { warning?: string; error?: string } =>
  b.broken
    ? { error: `This button’s link doesn’t work, so visitors won’t see it. Choose where it goes${b.hide ? ', or hide it' : ''}.` }
    : { warning: NO_LINK_NOTE };

/** The buttons with no link chosen yet, which a warning says and no problem does. */
export const unchosen = (found: UnlinkedButton[]) => found.filter((b) => !b.broken);

/** The closed Content heading's words for the buttons in it with no link chosen yet. */
export const noLinkScope = (found: UnlinkedButton[]): string | undefined => {
  const n = unchosen(found).length;
  return n > 1 ? `${n} buttons with no link` : n ? 'No link' : undefined;
};

/** What is announced for them when they are selected, whether or not their fields show. `named` for a whole section. */
export const noLinkSaid = (found: UnlinkedButton[], named = false): string | undefined => {
  const left = unchosen(found);
  if (left.length > 1) return `Visitors won’t see ${left.length} buttons until they have links.`;
  return left.length ? (named ? `Visitors won’t see “${left[0].label}” until it has a link.` : NO_LINK_NOTE) : undefined;
};

/** Said under the empty label of a button whose link is set: the site leaves it out until it has words. */
export const UNLABELLED_NOTE = 'Add a label to show this button to visitors.';

/** Said under a footer social link's Profile, and on its closed row, while it has none: the footer leaves it out. */
export const SOCIAL_UNLINKED_NOTE = 'No profile address yet, so this icon doesn’t show in the footer. Add the address.';

/**
 * The unlinked buttons a page or header/footer node renders and reports as its own: a placed component's buttons
 * (each with the field that sets it, when the placement's content does), or the node itself when it is a button.
 */
export function unlinkedAt(state: ProjectState, owner: OwnerRef, nodeId: string): UnlinkedButton[] {
  if (owner.kind === 'component') return [];
  const tree = treeFor(state, owner);
  return tree ? unlinkedButtonsAt(state, tree, nodeId).filter((b) => b.nodeId === nodeId) : [];
}

/** The buttons of a page or header/footer node waiting only for their label (see unlabelledButtonsAt). */
export function unlabelledAt(state: ProjectState, owner: OwnerRef, nodeId: string): UnlabelledButton[] {
  if (owner.kind === 'component') return [];
  const tree = treeFor(state, owner);
  return tree ? unlabelledButtonsAt(state, tree, nodeId) : [];
}

/** The note for one label field of a placement, if its button waits for those words. */
export function unlabelledNote(found: UnlabelledButton[], prop: string, itemId?: string, field?: string): string | undefined {
  return found.some((b) => b.label.prop === prop && b.label.itemId === itemId && b.label.field === field) ? UNLABELLED_NOTE : undefined;
}

/** The finding for one link field of a placement: a property, or one item's field in a list property. */
export function unlinkedField(found: UnlinkedButton[], prop: string, itemId?: string, field?: string): UnlinkedButton | undefined {
  return found.find((b) => b.link?.prop === prop && b.link.itemId === itemId && b.link.field === field);
}

/**
 * The finding whose Hide may be offered at a field of one list item (`itemId`) or of the whole placement (none):
 * only when its label belongs to that same scope, so hiding never reaches another item's button.
 */
export function hideAt(b: UnlinkedButton | undefined, itemId?: string): UnlinkedButton | undefined {
  return b?.hide && b.hide.itemId === itemId ? b : undefined;
}

/** Hides a button by clearing the label that decides whether it shows. */
export function hideButtonOp(owner: OwnerRef, nodeId: string, label: PlacementField): EditOperation {
  if (label.itemId && label.field)
    return { type: 'instance.setProp', owner, nodeId, prop: label.prop, itemId: label.itemId, field: label.field, value: '' };
  // A label that is one field of an object property is cleared alone, keeping the object's other fields.
  return label.field
    ? { type: 'instance.setProp', owner, nodeId, prop: label.prop, field: label.field, value: '' }
    : { type: 'instance.setProp', owner, nodeId, prop: label.prop, value: '' };
}
