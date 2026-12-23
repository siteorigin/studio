/**
 * The Inspector's icon picker (#7053) in a real browser, over every icon: only the lines near the view are in the page
 * wherever it scrolls, the keyboard reaches icons that were not, one search covers both families and the filter narrows
 * it, and a Phosphor icon is listed once and chosen in the weight set beside the search, which is remembered.
 */
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { chromium, type Browser, type Page } from 'playwright';
import { build, type Rolldown } from 'vite';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { ICON_ORDER } from '@shared/icon-search';
import { iconDrawing } from '@shared/icons';
import { appCss } from './control-heights';
import '../../src/renderer/src/panels/prop-editors/icon-picker.tsx?raw';
import '../../src/renderer/src/components/WindowedRows.tsx?raw';

const SITE = 'http://icon-picker.test';
const ENTRY = `
import { createElement as h, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { IconPicker } from ${JSON.stringify(resolve('src/renderer/src/panels/prop-editors/icon-picker'))};
import { TooltipProvider } from ${JSON.stringify(resolve('src/renderer/src/components/Tooltip'))};
const Host = () => {
  const [value, setValue] = useState(new URLSearchParams(location.search).get('icon') ?? 'compass');
  window.__value = value;
  return h('div', { style: { width: 280, margin: 20 } }, h(IconPicker, { value, onChange: setValue }), h('input', { id: 'after' }));
};
createRoot(document.getElementById('root')).render(h(TooltipProvider, null, h(Host)));
`;

const BUILDER = `
const at = (path) => new Proxy(() => undefined, {
  get: (_t, k) => (typeof k === 'symbol' || k === 'then' ? undefined : at(path ? path + '.' + k : k)),
  apply: () => (path === 'on' ? () => {} : Promise.resolve(undefined))
});
window.builder = at('');
`;

async function bundle(): Promise<string> {
  const out = (await build({
    configFile: false,
    logLevel: 'silent',
    resolve: {
      alias: Object.fromEntries(
        ['shared', 'engine', 'generator', 'pipeline', 'catalogue', 'agent', 'runtime'].map((n) => [`@${n}`, resolve('src', n)])
      )
    },
    define: { 'process.env.NODE_ENV': '"development"' },
    plugins: [
      {
        name: 'icon-picker',
        enforce: 'pre',
        resolveId: (id, importer) =>
          id === '\0entry' ? id : id.endsWith('.css') && importer && existsSync(resolve(dirname(importer), id)) ? '\0empty' : null,
        load: (id) => (id === '\0entry' ? ENTRY : id === '\0empty' ? '' : null)
      }
    ],
    build: {
      write: false,
      minify: false,
      cssCodeSplit: false,
      rolldownOptions: { input: '\0entry', output: { format: 'iife', codeSplitting: false } }
    }
  })) as Rolldown.RolldownOutput | Rolldown.RolldownOutput[];
  const chunk = (Array.isArray(out) ? out[0] : out).output.find((o) => o.type === 'chunk');
  if (!chunk || chunk.type !== 'chunk') throw new Error('the icon picker did not bundle');
  return chunk.code;
}

