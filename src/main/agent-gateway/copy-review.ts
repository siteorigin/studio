/** Review one numbered batch without paying for another generation or sending the accepted words back. */
import { z } from 'zod';
import { singleLine } from '@agent/copy-draft';
import { maxCopyItems, type prepareCopy } from './copy-drafts';
import type { Proposal } from './work';

const schema = z
  .object({
    items: z
      .array(
        z
          .object({
            item: z
              .number()
              .int()
              .min(1)
              .max(maxCopyItems)
              .describe('A number in the latest review.drafts or a skipped item marked canRevise.'),
            text: z.string().trim().min(1).max(320).nullable().describe('Replacement text, or null to leave the original field untouched.')
          })
          .strict()
      )
      .min(1)
      .max(maxCopyItems)
  })
  .strict();

export const reviseDrafts = {
  id: 'revise_copy_drafts',
  title: 'Correct or omit individual copy drafts',
  summary:
    'Use the latest draft_site_copy item numbers to correct suggestions or leave them out of the preview. No model call. Send this change alone on the current proposal and proposalVersion.',
  detail:
    'Send only the exceptions. You can supply text for a skipped item marked canRevise. For verbatim requests use an exact sentence from that item in inspect_copy_batch. Others keep their proposed wording. The numbers last until you extend the proposal with another operation. Use studio_finish with the updated version to apply or discard.',
  kind: 'revision',
  effect: 'edit',
  area: 'content',
  keywords: ['review', 'batch', 'copy', 'remove', 'reject', 'skip', 'revise', 'omit', 'suggestions', 'suggested', 'excerpt'],
  related: ['draft_site_copy', 'set_text'],
  schema
} as const;

type Prepared = Exclude<Awaited<ReturnType<typeof prepareCopy>>, string>;
type Change = Prepared['changes'][number];
interface Batch {
  before: Proposal;
  changes: Map<number, Change>;
  gaps: Map<number, Change>;
  sentences: Map<number, string[]>;
  limit: number;
  nextOffset?: number;
}

/** Rebuild from immediately before this batch. Reverting with a second edit could leave a new
 * local override where a field originally inherited its value. Earlier unrelated changes stay intact. */
export class CopyReviews {
  private batches = new WeakMap<Proposal, Batch>();

  private track(p: Proposal, batch: Batch) {
    this.batches.set(p, batch);
    p.copySources = [...batch.before.copySources, ...[...batch.changes.values()].flatMap((c) => c.document ?? [])];
  }

  remember(p: Proposal, prepared: Prepared) {
    const { review, limit } = prepared;
    const changes = new Map(review.drafts.map(({ item }, i) => [item, prepared.changes[i]]));
    this.track(p, {
      before: p.extend(),
      changes,
      gaps: prepared.gaps,
      sentences: prepared.sentences,
      limit,
      nextOffset: review.nextOffset
    });
  }

  revise(current: Proposal, input: z.infer<typeof schema>) {
    const batch = this.batches.get(current);
    if (!batch)
      return 'Use the proposal version from draft_site_copy or its latest correction. For other changes, name the field directly.';
    const changes = new Map(batch.changes);
    const gaps = new Map(batch.gaps);
    const removed: number[] = [];
    const corrected: { item: number; text: string }[] = [];
    const seen = new Set<number>();
    for (const { item, text } of input.items) {
      if (seen.has(item)) return 'Give each draft number only once.';
      seen.add(item);
      const change = changes.get(item) ?? (text === null ? undefined : gaps.get(item));
      if (!change) {
        const options = [...batch.changes.keys(), ...(text === null ? [] : batch.gaps.keys())];
        return 'No draft for item ' + item + '. Choose one of ' + options.join(', ') + '.';
      }
      if (text === null) {
        changes.delete(item);
        removed.push(item);
        continue;
      }
      if (text.length > batch.limit || !singleLine(text))
        return 'Give item ' + item + ' one line of plain text within the original limit of ' + batch.limit + ' characters.';
      if (change.document?.verbatim && !batch.sentences.get(item)?.includes(text))
        return (
          'Choose an exact sentence for item ' + item + ' from its own source. Use inspect_copy_batch with sources to see the choices.'
        );
      const field = change.operation === 'set_text' ? 'text' : Object.hasOwn(change.input, 'excerpt') ? 'excerpt' : 'description';
      gaps.delete(item);
      changes.set(item, { ...change, input: { ...change.input, [field]: text } });
      corrected.push({ item, text });
    }
    if (!changes.size && !batch.before.operations.length) return 'This would remove the entire proposal. Use studio_finish to discard it.';
    const p = batch.before.extend();
    p.version = current.version + 1;
    p.onlyPages = current.onlyPages;
    p.label = current.label;
    const ordered = new Map([...changes].sort(([a], [b]) => a - b));
    if (ordered.size) this.track(p, { ...batch, changes: ordered, gaps });
    const review = { requests: 0, corrected, removed, remaining: [...ordered.keys()], nextOffset: batch.nextOffset };
    return { p, changes: [...ordered.values()], review };
  }
}
