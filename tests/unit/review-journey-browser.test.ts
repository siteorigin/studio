import { existsSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { chromium, type Browser } from 'playwright';
import { openDisclosure, readOutline } from '../../src/main/review-outline';
import { reviewCdp } from './helpers/review-cdp';

describe.skipIf(!existsSync(chromium.executablePath()))('link paths in an isolated visitor check', () => {
  const url = 'https://studio.example/isolated/';
  let browser: Browser;
  beforeAll(async () => {
    browser = await chromium.launch();
  });
  afterAll(async () => {
    await browser?.close();
  });

  async function visit(name: string, occurrence?: number, menu = false) {
    const page = await browser.newPage({ viewport: { width: 390, height: 900 } });
    const requests: string[] = [];
    try {
      await page.route('**/*', (route) => {
        requests.push(route.request().url());
        return route.fulfill({
          contentType: 'text/html; charset=utf-8',
          body: `<!doctype html>
        <h1>Visit the studios</h1>
        <details><summary>Menu</summary><a href="/calendar/">What's on</a></details>
        <a href="/talks/" tabindex="-1">Tickets</a>
        <a href="/tours/" tabindex="1">Tickets</a>
        <a href="/café/">Café</a>
        <a href="/docs/?coupon=PRIVATE">Terms</a><a href="/map/#PRIVATE">Address</a>
        <a href="https://outside.example/PRIVATE">Shop</a>
        <a href="schedule/">Relative</a>
        <a download href="/files/">Download</a><a target="_blank" href="/next/">New window</a>
        <a href="/holds/" aria-disabled="true">On hold</a>
        <span role="link" tabindex="0">Javascript</span>
        <input aria-label="Email" type="email" value="PRIVATE">
        <script>window.pressed=0;for(const e of ['click','keydown','submit','focusin'])document.addEventListener(e,()=>window.pressed++);</script>`
        });
      });
      await page.goto(url);
      const cdp = reviewCdp(await page.context().newCDPSession(page));
      if (menu) await openDisclosure(cdp, 'Menu');
      const result = await readOutline(cdp, url, 390, 900, {
        order: 'tab',
        compareReading: true,
        orderOnly: true,
        journeyLink: { name, occurrence },
        offset: 0,
        limit: 600
      });
      expect(JSON.stringify(result)).not.toContain('PRIVATE');
      expect(requests).toEqual([url]);
      expect(await page.evaluate(() => Reflect.get(globalThis, 'pressed'))).toBe(0);
      return result;
    } finally {
      await page.close();
    }
  }

  it('matches a keyboard stop to the exact link at rest even when an earlier copy cannot receive Tab', async () => {
    const trip = await visit('Tickets', 2);
    expect(trip.items[0]).toMatchObject({ role: 'link', name: 'Tickets', occurrence: 2, journeyRoute: '/tours/' });
    expect(trip.items.filter((item) => item.journeyRoute)).toHaveLength(1);
    for (const index of [undefined, 1]) expect((await visit('Tickets', index)).items.some((item) => item.journeyRoute)).toBe(false);
  });

  it('recognizes a Unicode route and a link exposed by a native menu', async () => {
    expect((await visit('Café')).items.find((i) => i.name === 'Café')?.journeyRoute).toBe('/café/');
    expect((await visit("What's on")).items.some((i) => i.journeyRoute)).toBe(false);
    expect((await visit("What's on", undefined, true)).items.find((i) => i.name === "What's on")?.journeyRoute).toBe('/calendar/');
  });

  it('does not follow a new window, download, conditional URL or simulated link', async () => {
    for (const name of ['Terms', 'Address', 'Shop', 'Relative', 'Download', 'New window', 'On hold', 'Javascript'])
      expect(
        (await visit(name)).items.some((i) => i.journeyRoute),
        name
      ).toBe(false);
  });
});
