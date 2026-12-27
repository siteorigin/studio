import { existsSync } from 'node:fs';
import sharp from 'sharp';
import { chromium, type Browser } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { openDisclosure, readOutline, styleControl, type OutlineRequest } from '../../src/main/review-outline';
import { reviewCdp } from './helpers/review-cdp';
import { bridge } from './bridge-script';

describe.skipIf(!existsSync(chromium.executablePath()))('the visitor’s reading order in Chromium', () => {
  const url = 'https://studio.example/isolated/';
  let browser: Browser;
  beforeAll(async () => {
    browser = await chromium.launch();
  });
  afterAll(async () => {
    await browser?.close();
  });

  async function read(request: Partial<OutlineRequest> = {}, width = 390, extra = '') {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    try {
      await page.route('**/*', (route) =>
        route.fulfill({
          contentType: 'text/html; charset=utf-8',
          body: `<!doctype html>
        <style>body{margin:0}h1{margin:0;height:80px} @media(max-width:767px){nav{display:none}}</style>
        <header><nav aria-label="Site"><a href="/desktop/">Wide navigation</a></nav></header>
        <main><div><div><h1 data-so-ctx="page:p" data-so-node="hero">Pottery</h1></div></div>
        <h2 hidden>Never rendered</h2><h2 aria-hidden="true">Decorative</h2>
        <div data-so-node="classes" data-so-ctx="page:p"><a href="/classes/?code=PRIVATE#PRIVATE">Book</a></div>
        <div data-so-node="visits" data-so-ctx="page:p"><a href="/visit/">Book</a></div>
        <a href="https://guest:PRIVATE@other.example/PRIVATE?name=PRIVATE">External</a>
        <a href="mailto:PRIVATE@example.com">Email</a>
        <button aria-labelledby="label" aria-expanded="false"></button><span id="label" hidden>More lessons</span>
        <label>First name <input name="first" value="PRIVATE" required></label>
        <input aria-label="Password" type="password" value="PRIVATE">
        <button disabled></button>
        <details><summary onclick="document.body.innerHTML='Clicked'">More</summary><h2>Behind the disclosure</h2></details>
        <details><summary>Again</summary></details><details><summary>Again</summary></details>
        <img alt="Clay" style="position:absolute;left:8px;top:450px;width:80px;height:40px;object-fit:cover;object-position:bottom" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==">
        <iframe srcdoc="<h1>PRIVATE</h1>" title="Embedded"></iframe>
        ${extra}</main><footer><h2>Visit</h2></footer><script>window.__siteoriginPreview={key:'preview',mounted:true}</script>`
        })
      );
      await page.goto(url);
      await page.addScriptTag({ content: bridge, type: 'module' });
      const session = reviewCdp(await page.context().newCDPSession(page));
      if (request.control) {
        const styled = await styleControl(session, request.control);
        await styled.verify();
      }
      if (request.openDisclosure) {
        const opened = await openDisclosure(session, request.openDisclosure);
        await opened.verify();
      }
      return await readOutline(session, url, width, 900, { offset: 0, limit: 25, ...request });
    } finally {
      await page.close();
    }
  }

  it('compares the full name internally without collecting boxes, targets or form values', async () => {
    const long = 'Book '.repeat(60) + 'an afternoon';
    const { items } = await read({ orderOnly: true }, 390, '<h2>' + long + '</h2>');
    expect(items).toContainEqual({ role: 'heading', name: long, level: 2 });
    expect(JSON.stringify(items)).not.toMatch(/PRIVATE|"area"|"desc"|"picture"/);
  });

  it('reads actual names including ARIA labels and omits form values, hidden content and embedded documents', async () => {
    const { items, counts } = await read();
    expect(JSON.stringify(items)).not.toMatch(/PRIVATE|Never rendered|Decorative|Behind the disclosure|Wide navigation/);
    expect(counts).toMatchObject({ links: 4, headings: 2, images: 1 });
    expect(items.find((item) => item.name === 'Pottery')).toMatchObject({
      role: 'heading',
      level: 1,
      area: { x: 0, y: 0, width: 390, height: 80 },
      desc: { node: 'hero' }
    });
    expect(items.filter((i) => i.role === 'link').map((i) => i.destination)).toEqual([
      '/classes/',
      '/visit/',
      'https://other.example',
      'email'
    ]);
    expect(items.map((i) => i.name).indexOf('Pottery')).toBeLessThan(items.map((i) => i.name).indexOf('Book'));
    expect(items.find((i) => i.name === 'First name')).toMatchObject({ role: 'textbox', required: true });
    expect(items.find((i) => i.name === 'More lessons')).toMatchObject({ role: 'button', expanded: false });
    expect(items).toContainEqual(expect.objectContaining({ role: 'button', name: '', disabled: true }));
    expect(items).toContainEqual(expect.objectContaining({ role: 'image', name: 'Clay' }));
  });

  it('offers image framing only when images are requested, without disclosing the file', async () => {
    expect((await read()).items.find((item) => item.name === 'Clay')).not.toHaveProperty('picture');
    const { items } = await read({ group: 'images' });
    expect(items).toMatchObject([
      {
        name: 'Clay',
        area: { x: 8, y: 450, width: 80, height: 40 },
        picture: {
          naturalWidth: 1,
          naturalHeight: 1,
          pixelRatio: 1,
          fit: 'cover',
          position: '50% 100%',
          sourceCropPercent: { x: 0, y: 50, width: 100, height: 50 }
        }
      }
    ]);
    expect(JSON.stringify(items)).not.toContain('data:image');
  });

  it.each(['800w', '2x'])('distinguishes selected pixels from density-adjusted CSS size (%s)', async (descriptor) => {
    const png = await sharp({ create: { width: 800, height: 600, channels: 3, background: 'red' } })
      .png()
      .toBuffer();
    const src = 'data:image/png;base64,' + png.toString('base64');
    const { items } = await read(
      { group: 'images' },
      390,
      `<img alt="Coast" width="200" height="200" sizes="400px" srcset="${src} ${descriptor}" style="object-fit:cover">`
    );
    const image = items.find((item) => item.name === 'Coast');
    expect(image).toMatchObject({
      picture: {
        naturalWidth: 400,
        naturalHeight: 300,
        sourcePixels: { width: 800, height: 600 },
        sourceCropPercent: { x: 12.5, y: 0, width: 75, height: 100 }
      }
    });
    expect(JSON.stringify(image)).not.toContain('data:image');
  });

  it('keeps the addresses of same-name links distinct through pagination and responsive changes', async () => {
    const first = await read({ group: 'links', limit: 1 });
    expect(first).toMatchObject({ total: 4, nextOffset: 1, items: [{ name: 'Book', desc: { node: 'classes', inside: true } }] });
    const next = await read({ group: 'links', offset: first.nextOffset });
    expect(next.items[0]).toMatchObject({ name: 'Book', desc: { node: 'visits', inside: true } });
    expect(next).not.toHaveProperty('nextOffset');
    const desktop = await read({ group: 'links' }, 1280);
    expect(desktop.total).toBe(5);
    expect(desktop.items[0].name).toBe('Wide navigation');
  });

  it('counts controls and links together before paging or filtering', async () => {
    const extra = '<button>Book</button><a href="/dates/">Book</a>';
    const controls = await read({ group: 'controls' }, 390, extra);
    expect(controls.items.at(-1)).toMatchObject({ role: 'button', name: 'Book', occurrence: 3 });
    const links = await read({ group: 'links', offset: 4 }, 390, extra);
    expect(links.items).toMatchObject([{ role: 'link', name: 'Book', occurrence: 4 }]);
  });

  it('lets the agent reuse long outline names even when the visible prefixes collide', async () => {
    const prefix = 'A'.repeat(178) + '🏺';
    const extra = `<style>button:focus-visible + h2 {display:block} .hidden{display:none}</style>
      <button>${prefix} left</button><h2 class="hidden">Left</h2>
      <button>${prefix} right</button><h2 class="hidden">Right</h2>`;
    const controls = await read({ group: 'controls' }, 390, extra);
    const { name, occurrence } = controls.items.at(-1)!;
    expect(name).toBe('A'.repeat(178) + '…');
    expect(occurrence).toBe(2);
    const styled = await read({ group: 'headings', control: { name, occurrence, state: 'focus-visible' } }, 390, extra);
    expect(styled.items.map((i) => i.name)).toEqual(['Pottery', 'Right', 'Visit']);
  });

  it('opens repeated disclosures by the same occurrence as the reading order, including links and skipped controls', async () => {
    const extra =
      '<a href="/learn">Lessons</a><button tabindex="-1">Lessons</button>' +
      '<details><summary>Lessons</summary><h2>Hand building</h2></details>' +
      '<details><summary onclick="document.body.innerHTML=\'Clicked\'">Lessons</summary><h2>Wheel throwing</h2></details>';
    const controls = await read({ group: 'controls' }, 390, extra);
    const picks = controls.items.filter((row) => row.role === 'disclosure' && row.name === 'Lessons');
    expect(picks.map((i) => i.occurrence)).toEqual([3, 4]);
    const openDisclosure = { name: 'Lessons', occurrence: 4 };
    const { items } = await read({ openDisclosure, group: 'headings' }, 390, extra);
    expect(items.map((i) => i.name)).toEqual(['Pottery', 'Wheel throwing', 'Visit']);
    const first = await read({ openDisclosure: { name: 'Lessons', occurrence: 3 }, group: 'headings' }, 390, extra);
    expect(first.items.map((i) => i.name)).toEqual(['Pottery', 'Hand building', 'Visit']);
    await expect(read({ openDisclosure: 'Lessons' }, 390, extra)).rejects.toThrow('Several disclosures');
    for (const occurrence of [1, 2, 5])
      await expect(read({ openDisclosure: { name: 'Lessons', occurrence } }, 390, extra)).rejects.toThrow(/disclosure|occurrence/);
    const fresh = await read({ group: 'controls' }, 390, extra);
    expect(fresh.items.filter((i) => i.name === 'Lessons' && i.role === 'disclosure').map((i) => i.expanded)).toEqual([false, false]);
  });

  it('keeps checking the original disclosure when opening it reveals another with the same name', async () => {
    const extra =
      '<details><summary>Weekly hours</summary><h2>Monday</h2><details><summary>Weekly hours</summary><h2>Tuesday</h2></details></details>';
    const result = await read({ openDisclosure: 'Weekly hours', group: 'headings' }, 390, extra);
    expect(result.items.map((i) => i.name)).toEqual(['Pottery', 'Monday', 'Visit']);
  });

  it('opens one disclosure without clicking, rejects duplicate names and leaves buttons alone', async () => {
    const { items } = await read({ openDisclosure: 'More' });
    expect(items.find((i) => i.role === 'disclosure' && i.name === 'More')?.expanded).toBe(true);
    expect(items.find((i) => i.name === 'Behind the disclosure')?.level).toBe(2);
    expect(items.filter((i) => i.name === 'Again').map((i) => i.expanded)).toEqual([false, false]);
    await expect(read({ openDisclosure: 'Again' })).rejects.toThrow('Several disclosures');
    await expect(read({ openDisclosure: 'More lessons' })).rejects.toThrow('No native disclosure');
    const fresh = await read();
    expect(fresh.items.find((i) => i.name === 'More')?.expanded).toBe(false);
  });
});
