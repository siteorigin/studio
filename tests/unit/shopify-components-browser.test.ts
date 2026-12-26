/**
 * The native Shopify components as a visitor uses them, in a real browser (#3220): the website's own generated files,
 * bundled as they are, against a store that answers as Shopify does. Options move the price, stock and picture together
 * and a late answer never shows; a collection's sort, filters and place live in the address; buying goes through the
 * site's shared cart (#3221); merchant HTML never becomes markup. The editor's copies show samples when there is no store to read.
 */
import { existsSync } from 'node:fs';
import { posix } from 'node:path';
import { compile, compileModule } from 'svelte/compiler';
import { chromium, type Browser, type BrowserContextOptions, type Page } from 'playwright';
import { build, type Rolldown } from 'vite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { RUNTIME_DIR, generateProject } from '@generator/index';
import { defFile } from '@shared/component-paths';
import { createStarterState } from '@catalogue/starters';
import type { AssetRecord, ProjectState } from '@shared/types';
import type { ShopSamples } from '@shared/shop-samples';
import type { ShopifyConnection } from '@shared/shopify/connection';
import multiVariant from './fixtures/shopify/product.multi-variant.json';
import cartCreated from './fixtures/shopify/cart.create.json';
import collectionFixture from './fixtures/shopify/collection.json';
import { bridge } from './bridge-script';

const browserInstalled = existsSync(chromium.executablePath());
const ORIGIN = 'https://shop-site.test';
const STORE = 'https://candles.mock.shop/api';
const GEN = '\0gen:';
const MOCK: ShopifyConnection = {
  connectionId: 'demo',
  provider: 'shopify',
  mode: 'mock',
  shopDomain: 'candles.mock.shop',
  apiVersion: '2026-10'
};
/** The shared cart's file (generator/shopify-cart.ts), written for a site connected to a store. */
const CART_FILE = `${RUNTIME_DIR}/shopify-cart.svelte.js`;
/** What a page's layout gives the shared cart (cartConfigJs), set as `window.cartConfig` before the page runs. */
const CART_CONFIG = `window.cartConfig = ${JSON.stringify({ connection: MOCK, storageKey: 'so-cart-test', endpoint: null, checkout: 'demo', cartPage: null })};`;
/** The buyer's market (generator/shopify-market.ts), and what a page's layout gives it (marketConfigJs), as `window.marketConfig`. */
const MARKET_FILE = `${RUNTIME_DIR}/shopify-market.svelte.js`;
const MARKET_CONFIG = `window.marketConfig = ${JSON.stringify({ connection: MOCK, cookie: 'so-market-test', path: '/', fallback: null, endpoint: null, serverPages: false })};`;

const NAVIGATION = `
export const heard = [];
export const afterNavigate = (fn) => { heard.push(fn); };
export const beforeNavigate = () => {};
export const replaceState = (url) => history.replaceState({}, '', url);
export const goto = async () => {};
export const invalidate = async (what) => { (window.invalidated ??= []).push(String(what)); };
window.arrive = () => heard.forEach((fn) => fn({ shallow: false }));`;
const APP: Record<string, string> = {
  '$app/paths': "export const resolve = (p) => p; export const asset = (p) => '/' + p; export const base = '';",
  '$app/state':
    "export const page = { route: { id: '/' }, params: {}, state: {}, url: new URL(location.href) }; export const navigating = { type: null };",
  '$app/navigation': NAVIGATION
};

/** The showcase with a connection, so every component of the theme is installed, generated as the website or the editor has it. */
function site(shopify?: ShopifyConnection): ProjectState {
  const s = createStarterState('showcase', 'Shop', false, 'foundation');
  if (shopify) s.site.shopify = shopify;
  return s;
}

/** With `alone`, as the editor draws a component on its own (Insert's previews and thumbnails, Component Studio). */
async function bundle(state: ProjectState, instrument: boolean, alone = false): Promise<string> {
  const files = generateProject(state, { instrument, ...(alone ? { shopSamples: true } : {}) });
  const of = (id: string) => defFile(Object.values(state.components).find((c) => c.componentId === id)!);
  const ids = [
    'shop.product-details',
    'shop.product-gallery',
    'shop.product-grid',
    'shop.collection-filters',
    'shop.search',
    'shop.price',
    'shop.collection-grid'
  ];
  // The site's real shared cart around the components, as its layout makes it, when the site has one and the page asks.
  const cart = files.has(CART_FILE)
    ? `import { provideShopifyCart } from ${JSON.stringify(posix.relative('src/lib/harness', CART_FILE))};
	// In the buyer's market, as the layout's cart is (cartConfigJs).
	const cart = window.cartConfig ? provideShopifyCart({ ...window.cartConfig, market: () => window.market?.active }) : null;
	window.cartOpen = () => !!cart?.isOpen;
	// The control the cart was told opened its drawer, for the drawer to give focus back to (#6111).
	window.cartOpener = () => cart?.takeOpener() ?? null;`
    : '';
  // The buyer's market beside it, as the layout makes it after the cart, when the page asks for one.
  const market = files.has(MARKET_FILE)
    ? `import { provideShopifyMarket } from ${JSON.stringify(posix.relative('src/lib/harness', MARKET_FILE))};
	window.market = window.marketConfig ? provideShopifyMarket(window.marketConfig, cart) : null;`
    : '';
  const harness = `<script>
	${cart}
	${market}
	import Details from ${JSON.stringify('../../../' + of('shop.product-details'))};
	import Gallery from ${JSON.stringify('../../../' + of('shop.product-gallery'))};
	import Grid from ${JSON.stringify('../../../' + of('shop.product-grid'))};
	import Filters from ${JSON.stringify('../../../' + of('shop.collection-filters'))};
	import Search from ${JSON.stringify('../../../' + of('shop.search'))};
	import Price from ${JSON.stringify('../../../' + of('shop.price'))};
	import Card from ${JSON.stringify(posix.relative('src/lib/harness', `${RUNTIME_DIR}/ShopCard.svelte`))};
	import Collections from ${JSON.stringify('../../../' + of('shop.collection-grid'))};
	let { kind, props: first } = $props();
	let props = $state.raw(first);
	window.change = (next) => (props = next);
</script>
{#if kind === 'details'}<Details {...props} />
{:else if kind === 'gallery'}<Details {...props} variant_content="blocks">{#snippet slot_gallery()}<Gallery {...props.gallery} />{/snippet}</Details>
{:else if kind === 'grid'}<Grid {...props}>{#snippet slot_filters()}<Filters />{/snippet}</Grid>
{:else if kind === 'search'}<Search {...props} />
{:else if kind === 'card'}<Card {...props} />
{:else if kind === 'collections'}<Collections {...props} />
{:else}<Price />{/if}`;
  expect(ids.every((id) => files.has(of(id)))).toBe(true);
  files.set('src/lib/harness/Harness.svelte', harness);
  const entry = `import { mount } from 'svelte';\nimport Harness from ${JSON.stringify(GEN + 'src/lib/harness/Harness.svelte')};\nwindow.show = (kind, props) => mount(Harness, { target: document.getElementById('app'), props: { kind, props } });`;
  const out = (await build({
    configFile: false,
    logLevel: 'silent',
    plugins: [
      {
        name: 'site',
        enforce: 'pre',
        resolveId(id, importer) {
          if (id === '\0entry' || id.startsWith(GEN)) return id;
          if (Object.hasOwn(APP, id)) return `\0${id}`;
          if (!importer?.startsWith(GEN) || !id.startsWith('.')) return null;
          const path = posix.join(posix.dirname(importer.slice(GEN.length)), id);
          const found = [path, `${path}.ts`].find((f) => files.has(f));
          return found ? GEN + found : null;
        },
        load(id) {
          if (id === '\0entry') return entry;
          if (Object.hasOwn(APP, id.slice(1))) return APP[id.slice(1)];
          if (!id.startsWith(GEN)) return null;
          const path = id.slice(GEN.length);
          const source = files.get(path)!;
          if (path.endsWith('.ts')) return { code: source, moduleType: 'ts' };
          if (path.endsWith('.svelte.js'))
            return { code: compileModule(source, { filename: path, generate: 'client' }).js.code, moduleType: 'js' };
          return {
            code: path.endsWith('.svelte')
              ? compile(source, { filename: path, generate: 'client', runes: true, css: 'injected' }).js.code
              : source,
            moduleType: 'js'
          };
        }
      }
    ],
    build: { write: false, minify: false, rolldownOptions: { input: '\0entry', output: { format: 'esm', codeSplitting: false } } }
  })) as Rolldown.RolldownOutput | Rolldown.RolldownOutput[];
  const chunk = (Array.isArray(out) ? out[0] : out).output.find((o) => o.type === 'chunk');
  if (!chunk || chunk.type !== 'chunk') throw new Error('The site did not bundle');
  return chunk.code;
}

type Vars = Record<string, unknown> & {
  selectedOptions?: Array<{ name: string; value: string }>;
  first?: number;
  after?: string | null;
  filters?: unknown[];
  sortKey?: string;
  reverse?: boolean;
  id?: string;
  handle?: string;
};
/** What the store answers an operation with, after waiting as long as `wait` says, or until `hold` is let go. */
type Store = (op: string, v: Vars) => { data: unknown; wait?: number; hold?: Promise<void> } | null;

const image = (name: string) => ({ url: `https://cdn.shopify.com/${name}.png`, altText: name, width: 800, height: 800 });
/** The multi-variant fixture with a picture of each vessel color, and a description that tries to run something. */
const PRODUCT = (() => {
  const p = structuredClone(multiVariant.data.product) as unknown as Record<string, any>;
  for (const v of p.variants.nodes) v.image = image(v.selectedOptions[0].value.toLowerCase());
  p.images.nodes = [image('sand'), image('charcoal')];
  p.selectedOrFirstAvailableVariant = p.variants.nodes[0];
  Object.assign(p, {
    encodedVariantExistence: 'v1_0:0-2,1:0-2,',
    encodedVariantAvailability: 'v1_0:0-2,1:0-1,',
    requiresSellingPlan: false,
    descriptionHtml:
      '<p>Hand <b>poured</b><img src=x onerror="window.hacked=1"><script>window.hacked=1</scr' +
      'ipt><a href="javascript:window.hacked=1">bad</a></p>'
  });
  return p;
})();
/** What the store's pictures are when a test asks for them. */
const PICTURE =
  '<svg xmlns="http://www.w3.org/2000/svg" width="4096" height="4096" viewBox="0 0 8 8"><path fill="#8a9" d="M0 0h8v8H0z"/></svg>';
const BINDING = { kind: 'product', connectionId: 'demo', id: PRODUCT.id, handle: PRODUCT.handle };

const COLLECTION = collectionFixture.data.collection as unknown as Record<string, any>;
const NAMES = Array.from({ length: 5 }, (_, i) => ({
  ...COLLECTION.products.nodes[0],
  id: `gid://shopify/Product/${100 + i}`,
  handle: `candle-${i + 1}`,
  title: `Candle ${i + 1}`
}));
const IN_STOCK = '{"available":true}';
const collectionStore: Store = (op, v) => {
  if (op !== 'GetCollection') return null;
  const nodes = (v.filters?.length ? NAMES.slice(0, 1) : v.sortKey === 'PRICE' && v.reverse ? [...NAMES].reverse() : NAMES).slice(
    v.after ? Number(v.after) : 0
  );
  const first = v.first ?? 2;
  const end = (v.after ? Number(v.after) : 0) + first;
  return {
    data: {
      collection: {
        ...COLLECTION,
        products: {
          filters: [
            {
              id: 'availability',
              label: 'Availability',
              type: 'LIST',
              values: [{ id: 'in', label: 'In stock', count: 1, input: IN_STOCK }]
            },
            {
              id: 'price',
              label: 'Price',
              type: 'PRICE_RANGE',
              values: [{ id: 'range', label: 'Price', count: 5, input: '{"price":{"min":0,"max":50}}' }]
            }
          ],
          pageInfo: { hasNextPage: nodes.length > first, endCursor: String(end) },
          nodes: nodes.slice(0, first)
        }
      }
    }
  };
};
const COLLECTION_BINDING = { kind: 'collection', connectionId: 'demo', id: COLLECTION.id, handle: 'candles' };

