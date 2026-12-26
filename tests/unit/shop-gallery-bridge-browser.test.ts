/**
 * A product's photos in the editor's preview (#7070), through the real preview bridge in a frame: the viewer a visitor
 * opens in Preview never stays over the page being edited, and in Edit the arrow keys leave the photo shown alone.
 */
import { existsSync } from 'node:fs';
import { chromium, type Browser, type Frame, type Page } from 'playwright';
import { afterAll, beforeAll, expect, describe, it } from 'vitest';
import { bridge } from './bridge-script';

const HOST = 'http://host.test';
const SITE = 'http://bridge.test';
const KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'];
/** The thumbnails and viewer as ShopGallery.svelte and ShopViewer.svelte mark them, and a count of the keys they hear. */
const FRAME = `<!doctype html><html><body><main data-so-node="s" data-so-ctx="page:p">
<button type="button" class="shop-gallery__thumbnail">One</button><dialog class="shop-viewer"><button type="button">Close</button></dialog></main>
<script>window.keys = []; document.querySelector('.shop-gallery__thumbnail').addEventListener('keydown', (e) => window.keys.push(e.key));</script>
<script type="module" src="/bridge.js"></script></body></html>`;

describe.skipIf(!existsSync(chromium.executablePath()))('a product’s photos in the preview', () => {
  let browser: Browser;
  let page: Page;
  let frame: Frame;
  const mode = async (to: 'edit' | 'preview') => {
    await page.evaluate(
      `document.querySelector('iframe').contentWindow.postMessage({ protocolVersion: 1, sessionId: 'so-test', type: 'mode', payload: { mode: '${to}' } }, '*')`
    );
    await frame.waitForSelector(`html[data-so-bridge="${to}"]`, { state: 'attached' });
  };
  beforeAll(async () => {
    browser = await chromium.launch({ headless: true, executablePath: chromium.executablePath() });
    page = await browser.newPage();
    await page.route('**/*', (route) => {
      const url = new URL(route.request().url());
      if (url.origin === SITE && url.pathname === '/bridge.js') return route.fulfill({ contentType: 'text/javascript', body: bridge });
      if (url.origin === SITE) return route.fulfill({ contentType: 'text/html', body: FRAME });
      return route.fulfill({
        contentType: 'text/html',
        body: `<!doctype html><title>host</title><iframe name="so-test" src="${SITE}/frame" style="width:700px;height:500px"></iframe>`
      });
    });
    await page.goto(`${HOST}/`);
    frame = page.frames().find((f) => f.name() === 'so-test')!;
    await frame.waitForSelector('html[data-so-editing]', { state: 'attached' });
  }, 30_000);
  afterAll(async () => {
    await browser?.close();
  });

  it('closes the viewer as the editor goes from Preview to Edit', async () => {
    await mode('preview');
    await frame.evaluate(`document.querySelector('.shop-viewer').showModal()`);
    await mode('edit');
    expect(await frame.evaluate(`document.querySelector('.shop-viewer').open`)).toBe(false);
  });

  it('hears the arrow keys on a thumbnail in Preview alone', async () => {
    const pressed = async () => {
      await frame.locator('.shop-gallery__thumbnail').focus();
      for (const key of KEYS) await page.keyboard.press(key);
      return frame.evaluate<string[]>('window.keys.splice(0)');
    };
    await mode('preview');
    expect(await pressed()).toEqual(KEYS);
    await mode('edit');
    expect(await pressed()).toEqual([]);
  });
});