describe.skipIf(!existsSync(chromium.executablePath()))('icon picker, in a browser', () => {
  let browser: Browser;
  let page: Page;
  let script: string;
  let css: string;
  const errors: string[] = [];
  beforeAll(async () => {
    [script, css] = [await bundle(), appCss('panels/Inspector.css')];
    browser = await chromium.launch({ headless: true });
  }, 180_000);
  afterAll(() => browser?.close());
  beforeEach(async () => {
    await page?.context().close();
    errors.length = 0;
    page = await (await browser.newContext({ viewport: { width: 700, height: 800 } })).newPage();
    await page.addInitScript(BUILDER);
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.route(`${SITE}/**`, (r) =>
      r.fulfill({
        contentType: 'text/html; charset=utf-8',
        body: `<!doctype html><html data-appearance="light"><head><style>${css}</style></head><body><div id="root"></div><script src="/app.js"></script></body></html>`
      })
    );
    await page.route(`${SITE}/app.js`, (r) => r.fulfill({ contentType: 'text/javascript; charset=utf-8', body: script }));
  });

  const open = async (icon = 'compass') => {
    await page.goto(`${SITE}/?icon=${encodeURIComponent(icon)}`);
    await page.locator('.insp-icon-btn').click();
    await tiles().first().waitFor();
  };
  const tiles = () => page.locator('.insp-icon-tile');
  const search = () => page.getByRole('searchbox', { name: 'Search icons' });
  const weight = () => page.getByRole('combobox', { name: 'Phosphor weight' });
  const filter = (name: string) => page.getByRole('radio', { name }).click();
  const value = () => page.evaluate<string>('window.__value');
  const focused = () => page.evaluate<string | undefined>('document.activeElement.dataset.icon');
  const status = () => page.locator('.insp-icon-pop [role="status"]').innerText();
  /** The icons in the list's view, and how many are in the page. */
  const view = () =>
    page.evaluate<{ seen: string[]; drawn: number }>(`(() => {
      const box = document.querySelector('.insp-icon-list').getBoundingClientRect();
      const all = [...document.querySelectorAll('.insp-icon-tile')];
      return { drawn: all.length, seen: all.filter((t) => { const r = t.getBoundingClientRect(); return r.bottom > box.top + 1 && r.top < box.bottom - 1; }).map((t) => t.dataset.icon) };
    })()`);

  it('opens on the current icon with only the lines near it drawn, and fills the view wherever it is scrolled', async () => {
    await open('ph:scissors-bold');
    expect((await view()).seen).toContain('ph:scissors');
    expect(await page.locator('[aria-selected="true"]').getAttribute('aria-label')).toBe('Scissors, Phosphor bold');
    for (const at of [0, 0.25, 0.5, 0.9, 1]) {
      await page.evaluate(`(() => { const l = document.querySelector('.insp-icon-list'); l.scrollTop = l.scrollHeight * ${at}; })()`);
      await expect.poll(async () => (await view()).seen.length, { message: `at ${at}` }).toBeGreaterThan(20);
      expect((await view()).drawn).toBeLessThan(300);
    }
    // The end of the list is the last icon there is.
    expect((await view()).seen).toContain(ICON_ORDER.at(-1));
    // Tiles are square, in even lines.
    const sizes = await page.evaluate<number[]>(
      `[...document.querySelectorAll('.insp-icon-tile')].map((t) => { const r = t.getBoundingClientRect(); return Math.abs(r.width - r.height); })`
    );
    expect(Math.max(...sizes)).toBeLessThan(1.5);
    expect(errors).toEqual([]);
  });

  it('takes the keyboard to icons that were not in the page, and Enter chooses the one it is on', async () => {
    await open();
    await search().press('ArrowDown');
    expect(await focused()).toBe('compass');
    await page.keyboard.press('End');
    expect(await focused()).toBe(ICON_ORDER.at(-1));
    await expect.poll(async () => (await view()).seen).toContain(ICON_ORDER.at(-1));
    await page.keyboard.press('Home');
    expect(await focused()).toBe(ICON_ORDER[0]);
    for (let i = 0; i < 12; i++) await page.keyboard.press('ArrowDown');
    const on = await focused();
    expect(ICON_ORDER.indexOf(on!)).toBeGreaterThan(40);
    expect((await view()).seen).toContain(on);
    await page.keyboard.press('Enter');
    await expect.poll(value).toBe(on);
    await expect.poll(() => page.evaluate('document.activeElement.className')).toContain('insp-icon-btn');
    expect(errors).toEqual([]);
  });

  it('finds icons in both families at once, and in the one chosen', async () => {
    await open();
    await search().fill('scissors');
    const icons = () => page.evaluate<string[]>(`[...document.querySelectorAll('.insp-icon-tile')].map((t) => t.dataset.icon)`);
    expect(await icons()).toEqual(expect.arrayContaining(['scissors', 'ph:scissors']));
    await filter('Phosphor');
    expect(await icons()).toEqual(['ph:scissors']);
    await filter('Lucide');
    expect(await icons()).toContain('scissors');
    expect((await icons()).some((k) => k.startsWith('ph:'))).toBe(false);
    // Weights are Phosphor's alone.
    expect(await weight().isDisabled()).toBe(true);
    await filter('Brands');
    expect(await page.locator('.insp-icon-empty').innerText()).toMatch(/No icons match “scissors”[\s\S]*Brands only/);
    await search().fill('');
    expect(await icons()).toContain('instagram');
    expect(await status()).toBe('35 icons.');
    expect(errors).toEqual([]);
  });

  it('lists a Phosphor icon once, chooses it in the weight shown, and opens in that weight again', async () => {
    await open();
    await search().fill('tooth');
    await weight().selectOption('duotone');
    const tooth = page.locator('[data-icon="ph:tooth"]');
    expect(await tooth.count()).toBe(1);
    expect(
      await page.evaluate(
        `[...document.querySelectorAll('[data-icon="ph:tooth"] path')].map((p) => [p.getAttribute('d'), p.getAttribute('opacity')])`
      )
    ).toEqual(iconDrawing('ph:tooth-duotone')!.map(([, a]) => [a.d, a.opacity ? String(a.opacity) : null]));
    await tooth.click();
    await expect.poll(value).toBe('ph:tooth-duotone');
    expect(await page.locator('.insp-icon-btn').innerText()).toContain('Tooth, Phosphor duotone');
    // Remembered for the next icon, whatever is chosen now; a Phosphor icon opens in its own weight.
    await open();
    expect(await weight().inputValue()).toBe('duotone');
    await open('ph:house-fill');
    expect(await weight().inputValue()).toBe('fill');
    // Another weight shows the same icon there, not yet chosen.
    await weight().selectOption('thin');
    expect(await page.locator('[aria-selected="true"]').count()).toBe(0);
    expect(await value()).toBe('ph:house-fill');
    await search().press('ArrowDown');
    expect(await focused()).toBe('ph:house');
    expect(errors).toEqual([]);
  });

  it('keeps focus on its icon, and lines to the width, as the window is resized', async () => {
    await open('ph:scissors');
    await search().press('ArrowDown');
    // Moved off the current icon, which is not where focus goes back to.
    await page.keyboard.press('ArrowRight');
    const on = (await focused())!;
    expect(on).toBe(ICON_ORDER[ICON_ORDER.indexOf('ph:scissors') + 1]);
    const columns = () =>
      page.evaluate<number>(`getComputedStyle(document.querySelector('.insp-icon-row')).gridTemplateColumns.split(' ').length`);
    const wide = await columns();
    await page.setViewportSize({ width: 220, height: 800 });
    await expect.poll(columns).toBeLessThan(wide);
    await expect.poll(focused).toBe(on);
    expect((await view()).seen).toContain(on);
    // Resized while nothing is found, the list comes back at its new width.
    await search().fill('zzzz');
    await page.setViewportSize({ width: 700, height: 800 });
    await search().fill('');
    await expect.poll(columns).toBe(wide);
    expect(errors).toEqual([]);
  });

  it('says Enter chooses the first result, in any weight', async () => {
    await open();
    await weight().selectOption('bold');
    await search().fill('ph:tooth');
    expect(await page.locator('.insp-icon-foot').innerText()).toMatch(/Tooth, Phosphor bold\s+Enter to choose/);
    await search().press('Enter');
    await expect.poll(value).toBe('ph:tooth-bold');
  });

  it('keeps every control in the Tab order, and goes on to the next field after the icons', async () => {
    await open();
    const at = () => page.evaluate<string>(`document.activeElement.getAttribute('aria-label') ?? document.activeElement.innerText`);
    expect(await at()).toBe('Search icons');
    await page.keyboard.press('Tab');
    expect(await at()).toBe('Phosphor weight');
    await page.keyboard.press('Tab');
    expect(await at()).toContain('All');
    await page.keyboard.press('Tab');
    expect(await focused()).toBe('compass');
    await page.keyboard.press('Tab');
    expect(await page.evaluate('document.activeElement.id')).toBe('after');
    expect(await page.locator('.insp-icon-pop').count()).toBe(0);
  });
});
