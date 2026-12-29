/**
 * A review picture made small (#7077), for the round's table in Client review: the first screen of the page, as wide as
 * the page was pictured, so every width is drawn at one scale and a phone's picture is visibly the narrower.
 */
import type { NativeImage } from 'electron';
import type { ReviewCapture } from '@shared/review-edition';
import { MAX_SHOT_HEIGHT } from './capture-area';
import { VIEW_HEIGHT, pngSize } from './review-shot';

/** The thumbnail's pixels for each of the page's: twice the tenth it is drawn at, so it is sharp on a dense screen. */
const SCALE = 0.2;
const QUALITY = 82;

/** What a thumbnail needs of a decoded picture: Electron's nativeImage, or a test's stand-in. */
export interface ThumbImage {
  isEmpty(): boolean;
  crop(rect: { x: number; y: number; width: number; height: number }): ThumbImage;
  resize(options: Parameters<NativeImage['resize']>[0]): ThumbImage;
  toJPEG(quality: number): Buffer;
}

/**
 * Whether `png` is a picture of the size its edition says, no taller than a capture is taken: looked at in the file's
 * header before anything decodes it, so a small file never describes an enormous picture to the editor.
 */
export function isReviewPicture(png: Buffer, c: Extract<ReviewCapture, { status: 'captured' }>): boolean {
  const size = pngSize(png);
  return !!size && size.width === c.width && size.height === c.height && size.height <= MAX_SHOT_HEIGHT;
}

/** The top of `png`, small, as a JPEG data URL; null when it cannot be decoded. */
export function reviewThumbnail(png: Buffer, decode: (png: Buffer) => ThumbImage): string | null {
  const size = pngSize(png);
  if (!size) return null;
  const image = decode(png);
  if (image.isEmpty()) return null;
  const top = { x: 0, y: 0, width: size.width, height: Math.min(size.height, VIEW_HEIGHT) };
  const small = image.crop(top).resize({
    width: Math.max(1, Math.round(top.width * SCALE)),
    height: Math.max(1, Math.round(top.height * SCALE)),
    quality: 'best'
  });
  const jpeg = small.toJPEG(QUALITY);
  return jpeg.length ? `data:image/jpeg;base64,${jpeg.toString('base64')}` : null;
}
