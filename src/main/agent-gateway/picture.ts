/** A page's picture as an agent is sent it: the part it asked for, no larger than a model sees well. */
import sharp from 'sharp';
import type { ToolImage } from '@agent/types';

/** The longest side sent: vision models scale a larger picture down themselves, and its words blur. */
const MAX_SIDE = 1568;

export interface PagePicture {
  image: ToolImage;
  /** The part of the page shown, in its own CSS pixels. */
  from: number;
  to: number;
}

export async function pagePicture(png: Buffer, pageHeight: number, from: number, height: number): Promise<PagePicture> {
  const top = Math.min(Math.max(0, Math.round(from)), Math.max(0, pageHeight - 1));
  const shown = Math.min(Math.max(1, Math.round(height)), pageHeight - top);
  const meta = await sharp(png).metadata();
  const { data, info } = await sharp(png)
    .extract({ left: 0, top, width: meta.width, height: shown })
    .resize({ width: MAX_SIDE, height: MAX_SIDE, fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: 82 })
    .toBuffer({ resolveWithObject: true });
  return {
    image: { mediaType: 'image/jpeg', data: data.toString('base64'), width: info.width, height: info.height, bytes: data.length },
    from: top,
    to: top + shown
  };
}
