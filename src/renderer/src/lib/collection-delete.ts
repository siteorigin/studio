/**
 * What deleting a collection takes with it, worked out before the author is asked: its entries, the pages the website
 * loses and the sections that show it, or why it can't go while something else needs it.
 */
import type { ProjectState } from '@shared/types';
import { hasArchivePages, hasDetailPages, isSyncedCollection } from '@shared/collections';
import { entriesCount, entriesInSentence } from '@shared/content';
import { entryQuery, feedCollection, listedEntries, listsEntries, publishedEntries } from '@shared/entry-feed';
import { collectionSourceProblems } from '@engine/collection-sources';
import { allTrees, displayName } from '@engine/tree';
import { applyOperations } from '@pipeline/apply';
import type { ConfirmDetail } from '../store/confirm';

const own = <T>(rec: Record<string, T> | undefined, key: string): T | undefined => (rec && Object.hasOwn(rec, key) ? rec[key] : undefined);

/** “A”, “A and B”, “A, B and 3 more”. */
const someOf = (names: string[]) =>
  names.length <= 3
    ? new Intl.ListFormat('en', { type: 'conjunction' }).format(names)
    : `${names.slice(0, 2).join(', ')} and ${names.length - 2} more`;

export type CollectionDeletion = { ok: false; reason: string } | { ok: true; body: string; details: ConfirmDetail[] };

/** What the question about deleting collection `id` says, or why it is refused; null when the project has no such collection. */
export function collectionDeletion(state: ProjectState, id: string): CollectionDeletion | null {
  const c = own(state.collections, id);
  if (!c) return null;
  const name = c.settings.name;
  if (isSyncedCollection(c.settings))
    return { ok: false, reason: `${name} is synced from an external source. Choose Detach to local collection first.` };
  const { [id]: _gone, ...collections } = state.collections;
  void _gone;
  const without: ProjectState = { ...state, collections };

  // Lists connected to it, lists designed over its entries and form choices read from it: the engine refuses to leave
  // them reading nothing, so they are named here in the author's words.
  const before = new Set(collectionSourceProblems(state).map((p) => p.key));
  const readers = [
    ...new Set(
      collectionSourceProblems(without)
        .filter((p) => !before.has(p.key))
        .map((p) => `“${displayName(state, p.node)}” in ${p.label}`)
    )
  ];
  if (readers.length)
    return {
      ok: false,
      reason: `${someOf(readers)} ${readers.length === 1 ? 'reads' : 'read'} ${name}. Point ${readers.length === 1 ? 'it' : 'them'} at something else, or delete ${readers.length === 1 ? 'it' : 'them'}, before deleting the collection.`
    };
  try {
    applyOperations(state, [{ type: 'collection.remove', collectionId: id }]);
  } catch (e) {
    return { ok: false, reason: (e as Error).message.replace(/^Operation \d+ \([\w.]+\): /, '') };
  }

  // Ready-made sections that show its entries stay, and show nothing, or the collection they turn to without it.
  const empty = new Set<string>();
  const turned = new Map<string, Set<string>>();
  for (const { owner, tree, label } of allTrees(state)) {
    if ((owner.kind === 'template' || owner.kind === 'archive') && owner.id === id) continue;
    const place = owner.kind === 'template' ? { entry: { collectionId: owner.id, entryId: '' } } : {};
    for (const n of Object.values(tree.nodes ?? {})) {
      const def = n?.kind === 'instance' ? own(state.components, n.definitionId) : undefined;
      if (n?.kind !== 'instance' || !def || !listsEntries(def)) continue;
      const query = entryQuery(def.properties, n.props ?? {});
      if (feedCollection(state, query, place)?.settings.id !== id) continue;
      const where = `“${displayName(state, n)}” in ${label}`;
      // What it would list then: a section that keeps to one entry, or to a term the other lacks, turns to nothing.
      const { collection, entries } = listedEntries(without, query, place);
      const next = collection?.settings.name;
      if (next === undefined || !entries.length) empty.add(where);
      else turned.set(next, (turned.get(next) ?? new Set()).add(where));
    }
  }

  const entries = Object.keys(c.entries).length;
  const live = hasDetailPages(c.settings) ? publishedEntries(state, c).length : 0;
  const index = hasArchivePages(c.settings) && c.settings.route ? `its index at ${c.settings.route}` : '';
  const pages = [index, live ? `the ${live === 1 ? 'page' : 'pages'} of ${entriesCount(c, live)}` : ''].filter(Boolean);
  const details: ConfirmDetail[] = [];
  if (pages.length) details.push({ kind: 'lose', text: `The website loses ${someOf(pages)} the next time you publish.` });
  if (empty.size) details.push({ kind: 'lose', text: `${someOf([...empty])} will have nothing to show.` });
  for (const [next, where] of turned) details.push({ kind: 'note', text: `${someOf([...where])} will show ${next} instead.` });
  details.push({ kind: 'keep', text: 'Its pictures stay in Assets.' }, { kind: 'undo', text: 'You can undo it.' });
  return {
    ok: true,
    body: entries
      ? `${entries === 1 ? 'Its one entry' : `All ${entriesCount(c, entries)}`}, with everything written in ${entries === 1 ? 'it' : 'them'}, and the collection’s fields, groupings and layouts are removed from the project.`
      : `It has no ${entriesInSentence(c)}. Its fields, groupings and layouts are removed from the project.`,
    details
  };
}
