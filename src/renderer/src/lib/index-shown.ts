/** The collection whose index the canvas shows: open in Pages or Preview, or its index layout being edited. */
import { pageAddress, previewPlace } from './preview-place';
import { activeWorkspace } from './workspace';

export function indexShown(s: Parameters<typeof pageAddress>[0] & { postPreviewAt: string | null }): string | null {
  const state = s.snapshot?.state;
  if (!state || s.definitionMode) return null;
  const workspace = activeWorkspace(s);
  if (workspace && workspace !== 'preview') return null;
  // A page visited in Preview, from the canvas or an entry, comes before the layout open behind it.
  const at = workspace ? s.postPreviewAt : pageAddress(s);
  const place = at === null ? null : previewPlace(state, at);
  const id = place
    ? place.kind === 'index'
      ? place.collectionId
      : null
    : !workspace && s.templateMode?.archive
      ? s.templateMode.collectionId
      : null;
  return id && Object.hasOwn(state.collections, id) ? id : null;
}
