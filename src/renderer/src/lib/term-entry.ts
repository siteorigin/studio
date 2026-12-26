/** A term that has the name of an entry elsewhere: filing under a contributor's name is no link to their profile. */
import { termNameKey } from '@shared/collections';
import { inSentence, termNoun } from '@shared/content';
import type { Collection, EntryDoc } from '@shared/types';

/**
 * What one term of a grouping is called in a sentence: "category" and "tag", or the grouping's own name made singular
 * ("Course types" → "course type"), else "category" or "tag" by what it is.
 */
export function termSingular(taxonomy: { id: string; label: string }): string {
  const own = inSentence(taxonomy.label.trim());
  if (!own || /^(categories|tags)$/i.test(own)) return termNoun(taxonomy.id);
  if (/[^aeiou]ies$/i.test(own)) return `${own.slice(0, -3)}y`;
  if (/[^s]s$/i.test(own) && !/(ss|us|is)$/i.test(own)) return own.slice(0, -1);
  return termNoun(taxonomy.id);
}

/** Each chosen term that has the name of an entry of another collection, a contributor's profile say. */
export function termAlsoEntry(
  collections: Record<string, Collection> | undefined,
  collection: Collection,
  entry: Pick<EntryDoc, 'terms'>
): Array<{ title: string; collection: string; noun: string }> {
  const out: ReturnType<typeof termAlsoEntry> = [];
  const key = (v: unknown) => (typeof v === 'string' ? termNameKey(v) : '');
  for (const [taxonomyId, ids] of Object.entries(entry.terms ?? {})) {
    const taxonomy = Object.hasOwn(collection.settings.taxonomies ?? {}, taxonomyId)
      ? collection.settings.taxonomies![taxonomyId]
      : undefined;
    for (const id of Array.isArray(ids) ? ids : []) {
      const label = taxonomy && Object.hasOwn(taxonomy.terms, id) ? taxonomy.terms[id].label : undefined;
      if (!key(label)) continue;
      for (const c of Object.values(collections ?? {})) {
        if (c.settings.id === collection.settings.id) continue;
        const found = Object.values(c.entries).find((e) => key(e.title) === key(label));
        if (!found) continue;
        out.push({ title: found.title, collection: c.settings.name, noun: termSingular({ id: taxonomyId, label: taxonomy!.label }) });
        break;
      }
    }
  }
  return out;
}