/** A bakery's own sample shop (#5045): its collections, a cover from the project's images, and products with and without options. */
const BAKERY: ShopSamples = {
  collections: [
    { id: 'gid://shopify/Collection/1', handle: 'bread', title: 'Bread', image: { assetId: 'img-bread' }, products: ['sourdough', 'rye'] },
    { handle: 'pastries', title: 'Pastries', products: ['croissant'] },
    { handle: 'cakes', title: 'Cakes' }
  ],
  products: [
    {
      handle: 'sourdough',
      title: 'Sourdough loaf',
      price: '8.5',
      images: [{ url: 'https://example.com/sourdough.jpg', alt: 'A loaf' }],
      options: [{ name: 'Loaf size and how it is sliced for you', values: ['Small, sliced', 'Large, whole'] }]
    },
    { handle: 'rye', title: 'Dark rye', price: '9', available: false },
    { handle: 'croissant', title: 'Butter croissant', price: '3.2' }
  ]
};
/** The bakery, with no store, its cover one of the project's own pictures. */
function bakery(): ProjectState {
  const s = site();
  s.assets.assets['img-bread'] = {
    id: 'img-bread',
    name: 'bread.webp',
    file: 'static/images/bread.webp',
    mime: 'image/webp',
    kind: 'image',
    bytes: 100,
    width: 800,
    height: 600,
    hash: 'bread'
  } as AssetRecord;
  s.site.shopSamples = structuredClone(BAKERY);
  return s;
}
/** A binding a site kept from a store it is no longer connected to: its ID is the store's, not the samples'. */
const bound = (
  kind: 'collection' | 'product',
  handle: string,
  id = `gid://shopify/${kind === 'product' ? 'Product' : 'Collection'}/999`
) => ({
  kind,
  connectionId: 'gone',
  id,
  handle
});

