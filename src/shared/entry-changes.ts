/** How an entry's text changed, in a few words the author can hold the page against. */
import { textLength } from './entry-fields';
import type { RichText } from './types';

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const n = (x: number) => x.toLocaleString('en-US');

/**
 * The length before and after, and how much of the text the change reached: "257 to 54 words, 3 parts to 1", or
 * "120 to 118 words, 1 of 3 parts changed". Null when the text is as it was. A part is one paragraph, heading, list item,
 * quote or picture.
 */
export function textChange(before: unknown, after: unknown): string | null {
  const [a, b] = [before, after].map((v) => (Array.isArray(v) ? (v as RichText) : []));
  if (same(a, b)) return null;
  const count = (body: RichText) => {
    const { words, characters } = textLength(body);
    return words + characters;
  };
  const [was, now] = [count(a), count(b)];
  const unit = [a, b].some((body) => textLength(body).characters > 0) ? 'words and characters' : 'words';
  if (!a.length) return `${n(now)} ${unit} written`;
  if (!b.length) return `all ${n(was)} ${unit} removed`;
  const length = was === now ? `still ${n(now)} ${unit}` : `${n(was)} to ${n(now)} ${unit}`;
  if (a.length !== b.length) return `${length}, ${n(a.length)} ${a.length === 1 ? 'part' : 'parts'} to ${n(b.length)}`;
  const changed = a.filter((block, i) => !same(block, b[i])).length;
  return `${length}, ${n(changed)} of ${n(a.length)} ${a.length === 1 ? 'part' : 'parts'} changed`;
}
