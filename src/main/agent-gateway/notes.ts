/** Notes live outside the editable documents. A client can change
 * feedback without advancing the project revision. */
import { createHash } from 'node:crypto';
import { z } from 'zod';
import { MAX_NOTES, type LiveNote, type LiveNotes, type LiveNoteResult } from '@shared/live/notes';
import { MAX_RESULT_CHARS } from '@agent/result';

export const notesVersionSchema = z
  .string()
  .regex(/^[a-f0-9]{64}$/)
  .describe('Use the notesVersion from list_notes. Notes can change independently of the project.');
export const listNotesArgs = z.strictObject({
  status: z.enum(['all', 'open', 'resolved']).optional(),
  pageId: z.string().min(1).optional(),
  offset: z.number().int().min(0).max(MAX_NOTES).optional(),
  limit: z.number().int().min(1).max(MAX_NOTES).optional(),
  notesVersion: notesVersionSchema.optional()
});

export function notesVersion(notes: readonly LiveNote[]) {
  return createHash('sha256').update(JSON.stringify(notes)).digest('hex');
}

/** The inbox version keeps pagination and the initial choice consistent.
 * A prepared change depends on the selected comments alone. Store their
 * fingerprints so an edit made in place cannot change the reviewed copy. */
export type ReviewedNotes = ReadonlyMap<string, string>;

export function includeNotes(previous: ReviewedNotes, notes: readonly LiveNote[], items: readonly { noteId?: string }[]): ReviewedNotes {
  const selected = new Set(items.map((item) => item.noteId));
  const result = new Map(previous);
  for (const note of notes) if (selected.has(note.id)) result.set(note.id, notesVersion([note]));
  return result;
}

export function notesMatch(reviewed: ReviewedNotes, notes: readonly LiveNote[] | null) {
  if (!reviewed.size) return true;
  if (!notes) return false;
  const seen = new Set<string>();
  for (const n of notes) {
    const expected = reviewed.get(n.id);
    if (expected === undefined) continue;
    if (notesVersion([n]) !== expected) return false;
    if (seen.has(n.id)) return false;
    seen.add(n.id);
  }
  return seen.size === reviewed.size;
}

export const notesChanged = 'The notes changed. Read list_notes again and review the current feedback.';

export function notePage(
  all: LiveNotes | null,
  { status = 'all', pageId, offset = 0, limit = 40, notesVersion: expected }: z.infer<typeof listNotesArgs>,
  revision: number
) {
  if (!all) return { ok: false, message: 'Cannot read the notes for the open project.' };
  const version = notesVersion(all.notes);
  if (expected !== undefined && expected !== version) return { ok: false, message: notesChanged };
  const matches = all.notes.filter((n) => (status === 'all' || n.resolved === (status === 'resolved')) && (!pageId || n.pageId === pageId));
  const notes: LiveNote[] = [];
  let room = MAX_RESULT_CHARS - 1200;
  for (const n of matches.slice(offset, offset + limit)) {
    room -= JSON.stringify(n).length + 1;
    if (room < 0) {
      if (!notes.length) return { ok: false, message: 'This note is too large for a single reply. Open it in Studio.' };
      break;
    }
    notes.push(n);
  }
  const end = offset + notes.length;
  return {
    guestNotes: all.guestNotes,
    revision,
    notesVersion: version,
    total: matches.length,
    offset,
    nextOffset: end < matches.length ? end : null,
    notes
  };
}

/** The editor wants the full conversation after a change. Return just the
 * affected note to the agent. An addition is the first note in this reply. */
export function noteReceipt(reply: LiveNoteResult, id?: string) {
  if (!reply.ok) return reply;
  if (!reply.notes) return { ok: true };
  const { notes } = reply.notes;
  const note = id === undefined ? notes[0] : notes.find((n) => n.id === id);
  return { note, notesVersion: notesVersion(notes) };
}
