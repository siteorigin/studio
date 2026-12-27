/** A crop in page CSS pixels, shared by the hidden Chromium window and the returned picture. */
import { z } from 'zod';
import type { InspectionDesc } from '@shared/inspection';

const coordinate = z.number().finite().min(-1e7).max(1e7);
export const box = z.object({ x: coordinate, y: coordinate, width: coordinate.positive(), height: coordinate.positive() });
const id = z.string().max(2048);
export const descriptor = z.object({ ctx: id, node: id, items: id, part: id.optional(), partItem: id.optional() });
const block = z.discriminatedUnion('kind', [
  z.object({
    kind: z.enum(['section', 'group', 'media', 'control', 'heading', 'text']),
    box,
    desc: descriptor.optional()
  }),
  z.object({ kind: z.literal('marker'), box, desc: descriptor.extend({ bind: id }) })
]);
const geometrySchema = z.object({
  matches: z.array(box).max(4000),
  blocks: z.array(block).max(4000),
  truncated: z.boolean().optional(),
  shadowContent: z.boolean().optional()
});
export type Box = z.infer<typeof box>;
export type Block = z.infer<typeof block>;

export function union(boxes: Box[], padding: number): Box {
  const x = Math.min(...boxes.map((b) => b.x)) - padding;
  const y = Math.min(...boxes.map((b) => b.y)) - padding;
  const width = Math.max(...boxes.map((b) => b.x + b.width)) + padding - x;
  const height = Math.max(...boxes.map((b) => b.y + b.height)) + padding - y;
  return { x, y, width, height };
}

/** Round outwards, so a fractional edge never drops a row of pixels. */
export function crop(box: Box, width: number, height: number) {
  const x = Math.max(0, Math.floor(box.x));
  const y = Math.max(0, Math.floor(box.y));
  const right = Math.min(width, Math.ceil(box.x + box.width));
  const bottom = Math.min(height, Math.ceil(box.y + box.height));
  return { x, y, width: right - x, height: bottom - y };
}

/** One element, or all the marked parts and text of one list item. */
export type ListTarget = { list: string } & ({ members: (InspectionDesc & { bind?: string })[] } | (InspectionDesc & { bind: string }));
export type CaptureTarget = InspectionDesc | ListTarget;

export interface ControlPreview {
  name: string;
  state: 'hover' | 'focus-visible';
  occurrence?: number;
}

export type DisclosurePreview = string | { name: string; occurrence: number };

/** A validated placement on a particular page. The same question can move or be renamed. */
export type ItemDisclosure = { item: InspectionDesc & { partItem: string } };

export interface CaptureRequest {
  view: 'page' | 'annotated' | 'wireframe';
  target?: CaptureTarget;
  openDisclosure?: DisclosurePreview | ItemDisclosure;
  control?: ControlPreview;
  padding?: number;
  area?: Box | 'control' | 'disclosure';
  from?: number;
  height?: number | 'full';
  /** Keep named crops, rectangle reads and comparisons on the same pixel grid when possible. */
  preferPageRaster?: boolean;
  /** A shorter side still uses the sampling method its taller counterpart needs. */
  comparedHeight?: number;
  /** Frame both sides of a separate capture at the same point when the resting panel is closed. */
  restAnchor?: Box;
  /** For a control style comparison on the same revision, also capture the unstyled control. */
  withRest?: boolean;
}

/** Maximum native area to decode per strip, or show in one close-up. */
export const MAX_DIFF_PIXELS = 6_000_000;
/** The tallest picture Chromium takes. A smaller area of a taller page still fits. */
export const MAX_SHOT_HEIGHT = 16384;

export function hasCaptureRegion(r: Pick<CaptureRequest, 'area' | 'height' | 'from'> & { target?: unknown }) {
  return !!(r.target || r.area || r.from !== undefined || r.height !== undefined);
}

/** Keep a styled link and its expanded container independently addressable. */
export function captureAnchor(request: Pick<CaptureRequest, 'area'> | undefined, frame: { control?: { area: Box }; disclosure?: Box }) {
  if (request?.area === 'disclosure') return frame.disclosure;
  if (request?.area === 'control') return frame.control?.area;
  return frame.control?.area ?? frame.disclosure;
}

/** Include a focus ring outside the border unless the caller asks for an exact crop. */
export function controlCrop(control: Box, padding = 12) {
  return union([control], padding);
}

/** Render the same raster before cropping whether the caller gave a
 * target, a band or a previous changedArea. Chromium can sample a scaled
 * photo differently when clipping at its fractional edge. Larger pages
 * still support direct crops and whole-page comparisons stay whole. */
export function needsPageRaster(r: Partial<CaptureRequest>, width: number, height: number) {
  if (!r.preferPageRaster || r.view === 'wireframe') return false;
  const tallest = Math.max(height, r.comparedHeight ?? 0);
  return !hasCaptureRegion(r) || (tallest <= MAX_SHOT_HEIGHT && width * tallest <= MAX_DIFF_PIXELS);
}

export function captureArea(
  r: Partial<Pick<CaptureRequest, 'area' | 'view' | 'from' | 'height' | 'padding'>> & { target?: unknown },
  width: number,
  height: number,
  raw: unknown,
  anchor?: Box
) {
  const measured = r.target || (r.view && r.view !== 'page') ? geometrySchema.safeParse(raw) : undefined;
  if (measured && !measured.success) return 'The preview could not identify its elements. Try a page screenshot or area instead.';
  const geometry = measured?.data;
  const matches = geometry?.matches ?? [];
  if (r.target && !matches.length) return 'The target has no visible box at this width. Check inspect_layout or try another width.';
  // Include the requested control or answer even near the bottom of a long page.
  const band = r.height === 'full' ? height : (r.height ?? 1800);
  const center = anchor && r.height === undefined ? Math.round(anchor.y + (anchor.height - band) / 2) : 0;
  let wanted: Box;
  if (r.target) wanted = union(matches, r.padding ?? 0);
  else if (typeof r.area === 'string') {
    if (!anchor) return `The ${r.area} has no visible box at this width. Check inspect_outline.`;
    wanted = controlCrop(anchor, r.padding);
  } else wanted = r.area ?? { x: 0, y: r.from ?? Math.max(0, Math.min(height - band, center)), width, height: band };
  const bounds = crop(wanted, width, height);
  if (bounds.width <= 0 || bounds.height <= 0) return `The requested crop falls outside the ${width} × ${height} px page.`;
  const clipped = wanted.x < 0 || wanted.y < 0 || wanted.x + wanted.width > width || wanted.y + wanted.height > height;
  return { bounds, geometry, clipped };
}
