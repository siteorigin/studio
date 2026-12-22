/** Facts used when editing collections and the site's shared header. */
import type { ProjectState } from '@shared/types';
import { MAX_BROWSE_KEYS } from '@shared/collection-browse';
import { POSTS_COLLECTION_ID } from '@shared/collections';

export const COLLECTION_LIST_FIELDS_SHORT =
  "never a separate collection or code; read an entry's rows with read_collection_entry (field, offset), then send every row you keep by its id with the cells to change";

export const COLLECTION_BROWSE_SHORT = `Collection indexes have built-in visitor browsing with Developer mode off, without custom code: once it has an index, open Index settings in Pages under Collections and use Visitor browsing (or ask in Edit). Search covers that collection's published entries (skipping entries marked Hide from site search): titles, excerpts, category names, ready-made record card facts only, and enabled choice-filter labels (not body text). Visitors can combine grouping, Choice, reference (Entries of a collection), Yes or no and Number range filters (not Text or Date), and sort by Title, Publication date, Text, Number or Date (up to ${MAX_BROWSE_KEYS} filters and ${MAX_BROWSE_KEYS} sorts). A custom index design needs a list of the page's entries. Connected lists and collection loops can also browse their selected entries (Let visitors browse this list, then What visitors can use in the Inspector). Give directions without arrows.`;

/** The project's blog, the ready-made "posts" collection, if it has one. */
export const blogOf = (state: ProjectState) =>
  Object.hasOwn(state.collections ?? {}, POSTS_COLLECTION_ID) ? state.collections[POSTS_COLLECTION_ID] : undefined;

/** The component the shared header places. */
export function headerDefinition(state: ProjectState) {
  const root = state.site.shell.header.nodes[state.site.shell.header.rootIds[0]];
  return root?.kind === 'instance' ? state.components[root.definitionId] : undefined;
}
