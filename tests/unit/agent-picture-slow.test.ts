import sharp from 'sharp';
import { expect, it } from 'vitest';
import { createStarterState } from '@catalogue/starters';
import { comparePictures, pagePicture } from '../../src/main/agent-gateway/picture';
import { MAX_DIFF_PIXELS } from '../../src/main/capture-area';

const width = 1280;
const edge = Math.floor(MAX_DIFF_PIXELS / width);
const height = edge * 2 + 90;
const state = createStarterState('business', 'Coast', false);
const sheet = () => sharp({ create: { width, height, channels: 3, background: 'white' } });

async function frame(png: Buffer) {
  const result = await pagePicture({ ok: true, png, height, copy: null }, width, { compare: 'changes' }, state, state.site.homePageId, []);
  if (!result.comparison) throw new Error(result.unavailable);
  return result;
}

it('finds a tiny change across a decode boundary below the first screen on a long page', async () => {
  const changedArea = { x: 46, y: edge * 2 - 3, width: 28, height: 7 };
  const mark = await sheet()
    .composite([{ input: { create: { width: 28, height: 7, channels: 3, background: 'blue' } }, top: changedArea.y, left: 46 }])
    .png()
    .toBuffer();
  const was = await frame(await sheet().png().toBuffer());
  const shown = await frame(mark);
  const result = await comparePictures(shown, was, 'verified', 'changes');
  const bounds = { x: 22, y: changedArea.y - 24, width: 76, height: 55 };
  expect(result).toMatchObject({
    difference: { changedArea, changedPixels: 196 },
    shown: { details: { bounds }, image: { width: 76, height: 55 } },
    was: { details: { bounds }, image: { width: 76, height: 55 } }
  });
});

it('distinguishes PNG compression from a visible change on a long page', async () => {
  const first = await frame(await sheet().png({ compressionLevel: 1 }).toBuffer());
  const other = await frame(await sheet().png({ compressionLevel: 8 }).toBuffer());
  expect(first.comparison.png.equals(other.comparison.png)).toBe(false);
  expect((await comparePictures(first, other, 'verified', 'summary')).difference).toBeNull();
});
