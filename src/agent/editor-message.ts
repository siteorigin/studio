import type { CanonicalItem } from './types';

/** A substantial pasted question can dominate the next request in the same chat. */
export const LONG_QUESTION_CHARS = 16_384;

/** Give a small local model a nearby copy of a row named in a follow-up.
 * Only search a passage already in the replay. Match whole words at the
 * start of a line and leave ambiguous names to the full conversation. */
export function matchingRow(passage: string, question: string): string | undefined {
  if (passage.length < LONG_QUESTION_CHARS || question.length > 512) return;
  const words = (s: string) => s.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
  const query = ' ' + words(question).join(' ') + ' ';
  let match: string | undefined;
  for (const [line] of passage.matchAll(/[^\r\n]+/gu)) {
    const start = words(line.slice(0, 128));
    if (!start[0] || !start[1]) continue;
    const name = start.slice(0, start[0].length + start[1].length >= 12 ? 2 : 3).join(' ');
    if (name.length < 12 || !query.includes(' ' + name + ' ')) continue;
    if (match || line.length > 320 || line.includes('<')) return;
    match = line;
  }
  return match;
}

/** Compact prompts leave the request last. Share the delimiters with the router dataset so it can
 * recover the context verbatim, even if the author's own text contains a delimiter. */
function boundaries(text: string, requestLast: boolean): [string, string] {
  const start = '<editor_context>\n';
  const end = '\n</editor_context>';
  return requestLast ? [start, `${end}\n\nRequest:\n${text}`] : [`${text}\n\n${start}`, end];
}

export function editorRequest(text: string, json: string, requestLast: boolean): string {
  const [prefix, suffix] = boundaries(text, requestLast);
  return prefix + json.replace(/<(?=\/editor_context\b)/gi, '\\u003c') + suffix;
}

/** Only a hint for the native prefix cache. The author's text can contain
 * the delimiters too. Never interpret the hint as the supplied context. */
export function trailingEditorContext(content: string): string | undefined {
  const [start, end] = boundaries('', false);
  if (!content.endsWith(end)) return;
  const index = content.lastIndexOf(start);
  if (index >= LONG_QUESTION_CHARS) return content.slice(index);
}

/** Null for a plain request. Undefined if the recording doesn't contain a readable match. */
export function recordedEditorContext(items: readonly CanonicalItem[], text: string): unknown {
  if (!text.trim()) return undefined;
  const forms = [boundaries(text, false), boundaries(text, true)];
  for (let i = items.length - 1; i >= 0; i--) {
    const item = items[i];
    if (item.kind !== 'user') continue;
    if (item.text === text) return null;
    for (const [prefix, suffix] of forms) {
      if (!item.text.startsWith(prefix) || !item.text.endsWith(suffix)) continue;
      try {
        return JSON.parse(item.text.slice(prefix.length, -suffix.length));
      } catch {
        return undefined;
      }
    }
  }
  return undefined;
}
