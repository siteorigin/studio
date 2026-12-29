/** Crop and compare in page CSS pixels. Resize only the result that goes to the client. */
import { isDeepStrictEqual } from 'node:util';
import sharp from 'sharp';
import type { z } from 'zod';
import type { ProjectState } from '@shared/types';
import type { ReviewShot } from '../review-shot';
import type { SURFACE } from './surface';
import { captureAnchor, captureArea, crop, hasCaptureRegion, MAX_DIFF_PIXELS, union, type Box } from '../capture-area';
import { draw, type Legend } from './drawing';

export type Look = z.infer<typeof SURFACE.studio_look.schema>;
const MAX_SIDE = 1568;

function imageSize({ width, height }: Box) {
  const scale = Math.min(1, MAX_SIDE / Math.max(width, height));
  return { imageWidth: Math.max(1, Math.round(width * scale)), imageHeight: Math.max(1, Math.round(height * scale)) };
}

async function encode(canvas: ReturnType<typeof sharp>, width: number, height: number, wire: boolean, drawing?: ReturnType<typeof draw>) {
  canvas.resize(width, height, { fit: 'fill' });
  if (drawing?.numbers.length) canvas.composite([{ input: drawing.overlay }]);
  const data = await (wire ? canvas.png() : canvas.jpeg({ quality: 82 })).toBuffer();
  const mediaType = wire ? ('image/png' as const) : ('image/jpeg' as const);
  return { mediaType, data: data.toString('base64'), width, height, bytes: data.length };
}

export async function pagePicture(
  shot: ReviewShot,
  width: number,
  a: Look,
  state: ProjectState,
  pageId: string,
  legend: Legend,
  anchor?: Box
) {
  if (!shot.ok) return { unavailable: shot.detail } as const;
  const view = a.view ?? 'page';
  const frame = captureArea(a, width, shot.height, shot.geometry, anchor ?? captureAnchor(a, shot));
  if (typeof frame === 'string') return { unavailable: frame } as const;
  const { bounds, clipped, geometry } = frame;
  const { x, y, width: w, height: h } = bounds;
  const { imageWidth, imageHeight } = imageSize(bounds);
  const drawing =
    geometry && view !== 'page'
      ? draw(state, pageId, geometry.blocks, bounds, imageWidth, imageHeight, legend, a.labels !== false, a.target)
      : undefined;
  // An uncropped comparison checks the entire page, including content below the picture. A requested region
  // compares the original pixels inside it and its position. Numbers are a reading aid and never count as edits.
  const region = hasCaptureRegion(a);
  const wire = view === 'wireframe';
  const extract = () => (shot.clip ? sharp(shot.png) : sharp(shot.png).extract({ left: x, top: y, width: w, height: h }));
  const comparison = wire
    ? await sharp(drawing!.wireframe()).png().toBuffer()
    : a.compare && region && !shot.clip
      ? await extract().png().toBuffer()
      : shot.png;
  const comparedBounds = region || wire ? bounds : { ...bounds, y: 0, height: shot.height };
  const image =
    typeof a.compare === 'string'
      ? undefined
      : await encode(wire || (a.compare && region) ? sharp(comparison) : extract(), imageWidth, imageHeight, wire, drawing);
  return {
    image,
    comparison: {
      png: comparison,
      bounds: comparedBounds,
      wire,
      // Only a whole-page comparison with rest can describe changes outside
      // the styled box. A crop could miss a shadow or a photo elsewhere.
      control: a.baseline === 'rest' && !region && !wire ? shot.control?.area : undefined
    },
    details: {
      pageHeight: shot.height,
      from: y,
      to: y + h,
      bounds,
      ...(a.compare === 'changes' ? { comparedBounds } : {}),
      ...(shot.control ? { control: shot.control } : {}),
      ...(shot.disclosure ? { disclosure: shot.disclosure } : {}),
      imageWidth,
      imageHeight,
      ...(clipped && (a.target || a.area) ? { clipped: true } : {}),
      ...(a.target ? { matches: geometry!.matches.length } : {}),
      ...(drawing
        ? {
            numbers: drawing.numbers,
            ...(drawing.omitted ? { omittedLabels: drawing.omitted } : {}),
            ...(geometry?.truncated ? { truncated: true } : {}),
            ...(geometry?.shadowContent ? { shadowContent: true } : {})
          }
        : {}),
      ...(a.compare ? { compares: wire ? 'visible layout' : region ? 'region and position' : 'whole page' } : {})
    }
  };
}