describe.skipIf(!browserInstalled)('the shop components in a browser', () => {
  let browser: Browser;
  let website: string;
  let editor: string;
  let editorWithStore: string;
  let editorAlone: string;
  let editorAloneWithStore: string;
  let editorBakery: string;
  let editorShelves: string;
  beforeAll(async () => {
    // A site that supplies its collections and no products.
    const shelves = site();
    shelves.site.shopSamples = { collections: [{ handle: 'bread', title: 'Bread' }] };
    [website, editor, editorWithStore, editorAlone, editorAloneWithStore, editorBakery, editorShelves] = await Promise.all([
      bundle(site(MOCK), false),
      bundle(site(), true),
      bundle(site(MOCK), true),
      bundle(site(), true, true),
      bundle(site(MOCK), true, true),
      bundle(bakery(), true),
      bundle(shelves, true)
    ]);
    browser = await chromium.launch({ headless: true, executablePath: chromium.executablePath() });
  }, 120_000);
  afterAll(async () => {
    await browser?.close();
  });

  async function open(
    kind: string,
    props: Record<string, unknown>,
    store: Store,
    /** `pictures` answers the store's pictures; `html` stands in for the page's own; `context` is the browser's (a phone's touch). */
    opts: { path?: string; script?: string; prepare?: string; pictures?: boolean; html?: string; context?: BrowserContextOptions } = {}
  ) {
    const page = await browser.newPage(opts.context);
    const pictures: string[] = [];
    const asked: Array<{ op: string; v: Vars }> = [];
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('**/*', async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin === ORIGIN && url.pathname === '/bridge.js') return route.fulfill({ contentType: 'text/javascript', body: bridge });
      if (url.origin === ORIGIN && url.pathname === '/host')
        return route.fulfill({
          contentType: 'text/html',
          body: '<!doctype html><meta name="viewport" content="width=device-width"><body style="margin:0"><iframe name="so-test" src="/site" style="width:360px;height:740px;border:0"></iframe></body>'
        });
      if (url.origin === ORIGIN)
        return url.pathname === '/app.js'
          ? route.fulfill({ contentType: 'text/javascript', body: opts.script ?? website })
          : route.fulfill({
              contentType: 'text/html',
              body: opts.html ?? '<!doctype html><html lang="en-US"><body><div id="app"></div></body></html>'
            });
      if (opts.pictures && url.hostname === 'cdn.shopify.com') {
        pictures.push(url.href);
        return route.fulfill({ contentType: 'image/svg+xml', body: PICTURE });
      }
      if (request.url() !== STORE) return route.abort();
      const body = request.postDataJSON() as { query: string; variables: Vars };
      const op = /(?:query|mutation) (\w+)/.exec(body.query)![1];
      asked.push({ op, v: body.variables });
      const answer = store(op, body.variables);
      if (!answer) return route.abort();
      if (answer.wait) await new Promise((r) => setTimeout(r, answer.wait));
      await answer.hold;
      await route
        .fulfill({
          contentType: 'application/json',
          headers: { 'access-control-allow-origin': '*' },
          body: JSON.stringify({ data: answer.data })
        })
        .catch(() => undefined);
    });
    const load = async (path: string) => {
      await page.goto(ORIGIN + path);
      if (opts.prepare) await page.evaluate(opts.prepare);
      await page.addScriptTag({ url: '/app.js', type: 'module' });
      await page.waitForFunction('typeof window.show === "function"');
      await page.evaluate(`window.show(${JSON.stringify(kind)}, ${JSON.stringify(props)})`);
    };
    await load(opts.path ?? '/');
    return { page, asked, errors, load, pictures };
  }

  /** Long enough for what was just done to have been drawn, and a request it makes sent. */
  const settled = (page: Page) => page.evaluate('new Promise((done) => requestAnimationFrame(() => setTimeout(done, 50)))');
  const pick = (page: Page, value: string) => page.getByRole('radio', { name: value }).check({ force: true });
  const text = (page: Page, selector: string) => page.locator(selector).innerText();

  it('moves the price, compare-at, stock and picture together, and will not sell a sold-out combination', async () => {
    const { page, errors } = await open('details', { product: BINDING }, () => ({ data: { product: PRODUCT } }));
    try {
      await page.getByRole('heading', { name: 'Deep Orange Soy Candle' }).waitFor();
      const add = page.locator('.shop-buy__button');
      expect(await page.locator('.shop-gallery__image').getAttribute('src')).toContain('/sand.png');
      expect(await text(page, '.shop-price')).toBe('$25.00');
      expect(await add.isEnabled()).toBe(true);
      await pick(page, 'Satin');
      expect(await text(page, '.shop-price')).toMatch(/\$25\.00\s*Regular price\s*\$30\.00/);
      await pick(page, 'Charcoal');
      expect(await text(page, '.shop-price')).toBe('$26.25');
      expect(await page.locator('.shop-gallery__image').getAttribute('src')).toContain('/charcoal.png');
      await pick(page, 'Glazed');
      expect(await text(page, '.shop-buy__stock')).toContain('Sold out');
      expect(await add.isDisabled()).toBe(true);
      // Told in words beside the choice, not by color alone; and each option is a fieldset with its legend.
      expect(await page.locator('.shop-options__value', { hasText: 'Glazed' }).innerText()).toContain('Sold out');
      expect(await page.locator('fieldset > legend').count()).toBe(2);
      expect(await page.locator('.shop-buy__stock').getAttribute('role')).toBe('status');
      expect(errors).toEqual([]);
    } finally {
      await page.close();
    }
  });

  it('chooses with the keyboard', async () => {
    const { page } = await open('details', { product: BINDING }, () => ({ data: { product: PRODUCT } }));
    try {
      await page.getByRole('radio', { name: 'Sand' }).focus();
      await page.keyboard.press('ArrowRight');
      expect(await text(page, '.shop-price')).toBe('$26.25');
    } finally {
      await page.close();
    }
  });

  it('asks for a variant past those read, and shows only the last choice’s answer', async () => {
    const all = PRODUCT.variants.nodes as Array<Record<string, any>>;
    const many = { ...PRODUCT, variants: { nodes: all.slice(0, 1), pageInfo: { hasNextPage: true, endCursor: 'x' } } };
    const { page, asked } = await open('details', { product: BINDING }, (op, v) => {
      if (op === 'GetProduct') return { data: { product: many } };
      const found = all.find((x) =>
        x.selectedOptions.every((o: { name: string; value: string }) =>
          v.selectedOptions!.some((s) => s.name === o.name && s.value === o.value)
        )
      );
      // The first choice's answer comes long after the second's.
      return {
        data: { product: { id: PRODUCT.id, variantBySelectedOptions: found } },
        wait: v.selectedOptions![0].value === 'Charcoal' ? 600 : 0
      };
    });
    try {
      await page.getByRole('heading', { name: 'Deep Orange Soy Candle' }).waitFor();
      await pick(page, 'Charcoal');
      expect(await page.locator('.shop-buy__button').isDisabled()).toBe(true);
      await pick(page, 'Sand');
      await pick(page, 'Satin');
      await expect.poll(() => text(page, '.shop-price')).toMatch(/\$25\.00.*\$30\.00/s);
      await new Promise((r) => setTimeout(r, 800));
      expect(await text(page, '.shop-price')).toMatch(/\$25\.00.*\$30\.00/s);
      expect(asked.filter((a) => a.op === 'GetProductVariant').at(-1)!.v.selectedOptions).toEqual([
        { name: 'Vessel Color', value: 'Sand' },
        { name: 'Wax Finish', value: 'Satin' }
      ]);
    } finally {
      await page.close();
    }
  });

  it('buys through the site’s shared cart, opening it, and says when the site has no cart', async () => {
    for (const [prepare, said] of [
      [CART_CONFIG, 'Added to cart.'],
      ['0', 'The cart is not available here yet.']
    ]) {
      const { page, asked } = await open(
        'details',
        { product: BINDING },
        (op) => (op === 'CreateCart' ? { data: cartCreated.data } : { data: { product: PRODUCT } }),
        { prepare }
      );
      try {
        await page.getByRole('button', { name: 'Increase quantity' }).click();
        // By keyboard, as #6111 was found.
        await page.locator('.shop-buy__button').focus();
        await page.keyboard.press('Enter');
        await expect.poll(() => text(page, '.shop-buy__result')).toBe(said);
        const made = asked.filter((a) => a.op === 'CreateCart').map((a) => (a.v.input as { lines: unknown }).lines);
        expect(made).toEqual(said.startsWith('Added') ? [[{ merchandiseId: PRODUCT.variants.nodes[0].id, quantity: 2 }]] : []);
        expect(await page.evaluate('!!window.cartOpen?.()')).toBe(said.startsWith('Added'));
        // The button pressed, disabled while the add was on its way, is what the drawer gives focus back to (#6111).
        if (said.startsWith('Added'))
          expect(await page.evaluate("window.cartOpener() === document.querySelector('.shop-buy__button')")).toBe(true);
      } finally {
        await page.close();
      }
    }
  });

  it('shows a description without running or keeping anything it should not', async () => {
    const { page } = await open('details', { product: BINDING }, () => ({ data: { product: PRODUCT } }));
    try {
      const html = await page.locator('.shop-description').innerHTML();
      expect(html).toContain('<strong');
      expect(html).not.toMatch(/<(?:img|script)|javascript:|onerror/i);
      expect(await page.evaluate('window.hacked')).toBeUndefined();
    } finally {
      await page.close();
    }
  });

  it('pages, sorts and filters a collection by Shopify’s answers, and comes back to the same list from its address', async () => {
    const { page, asked, load, errors } = await open(
      'grid',
      { collection: COLLECTION_BINDING, pageSize: 2, quickAdd: true },
      collectionStore,
      { path: '/shop/' }
    );
    const titles = () => page.locator('.shop-card__title').allInnerTexts();
    try {
      await expect.poll(titles).toEqual(['Candle 1', 'Candle 2']);
      await page.getByRole('button', { name: 'Show more' }).click();
      await expect.poll(titles).toEqual(['Candle 1', 'Candle 2', 'Candle 3', 'Candle 4']);
      expect(new URL(page.url()).searchParams.get('candles.show')).toBe('4');
      // The longer list is kept as the list the address names: nothing asked for it again, once the grid has settled.
      await expect.poll(() => page.locator('[aria-busy="true"]').count()).toBe(0);
      await settled(page);
      await settled(page);
      expect(asked.filter((a) => a.op === 'GetCollection').map((a) => a.v.first)).toEqual([2, 2]);
      // A product and back: the address brings the same products, in one request.
      const address = page.url();
      const before = asked.length;
      await load(new URL(address).pathname + new URL(address).search);
      await expect.poll(titles).toEqual(['Candle 1', 'Candle 2', 'Candle 3', 'Candle 4']);
      expect(asked.slice(before).map((a) => a.v.first)).toEqual([4]);
      await page.getByRole('combobox', { name: 'Sort by' }).selectOption('price-down');
      await expect.poll(titles).toEqual(['Candle 5', 'Candle 4']);
      await page.getByRole('checkbox', { name: /In stock/ }).check();
      await expect.poll(titles).toEqual(['Candle 1']);
      expect(asked.at(-1)!.v.filters).toEqual([{ available: true }]);
      expect(new URL(page.url()).searchParams.getAll('candles.filter')).toEqual([IN_STOCK]);
      // A card's link goes to the product's page, and its button is never inside it.
      expect(await page.locator('.shop-card__link').first().getAttribute('href')).toBe('/products/candle-1');
      expect(await page.locator('a button, button a').count()).toBe(0);
      expect(errors).toEqual([]);
    } finally {
      await page.close();
    }
  });

  it('never sells one product on another’s page while that is read', async () => {
    const other = { ...PRODUCT, id: 'gid://shopify/Product/2', handle: 'other', title: 'Other candle' };
    let release = () => {};
    const held = new Promise<void>((r) => (release = r));
    const { page, asked } = await open('details', { product: BINDING }, (op, v) => ({
      data: { product: v.id === other.id ? other : PRODUCT },
      hold: v.id === other.id ? held : undefined
    }));
    try {
      await page.getByRole('heading', { name: 'Deep Orange Soy Candle' }).waitFor();
      await page.evaluate(`window.change(${JSON.stringify({ product: { ...BINDING, id: other.id, handle: 'other' } })})`);
      await expect.poll(() => asked.length).toBe(2);
      expect(await page.locator('.shop-buy__button:enabled').count()).toBe(0);
      expect(await page.getByRole('heading', { name: 'Deep Orange Soy Candle' }).count()).toBe(0);
      release();
      await page.getByRole('heading', { name: 'Other candle' }).waitFor();
      expect(await page.locator('.shop-buy__button').isEnabled()).toBe(true);
    } finally {
      release();
      await page.close();
    }
  });

  it('forgets a picked thumbnail when another variant is chosen', async () => {
    const { page } = await open('details', { product: BINDING }, () => ({ data: { product: PRODUCT } }));
    const src = () => page.locator('.shop-gallery__image').getAttribute('src');
    try {
      await page.locator('.shop-gallery button').last().click();
      await expect.poll(src).toContain('/charcoal.png');
      await pick(page, 'Charcoal');
      await pick(page, 'Sand');
      await expect.poll(src).toContain('/sand.png');
    } finally {
      await page.close();
    }
  });

  describe('a product’s photos (#7070)', () => {
    /** Canvas Sneakers' five 4096 px originals, the first two of them the two colors' own. */
    const PHOTOS = ['sand', 'charcoal', 'sole', 'heel', 'weave'];
    const photo = (name: string) => ({ ...image(name), width: 4096, height: 4096 });
    const product = (names = PHOTOS) => {
      const p = structuredClone(PRODUCT);
      for (const v of p.variants.nodes) v.image = names.length ? photo(v.selectedOptions[0].value.toLowerCase()) : null;
      p.images.nodes = names.map(photo);
      p.featuredImage = p.images.nodes[0] ?? null;
      p.selectedOrFirstAvailableVariant = p.variants.nodes[0];
      return p;
    };
    const HTML = (dir = 'ltr') =>
      `<!doctype html><html lang="en-US" dir="${dir}"><meta name="viewport" content="width=device-width"><style>.so-visually-hidden{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}body{margin:0 20px;padding-bottom:3000px}</style><body><div id="app"></div></body></html>`;
    const gallery = (
      opts: { props?: Record<string, unknown>; names?: string[]; kind?: string; dir?: string; context?: BrowserContextOptions } = {}
    ) =>
      open(opts.kind ?? 'gallery', { product: BINDING, ...opts.props }, () => ({ data: { product: product(opts.names) } }), {
        pictures: true,
        html: HTML(opts.dir),
        context: opts.context ?? { viewport: { width: 1280, height: 800 } }
      });
    const PHONE: BrowserContextOptions = { viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 };
    const opener = (page: Page) => page.getByRole('button', { name: /View full image$/ });
    const viewer = (page: Page) => page.locator('dialog.shop-viewer');
    /** Until the viewer shows its photo. */
    const opened = (page: Page) => page.locator('.shop-viewer__image').waitFor({ state: 'attached' });
    const button = (page: Page, name: string) => viewer(page).getByRole('button', { name, exact: true });
    /** The photo the page shows, by its alternative text. */
    const shown = (page: Page) => page.locator('.shop-gallery__image').first().getAttribute('alt');
    const full = (page: Page) => page.locator('.shop-viewer__image').getAttribute('alt');
    const focused = (page: Page) =>
      page.evaluate<string>('document.activeElement.getAttribute("aria-label") ?? document.activeElement.textContent.trim()');
    /** How the viewer shows its photo: its scale and how far it is moved. */
    const at = (page: Page) =>
      page.evaluate<{ scale: number; x: number; y: number }>(
        `(() => { const [, x, y, s] = /translate\\((.*?)px, (.*?)px\\) scale\\((.*?)\\)/.exec(document.querySelector('.shop-viewer__image').style.transform); return { scale: +s, x: +x, y: +y }; })()`
      );
    type Finger = [x: number, y: number];
    /** Fingers put down at the first places and moved through the others, as a phone's screen reports them. */
    async function touch(page: Page, ...path: Finger[][]) {
      const cdp = await page.context().newCDPSession(page);
      const points = (fingers: Finger[]) => fingers.map(([x, y], id) => ({ x, y, id }));
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points(path[0]) });
      for (const [i, to] of path.slice(1).entries())
        for (let step = 1; step <= 5; step++)
          await cdp.send('Input.dispatchTouchEvent', {
            type: 'touchMove',
            touchPoints: points(
              to.map(([x, y], f) => [path[i][f][0] + ((x - path[i][f][0]) * step) / 5, path[i][f][1] + ((y - path[i][f][1]) * step) / 5])
            )
          });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await settled(page);
    }

    for (const kind of ['details', 'gallery'])
      it(`goes along the thumbnails with the arrow keys, as one Tab stop, in ${kind}`, async () => {
        const { page, errors } = await gallery({ kind });
        try {
          await opener(page).focus();
          expect(await focused(page)).toContain('View full image');
          await page.keyboard.press('Tab');
          expect(await focused(page)).toBe('Show image 1 of 5, sand');
          await page.keyboard.press('ArrowRight');
          expect([await focused(page), await shown(page)]).toEqual(['Show image 2 of 5, charcoal', 'charcoal']);
          await page.keyboard.press('End');
          expect([await focused(page), await shown(page)]).toEqual(['Show image 5 of 5, weave', 'weave']);
          await page.keyboard.press('ArrowRight');
          expect([await focused(page), await shown(page)]).toEqual(['Show image 1 of 5, sand', 'sand']);
          await page.keyboard.press('ArrowLeft');
          expect([await focused(page), await shown(page)]).toEqual(['Show image 5 of 5, weave', 'weave']);
          await page.keyboard.press('Home');
          expect(await shown(page)).toBe('sand');
          // Down is the page's, along a row.
          await page.keyboard.press('ArrowDown');
          expect(await shown(page)).toBe('sand');
          await page.keyboard.press('ArrowRight');
          expect(await page.locator('.shop-gallery__thumbnail[tabindex="0"]').count()).toBe(1);
          expect(await page.locator('.shop-gallery__thumbnail[aria-pressed="true"]').getAttribute('tabindex')).toBe('0');
          // The variant is as it was, and choosing another shows its photo.
          expect(await page.getByRole('radio', { name: 'Sand' }).count()).toBe(kind === 'details' ? 1 : 0);
          if (kind === 'details') {
            expect(await page.getByRole('radio', { name: 'Sand' }).isChecked()).toBe(true);
            await page.keyboard.press('End');
            await pick(page, 'Charcoal');
            expect(await shown(page)).toBe('charcoal');
          }
          expect(errors).toEqual([]);
        } finally {
          await page.close();
        }
      });

    it('presses a thumbnail with Enter and Space', async () => {
      const { page } = await gallery();
      try {
        const third = page.getByRole('button', { name: 'Show image 3 of 5' });
        await third.focus();
        await page.keyboard.press('Enter');
        expect(await shown(page)).toBe('sole');
        await page.getByRole('button', { name: 'Show image 4 of 5' }).focus();
        await page.keyboard.press('Space');
        expect(await shown(page)).toBe('heel');
      } finally {
        await page.close();
      }
    });

    it('opens the photo whole, moves between photos, and gives the page back as it was', async () => {
      const { page, errors } = await gallery();
      try {
        await opener(page).focus();
        await page.evaluate('scrollTo(0, 120)');
        await page.keyboard.press('Enter');
        await opened(page);
        expect(await focused(page)).toBe('Close');
        expect(await page.evaluate('getComputedStyle(document.querySelector(".shop-viewer__image")).objectFit')).toBe('contain');
        expect(await text(page, '.shop-viewer__count')).toContain('1 of 5');
        expect(await at(page)).toEqual({ scale: 1, x: 0, y: 0 });
        await page.keyboard.press('ArrowRight');
        await page.keyboard.press('ArrowRight');
        expect([await full(page), await text(page, '.shop-viewer__count')]).toEqual(['sole', expect.stringMatching(/^sole,\s+3 of 5$/)]);
        await page.keyboard.press('ArrowLeft');
        expect(await full(page)).toBe('charcoal');
        await button(page, 'Next image').click();
        await button(page, 'Next image').click();
        await button(page, 'Previous image').click();
        expect(await full(page)).toBe('sole');
        // The Tab key goes round the viewer's own buttons, either way.
        await button(page, 'Next image').focus();
        await page.keyboard.press('Tab');
        expect(await focused(page)).toBe('Zoom in');
        await page.keyboard.press('Shift+Tab');
        expect(await focused(page)).toBe('Next image');
        await page.keyboard.press('Shift+Tab');
        expect(await focused(page)).toBe('Previous image');
        await page.keyboard.press('Escape');
        await expect.poll(() => viewer(page).count()).toBe(0);
        expect(await focused(page)).toContain('View full image');
        expect(await page.evaluate('scrollY')).toBe(120);
        expect(await shown(page)).toBe('sole');
        expect(await page.locator('[aria-pressed="true"]').getAttribute('aria-label')).toBe('Show image 3 of 5, sole');
        // At a place on the screen: Playwright's own click scrolls to what it presses.
        await page.mouse.click(300, 300);
        await opened(page);
        await page.mouse.click(1246, 34);
        await expect.poll(() => focused(page)).toContain('View full image');
        expect(await page.evaluate('scrollY')).toBe(120);
        expect(errors).toEqual([]);
      } finally {
        await page.close();
      }
    });

    it('reads a larger file only once the photo is enlarged, and starts each photo whole', async () => {
      const { page, pictures } = await gallery();
      const widest = () => Math.max(...pictures.map((p) => Number(new URL(p).searchParams.get('width'))));
      try {
        await opener(page).click();
        await opened(page);
        await settled(page);
        expect(widest()).toBeLessThanOrEqual(960);
        expect(await button(page, 'Fit to screen').getAttribute('aria-disabled')).toBe('true');
        // Pressed on past the end, where it is off and does nothing.
        for (let i = 0; i < 8; i++) await button(page, 'Zoom in').click({ force: true });
        const most = await at(page);
        expect(most.scale).toBeGreaterThan(5);
        expect(await button(page, 'Zoom in').getAttribute('aria-disabled')).toBe('true');
        // To the original's own pixels, and no further.
        const stage = (await page.locator('.shop-viewer__stage').boundingBox())!;
        expect(most.scale).toBeCloseTo(4096 / stage.height, 1);
        await expect.poll(widest).toBe(4096);
        // Up and Down, and Shift with Left and Right, move over it; Left and Right alone go to another photo, whole.
        await page.keyboard.press('ArrowDown');
        await page.keyboard.press('Shift+ArrowRight');
        expect(await at(page)).toEqual({ scale: most.scale, x: -80, y: -80 });
        await page.keyboard.press('ArrowRight');
        expect([await full(page), await at(page)]).toEqual(['charcoal', { scale: 1, x: 0, y: 0 }]);
        await button(page, 'Zoom in').click();
        await button(page, 'Fit to screen').click();
        expect(await at(page)).toEqual({ scale: 1, x: 0, y: 0 });
      } finally {
        await page.close();
      }
    });

    it('moves the enlarged photo with the mouse, never past its edge, and enlarges it where it is clicked', async () => {
      const { page } = await gallery();
      try {
        await opener(page).click();
        await opened(page);
        await page.mouse.click(740, 400);
        const first = await at(page);
        expect(first.scale).toBe(2.5);
        expect(first.x).toBeCloseTo(-150, 0);
        await page.mouse.move(640, 400);
        await page.mouse.down();
        await page.mouse.move(700, 420, { steps: 4 });
        await page.mouse.up();
        const moved = await at(page);
        expect([moved.scale, Math.round(moved.x - first.x), Math.round(moved.y - first.y)]).toEqual([2.5, 60, 20]);
        await page.mouse.down();
        await page.mouse.move(5000, 420, { steps: 4 });
        await page.mouse.up();
        // The photo is as tall as the stage, whole: enlarged, its left edge stops at the screen's.
        const stage = (await page.locator('.shop-viewer__stage').boundingBox())!;
        expect(stage.width / 2 + (await at(page)).x - (stage.height * 2.5) / 2).toBeCloseTo(0, 0);
        await page.mouse.move(640, 400);
        await page.mouse.down();
        await page.mouse.move(640, -5000, { steps: 4 });
        await page.mouse.up();
        expect(stage.height / 2 + (await at(page)).y + (stage.height * 2.5) / 2).toBeCloseTo(stage.height, 0);
        expect(await full(page)).toBe('sand');
      } finally {
        await page.close();
      }
    });

    it('swipes between photos on a phone, and leaves an upright drag to the page', async () => {
      const { page, errors } = await gallery({ context: PHONE });
      try {
        await opener(page).waitFor();
        await touch(page, [[280, 200]], [[80, 210]]);
        expect(await shown(page)).toBe('charcoal');
        expect(await viewer(page).count()).toBe(0);
        expect(await text(page, '.shop-gallery [role="status"]')).toBe('charcoal, 2 of 5');
        await touch(page, [[80, 200]], [[280, 205]]);
        expect(await shown(page)).toBe('sand');
        // Further up than across, though far enough across to be a swipe on its own.
        await touch(page, [[180, 280]], [[240, 100]]);
        expect(await shown(page)).toBe('sand');
        await expect.poll(() => page.evaluate('scrollY')).toBeGreaterThan(50);
        await page.evaluate('scrollTo(0, 0)');
        await settled(page);
        await page.touchscreen.tap(180, 200);
        await opened(page);
        await touch(page, [[280, 370]], [[80, 380]]);
        expect(await full(page)).toBe('charcoal');
        // Two fingers enlarge it; one then moves it, and never changes the photo.
        await touch(
          page,
          [
            [160, 370],
            [200, 370]
          ],
          [
            [80, 370],
            [280, 370]
          ]
        );
        const pinched = await at(page);
        expect(pinched.scale).toBeGreaterThan(3);
        await touch(page, [[280, 370]], [[80, 370]]);
        expect(await full(page)).toBe('charcoal');
        expect((await at(page)).x).toBeLessThan(pinched.x - 100);
        // Pinched back, it is whole again, and swipes again.
        await touch(
          page,
          [
            [20, 370],
            [340, 370]
          ],
          [
            [170, 370],
            [190, 370]
          ]
        );
        expect(await at(page)).toEqual({ scale: 1, x: 0, y: 0 });
        await touch(page, [[280, 370]], [[80, 370]]);
        expect(await full(page)).toBe('sole');
        expect(errors).toEqual([]);
      } finally {
        await page.close();
      }
    });

    it('reads larger copies of a photo whose address already names a width, and keeps the last that loaded when one fails', async () => {
      const sized = product(['sand']);
      sized.images.nodes[0].url += '?width=720';
      for (const v of sized.variants.nodes) v.image = sized.images.nodes[0];
      sized.featuredImage = sized.images.nodes[0];
      const { page } = await open('gallery', { product: BINDING }, () => ({ data: { product: sized } }), { pictures: true, html: HTML() });
      const drawn = () => page.evaluate<string>(`document.querySelector('.shop-viewer__image').currentSrc`);
      try {
        await opener(page).click();
        await opened(page);
        await page.route(/width=4096/, (route) => route.abort());
        await page.keyboard.press('+');
        await expect.poll(async () => Number(new URL(await drawn()).searchParams.get('width'))).toBeGreaterThan(960);
        for (let i = 0; i < 5; i++) await page.keyboard.press('+');
        await expect.poll(async () => Number(new URL(await drawn()).searchParams.get('width'))).toBeLessThan(4096);
        expect(Number(new URL(await drawn()).searchParams.get('width'))).toBeGreaterThan(960);
        await expect.poll(() => page.evaluate(`document.querySelector('.shop-viewer__image').naturalWidth > 0`)).toBe(true);
      } finally {
        await page.close();
      }
    });

    for (const kind of ['details', 'gallery']) {
      it(`opens, moves between photos and closes on the exported website, in ${kind}`, async () => {
        const { page, errors } = await gallery({ kind, context: PHONE });
        try {
          await opener(page).tap();
          await opened(page);
          await button(page, 'Next image').tap();
          expect(await full(page)).toBe('charcoal');
          await button(page, 'Close').tap();
          await expect.poll(() => viewer(page).count()).toBe(0);
          expect(await shown(page)).toBe('charcoal');
          expect(errors).toEqual([]);
        } finally {
          await page.close();
        }
      });

      it(`does the same in the editor's preview frame, and leaves its photos alone in Edit, in ${kind}`, async () => {
        const { page, errors } = await open(kind, { product: BINDING }, () => ({ data: { product: product() } }), {
          pictures: true,
          html: HTML(),
          script: editorWithStore,
          context: PHONE
        });
        // The same page in a frame, beside the real bridge, as the editor's canvas has it.
        await page.goto(`${ORIGIN}/host`);
        await expect.poll(() => page.frame({ name: 'so-test' })?.url()).toBe(`${ORIGIN}/site`);
        const frame = page.frame({ name: 'so-test' })!;
        await frame.waitForLoadState();
        const mode = async (to: 'edit' | 'preview') => {
          await page.evaluate(
            `document.querySelector('iframe').contentWindow.postMessage(${JSON.stringify({ protocolVersion: 1, sessionId: 'so-test', type: 'mode', payload: { mode: to } })}, '*')`
          );
          await frame.waitForSelector(`html[data-so-bridge="${to}"]`, { state: 'attached' });
        };
        const photo = () => frame.locator('.shop-gallery__image').getAttribute('alt');
        const press = frame.getByRole('button', { name: /View full image$/ });
        const dialog = frame.locator('dialog.shop-viewer');
        try {
          await frame.addScriptTag({ url: '/app.js', type: 'module' });
          await frame.waitForFunction('typeof window.show === "function"');
          await frame.evaluate(`window.show(${JSON.stringify(kind)}, ${JSON.stringify({ product: BINDING })})`);
          await frame.addScriptTag({ url: '/bridge.js', type: 'module' });
          await frame.waitForFunction('window.__siteoriginBridge === true');
          await mode('preview');
          await press.tap();
          await dialog.getByRole('button', { name: 'Next image' }).tap();
          expect(await frame.locator('.shop-viewer__image').getAttribute('alt')).toBe('charcoal');
          await page.keyboard.press('Escape');
          await expect.poll(() => dialog.count()).toBe(0);
          expect(await photo()).toBe('charcoal');
          // Left open, it goes as the editor turns to Edit, where nothing opens it and a swipe or key changes no photo.
          await press.tap();
          await dialog.waitFor();
          await mode('edit');
          await expect.poll(() => dialog.count()).toBe(0);
          await press.tap();
          await touch(page, [[280, 200]], [[80, 205]]);
          await frame.locator('.shop-gallery__thumbnail').first().focus();
          await page.keyboard.press('ArrowRight');
          expect([await dialog.count(), await photo()]).toEqual([0, 'charcoal']);
          // The same swipe and a press work again in Preview.
          await mode('preview');
          await touch(page, [[280, 200]], [[80, 205]]);
          await expect.poll(photo).toBe('sole');
          await press.tap();
          await dialog.waitFor();
          expect(errors).toEqual([]);
        } finally {
          await page.close();
        }
      });
    }

    it('runs the other way right to left', async () => {
      const { page } = await gallery({ dir: 'rtl', context: PHONE });
      try {
        await page.getByRole('button', { name: 'Show image 1 of 5' }).focus();
        await page.keyboard.press('ArrowLeft');
        expect(await shown(page)).toBe('charcoal');
        await touch(page, [[80, 200]], [[280, 200]]);
        expect(await shown(page)).toBe('sole');
        await opener(page).tap();
        await opened(page);
        await page.keyboard.press('ArrowLeft');
        expect(await full(page)).toBe('heel');
        await touch(page, [[80, 370]], [[280, 370]]);
        expect(await full(page)).toBe('weave');
      } finally {
        await page.close();
      }
    });

    it('keeps five thumbnails in one row on a phone, and scrolls to the one shown among more', async () => {
      const five = await gallery({ context: PHONE });
      const many = await gallery({ context: PHONE, names: Array.from({ length: 14 }, (_, i) => `photo-${i}`).concat('sand', 'charcoal') });
      const rows = (page: Page) =>
        page.evaluate(
          `new Set([...document.querySelectorAll('.shop-gallery__thumbnail')].map((e) => Math.round(e.getBoundingClientRect().top))).size`
        );
      const inside = (page: Page) =>
        page.evaluate<boolean>(
          `(() => { const s = document.querySelector('.shop-gallery__thumbnails').getBoundingClientRect(); const t = document.querySelector('[aria-pressed="true"]').getBoundingClientRect(); return t.left >= s.left && t.right <= s.right; })()`
        );
      try {
        await opener(five.page).waitFor();
        expect(await rows(five.page)).toBe(1);
        expect(
          await five.page.evaluate(
            `(({ scrollWidth, clientWidth }) => scrollWidth <= clientWidth)(document.querySelector('.shop-gallery__thumbnails'))`
          )
        ).toBe(true);
        const box = (await five.page.locator('.shop-gallery__thumbnail').first().boundingBox())!;
        expect(box.width).toBeGreaterThanOrEqual(48);
        expect(box.height).toBeCloseTo(box.width, 0);
        await opener(many.page).waitFor();
        expect(await rows(many.page)).toBe(1);
        await expect.poll(() => inside(many.page)).toBe(true);
        await many.page.getByRole('button', { name: 'Show image 15 of 16' }).focus();
        for (const key of ['Home', 'End']) {
          await many.page.keyboard.press(key);
          expect([await inside(many.page), await shown(many.page)], key).toEqual([true, key === 'Home' ? 'photo-0' : 'charcoal']);
        }
        await many.page.setViewportSize({ width: 320, height: 740 });
        await expect.poll(() => inside(many.page)).toBe(true);
        await many.page.setViewportSize({ width: 360, height: 740 });
        expect(await many.page.evaluate('document.documentElement.scrollWidth')).toBe(360);
        expect(await many.page.evaluate('scrollY')).toBe(0);
      } finally {
        await five.page.close();
        await many.page.close();
      }
    });

    it('goes up and down thumbnails beside the photo, which are no taller than it', async () => {
      const { page } = await gallery({
        props: { gallery: { variant_thumbnails: 'beside' } },
        names: Array.from({ length: 18 }, (_, i) => `photo-${i}`).concat('sand', 'charcoal')
      });
      try {
        await page.getByRole('button', { name: 'Show image 19 of 20' }).focus();
        await page.keyboard.press('ArrowDown');
        expect(await shown(page)).toBe('charcoal');
        await page.keyboard.press('ArrowDown');
        expect(await shown(page)).toBe('photo-0');
        await page.keyboard.press('ArrowUp');
        expect(await shown(page)).toBe('charcoal');
        const strip = (await page.locator('.shop-gallery__thumbnails').boundingBox())!;
        const last = (await page.locator('[aria-pressed="true"]').boundingBox())!;
        expect(last.y + last.height).toBeLessThanOrEqual(strip.y + strip.height);
        const frame = (await opener(page).boundingBox())!;
        expect(strip.height).toBeCloseTo(frame.height + 12, 0);
        expect(strip.x).toBeLessThan(frame.x);
        expect(await page.locator('.shop-gallery__thumbnails').getAttribute('aria-orientation')).toBe('vertical');
      } finally {
        await page.close();
      }
    });

    it('opens a single photo, or photos with their thumbnails hidden, and nothing for a product with none', async () => {
      const single = await gallery({ names: ['sand'], props: { product: BINDING } });
      const hidden = await gallery({ props: { gallery: { showThumbnails: false, variant_thumbnails: 'beside' } } });
      const none = await gallery({ names: [] });
      try {
        // The other color's own photo is only among a product's photos once it is chosen.
        await opener(single.page).click();
        await opened(single.page);
        expect(await viewer(single.page).getByRole('button').count()).toBe(3);
        await single.page.keyboard.press('ArrowRight');
        expect(await full(single.page)).toBe('sand');
        expect(await hidden.page.getByRole('toolbar').count()).toBe(0);
        await opener(hidden.page).click();
        await button(hidden.page, 'Next image').click();
        await hidden.page.keyboard.press('Escape');
        await expect.poll(() => shown(hidden.page)).toBe('charcoal');
        await none.page.locator('.shop-gallery__image').waitFor();
        expect(await none.page.locator('.shop-gallery button').count()).toBe(0);
      } finally {
        await Promise.all([single, hidden, none].map((o) => o.page.close()));
      }
    });

    it('leaves another gallery on the page, and keys pressed elsewhere, alone', async () => {
      const { page } = await gallery({ kind: 'details' });
      try {
        await page.evaluate(`window.show('gallery', ${JSON.stringify({ product: BINDING })})`);
        const alts = () => page.evaluate<string[]>(`[...document.querySelectorAll('.shop-gallery__image')].map((e) => e.alt)`);
        await expect.poll(alts).toEqual(['sand', 'sand']);
        await opener(page).nth(1).click();
        await page.keyboard.press('ArrowRight');
        await page.keyboard.press('Escape');
        await expect.poll(alts).toEqual(['sand', 'charcoal']);
        expect(await page.evaluate(`document.activeElement === document.querySelectorAll('.shop-gallery__open')[1]`)).toBe(true);
        await page.getByRole('radio', { name: 'Sand' }).focus();
        await page.keyboard.press('ArrowRight');
        expect(await page.getByRole('radio', { name: 'Charcoal' }).isChecked()).toBe(true);
        expect(await alts()).toEqual(['charcoal', 'charcoal']);
        await page.evaluate('document.activeElement.blur()');
        await page.keyboard.press('ArrowLeft');
        expect(await alts()).toEqual(['charcoal', 'charcoal']);
      } finally {
        await page.close();
      }
    });
  });

  it('asks for no more of a list that is being replaced, and changes nothing for a filter already as chosen', async () => {
    let release = () => {};
    const held = new Promise<void>((r) => (release = r));
    const { page, asked } = await open('grid', { collection: COLLECTION_BINDING, pageSize: 2 }, (op, v) => ({
      ...collectionStore(op, v)!,
      hold: v.sortKey === 'PRICE' ? held : undefined
    }));
    const titles = () => page.locator('.shop-card__title').allInnerTexts();
    try {
      await expect.poll(titles).toEqual(['Candle 1', 'Candle 2']);
      await page.getByRole('button', { name: 'Show more' }).click();
      await expect.poll(titles).toHaveLength(4);
      const before = asked.length;
      // An empty price range, when there is none, is the view already shown.
      await page.locator('form.shop-filters__price').evaluate((f) => (f as unknown as { requestSubmit(): void }).requestSubmit());
      expect(await titles()).toHaveLength(4);
      expect(asked).toHaveLength(before);
      expect(new URL(page.url()).searchParams.get('candles.show')).toBe('4');
      await page.getByRole('combobox', { name: 'Sort by' }).selectOption('price-down');
      await expect.poll(() => asked.length).toBe(before + 1);
      const more = page.getByRole('button', { name: 'Show more' });
      expect(await more.isDisabled()).toBe(true);
      // Nor when it is asked for all the same.
      await more.evaluate((b) => Object.assign(b, { disabled: false }) && (b as unknown as { click(): void }).click());
      await settled(page);
      expect(asked.filter((a) => a.v.sortKey === 'PRICE' && a.v.after)).toEqual([]);
      release();
      await expect.poll(titles).toEqual(['Candle 5', 'Candle 4']);
    } finally {
      release();
      await page.close();
    }
  });

  it('keeps its place when the price range applied is the one already there', async () => {
    const path = `/?candles.show=4&candles.filter=${encodeURIComponent('{"price":{"max":30,"min":5}}')}`;
    const { page, asked } = await open(
      'grid',
      { collection: COLLECTION_BINDING, pageSize: 2 },
      (op, v) => (v.filters?.length ? collectionStore(op, { ...v, filters: [] }) : collectionStore(op, v)),
      { path }
    );
    try {
      await expect.poll(() => page.locator('.shop-card__title').count()).toBe(4);
      const before = asked.length;
      await page.locator('form.shop-filters__price').evaluate((f) => (f as unknown as { requestSubmit(): void }).requestSubmit());
      await settled(page);
      expect(await page.locator('.shop-card__title').count()).toBe(4);
      expect(asked).toHaveLength(before);
    } finally {
      await page.close();
    }
  });

  it('follows the address when the page is arrived at again', async () => {
    const { page } = await open('grid', { collection: COLLECTION_BINDING, pageSize: 2 }, collectionStore);
    const titles = () => page.locator('.shop-card__title').allInnerTexts();
    try {
      await expect.poll(titles).toEqual(['Candle 1', 'Candle 2']);
      await page.evaluate("history.pushState({}, '', '/?candles.sort=price-down'); window.arrive()");
      await expect.poll(titles).toEqual(['Candle 5', 'Candle 4']);
      // To a longer list and back to an address that names the shorter one.
      await page.getByRole('button', { name: 'Show more' }).click();
      await expect.poll(titles).toHaveLength(4);
      await page.evaluate("history.pushState({}, '', '/?candles.sort=price-down'); window.arrive()");
      await expect.poll(titles).toEqual(['Candle 5', 'Candle 4']);
    } finally {
      await page.close();
    }
  });

  it('never brings back a product the store no longer has', async () => {
    let gone = false;
    let held: Promise<void> | undefined;
    let release = () => {};
    const { page, asked } = await open('details', { product: BINDING }, (_op, v) => ({
      data: { product: v.id !== PRODUCT.id ? { ...PRODUCT, id: v.id, title: 'Other candle' } : gone ? null : PRODUCT },
      hold: v.id === PRODUCT.id ? held : undefined
    }));
    const go = (id: string) => page.evaluate(`window.change(${JSON.stringify({ product: { ...BINDING, id } })})`);
    const other = async () => {
      await go('gid://shopify/Product/2');
      await page.getByRole('heading', { name: 'Other candle' }).waitFor();
    };
    try {
      await page.getByRole('heading', { name: 'Deep Orange Soy Candle' }).waitFor();
      gone = true;
      await other();
      await go(PRODUCT.id);
      await expect.poll(() => page.locator('.shop-buy__button').count()).toBe(0);
      await other();
      // While the store is asked once more, what it said is gone is not shown from before.
      held = new Promise<void>((r) => (release = r));
      const before = asked.length;
      await go(PRODUCT.id);
      await expect.poll(() => asked.length).toBe(before + 1);
      await settled(page);
      expect(await page.locator('.shop-buy__button').count()).toBe(0);
    } finally {
      release();
      await page.close();
    }
  });

  it('keeps two lists of one collection apart by their anchors', async () => {
    const { page } = await open('grid', { collection: COLLECTION_BINDING, pageSize: 2, so_id: 'featured' }, collectionStore, {
      path: '/?candles.sort=price-down&other.show=4'
    });
    try {
      await expect.poll(() => page.locator('.shop-card__title').allInnerTexts()).toEqual(['Candle 1', 'Candle 2']);
      await page.getByRole('button', { name: 'Show more' }).click();
      await expect.poll(() => new URL(page.url()).search).toBe('?candles.sort=price-down&other.show=4&featured.show=4');
    } finally {
      await page.close();
    }
  });

  it('shows chosen products once each, a page at a time, with no filters to offer', async () => {
    const bound = [0, 1, 0, 2].map((i) => ({
      product: { kind: 'product', connectionId: 'demo', id: NAMES[i].id, handle: NAMES[i].handle }
    }));
    const { page, asked, errors } = await open('grid', { source: 'manual', products: bound, pageSize: 2 }, (op) =>
      op === 'GetProductsById' ? { data: { nodes: NAMES.slice(0, 3) } } : null
    );
    const titles = () => page.locator('.shop-card__title').allInnerTexts();
    try {
      await expect.poll(titles).toEqual(['Candle 1', 'Candle 2']);
      expect(asked[0].v.ids).toEqual(NAMES.slice(0, 3).map((n) => n.id));
      expect(await page.locator('.product-grid__filters').count()).toBe(0);
      await page.getByRole('button', { name: 'Show more' }).click();
      await expect.poll(titles).toEqual(['Candle 1', 'Candle 2', 'Candle 3']);
      expect(errors).toEqual([]);
    } finally {
      await page.close();
    }
  });

  it('sets a card’s title in the theme’s card title, and a featured card’s in its second heading, at every width (#5042)', async () => {
    // A theme's text styles, as its tokens write them on the root.
    const THEME = `:root {
	--so-text-card-title-family: serif; --so-text-card-title-size: 21px; --so-text-card-title-line-height: 1.5;
	--so-text-card-title-weight: 300; --so-text-card-title-tracking: 2px; --so-text-card-title-transform: uppercase;
	--so-text-card-title-features: "smcp"; --so-text-card-title-variations: "wdth" 90;
	--so-text-h2-family: monospace; --so-text-h2-size: 37px; --so-text-h2-line-height: 1.25; --so-text-h2-weight: 500;
	--so-text-h2-tracking: 1px; --so-text-h2-transform: lowercase; --so-text-h2-features: "onum"; --so-text-h2-variations: "wght" 500;
}`;
    // A site with no such styles, whose page sets what a title inherits.
    const PAGE =
      'body { font-family: cursive; letter-spacing: 3px; text-transform: capitalize; font-feature-settings: "liga" 0; font-variation-settings: "slnt" -5; }';
    const title = (page: Page) =>
      page.evaluate<string>(
        `(() => { const s = getComputedStyle(document.querySelector('.shop-card__title')); return [s.fontFamily, s.fontSize, s.lineHeight, s.fontWeight, s.letterSpacing, s.textTransform, s.fontFeatureSettings, s.fontVariationSettings].join(' '); })()`
      );
    const look = async (featured: boolean, width: number, css: string) => {
      const { page, errors } = await open('card', { product: NAMES[0], featured }, () => null, {
        prepare: `document.head.insertAdjacentHTML('beforeend', ${JSON.stringify(`<style>${css}</style>`)})`
      });
      try {
        await page.setViewportSize({ width, height: 800 });
        await expect.poll(() => page.locator('.shop-card__title').count()).toBe(1);
        expect(errors).toEqual([]);
        return await title(page);
      } finally {
        await page.close();
      }
    };
    for (const width of [375, 1024]) {
      expect(await look(false, width, THEME), `card at ${width}px`).toBe('serif 21px 31.5px 300 2px uppercase "smcp" "wdth" 90');
      expect(await look(true, width, THEME), `featured at ${width}px`).toBe('monospace 37px 46.25px 500 1px lowercase "onum" "wght" 500');
    }
    // Without them a card keeps its own size and weight, a featured card's growing from 768px, and inherits the rest.
    const inherited = 'cursive {size} 600 3px capitalize "liga" 0 "slnt" -5';
    expect(await look(false, 375, PAGE)).toBe(inherited.replace('{size}', '17px 22.95px'));
    expect(await look(false, 1024, PAGE)).toBe(inherited.replace('{size}', '17px 22.95px'));
    expect(await look(true, 375, PAGE)).toBe(inherited.replace('{size}', '17px 22.95px'));
    expect(await look(true, 1024, PAGE)).toBe(inherited.replace('{size}', '32px 38.4px'));
  });

  it('gives a featured card’s picture frame and text box the classes a theme names, so it can style each column (#5626)', async () => {
    // A theme's own rule for the two columns: the text first.
    const css = '.theme-frame { order: 2; } .theme-body { order: 1; }';
    const { page, errors } = await open(
      'card',
      { product: NAMES[0], featured: true, frameClass: 'theme-frame', bodyClass: 'theme-body', imageClass: 'theme-image' },
      () => null,
      { prepare: `document.head.insertAdjacentHTML('beforeend', ${JSON.stringify(`<style>${css}</style>`)})` }
    );
    try {
      await page.setViewportSize({ width: 1024, height: 800 });
      await expect.poll(() => page.locator('.shop-card__title').count()).toBe(1);
      expect(errors).toEqual([]);
      expect(await page.locator('.shop-card > .shop-card__frame.theme-frame').count()).toBe(1);
      expect(await page.locator('.shop-card > .shop-card__body.theme-body').count()).toBe(1);
      expect(await page.locator('.shop-card__frame > .shop-card__image.theme-image').count()).toBe(1);
      for (const name of ['theme-frame', 'theme-body', 'theme-image']) expect(await page.locator(`.shop-card .${name}`).count()).toBe(1);
      const frame = (await page.locator('.shop-card__frame').boundingBox())!;
      const body = (await page.locator('.shop-card__body').boundingBox())!;
      expect(frame.x).toBeGreaterThan(body.x);
    } finally {
      await page.close();
    }
  });

  it('quick adds a product of one variant, and opens one with a choice to make', async () => {
    const prepare = `${CART_CONFIG} document.addEventListener('click', (e) => { const a = e.target.closest('a'); if (a) { e.preventDefault(); window.went = a.getAttribute('href'); } });`;
    const variant = (n: number) => ({ id: `gid://shopify/ProductVariant/${n}`, availableForSale: true });
    const { page, asked } = await open(
      'grid',
      { collection: COLLECTION_BINDING, pageSize: 2, quickAdd: true },
      (op, v) =>
        op === 'CreateCart'
          ? { data: cartCreated.data }
          : op === 'GetProductPurchase'
            ? {
                data: {
                  product: {
                    id: v.id,
                    requiresSellingPlan: false,
                    variants: {
                      nodes: v.id === NAMES[0].id ? [variant(1)] : [variant(2), variant(3)],
                      pageInfo: { hasNextPage: false, endCursor: null }
                    }
                  }
                }
              }
            : collectionStore(op, v),
      { prepare }
    );
    const added = () =>
      asked
        .filter((a) => a.op === 'CreateCart' || a.op === 'AddCartLines')
        .flatMap((a) =>
          (
            (a.v.input as { lines?: Array<{ merchandiseId: string }> } | undefined)?.lines ??
            (a.v.lines as Array<{ merchandiseId: string }>)
          ).map((l) => l.merchandiseId)
        );
    try {
      await page.locator('.shop-card__add').nth(0).click();
      await expect.poll(added).toEqual(['gid://shopify/ProductVariant/1']);
      await expect.poll(() => page.evaluate('window.cartOpen()')).toBe(true);
      expect(await page.evaluate("window.cartOpener() === document.querySelectorAll('.shop-card__add')[0]")).toBe(true);
      await page.locator('.shop-card__add').nth(1).click();
      await expect.poll(() => page.evaluate('window.went')).toBe('/products/candle-2');
      expect(added()).toHaveLength(1);
    } finally {
      await page.close();
    }
  });

  /** A store selling in the US and Canada (#3223): the product's prices in Canadian dollars when asked in Canada. */
  const marketStore = (rest: Store = () => null): Store => {
    const language = (isoCode: string, name: string) => ({ isoCode, name, endonymName: name });
    const country = (isoCode: string, name: string, currency: string, languages: ReturnType<typeof language>[]) => ({
      isoCode,
      name,
      currency: { isoCode: currency, name: currency, symbol: '$' },
      availableLanguages: languages,
      defaultLanguage: languages[0]
    });
    const us = country('US', 'United States', 'USD', [language('EN', 'English')]);
    const ca = country('CA', 'Canada', 'CAD', [language('EN', 'English'), language('FR', 'Français')]);
    const canadian = JSON.parse(JSON.stringify(PRODUCT).replaceAll('"USD"', '"CAD"'));
    return (op, v) => {
      if (op === 'GetLocalization')
        return {
          data: {
            localization: {
              country: v.country === 'CA' ? ca : us,
              language: language('EN', 'English'),
              availableCountries: [us, ca],
              availableLanguages: [language('EN', 'English'), language('FR', 'Français')]
            }
          }
        };
      if (op === 'GetProduct') return { data: { product: v.country === 'CA' ? canadian : PRODUCT } };
      return rest(op, v);
    };
  };

  it('reads a product again in the market the buyer moves to, keeps each market’s answer apart, and starts the next page in it (#3223)', async () => {
    const { page, asked, errors, load } = await open('details', { product: BINDING }, marketStore(), { prepare: MARKET_CONFIG });
    const products = () => asked.filter((a) => a.op === 'GetProduct').map((a) => `${a.v.country ?? '-'}-${a.v.language ?? '-'}`);
    try {
      await expect.poll(() => text(page, '.shop-price')).toBe('$25.00');
      expect(products()).toEqual(['---']);
      expect(await page.evaluate('window.market.choose({ country: "CA", language: "FR" })')).toBe(true);
      await expect.poll(() => text(page, '.shop-price')).toBe('CA$25.00');
      expect(products()).toEqual(['---', 'CA-FR']);
      expect(await page.evaluate('document.cookie')).toBe('so-market-test=CA-FR');
      expect(await page.evaluate('window.invalidated')).toEqual(['siteorigin:market']);
      // The next page starts in the market the buyer chose.
      asked.length = 0;
      await load('/');
      await expect.poll(() => text(page, '.shop-price')).toBe('CA$25.00');
      expect(products()).toEqual(['CA-FR']);
      expect(errors).toEqual([]);
    } finally {
      await page.close();
    }
  });

  it('never keeps one market’s prices on screen while another’s are read (#3223)', async () => {
    let release = () => {};
    const held = new Promise<void>((done) => (release = done));
    const store = marketStore((op, v) => {
      const answer = collectionStore(op, v);
      return answer && v.country === 'CA'
        ? { data: JSON.parse(JSON.stringify(answer.data).replaceAll('"USD"', '"CAD"')), hold: held }
        : answer;
    });
    const { page, errors } = await open('grid', { collection: COLLECTION_BINDING, pageSize: 2 }, store, { prepare: MARKET_CONFIG });
    const prices = () => page.locator('.shop-card .shop-price').allInnerTexts();
    try {
      await expect.poll(async () => (await prices()).length).toBe(2);
      expect((await prices()).every((p) => p.includes('$25.00') && !p.includes('CA$'))).toBe(true);
      void page.evaluate('window.market.choose({ country: "CA", language: "EN" })');
      // While Canada's answer is on its way, no US price is left to be read or bought at.
      await expect.poll(async () => (await prices()).some((p) => p.includes('$') && !p.includes('CA$'))).toBe(false);
      release();
      await expect.poll(async () => (await prices()).length).toBe(2);
      expect((await prices()).every((p) => p.includes('CA$25.00'))).toBe(true);
      expect(errors).toEqual([]);
    } finally {
      release();
      await page.close();
    }
  });

  it('quick adds in the buyer’s market (#3223)', async () => {
    const variant = { id: 'gid://shopify/ProductVariant/1', availableForSale: true };
    const store = marketStore((op, v) =>
      op === 'CreateCart'
        ? { data: cartCreated.data }
        : op === 'GetProductPurchase'
          ? {
              data: {
                product: {
                  id: v.id,
                  requiresSellingPlan: false,
                  variants: { nodes: [variant], pageInfo: { hasNextPage: false, endCursor: null } }
                }
              }
            }
          : collectionStore(op, v)
    );
    const { page, asked } = await open('grid', { collection: COLLECTION_BINDING, pageSize: 2, quickAdd: true }, store, {
      prepare: `${CART_CONFIG} ${MARKET_CONFIG} document.cookie = 'so-market-test=CA-EN';`
    });
    try {
      await page.locator('.shop-card__add').nth(0).click();
      await expect.poll(() => asked.filter((a) => a.op === 'CreateCart').length).toBe(1);
      for (const op of ['GetCollection', 'GetProductPurchase', 'CreateCart'])
        expect(asked.find((a) => a.op === op)!.v, op).toMatchObject({ country: 'CA', language: 'EN' });
      expect(asked.find((a) => a.op === 'CreateCart')!.v.input).toMatchObject({ buyerIdentity: { countryCode: 'CA' } });
    } finally {
      await page.close();
    }
  });

  it('says it could not load, and tries again', async () => {
    let down = true;
    const { page } = await open('grid', { collection: COLLECTION_BINDING, pageSize: 2, errorMessage: 'The shop is resting.' }, (op, v) =>
      down ? null : collectionStore(op, v)
    );
    try {
      await page.getByText('The shop is resting.').waitFor({ timeout: 20_000 });
      down = false;
      await page.getByRole('button', { name: 'Try again' }).click();
      await expect.poll(() => page.locator('.shop-card').count()).toBe(2);
    } finally {
      await page.close();
    }
  }, 40_000);

  it('says the store could not be reached when Product details cannot read its product or a choice, and tries again (#3625)', async () => {
    let down = true;
    const product = await open('details', { product: BINDING }, () => (down ? null : { data: { product: PRODUCT } }));
    try {
      await product.page.getByText('The store could not be reached. Try again in a moment.').waitFor({ timeout: 20_000 });
      expect(await product.page.getByText('The list could not load.').count()).toBe(0);
      down = false;
      await product.page.getByRole('button', { name: 'Try again' }).click();
      await product.page.getByRole('heading', { name: 'Deep Orange Soy Candle' }).waitFor({ timeout: 20_000 });
    } finally {
      await product.page.close();
    }
    // A combination past the variants read, asked for while the store cannot be reached.
    const all = PRODUCT.variants.nodes as Array<Record<string, any>>;
    const many = { ...PRODUCT, variants: { nodes: all.slice(0, 1), pageInfo: { hasNextPage: true, endCursor: 'x' } } };
    down = true;
    const { page } = await open('details', { product: BINDING }, (op, v) => {
      if (op === 'GetProduct') return { data: { product: many } };
      if (down) return null;
      return {
        data: {
          product: {
            id: PRODUCT.id,
            variantBySelectedOptions: all.find((x) =>
              x.selectedOptions.every((o: { name: string; value: string }) =>
                v.selectedOptions!.some((s) => s.name === o.name && s.value === o.value)
              )
            )
          }
        }
      };
    });
    try {
      await page.getByRole('heading', { name: 'Deep Orange Soy Candle' }).waitFor();
      await pick(page, 'Charcoal');
      await expect.poll(() => text(page, '.shop-buy__stock')).toContain('The store could not be reached. Try again in a moment.');
      expect(await page.locator('.shop-buy__button').isDisabled()).toBe(true);
      down = false;
      await page.locator('.shop-buy').getByRole('button', { name: 'Try again' }).click();
      await expect.poll(() => text(page, '.shop-price')).toBe('$26.25');
      expect(await page.locator('.shop-buy__button').isEnabled()).toBe(true);
    } finally {
      await page.close();
    }
  }, 60_000);

  it('searches once a visitor pauses, for what they typed last', async () => {
    const { page, asked } = await open('search', { variant_layout: 'suggestions' }, (op) =>
      op === 'PredictiveSearch' ? { data: { predictiveSearch: { products: NAMES.slice(0, 2), collections: [], queries: [] } } } : null
    );
    try {
      await page.getByRole('searchbox').pressSequentially('candle', { delay: 20 });
      await expect.poll(() => page.locator('.shop-search__link').allInnerTexts()).toEqual(['Candle 1', 'Candle 2']);
      expect(asked.map((a) => a.v.query)).toEqual(['candle']);
      await page.keyboard.press('Escape');
      await expect.poll(() => page.locator('.shop-search__link').count()).toBe(0);
    } finally {
      await page.close();
    }
  });

  it('drops what it found for other words as soon as they change', async () => {
    const { page } = await open('search', { variant_layout: 'suggestions' }, (op, v) =>
      op === 'PredictiveSearch'
        ? {
            data: {
              predictiveSearch: {
                products: String(v.query) === 'red' ? NAMES.slice(0, 1) : NAMES.slice(1, 2),
                collections: [],
                queries: []
              }
            }
          }
        : null
    );
    const links = () => page.locator('.shop-search__link').allInnerTexts();
    try {
      await page.getByRole('searchbox').fill('red');
      await expect.poll(links).toEqual(['Candle 1']);
      await page.getByRole('searchbox').fill('blue');
      expect(await links()).toEqual([]);
      await expect.poll(links).toEqual(['Candle 2']);
    } finally {
      await page.close();
    }
  });

  it('sells no sample from the editor, with a store or without', async () => {
    for (const script of [editor, editorWithStore]) {
      // The cart is there to sell through, where the site has one: nothing reaches it, or the store.
      const { page, asked } = await open('details', {}, () => null, { script, prepare: CART_CONFIG });
      try {
        await page.locator('.shop-buy__button').click({ force: true });
        await settled(page);
        expect(asked).toEqual([]);
        expect(await page.evaluate('!!window.cartOpen?.()')).toBe(false);
      } finally {
        await page.close();
      }
    }
  });

  it('says at the button why a sample cannot be added, to a pointer, a keyboard and a screen reader (#5888)', async () => {
    const SAMPLE = 'This is a sample product, so it can’t be added to a cart.';
    for (const script of [editor, editorWithStore]) {
      for (const [kind, button, status] of [
        ['details', '.shop-buy__button', '.shop-buy__result'],
        ['grid', '.shop-card__add:not(:disabled)', '.shop-card__status']
      ]) {
        for (const act of ['click', 'Enter', 'Space']) {
          const { page, asked, errors } = await open(kind, { quickAdd: true }, () => null, { script, prepare: CART_CONFIG });
          try {
            const add = page.locator(button).first();
            await add.waitFor();
            // Off in the accessibility tree, with the reason, and still reached by Tab.
            expect(await add.getAttribute('aria-disabled')).toBe('true');
            const reason = await add.getAttribute('aria-describedby');
            expect(await page.locator(`[id="${reason}"]`).textContent()).toBe(SAMPLE);
            expect(await add.getAttribute('disabled')).toBeNull();
            expect(await add.getAttribute('tabindex')).toBeNull();
            expect(await page.getByText(SAMPLE).filter({ visible: true }).count()).toBe(0);
            if (act === 'click') await add.click({ force: true });
            else {
              await add.focus();
              await page.keyboard.press(act);
            }
            // Beside this button only.
            await expect.poll(() => page.getByText(SAMPLE).filter({ visible: true }).count(), { message: `${kind} ${act}` }).toBe(1);
            expect(await page.locator(status).first().innerText()).toBe(SAMPLE);
            expect(await page.getByRole('status').filter({ hasText: SAMPLE }).count()).toBe(1);
            expect(asked).toEqual([]);
            expect(await page.evaluate('!!window.cartOpen?.()')).toBe(false);
            expect(errors).toEqual([]);
          } finally {
            await page.close();
          }
        }
      }
    }
  });

  it('drops what it said of a sample once another variant or product is shown, or the store’s own (#5888)', async () => {
    const SAMPLE = 'This is a sample product, so it can’t be added to a cart.';
    const details = await open('details', { product: bound('product', 'sourdough') }, () => null, { script: editorBakery });
    const card = { ...NAMES[0], availableForSale: true };
    const cards = await open('card', { product: card, sample: true, quickAddOn: true }, () => null, { script: editorWithStore });
    const shown = (page: Page) => page.getByText(SAMPLE).filter({ visible: true }).count();
    try {
      await details.page.locator('.shop-buy__button').click({ force: true });
      await expect.poll(() => text(details.page, '.shop-buy__result')).toBe(SAMPLE);
      await pick(details.page, 'Large, whole');
      await expect.poll(() => shown(details.page)).toBe(0);
      expect(await details.page.locator('.shop-buy__button').getAttribute('aria-disabled')).toBe('true');

      await cards.page.locator('.shop-card__add').click({ force: true });
      await expect.poll(() => text(cards.page, '.shop-card__status')).toBe(SAMPLE);
      const change = (props: object) => cards.page.evaluate(`window.change(${JSON.stringify({ quickAddOn: true, ...props })})`);
      await change({ product: { ...card, id: NAMES[1].id }, sample: true });
      await expect.poll(() => shown(cards.page)).toBe(0);
      expect(await cards.page.locator('.shop-card__add').getAttribute('aria-disabled')).toBe('true');
      // The same product, pressed as a sample, then read from the store.
      await change({ product: card, sample: true });
      await cards.page.locator('.shop-card__add').click({ force: true });
      await expect.poll(() => shown(cards.page)).toBe(1);
      await change({ product: card, sample: false });
      await expect.poll(() => cards.page.locator('.shop-card__add').isEnabled()).toBe(true);
      expect(await cards.page.getByText(SAMPLE).count()).toBe(0);
    } finally {
      await details.page.close();
      await cards.page.close();
    }
  });

  it('leaves the button of a store’s own product as it is, in the editor and the website (#5888)', async () => {
    for (const script of [editorWithStore, website]) {
      const { page } = await open('details', { product: BINDING }, (op) => (op === 'GetProduct' ? { data: { product: PRODUCT } } : null), {
        script
      });
      try {
        const add = page.locator('.shop-buy__button');
        await expect.poll(() => add.isEnabled()).toBe(true);
        for (const name of ['aria-disabled', 'aria-describedby', 'data-so-shop-sampled'])
          expect(await add.getAttribute(name), name).toBeNull();
      } finally {
        await page.close();
      }
    }
  });

  it('shows samples in the editor with no store, and says where a block belongs', async () => {
    const { page, asked } = await open('grid', {}, () => null, { script: editor });
    const alone = await open('price', {}, () => null, { script: editor });
    try {
      expect(await page.locator('.shop-card__title').first().innerText()).toBe('Sample product one');
      expect(asked).toEqual([]);
      expect(await alone.page.locator('.shop-hint').innerText()).toContain('Product details');
    } finally {
      await page.close();
      await alone.page.close();
    }
  });

  describe('with the site’s own samples (#5045)', () => {
    const titles = (page: Page, selector: string) => page.locator(selector).allInnerTexts();

    it('shows the collections a section is bound to, in its order, with their covers and addresses', async () => {
      const rows = [
        { collection: bound('collection', 'cakes') },
        { collection: bound('collection', 'bread', 'gid://shopify/Collection/1') }
      ];
      const { page, asked, errors } = await open('collections', { collections: rows }, () => null, { script: editorBakery });
      try {
        await expect.poll(() => titles(page, '.collection-grid__title')).toEqual(['Cakes', 'Bread']);
        const links = await page.locator('.collection-grid__title').all();
        expect(await Promise.all(links.map((l) => l.getAttribute('href')))).toEqual(['/collections/cakes', '/collections/bread']);
        expect(await page.locator('img.collection-grid__image').getAttribute('src')).toBe('/images/bread.webp');
        // Another choice of collections, in the same placement, shows those: a binding the samples don't have shows nothing.
        await page.evaluate(
          `window.change(${JSON.stringify({ collections: [{ collection: bound('collection', 'pastries') }, { collection: bound('collection', 'cookies') }] })})`
        );
        await expect.poll(() => titles(page, '.collection-grid__title')).toEqual(['Pastries']);
        // None chosen: the site's first ones, as many as the section shows.
        await page.evaluate(`window.change(${JSON.stringify({ collections: [], count: 2 })})`);
        await expect.poll(() => titles(page, '.collection-grid__title')).toEqual(['Bread', 'Pastries']);
        expect(asked).toEqual([]);
        expect(errors).toEqual([]);
      } finally {
        await page.close();
      }
    });

    it('shows a collection’s own products, the products chosen, and nothing for a collection the samples don’t have', async () => {
      const { page, asked } = await open('grid', { source: 'collection', collection: bound('collection', 'bread') }, () => null, {
        script: editorBakery
      });
      try {
        await expect.poll(() => titles(page, '.shop-card__title')).toEqual(['Sourdough loaf', 'Dark rye']);
        expect(await page.locator('.shop-card__link').first().getAttribute('href')).toBe('/products/sourdough');
        await page.evaluate(
          `window.change(${JSON.stringify({ source: 'manual', products: [{ product: bound('product', 'croissant') }, { product: bound('product', 'sourdough') }, { product: bound('product', 'croissant') }] })})`
        );
        await expect.poll(() => titles(page, '.shop-card__title')).toEqual(['Butter croissant', 'Sourdough loaf']);
        await page.evaluate(`window.change(${JSON.stringify({ source: 'collection', collection: bound('collection', 'scones') })})`);
        await expect.poll(() => page.locator('.shop-card__title').count()).toBe(0);
        expect(await page.locator('.shop-note').innerText()).not.toBe('');
        expect(asked).toEqual([]);
      } finally {
        await page.close();
      }
    });

    it('sorts and filters a collection’s products, and keeps every product a grid of chosen ones names', async () => {
      const { page, asked } = await open(
        'grid',
        { source: 'collection', collection: bound('collection', 'bread'), address: 'bakes' },
        () => null,
        {
          script: editorBakery
        }
      );
      try {
        await expect.poll(() => titles(page, '.shop-card__title')).toEqual(['Sourdough loaf', 'Dark rye']);
        await page.getByRole('combobox', { name: 'Sort by' }).selectOption('price-down');
        await expect.poll(() => titles(page, '.shop-card__title')).toEqual(['Dark rye', 'Sourdough loaf']);
        await page.getByRole('checkbox', { name: /In stock/ }).check();
        await expect.poll(() => titles(page, '.shop-card__title')).toEqual(['Sourdough loaf']);
        // The same placement, now showing products chosen one by one: a sold-out one stays, whatever was filtered before.
        await page.evaluate(
          `window.change(${JSON.stringify({ source: 'manual', address: 'bakes', products: [{ product: bound('product', 'croissant') }, { product: bound('product', 'rye') }] })})`
        );
        await expect.poll(() => titles(page, '.shop-card__title')).toEqual(['Butter croissant', 'Dark rye']);
        expect(asked).toEqual([]);
      } finally {
        await page.close();
      }
    });

    it('with collections and no products, shows nothing for a collection it lacks, and the built-in products in one it has', async () => {
      const { page } = await open('grid', { source: 'collection', collection: bound('collection', 'scones') }, () => null, {
        script: editorShelves
      });
      try {
        await page.locator('.shop-note').waitFor();
        await expect.poll(() => page.locator('.shop-card__title').count()).toBe(0);
        await page.evaluate(`window.change(${JSON.stringify({ source: 'collection', collection: bound('collection', 'bread') })})`);
        await expect.poll(() => titles(page, '.shop-card__title').then((t) => t[0])).toBe('Sample product one');
      } finally {
        await page.close();
      }
    });

    it('shows a product’s own options, and none for a product with nothing to choose', async () => {
      const { page, asked, errors } = await open('details', { product: bound('product', 'sourdough') }, () => null, {
        script: editorBakery
      });
      try {
        await page.getByRole('heading', { name: 'Sourdough loaf' }).waitFor();
        expect(await text(page, 'fieldset > legend')).toContain('Loaf size and how it is sliced for you');
        expect(await text(page, '.shop-price')).toBe('$8.50');
        expect(await page.locator('.shop-gallery__image').getAttribute('src')).toBe('https://example.com/sourdough.jpg');
        // Another product in the same placement: its own price, and no choice to make.
        await page.evaluate(`window.change(${JSON.stringify({ product: bound('product', 'croissant') })})`);
        await page.getByRole('heading', { name: 'Butter croissant' }).waitFor();
        expect(await page.locator('fieldset').count()).toBe(0);
        expect(await text(page, '.shop-price')).toBe('$3.20');
        // In stock, though a sample is never sold: off for that reason alone.
        expect(await page.locator('.shop-buy__button').getAttribute('aria-disabled')).toBe('true');
        expect(await page.locator('.shop-buy__button:disabled').count()).toBe(0);
        // Sold out, as the samples say.
        await page.evaluate(`window.change(${JSON.stringify({ product: bound('product', 'rye') })})`);
        await page.getByRole('heading', { name: 'Dark rye' }).waitFor();
        expect(await page.locator('.shop-buy__button:disabled').count()).toBe(1);
        expect(await page.locator('.shop-buy__button').getAttribute('aria-disabled')).toBeNull();
        expect(asked).toEqual([]);
        expect(errors).toEqual([]);
      } finally {
        await page.close();
      }
    });

    it('finds the site’s own products by their titles', async () => {
      const { page, asked } = await open('search', { variant_layout: 'suggestions' }, () => null, { script: editorBakery });
      try {
        await page.getByRole('searchbox').pressSequentially('rye', { delay: 20 });
        await expect.poll(() => titles(page, '.shop-search__link')).toEqual(['Dark rye']);
        expect(asked).toEqual([]);
      } finally {
        await page.close();
      }
    });
  });

  const NOTICE = '[data-so-shop-samples]';
  const STORE_BUTTON = '[data-so-shopify-settings]';
  const VIEW_BUTTON = '[data-so-shop-view]';

  it('says on each section that its products are samples while the site has no store (#4224)', async () => {
    const grid = await open('grid', {}, () => null, { script: editor });
    const details = await open('details', {}, () => null, { script: editor });
    try {
      for (const { page } of [grid, details]) {
        await page.locator('.shop-note__sample').first().waitFor();
        expect(await page.locator(NOTICE).count()).toBe(1);
        expect(await page.locator(NOTICE).innerText()).toBe(
          'These are sample products. Visitors will see none until a Shopify store is connected in Site settings > Shopify store.'
        );
        // A page opened on its own has no editor to open Site settings in, nor to show the shop as visitors see it.
        expect(await page.locator(STORE_BUTTON).count()).toBe(0);
        expect(await page.locator(VIEW_BUTTON).count()).toBe(0);
      }
    } finally {
      await grid.page.close();
      await details.page.close();
    }
  });

  it('says nothing of a site without a store once it has one, or in a component shown on its own', async () => {
    for (const script of [editorWithStore, editorAlone]) {
      const { page } = await open('grid', {}, () => null, { script });
      try {
        expect(await page.locator('.shop-card__title').first().innerText()).toBe('Sample product one');
        expect(await page.locator(NOTICE).count()).toBe(0);
      } finally {
        await page.close();
      }
    }
  });

  it('leads nowhere from a sample on a site with a store, nothing chosen or the last one cleared, and says what is missing (#6113)', async () => {
    const UNCHOSEN = '[data-so-shop-unchosen]';
    const links = (page: Page) =>
      page
        .locator('.shop-card__link')
        .evaluateAll((all) => all.map((a) => (a as unknown as { getAttribute(n: string): string | null }).getAttribute('href')));
    const chosen = [{ product: { kind: 'product', connectionId: 'demo', id: NAMES[0].id, handle: NAMES[0].handle } }];
    const answer: Store = (op) => (op === 'GetProductsById' ? { data: { nodes: [NAMES[0]] } } : null);
    const { page, errors } = await open('grid', { source: 'manual', products: [], quickAdd: true }, answer, { script: editorWithStore });
    try {
      await page.locator('.shop-card__title').first().waitFor();
      expect(await page.locator('.shop-card__title').first().innerText()).toBe('Sample product one');
      expect(new Set(await links(page))).toEqual(new Set([null]));
      expect(await page.locator(UNCHOSEN).innerText()).toBe(
        'No products are chosen, so these are samples that visitors won’t see. Choose products in the inspector.'
      );
      // A product chosen is the store's own, and leads to its page.
      await page.evaluate(`window.change(${JSON.stringify({ source: 'manual', products: chosen, quickAdd: true })})`);
      await expect.poll(() => links(page)).toEqual(['/products/candle-1']);
      expect(await page.locator(UNCHOSEN).count()).toBe(0);
      // The last one cleared, the samples come back, leading nowhere again.
      await page.evaluate(`window.change(${JSON.stringify({ source: 'manual', products: [{ product: null }], quickAdd: true })})`);
      await expect.poll(async () => new Set(await links(page))).toEqual(new Set([null]));
      expect(await page.locator(UNCHOSEN).count()).toBe(1);
      expect(errors).toEqual([]);
    } finally {
      await page.close();
    }
    // A collection grid with none chosen says so too.
    const collection = await open('grid', {}, () => null, { script: editorWithStore });
    try {
      expect(await collection.page.locator(UNCHOSEN).innerText()).toBe(
        'No collection is chosen, so these are samples that visitors won’t see. Choose a collection in the inspector.'
      );
      expect(new Set(await links(collection.page))).toEqual(new Set([null]));
    } finally {
      await collection.page.close();
    }
    // With no store, the samples' pages are the editor's. Drawn on their own, nothing is said.
    for (const [script, href] of [
      [editor, '/products/sample-1'],
      [editorAlone, '/products/sample-1'],
      [editorAloneWithStore, null]
    ] as const) {
      const { page } = await open('grid', { source: 'manual', products: [] }, () => null, { script });
      try {
        await page.locator('.shop-card__title').first().waitFor();
        expect((await links(page))[0]).toBe(href);
        expect(await page.locator(UNCHOSEN).count()).toBe(0);
      } finally {
        await page.close();
      }
    }
  });

  it('leads to the store from the canvas in Edit and in Preview, selecting nothing', async () => {
    const SESSION = 'so-test';
    // What the page tells the editor crosses two windows: on a busy machine that takes more than a moment.
    const WAIT = 10_000;
    const page = await browser.newPage({ hasTouch: true });
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('**/*', (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== ORIGIN) return route.abort();
      if (url.pathname === '/app.js') return route.fulfill({ contentType: 'text/javascript', body: editor });
      if (url.pathname === '/bridge.js') return route.fulfill({ contentType: 'text/javascript', body: bridge });
      if (url.pathname === '/site')
        return route.fulfill({
          contentType: 'text/html',
          body: '<!doctype html><html lang="en-US"><body><div id="app"></div></body></html>'
        });
      // A stand-in editor, keeping what the page tells it.
      return route.fulfill({
        contentType: 'text/html',
        body: `<!doctype html><title>Editor</title><script>window.sent = []; addEventListener('message', (e) => window.sent.push(e.data));</script><iframe name="${SESSION}" src="/site" style="width:1000px;height:700px;border:0"></iframe>`
      });
    });
    const sent = (): Promise<string[]> => page.evaluate('window.sent.map((m) => m.type)');
    const mode = async (to: 'edit' | 'preview') => {
      await page.evaluate(
        `document.querySelector('iframe').contentWindow.postMessage(${JSON.stringify({ protocolVersion: 1, sessionId: SESSION, type: 'mode', payload: { mode: to } })}, '*')`
      );
      await frame.waitForFunction(`document.documentElement.getAttribute('data-so-bridge') === ${JSON.stringify(to)}`);
    };
    await page.goto(`${ORIGIN}/`);
    await expect.poll(() => page.frame({ name: SESSION })?.url()).toBe(`${ORIGIN}/site`);
    const frame = page.frame({ name: SESSION })!;
    await frame.waitForLoadState();
    try {
      await frame.addScriptTag({ url: '/app.js', type: 'module' });
      await frame.waitForFunction('typeof window.show === "function"');
      await frame.evaluate(`window.show('grid', {})`);
      await frame.addScriptTag({ url: '/bridge.js', type: 'module' });
      await frame.waitForFunction('window.__siteoriginBridge === true');
      for (const to of ['edit', 'preview'] as const) {
        await mode(to);
        const button = frame.locator(STORE_BUTTON);
        // Shown in Preview too: the samples are, and visitors will not see them.
        expect(await frame.locator(NOTICE).isVisible(), to).toBe(true);
        expect(await button.innerText()).toBe('Connect a store');
        const before = (await sent()).length;
        await button.click();
        await expect.poll(async () => (await sent()).slice(before), { message: to, timeout: WAIT }).toContain('openShopifySettings');
        expect((await sent()).slice(before), to).not.toContain('select');
      }
      // Its way to what visitors see without a store (#6474), in Edit and Preview alike, selects nothing either.
      const views = (): Promise<unknown[]> => page.evaluate(`window.sent.filter((m) => m.type === 'shopView').map((m) => m.payload.view)`);
      for (const to of ['edit', 'preview'] as const) {
        await mode(to);
        const button = frame.locator(VIEW_BUTTON);
        expect(await button.innerText()).toBe('Show what visitors see');
        const before = (await sent()).length;
        const asked = (await views()).length;
        await button.click();
        await expect.poll(async () => (await views()).slice(asked), { message: to, timeout: WAIT }).toEqual(['visitors']);
        expect((await sent()).slice(before), to).not.toContain('select');
      }
      // A double-click on it starts no edit of the page's text.
      await mode('edit');
      const before = (await sent()).length;
      await frame.locator(STORE_BUTTON).dblclick();
      await expect
        .poll(async () => (await sent()).slice(before).filter((t) => t === 'openShopifySettings').length, { timeout: WAIT })
        .toBe(2);
      expect((await sent()).slice(before)).not.toContain('dblclick');
      expect((await sent()).slice(before)).not.toContain('select');
      // A tap on a touch screen too, where Edit cancels every other touch.
      const tapped = (await sent()).length;
      await frame.locator(STORE_BUTTON).tap();
      await expect.poll(async () => (await sent()).slice(tapped), { timeout: WAIT }).toContain('openShopifySettings');
      expect((await sent()).slice(tapped)).not.toContain('select');
      expect(errors).toEqual([]);
    } finally {
      await page.close();
    }
  }, 60_000);
});

