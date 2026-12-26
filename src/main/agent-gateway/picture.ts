/** Crop and compare in page CSS pixels. Resize only the result that goes to the client. */
import sharp from 'sharp';
import type { z } from 'zod';
import type { ProjectState } from '@shared/types';
import type { ReviewShot } from '../review-shot';
import type { SURFACE } from './surface';
import { captureArea, union, type Box } from '../capture-area';
import { draw, type Legend } from './drawing';

export type Look = z.infer<typeof SURFACE.studio_look.schema>;
const MAX_SIDE = 1568;

export async function pagePicture(shot: ReviewShot, width: number, a: Look, state: ProjectState, pageId: string, legend: Legend) {
  if (!shot.ok) return { unavailable: shot.detail } as const;
  const view = a.view ?? 'page';
  const frame = captureArea({ ...a, compare: !!a.compare }, width, shot.height, shot.geometry);
  if (typeof frame === 'string') return { unavailable: frame } as const;
  const { bounds, clipped, geometry } = frame;
  const { x, y, width: w, height: h } = bounds;
  const scale = Math.min(1, MAX_SIDE / Math.max(w, h));
  const imageWidth = Math.max(1, Math.round(w * scale));
  const imageHeight = Math.max(1, Math.round(h * scale));
  const drawing =
    geometry && view !== 'page'
      ? draw(state, pageId, geometry.blocks, bounds, imageWidth, imageHeight, legend, a.labels !== false)
      : undefined;
  // An uncropped comparison checks the entire page, including content below the picture. A requested region
  // compares the original pixels inside it and its position. Numbers are a reading aid and never count as edits.
  const region = !!(a.target || a.area || a.from !== undefined || a.height !== undefined);
  const wire = view === 'wireframe';
  const extract = () => (shot.clip ? sharp(shot.png) : sharp(shot.png).extract({ left: x, top: y, width: w, height: h }));
  const comparison = wire
    ? await sharp(drawing!.wireframe()).png().toBuffer()
    : a.compare && region && !shot.clip
      ? await extract().png().toBuffer()
      : shot.png;
  const encode = async () => {
    const canvas = wire || (a.compare && region) ? sharp(comparison) : extract();
    canvas.resize(imageWidth, imageHeight, { fit: 'fill' });
    if (drawing?.numbers.length) canvas.composite([{ input: drawing.overlay }]);
    const data = await (wire ? canvas.png() : canvas.jpeg({ quality: 82 })).toBuffer();
    const mediaType = wire ? ('image/png' as const) : ('image/jpeg' as const);
    return { mediaType, data: data.toString('base64'), width: imageWidth, height: imageHeight, bytes: data.length };
  };
  return {
    image: a.compare === 'summary' ? undefined : await encode(),
    comparison: { png: comparison, bounds: region || wire ? bounds : { ...bounds, height: shot.height }, wire },
    details: {
      pageHeight: shot.height,
      from: y,
      to: y + h,
      bounds,
      imageWidth,
      imageHeight,
      ...(clipped && (a.target || a.area) ? { clipped: true } : {}),
      ...(a.target ? { matches: geometry!.matches.length } : {}),
      ...(drawing
        ? {
            numbers: drawing.numbers,
            ...(drawing.omitted ? { omittedLabels: drawing.omitted } : {}),
            ...(geometry?.truncated ? { truncated: true } : {})
          }
        : {}),
      ...(a.compare ? { compares: wire ? 'visible layout' : region ? 'region and position' : 'whole page' } : {})
    }
  };
}

type Comparison = { png: Buffer; bounds: Box; wire: boolean };

/** The smallest rectangle around changed pixels can be passed straight back as area. Count added or
 * removed rows in a page whose height changed. Plain and annotated views always compare the original pixels. */
export async function comparePictures(before: Comparison, after: Comparison) {
  const a = before.bounds;
  const b = after.bounds;
  if (a.x !== b.x || a.y !== b.y || a.width !== b.width) return { changed: true, movedOrResized: true, changedArea: union([a, b], 0) };
  if (a.height === b.height && before.png.equals(after.png)) return null;
  // Never run a second pair of full-size decodes for very tall pages. A wireframe compares at its drawing scale.
  const w = a.width;
  const h = Math.min(a.height, b.height);
  const bottom = Math.max(a.height, b.height);
  if (before.wire || bottom * w > 6_000_000) return { changed: true };
  const pixels = async (png: Buffer) => {
    const buf = await sharp(png).ensureAlpha().raw().toBuffer();
    return new Uint32Array(buf.buffer, buf.byteOffset, buf.byteLength / 4);
  };
  const [old, now] = await Promise.all([pixels(before.png), pixels(after.png)]);
  let changedPixels = w * (bottom - h);
  let left = changedPixels ? 0 : w;
  let right = changedPixels ? w : 0;
  let top = h;
  let end = changedPixels ? bottom : 0;
  for (let y = 0; y < h; y++) {
    const start = y * w;
    for (let x = 0; x < w; x++) {
      if (old[start + x] === now[start + x]) continue;
      changedPixels++;
      left = Math.min(left, x);
      right = Math.max(right, x + 1);
      top = Math.min(top, y);
      end = Math.max(end, y + 1);
    }
  }
  return changedPixels
    ? { changed: true, changedPixels, changedArea: { x: a.x + left, y: a.y + top, width: right - left, height: end - top } }
    : null;
}