type Comparison = { png: Buffer; bounds: Box; wire: boolean; control?: Box };
type Picture = Awaited<ReturnType<typeof pagePicture>>;
export type Frame = Extract<Picture, { comparison: Comparison }>;

/** Work from the verified pixels, including anything below the first screen.
 * Preserve context on each side without expanding a caller's explicit crop. */
export async function detail(frame: Frame, changed: Box, padding = 24) {
  const { png, bounds: source } = frame.comparison;
  const area = union([changed], padding);
  const local = crop({ ...area, x: area.x - source.x, y: area.y - source.y }, source.width, source.height);
  const bounds = { ...local, x: local.x + source.x, y: local.y + source.y };
  const size = imageSize(bounds);
  const canvas = sharp(png).extract({ left: local.x, top: local.y, width: local.width, height: local.height });
  return {
    comparison: frame.comparison,
    image: await encode(canvas, size.imageWidth, size.imageHeight, false),
    details: { ...frame.details, ...size, bounds, from: bounds.y, to: bounds.y + bounds.height }
  };
}

/** A fresh Chromium page can occasionally rasterise the same scaled photograph a few shades differently.
 * Check each snapshot independently. Require three identical frames out of at most five, accepting at
 * most two paint variants of the same layout. Never select a picture based on the size of the edit. */
async function confirm(first: Frame, repeat: () => Promise<Picture>) {
  const variants = [{ frame: first, count: 1 }];
  for (let attempt = 0; attempt < 4; attempt++) {
    const next = await repeat();
    if (!next.comparison || !isDeepStrictEqual(first.details, next.details)) return;
    const match = variants.find(({ frame }) => frame.comparison.png.equals(next.comparison.png));
    if (match) {
      if (++match.count === 3) return match.frame;
    } else {
      if (variants.length === 2) return;
      variants.push({ frame: next, count: 1 });
    }
  }
}

type Repeat = 'verified' | { proposed: () => Promise<Picture>; saved: () => Promise<Picture> };

async function verifiedDifference(shown: Frame, was: Frame, repeat: Repeat, areas?: Box[]) {
  // A control pair from the same document already repeated both captures.
  if (repeat === 'verified') return { shown, was, difference: await pixelDifference(was.comparison, shown.comparison, areas) };
  let verify = false;
  const difference = await pixelDifference(was.comparison, shown.comparison, areas, () => (verify = true));
  if (!verify) return { shown, was, difference };
  const after = await confirm(shown, repeat.proposed);
  const before = after && (await confirm(was, repeat.saved));
  if (!before || !after) return { unavailable: 'The page did not produce stable pictures for comparison.' };
  return { shown: after, was: before, difference: await pixelDifference(before.comparison, after.comparison, areas) };
}

export async function comparePictures(shown: Frame, was: Frame, repeat: Repeat, mode: Look['compare'], areas?: Box[]) {
  if (shown.comparison.wire && (shown.details.truncated || was.details.truncated))
    return { unavailable: 'A wireframe is incomplete. Compare the page pictures instead.' };
  const result = await verifiedDifference(shown, was, repeat, areas);
  if (mode !== 'changes' || !result.difference) return result;
  const { changedArea } = result.difference;
  if (!changedArea || changedArea.width * changedArea.height > MAX_DIFF_PIXELS)
    return { unavailable: 'The difference is too large for a close-up. Compare a smaller area or target.' };
  return { ...result, shown: await detail(result.shown, changedArea), was: await detail(result.was, changedArea) };
}

function closeShades(a: number, b: number) {
  for (let offset = 0; offset < 32; offset += 8) {
    if (Math.abs(((a >>> offset) & 255) - ((b >>> offset) & 255)) > 8) return false;
  }
  return true;
}

/** The smallest rectangle around changed pixels can be passed straight back as area. Count added or
 * removed rows in a page whose height changed. Plain and annotated views always compare the original pixels. */
