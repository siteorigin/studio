/** Make readable comparison pairs from the very frames that were verified.
 * Only the offline file gets the images. No second visit to a live page. */
import type { Box } from '../capture-area';
import type { ReviewView } from '../review-changes';
import { detail, type Frame } from './picture';

export async function reviewDetails(width: number, was: Frame, shown: Frame, areas: Box[], signal: AbortSignal): Promise<ReviewView> {
  const pictures: ReviewView['pictures'] = [];
  const padding = 36;
  const image = async (frame: Frame, area: Box) => {
    signal.throwIfAborted();
    if (area.y - padding >= frame.comparison.bounds.height) return;
    // On a phone keep the edges of the page in the shot. Small details
    // on a large screen need enough surrounding text to locate them.
    const margin = Math.max(0, Math.ceil(((width <= 480 ? width : 360) - area.width) / 2));
    const x = Math.max(0, Math.min(width - area.width - 2 * margin, area.x - margin));
    // Include a nearby edge instead of cutting off a sliver of the header
    // or footer. Keep the same origin on both sides of the comparison.
    const y = area.y <= padding + 96 ? 0 : area.y;
    const pageEnd = frame.comparison.bounds.height;
    const end = area.y + area.height;
    const bottom = pageEnd - end <= padding + 96 ? Math.max(pageEnd, end) : end;
    const box = { x, y, width: Math.min(width, area.width + 2 * margin), height: bottom - y };
    return (await detail(frame, box, padding)).image;
  };
  for (const area of areas) {
    pictures.push({ current: await image(was, area), proposed: await image(shown, area) });
  }
  return { width, pictures, heightChange: shown.details.pageHeight - was.details.pageHeight };
}