describe('the shop components in an exported website', () => {
  it('have their heading and lead in the page’s Markdown copy', () => {
    const s = site(MOCK);
    s.site.markdownMirrors = true;
    const def = Object.values(s.components).find((c) => c.componentId === 'shop.product-grid')!;
    const page = Object.values(s.pages).find((p) =>
      Object.values(p.nodes).some((n) => n.kind === 'instance' && n.definitionId === def.id)
    )!;
    for (const n of Object.values(page.nodes))
      if (n.kind === 'instance' && n.definitionId === def.id) n.props = { ...n.props, heading: 'Candles we pour', lead: 'Small batches.' };
    const copies = [...generateProject(s)]
      .filter(([path, source]) => path.endsWith('.md') && source.includes('Candles we pour'))
      .map(([, source]) => source);
    expect(copies.length).toBeGreaterThan(0);
    expect(copies[0]).toMatch(/## Candles we pour\n\nSmall batches\./);
    // Left out where the placement hides it at every size.
    for (const n of Object.values(page.nodes))
      if (n.kind === 'instance' && n.definitionId === def.id) n.overrides = { heading: { base: { hidden: true } } };
    const hidden = [...generateProject(s)]
      .filter(([path, source]) => path.endsWith('.md') && source.includes('Small batches.'))
      .map(([, source]) => source);
    expect(hidden.length).toBeGreaterThan(0);
    for (const source of hidden) expect(source).not.toContain('Candles we pour');
  });

  it('are plain files with no samples, editor marks or SiteOrigin Studio packages', () => {
    const files = generateProject(site(MOCK));
    const shop = [...files].filter(([path]) => path.startsWith(`${RUNTIME_DIR}/Shop`) || path.startsWith(`${RUNTIME_DIR}/shop`));
    expect(shop.length).toBeGreaterThan(10);
    for (const [path, source] of shop) {
      expect(source, path).not.toMatch(/data-so-editor-only|data-so-shop|Sample product|This is a sample|<!-- \/?editor|\/\* \/?editor/);
      for (const m of source.matchAll(/from '([^']+)'/g)) expect(m[1], path).toMatch(/^(?:svelte$|\.{1,2}\/|\$app\/)/);
    }
    expect(files.get(`${RUNTIME_DIR}/shop-connection.js`)).toContain('export const samples = null;');
    // Nor with no store: the sections show nothing then, and say nothing of samples (#4224).
    const storeless = generateProject(site());
    for (const [path, source] of storeless)
      if (path.startsWith(`${RUNTIME_DIR}/Shop`) || path.startsWith(`${RUNTIME_DIR}/shop`))
        expect(source, path).not.toMatch(/data-so-shop|Shopify store is connected/);
    expect(storeless.get(`${RUNTIME_DIR}/ShopNote.svelte`)).not.toContain('shop-connection');
    expect(storeless.get(`${RUNTIME_DIR}/shop-connection.js`)).toContain('export const samples = null;');
    // Nor in any component or page written from the theme.
    for (const [path, source] of files)
      if (/\.(?:svelte|js|ts)$/.test(path)) expect(source, path).not.toMatch(/data-so-editor-only|Sample product/);
  });
});