async function pixelDifference(before: Comparison, after: Comparison, areas?: Box[], confirmFaint?: () => void) {
  // If faint pixels triggered another comparison, only keep the verified areas.
  if (areas) areas.length = 0;
  const a = before.bounds;
  const b = after.bounds;
  if (a.x !== b.x || a.y !== b.y || a.width !== b.width) return { changed: true, movedOrResized: true, changedArea: union([a, b], 0) };
  if (a.height === b.height && before.png.equals(after.png)) return null;
  // Wireframes compare at their drawing scale, not in CSS pixels.
  if (before.wire) return { changed: true };
  const w = a.width;
  const h = Math.min(a.height, b.height);
  const bottom = Math.max(a.height, b.height);
  let changedPixels = w * (bottom - h);
  // The measured box is in whole page pixels, clipped to the styled page.
  // Its last rows may have been added. Removed rows are outside that box.
  const control = after.control;
  let inside = control ? control.width * Math.min(control.height, Math.max(0, control.y + control.height - h)) : 0;
  let faint = 0;
  // A large, intentional change in one photo can outnumber a paint
  // variation in another. Check for faint clusters independently in
  // 32px tiles. No pixels are discounted from the final comparison.
  const across = Math.ceil(w / 32);
  const tiles = confirmFaint ? new Uint16Array(2 * across * Math.ceil(h / 32)) : undefined;
  let left = changedPixels ? 0 : w;
  let right = changedPixels ? w : 0;
  let top = h;
  let end = changedPixels ? bottom : 0;
  // Walk long pages in strips. Keep only the two strips being compared
  // as raw pixels, while counting changes in the original coordinates.
  const rows = Math.max(1, Math.floor(MAX_DIFF_PIXELS / w));
  for (let first = 0; first < h; first += rows) {
    const height = Math.min(rows, h - first);
    const pixels = (png: Buffer) => sharp(png).extract({ left: 0, top: first, width: w, height }).ensureAlpha().raw().toBuffer();
    const [aStrip, bStrip] = await Promise.all([pixels(before.png), pixels(after.png)]);
    if (aStrip.equals(bStrip)) continue;
    const old = new Uint32Array(aStrip.buffer, aStrip.byteOffset, aStrip.byteLength / 4);
    const now = new Uint32Array(bStrip.buffer, bStrip.byteOffset, bStrip.byteLength / 4);
    for (let y = first; y < first + height; y++) {
      const start = (y - first) * w;
      let rowLeft = w;
      let rowRight = 0;
      const row = control && y >= control.y && y < control.y + control.height ? control : undefined;
      for (let x = 0; x < w; x++) {
        if (old[start + x] === now[start + x]) continue;
        if (tiles) {
          const tile = 2 * ((y >> 5) * across + (x >> 5));
          tiles[tile]++;
          if (closeShades(old[start + x], now[start + x])) {
            tiles[tile + 1]++;
            faint++;
          }
        }
        changedPixels++;
        if (row && x >= row.x && x < row.x + row.width) inside++;
        rowLeft = Math.min(rowLeft, x);
        rowRight = x + 1;
      }
      if (!rowRight) continue;
      left = Math.min(left, rowLeft);
      right = Math.max(right, rowRight);
      top = Math.min(top, y);
      end = Math.max(end, y + 1);
      if (areas) addRow(areas, a.x + rowLeft, a.y + y, rowRight - rowLeft);
    }
  }
  if (areas) for (let y = h; y < bottom; y++) addRow(areas, a.x, a.y + y, w);
  if (tiles && faint >= 256) {
    let clustered = 0;
    for (let i = 0; i < tiles.length; i += 2) if (tiles[i + 1] * 2 >= tiles[i]) clustered += tiles[i + 1];
    if (faint * 2 >= changedPixels || clustered >= 256) confirmFaint?.();
  }
  return changedPixels
    ? {
        changed: true,
        changedPixels,
        ...(control && { outsideControlPixels: changedPixels - inside }),
        changedArea: { x: a.x + left, y: a.y + top, width: right - left, height: end - top }
      }
    : null;
}

/** Keep nearby marks together. A second edit across the page or a long
 * reflow must not squash a single changed line into a tall thumbnail. */
function addRow(areas: Box[], x: number, y: number, width: number) {
  const last = areas.at(-1);
  if (!last || y - (last.y + last.height) > 160 || y - last.y >= 1200) {
    areas.push({ x, y, width, height: 1 });
    return;
  }
  const right = Math.max(last.x + last.width, x + width);
  last.x = Math.min(last.x, x);
  last.width = right - last.x;
  last.height = y - last.y + 1;
}
