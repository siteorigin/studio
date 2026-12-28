/**
 * The offline review sheet (#1134) opened as a client opens it: the one HTML file, alone in a folder, double-clicked
 * into a browser with no network. Real headless Chromium shows every picture at the size it was taken, with the
 * pages' titles, the widths' names, the edition's ID and the note about the live preview, and asks for nothing.
 */
import { existsSync, mkdtempSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { chromium, type Browser } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { proposalSheet } from '../../src/main/review-changes';
import { openReviewEdition, writeReviewEdition } from '../../src/main/review-edition';
import { REVIEW_SHEET_NOTE, reviewSheet, writeReviewSheet } from '../../src/main/review-sheet';

const browserInstalled = existsSync(chromium.executablePath());
const dirs: string[] = [];
const temp = (name: string) => {
  const d = realpathSync(mkdtempSync(join(tmpdir(), `so-sheet-${name}-`)));
  dirs.push(d);
  return d;
};
let browser: Browser;
beforeAll(async () => {
  if (browserInstalled) browser = await chromium.launch();
});
afterAll(async () => {
  await browser?.close();
  dirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true }));
});

/** A picture `width` × `height` of one colour. */
const picture = (width: number, height: number, r: number) =>
  sharp({ create: { width, height, channels: 3, background: { r, g: 80, b: 160 } } })
    .png()
    .toBuffer();

describe.runIf(browserInstalled)('the offline review sheet in a browser', () => {
  it('opens from disk with no network and shows every picture, title, width and the edition ID', async () => {
    const project = temp('project');
    const site = temp('site');
    writeFileSync(join(site, 'index.html'), '<h1>Home</h1>');
    // Each page and width its own picture, told apart by colour.
    const pictures: Record<string, Buffer> = {
      '/ 1440': await picture(1440, 700, 200),
      '/ 390': await picture(390, 1200, 40),
      '/about/ 1440': await picture(1440, 500, 120)
    };
    const { manifest } = await writeReviewEdition({
      projectDir: project,
      site,
      // Never opened: the pictures come from the stand-in below.
      server: 'http://127.0.0.1:9/',
      siteName: 'Bookshop',
      basePath: '',
      revision: 4,
      pages: [
        { route: '/', title: 'Home' },
        { route: '/about/', title: 'About us' }
      ],
      widths: [
        { label: 'Desktop', width: 1440 },
        { label: 'Phone', width: 390 }
      ],
      shoot: async (url, width) => {
        const key = `${new URL(url).pathname} ${width}`;
        if (!pictures[key]) return { ok: false, reason: 'fonts', detail: 'Brand Sans failed.' };
        const copy =
          key === '/ 1440'
            ? {
                blocks: [
                  { type: 'heading' as const, level: 1 as const, text: 'Follow the covered route' },
                  { type: 'text' as const, text: 'Enter by the north gate and keep left under the canopy.' },
                  { type: 'item' as const, list: 0, ordered: true, text: 'Through the gate' }
                ],
                complete: true
              }
            : { blocks: [{ type: 'text' as const, text: `Words of ${key}` }], complete: true };
        return { ok: true, png: pictures[key], height: (await sharp(pictures[key]).metadata()).height!, copy };
      },
      work: temp('work')
    });
    const opened = await openReviewEdition(project, manifest.editionId);
    if (!opened.ok) throw new Error(opened.message);
    // The file alone, as it arrives in a client's Downloads.
    const downloads = temp('downloads');
    const file = join(downloads, 'review.html');
    expect(
      await writeReviewSheet(file, reviewSheet(opened.manifest, opened.picture, opened.copy), { fresh: true, stillOpen: () => true })
    ).toBe('written');
    expect(readdirSync(downloads)).toEqual(['review.html']);

    const context = await browser.newContext({ offline: true, viewport: { width: 1600, height: 1000 } });
    try {
      const page = await context.newPage();
      const requests: string[] = [];
      page.on('request', (r) => requests.push(r.url()));
      const problems: string[] = [];
      page.on('console', (m) => m.type() === 'error' && problems.push(m.text()));
      page.on('pageerror', (e) => problems.push(e.message));
      const res = await page.goto(pathToFileURL(file).href);
      expect(res?.ok()).toBe(true);
      expect(await page.title()).toBe(`Review of Bookshop (${manifest.editionId})`);
      const text = await page.locator('body').innerText();
      for (const words of [
        manifest.editionId,
        'Home',
        'About us',
        'Desktop',
        'Phone',
        '1440\u00a0px wide',
        '390\u00a0px wide',
        REVIEW_SHEET_NOTE,
        'Not pictured. A font did not load.'
      ])
        expect(text).toContain(words);
      // Every picture decoded, at the size it was taken, each the one taken of its page at its width.
      const images = await page.evaluate<
        Array<{ complete: boolean; w: number; h: number; alt: string; red: number; shown: number }>
      >(`Promise.all([...document.images].map(async (i) => {
        const c = document.createElement('canvas');
        c.width = c.height = 1;
        const g = c.getContext('2d');
        g.drawImage(i, 0, 0, 1, 1, 0, 0, 1, 1);
        return { complete: i.complete, w: i.naturalWidth, h: i.naturalHeight, alt: i.alt, red: g.getImageData(0, 0, 1, 1).data[0], shown: Math.round(i.getBoundingClientRect().width) };
      }))`);
      expect(images.map(({ shown: _, ...rest }) => rest)).toEqual([
        { complete: true, w: 1440, h: 700, alt: 'Home, Desktop, 1440 pixels wide', red: 200 },
        { complete: true, w: 390, h: 1200, alt: 'Home, Phone, 390 pixels wide', red: 40 },
        { complete: true, w: 1440, h: 500, alt: 'About us, Desktop, 1440 pixels wide', red: 120 }
      ]);
      // The phone picture is shown no wider than a phone.
      expect(images[1].shown).toBeLessThanOrEqual(390);
      // Each page's words as real text a reader can select, search and hear (#1863): its heading a heading, its
      // directions a paragraph, in a region named for the page.
      const home = page.getByRole('region', { name: 'Text of Home' });
      await expect.poll(() => home.getByRole('heading', { level: 4, name: 'Follow the covered route' }).count()).toBe(1);
      expect(await home.locator('p', { hasText: 'Enter by the north gate and keep left under the canopy.' }).count()).toBe(1);
      expect(text).toContain('Follow the covered route');
      expect(text).toContain('Words of /about/ 1440');
      const tree = await page.locator('main').ariaSnapshot();
      expect(tree).toContain('heading "Follow the covered route" [level=4]');
      expect(tree).toContain('Enter by the north gate and keep left under the canopy.');
      expect(await home.getByRole('list').getByRole('listitem').allInnerTexts()).toEqual(['Through the gate']);
      // Text a reader can select, as any page's.
      expect(await home.evaluate('(el) => getComputedStyle(el).userSelect')).not.toBe('none');
      // The list of pages leads to each one on the sheet itself.
      await page.getByRole('navigation', { name: 'Pages in this review' }).getByRole('link', { name: 'About us' }).click();
      expect(page.url()).toBe(`${pathToFileURL(file).href}#page-2`);
      // Nothing was asked for but the file itself.
      expect(requests).toEqual([pathToFileURL(file).href]);
      expect(problems).toEqual([]);
    } finally {
      await context.close();
    }
  });
});

