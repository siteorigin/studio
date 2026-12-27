const ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyz';

/** The IDs assigned by one synchronous application of edit operations.
 * A draft can refer to a previous step's generated IDs. Rechecking it on
 * the current project must use the very same ones. */
export type DraftIds = { record: string[] } | { replay: readonly string[] };
let active: { ids: DraftIds; at: number } | undefined;

/** Limit recording or replay to the synchronous engine call. In particular,
 * never carry a draft's IDs across asynchronous code checks or saves. */
export function withDraftIds<T>(ids: DraftIds, apply: () => T): T {
  const previous = active;
  active = { ids, at: 0 };
  try {
    const result = apply();
    if ('replay' in ids && active.at !== ids.replay.length) throw new Error('The edit would create a different set of items.');
    return result;
  } finally {
    active = previous;
  }
}

/** Short random identifier with a readable prefix, e.g. "n_k3j9x2ab". */
export function newId(prefix = 'n', length = 8): string {
  if (active && 'replay' in active.ids) {
    const id = active.ids.replay[active.at++];
    if (!id?.startsWith(prefix + '_') || id.length !== prefix.length + 1 + length)
      throw new Error('The edit would create different items.');
    return id;
  }
  const bytes = new Uint8Array(length);
  globalThis.crypto.getRandomValues(bytes);
  let out = '';
  for (const b of bytes) out += ALPHABET[b % ALPHABET.length];
  const id = `${prefix}_${out}`;
  if (active && 'record' in active.ids) active.ids.record.push(id);
  return id;
}

export function stableHash(text: string): string {
  // FNV-1a 32-bit, used only for deterministic short keys (not security).
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}
