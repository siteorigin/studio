/** Compare a specific open draft with its base. The same stable screenshot
 * comparison used by studio_look supplies the crops. Only the file writer
 * sees the image bytes, so the agent receives a short, verifiable receipt. */
import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { hasDarkPalette } from '@shared/color-scheme';
import { previewPage } from '@shared/inspect-target';
import { proposalSheet, type ReviewPage } from '../review-changes';
import { renderViews } from './preview';
import { reviewPath } from './studio-requests';
import type { CallContext, Proposal } from './work';

export const proposalReview = z.strictObject({
  proposal: z.string().min(1).describe('Open proposal ID from studio_edit.'),
  proposalVersion: z.number().int().positive().describe('The exact draft version to review.'),
  pages: z.array(z.string().trim().min(1).max(500)).min(1).max(3).describe('IDs or routes of existing pages to compare.'),
  widths: z
    .array(z.number().int().min(240).max(2560))
    .min(1)
    .max(3)
    .optional()
    .describe('Screen widths in CSS pixels. Defaults to 390 and 1280.'),
  path: reviewPath
});
export type ProposalReview = z.infer<typeof proposalReview>;

async function pictures(ctx: CallContext, p: Proposal, { page }: ReviewPage, widths: number[], scheme: 'light' | 'dark') {
  // With no crop the comparison covers the entire page, beyond the normal thumbnail.
  const { reviews, views } = await renderViews(ctx, p, page, {
    proposal: p.id,
    measure: false,
    compare: 'summary',
    review: true,
    widths,
    scheme
  });
  ctx.signal.throwIfAborted();
  for (const [i, width] of widths.entries()) {
    if (reviews[i]?.width === width) continue;
    const issue = z.object({ unavailable: z.string() });
    const reason = issue.safeParse(views[i]?.compared).data ?? issue.safeParse(views[i]?.picture).data;
    throw new Error(
      'Could not compare ' +
        page.route +
        ' at ' +
        width +
        ' px. ' +
        (reason?.unavailable ?? 'Check this width with studio_look before trying again.')
    );
  }
  return reviews;
}

export async function saveProposalReview(
  ctx: CallContext,
  p: Proposal,
  input: ProposalReview,
  active: () => boolean,
  checkNotes: () => Promise<void>
) {
  const widths = input.widths ?? [390, 1280];
  if (new Set(widths).size !== widths.length) throw new Error('Choose each screen width only once.');
  const seen = new Set<string>();
  const pages = input.pages.map((ref): ReviewPage => {
    const page = previewPage(p.state, ref);
    if (!page || !previewPage(p.base, page.id)) throw new Error('Choose pages that exist in the saved project and the proposal.');
    if (p.onlyPages && !p.onlyPages.includes(page.id)) throw new Error('Choose pages within this proposal’s page scope.');
    if (seen.has(page.id)) throw new Error('Two references point to the same page. Choose each page once.');
    seen.add(page.id);
    return { page, wording: p.reviewWords?.filter((w) => w.pageId === page.id) ?? [] };
  });
  const reference = randomBytes(5).toString('hex').toUpperCase();
  const report: { route: string; changed: number[]; identical: number[]; wording: number }[] = [];
  const scheme = hasDarkPalette(p.state.tokens) ? (ctx.studio.previewScheme() ?? 'light') : 'light';
  const current = () => {
    if (!active()) throw new Error('The proposal or project changed. Review the latest version before exporting.');
  };
  current();
  await checkNotes();
  current();
  const sheet = proposalSheet({
    site: p.state.site.name,
    reference,
    pages,
    widths,
    date: new Date().toISOString(),
    capture: async (item) => {
      current();
      const views = await pictures(ctx, p, item, widths, scheme);
      current();
      report.push({
        route: item.page.route,
        changed: views.filter((v) => v.pictures.length).map((v) => v.width),
        identical: views.filter((v) => !v.pictures.length).map((v) => v.width),
        wording: item.wording.length
      });
      return views;
    }
  });
  async function* checked() {
    yield* sheet;
    // A comment can be edited or withdrawn without changing the project revision.
    await checkNotes();
    current();
  }
  const result = await ctx.studio.files.saveProposalReview(input.path, checked(), active);
  if (result === 'taken') throw new Error('The file already exists. Choose another name.');
  if (result === 'closed') throw new Error('The project or proposal changed before the review was saved.');
  return { path: input.path, reference, pages: report, scheme };
}
