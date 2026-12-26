/** Filling a placed section's list from a collection: the collection it starts on, and what each item field reads. */
import { connectionProblem } from '@engine/collection-sources';
import { fieldFitProblem, rowFieldSchemas } from '@shared/collection-rows';
import { requiredGap, requiredKindFits } from '@shared/required';
import { isDraftEntry } from '@shared/collections';
import type { Collection, InstanceNode, ListConnection, ListProp, OwnerRef, ProjectState } from '@shared/types';

type Target = ListProp['fields'][string];

/** "Job title", "jobTitle" and "job-title" are one name. */
const named = (s: unknown) => (typeof s === 'string' ? s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '') : '');

/** A field an item needs comes from one every entry has. */
const fits = (source: Parameters<typeof fieldFitProblem>[0], target: Target) =>
  !fieldFitProblem(source, target) && !(target.required && (!requiredKindFits(source.type, target.type) || requiredGap(source, target)));

/** Each item field with the entry field it best takes, and how many took one of the same name. */
function fill(collection: Collection, schema: ListProp): { fields: Record<string, string>; byName: number } {
  const sources = Object.entries(rowFieldSchemas(collection));
  const fields: Record<string, string> = {};
  let byName = 0;
  for (const [name, target] of Object.entries(schema.fields)) {
    const taken = sources.filter(([, s]) => fits(s, target));
    // One of the same name first, by its key or as the author reads it ("role" from field.role, or from "Role").
    const called = [named(name), named(target.label)].filter(Boolean);
    const same =
      taken.find(([f]) => f === `field.${name}`) ??
      taken.find(([f]) => f === name) ??
      taken.find(([f, s]) => called.includes(named(f.replace(/^field\./, ''))) || called.includes(named(s.label)));
    // Then a title or picture for a name or a portrait: a record's card picture, which falls back to its own picture
    // field, else the featured image.
    const source =
      same?.[0] ??
      (target.type === 'image'
        ? (taken.find(([f]) => f === 'cardImage') ?? taken.find(([f]) => f === 'featuredImage'))?.[0]
        : target.type === 'link'
          ? taken.find(([f]) => f === 'entryLink')?.[0]
          : target.required || name === schema.titleField
            ? taken.find(([f]) => f === 'title')?.[0]
            : undefined) ??
      // A field an item needs takes any that fits, of its own kind first.
      (target.required ? (taken.find(([, s]) => s.type === target.type) ?? taken[0])?.[0] : undefined);
    if (!source) continue;
    fields[name] = source;
    if (same?.[0].startsWith('field.')) byName++;
  }
  return { fields, byName };
}

/**
 * A first connection for a list: the collection whose entries fit it best, so a list of people starts on the one with
 * their roles rather than the first by name. Best has the most fields of its own named as the item's, then the most
 * item fields filled, then entries visitors see. Null when no collection can fill every field an item needs.
 */
export function startConnection(
  state: ProjectState,
  owner: OwnerRef,
  node: InstanceNode,
  prop: string,
  schema: ListProp
): ListConnection | null {
  const able = Object.values(state.collections ?? {})
    .sort((a, b) => a.settings.name.localeCompare(b.settings.name))
    .flatMap((c) => {
      const { fields, byName } = fill(c, schema);
      const connection: ListConnection = { query: { collectionId: c.settings.id }, fields };
      return connectionProblem(state, owner, node, prop, connection)
        ? []
        : [{ connection, rank: [byName, Object.keys(fields).length, Object.values(c.entries).some((e) => !isDraftEntry(e)) ? 1 : 0] }];
    });
  // Stable, so collections that fit alike keep their order by name.
  able.sort((a, b) => b.rank[0] - a.rank[0] || b.rank[1] - a.rank[1] || b.rank[2] - a.rank[2]);
  return able[0]?.connection ?? null;
}

/**
 * What each item field reads when the list moves to another collection: what it read, where that collection has it too,
 * and else what fits there best. A field of the last collection's own would show nothing.
 */
export function fieldsForCollection(
  to: Collection,
  schema: ListProp,
  was: Record<string, string>,
  from?: Collection
): Record<string, string> {
  const sources = rowFieldSchemas(to);
  const kept = Object.entries(was).filter(
    ([name, f]) => Object.hasOwn(schema.fields, name) && Object.hasOwn(sources, f) && fits(sources[f], schema.fields[name])
  );
  // One left at nothing where the last collection could fill it was left so on purpose.
  const offered = from ? fill(from, schema).fields : {};
  const filled = Object.entries(fill(to, schema).fields).filter(
    ([name]) => schema.fields[name].required || Object.hasOwn(was, name) || !Object.hasOwn(offered, name)
  );
  return { ...Object.fromEntries(filled), ...Object.fromEntries(kept) };
}