it.runIf(browserInstalled)('keeps a proposal readable offline in print, side by side on desktop and stacked on a phone', async () => {
  const file = join(temp('comparison'), 'proposal.html');
  const detail = async (width: number, height: number, red: number) => ({
    width,
    height,
    data: (
      await sharp(await picture(width, height, red))
        .jpeg()
        .toBuffer()
    ).toString('base64')
  });
  const pictures = { current: await detail(365, 115, 75), proposed: await detail(365, 130, 120) };
  const from = 'المدرسة & مركز التعلّم';
  const to = '<script>document.title="oops"</script>' + 'A'.repeat(240);
  const chunks = proposalSheet({
    site: 'School <Leeds>',
    reference: '1A2B3C4D5E',
    pages: [
      {
        page: { kind: 'page', title: 'Home', route: '/', id: 'home' },
        wording: [{ pageId: 'home', from, to }]
      },
      {
        page: { kind: 'page', title: 'Learning resources', route: '/learn/' + 'x'.repeat(130), id: 'learn', draft: true },
        wording: []
      }
    ],
    date: '2026-12-01T12:05:00.000Z',
    widths: [390, 1280],
    capture: async ({ page }) => [
      { width: 390, heightChange: 0, pictures: page.id === 'home' ? [pictures] : [] },
      { width: 1280, heightChange: 0, pictures: [] }
    ]
  });
  expect(await writeReviewSheet(file, chunks, { fresh: true, stillOpen: () => true })).toBe('written');
  const context = await browser.newContext({ offline: true, viewport: { width: 1366, height: 850 } });
  try {
    const page = await context.newPage();
    const requests: string[] = [];
    const problems: string[] = [];
    page.on('request', (r) => requests.push(r.url()));
    page.on('console', (m) => m.type() === 'error' && problems.push(m.text()));
    page.on('pageerror', (e) => problems.push(e.message));
    const url = pathToFileURL(file).href;
    await page.goto(url);
    expect(await page.title()).toBe('Proposed changes to School <Leeds>');
    expect(await page.locator('script').count()).toBe(0);
    expect(await page.locator('.change bdi').allTextContents()).toEqual([from, to]);
    expect(await page.locator('.view p').allTextContents()).toEqual(Array(3).fill('No visible difference at this width.'));
    expect(await page.locator('#page-2 .draft').innerText()).toMatch(/draft/i);
    expect(await page.evaluate('Array.from(document.images,i=>i.complete && [i.naturalWidth,i.naturalHeight])')).toEqual([
      [365, 115],
      [365, 130]
    ]);
    const overflow = () => page.evaluate('document.documentElement.scrollWidth - innerWidth');
    expect(await overflow()).toBe(0);
    const positions = async () => {
      const [before, after] = await Promise.all([
        page.getByAltText('Current detail of Home').boundingBox(),
        page.getByAltText('Proposed detail of Home').boundingBox()
      ]);
      expect(before!.width).toBeGreaterThan(190);
      return { before: before!, after: after! };
    };
    const wide = await positions();
    expect(wide.before.y).toBe(wide.after.y);
    expect(wide.before.x + wide.before.width).toBeLessThan(wide.after.x);
    await page.getByRole('link', { name: /Learning resources/ }).click();
    expect(page.url()).toBe(url + '#page-2');
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.setViewportSize({ width: 320, height: 740 });
    expect(await overflow()).toBe(0);
    const small = await positions();
    expect(small.before.x).toBe(small.after.x);
    expect(small.before.y + small.before.height).toBeLessThan(small.after.y);
    await page.setViewportSize({ width: 800, height: 1120 });
    await page.emulateMedia({ media: 'print', colorScheme: 'light' });
    expect(await overflow()).toBe(0);
    expect(await page.locator('.contents').isVisible()).toBe(false);
    expect(await page.getByAltText('Proposed detail of Home').isVisible()).toBe(true);
    expect(requests).toEqual([url]);
    expect(problems).toEqual([]);
  } finally {
    await context.close();
  }
});

