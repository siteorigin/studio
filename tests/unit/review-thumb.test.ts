/** A review picture made small for Client review's table (#7077): the page's first screen, every width at one scale. */
import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { isReviewPicture, reviewThumbnail, type ThumbImage } from '../../src/main/review-thumb';

const png = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 3, background: '#ffffff' } })
    .png()
    .toBuffer();

/** A stand-in for nativeImage that keeps what was asked of it. */
function decoder({ empty = false, jpeg = 'jpeg' } = {}) {
  const asked: unknown[] = [];
  // Only the picture cropped, then resized, gives the JPEG.
  const image = (stage: number): ThumbImage => ({
    isEmpty: () => empty,
    crop: (rect) => (asked.push(rect), image(stage === 0 ? 1 : -1)),
    resize: ({ width, height }) => (asked.push({ width, height }), image(stage === 1 ? 2 : -1)),
    toJPEG: () => Buffer.from(stage === 2 ? jpeg : 'not the small picture')
  });
  return { asked, decode: () => image(0) };
}

describe('a review picture’s thumbnail', () => {
  it.each([
    [1440, 5000, { x: 0, y: 0, width: 1440, height: 900 }, { width: 288, height: 180 }],
    [390, 5000, { x: 0, y: 0, width: 390, height: 900 }, { width: 78, height: 180 }],
    [834, 600, { x: 0, y: 0, width: 834, height: 600 }, { width: 167, height: 120 }],
    [320, 2, { x: 0, y: 0, width: 320, height: 2 }, { width: 64, height: 1 }]
  ])('is the top of a %i × %i page, at one scale', async (width, height, crop, size) => {
    const d = decoder();
    expect(reviewThumbnail(await png(width, height), d.decode)).toBe(`data:image/jpeg;base64,${Buffer.from('jpeg').toString('base64')}`);
    expect(d.asked).toEqual([crop, size]);
  });

  it('is none for a picture that cannot be decoded or drawn', async () => {
    const page = await png(390, 900);
    expect(reviewThumbnail(page, decoder({ empty: true }).decode)).toBeNull();
    expect(reviewThumbnail(page, decoder({ jpeg: '' }).decode)).toBeNull();
    expect(reviewThumbnail(Buffer.from('not a picture'), decoder().decode)).toBeNull();
  });

  it('is made only of a picture of the size its round says', async () => {
    const page = await png(390, 900);
    const c = { route: '/', width: 390, height: 900, status: 'captured' as const, file: 'images/001-390.png', sha256: '', copy: null };
    expect(isReviewPicture(page, c)).toBe(true);
    expect(isReviewPicture(page, { ...c, width: 1440 })).toBe(false);
    expect(isReviewPicture(page, { ...c, height: 901 })).toBe(false);
    expect(isReviewPicture(Buffer.from('not a picture'), c)).toBe(false);
    // Taller than any capture is taken, whatever its round says: read from the header alone.
    const tall = Buffer.from(page);
    tall.writeUInt32BE(16_384, 20);
    expect(isReviewPicture(tall, { ...c, height: 16_384 })).toBe(true);
    tall.writeUInt32BE(16_385, 20);
    expect(isReviewPicture(tall, { ...c, height: 16_385 })).toBe(false);
  });
});