it.runIf(browserInstalled)('lets a reader open the rest of a long comparison by keyboard and prints every detail', async () => {
  const file = join(temp('split'), 'changes.html');
  const image = {
    width: 390,
    height: 500,
    data: (
      await sharp(await picture(390, 500, 180))
        .jpeg()
        .toBuffer()
    ).toString('base64')
  };
  const pair = { current: image, proposed: image };
  const sheet = proposalSheet({
    date: '2026-12-01T12:05:00.000Z',
    site: 'High Street',
    reference: 'AA11223344',
    pages: [{ page: { id: 'home', title: 'Home', route: '/', kind: 'page' }, wording: [] }],
    widths: [390],
    capture: async () => [{ width: 390, heightChange: -39, pictures: [pair, pair, { current: image }] }]
  });
  await writeReviewSheet(file, sheet, { fresh: true, stillOpen: () => true });
  const page = await browser.newPage({ offline: true, viewport: { width: 390, height: 844 } });
  try {
    await page.goto(pathToFileURL(file).href);
    const toggle = page.locator('summary');
    const last = page.getByText('The proposed page ends above this area.');
    expect(await page.getByText('The proposed page is 39 px shorter.').isVisible()).toBe(true);
    expect(await toggle.innerText()).toContain('Compare 2 more areas');
    expect(await last.isVisible()).toBe(false);
    await toggle.focus();
    await page.keyboard.press('Enter');
    expect(await last.isVisible()).toBe(true);
    expect(await page.evaluate('document.documentElement.scrollWidth')).toBe(390);
    await page.keyboard.press('Space');
    await expect.poll(() => last.isVisible()).toBe(false);
    await page.emulateMedia({ media: 'print' });
    expect(await toggle.isVisible()).toBe(false);
    expect(await last.isVisible()).toBe(true);
    expect(await page.evaluate('document.querySelector("details").getBoundingClientRect().height')).toBeGreaterThan(600);
  } finally {
    await page.close();
  }
});
