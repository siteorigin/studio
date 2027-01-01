/**
 * A link that opens as a web address (#4049): a footer social link's Profile, while it goes nowhere, shows its Web
 * address field ready to type in, saves nothing until an address is typed, and keeps No link when that is chosen.
 * The real editor runs in a real browser, under a parent that applies each change as the project does.
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import { build, type Rolldown } from 'vite';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createStarterState } from '@catalogue/starters';
import { linkableIndexes } from '@shared/archives';
import { pageSections, planSectionPick } from '@generator/checks';
import { applyOperations } from '@pipeline/apply';
import type { EditOperation } from '@shared/ops';
import type { LinkValue, ProjectState } from '@shared/types';
import { chooseDestination, destination, destinationShown } from './helpers/link-destination';

const browserInstalled = existsSync(chromium.executablePath());
const SITE = 'http://link-editor-start.test';
const DEV = 'http://preview.link-editor-start.test';
const src = (path: string) => JSON.stringify(resolve('src', path));
const CSS = ['styles/tokens.css', 'styles/reset.css', 'styles/primitives.css', 'styles/layout.css', 'panels/Inspector.css']
  .map((f) => readFileSync(resolve('src/renderer/src', f), 'utf8'))
  .join('\n');

const ENTRY = [
  "import { createElement as h, useState } from 'react';",
  "import { createRoot } from 'react-dom/client';",
  "import { flushSync } from 'react-dom';",
  `import { LinkEditor } from ${src('renderer/src/panels/PropEditors')};`,
  `import { useStore } from ${src('renderer/src/store')};`,
  "const snapshot = (state) => ({ workspaceKey: 'w', dir: '/project', state, revision: 1, history: { canUndo: false, canRedo: false, entries: [] }, diagnostics: [], recoveryNotes: [], aiBusy: false, assetUsage: {}, missingAssets: [], conflicts: [], localState: {}, recentExports: [], runtime: { state: 'ready', url: " +
    JSON.stringify(DEV) +
    ' } });',
  'window.writes = [];',
  'window.edits = [];',
  'function Host({ state, start, startAs, words }) {',
  '  const [value, setValue] = useState(start);',
  // A change to the saved link made elsewhere (an undo, a change on disk), heard while the editor is open.
  '  window.resave = (v) => flushSync(() => setValue(v));',
  '  return h(LinkEditor, { value, state, label: "Profile", startAs, words, onChange: (v, edit) => { window.writes.push(v); window.edits.push(edit); setValue(v); } });',
  '}',
  'window.link = (state, start, startAs, words) => {',
  "  flushSync(() => useStore.setState({ screen: 'editor', snapshot: snapshot(state), runtime: { state: 'ready', url: " +
    JSON.stringify(DEV) +
    ' } }));',
  "  flushSync(() => createRoot(document.getElementById('root')).render(h(Host, { state, start, startAs, words })));",
  '};'
].join('\n');

const BRIDGE = `
  const any = (path) => new Proxy(function () {}, {
    get: (_, key) => (key === 'then' || typeof key === 'symbol' ? undefined : key === 'platform' ? 'darwin' : any(path ? path + '.' + key : key)),
    apply: () => (path === 'on' ? () => {} : Promise.resolve(undefined))
  });
  window.builder = any('');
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
        name: 'link-editor-start',
        enforce: 'pre',
        resolveId: (id, importer) =>
          id === '\0entry' ? id : id.endsWith('.css') && importer && existsSync(resolve(dirname(importer), id)) ? '\0empty' : null,
        load: (id) => (id === '\0entry' ? ENTRY : id === '\0empty' ? '' : null)
      }
    ],
    build: { write: false, minify: false, rolldownOptions: { input: '\0entry', output: { format: 'iife', codeSplitting: false } } }
  })) as Rolldown.RolldownOutput | Rolldown.RolldownOutput[];
  const chunk = (Array.isArray(out) ? out[0] : out).output.find((o) => o.type === 'chunk');
  if (!chunk || chunk.type !== 'chunk') throw new Error('The link editor did not bundle');
  return chunk.code;
}

const none: LinkValue = { type: 'none', target: '' };

describe.skipIf(!browserInstalled)('A link that opens as a web address (#4049)', { timeout: 30_000 }, () => {
  let browser: Browser;
  let script: string;
  let context: BrowserContext;
  let page: Page;
  let errors: string[];

  beforeAll(async () => {
    [script, browser] = await Promise.all([bundle(), chromium.launch({ headless: true })]);
  }, 120_000);
  afterAll(async () => {
    await browser?.close();
  }, 60_000);

  const open = async (start: LinkValue, startAs?: 'url', state = createStarterState('business', 'Studio', false), words?: string) => {
    context = await browser.newContext({ viewport: { width: 1000, height: 800 } });
    context.setDefaultTimeout(5_000);
    page = await context.newPage();
    errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route(`${SITE}/**`, (route) =>
      new URL(route.request().url()).pathname === '/app.js'
        ? route.fulfill({ contentType: 'text/javascript; charset=utf-8', body: script })
        : route.fulfill({
            contentType: 'text/html; charset=utf-8',
            body: `<!doctype html><meta charset="utf-8"><style>@layer tokens, reset, base, primitives, layout, components;\n${CSS}</style><body><aside class="dock" style="width: 340px; height: 760px; overflow: auto"><div id="dock-panel-inspect"><div id="root"></div></div></aside><script>${BRIDGE}</script><script src="/app.js"></script></body>`
          })
    );
    await page.goto(`${SITE}/`);
    await page.evaluate(
      ([s, v, as, w]) => (globalThis as unknown as { link(s: unknown, v: unknown, as: unknown, w: unknown): void }).link(s, v, as, w),
      [state as unknown, start as unknown, (startAs ?? null) as unknown, words as unknown] as const
    );
  };
  beforeEach(() => {
    errors = [];
  });
  afterEach(async () => {
    await context?.close();
    expect(errors).toEqual([]);
  });

  const writes = () => page.evaluate<LinkValue[]>('window.writes');
  const root = () => page.locator('#root');
  const shown = () => destinationShown(root());
  const pick = (name: string) => chooseDestination(root(), name);
  const address = () => page.getByRole('textbox', { name: 'Profile web address' });
  /** Whether the focus is in the address field. */
  const focused = () => page.evaluate<boolean>(`document.activeElement?.getAttribute('aria-label') === 'Profile web address'`);

  it('opens a link that goes nowhere as a web address, ready to type in, and saves it once typed', async () => {
    await open(none, 'url');
    await expect.poll(shown).toBe('Web address');
    expect(await address().isVisible()).toBe(true);
    expect(await address().inputValue()).toBe('');
    // Opening the field moves nothing: focus stays where the author was.
    expect(await focused()).toBe(false);
    // Nothing is saved until there is an address.
    expect(await writes()).toEqual([]);
    await address().fill('https://instagram.com/studio');
    await address().press('Enter');
    await expect.poll(writes).toEqual([{ type: 'url', target: 'https://instagram.com/studio' }]);
    expect(await shown()).toBe('Web address');
  });

  it('keeps No link when it is chosen, and a link with somewhere to go as it is', async () => {
    await open(none, 'url');
    expect(await address().count()).toBe(1);
    await pick('No link');
    await expect.poll(() => address().count()).toBe(0);
    expect(await shown()).toBe('No link');
    expect(await writes()).toEqual([]);
    // Choosing Web address again opens its field, with the focus in it.
    await pick('Web address');
    await expect.poll(focused).toBe(true);
    await context.close();
    await open({ type: 'email', target: 'hello@example.com' }, 'url');
    expect(await shown()).toBe('Email');
  });

  it('keeps No link when a saved address is cleared with it', async () => {
    await open({ type: 'url', target: 'https://instagram.com/studio' }, 'url');
    expect(await address().inputValue()).toBe('https://instagram.com/studio');
    await pick('No link');
    await expect.poll(writes).toEqual([none]);
    expect(await shown()).toBe('No link');
    expect(await address().count()).toBe(0);
  });

  it('keeps its address field, focus and all, while the saved address is cleared under it', async () => {
    await open({ type: 'url', target: 'https://instagram.com/studio' }, 'url');
    await address().focus();
    await page.evaluate((v) => (globalThis as unknown as { resave(v: unknown): void }).resave(v), none as unknown);
    await expect.poll(() => address().inputValue()).toBe('');
    expect(await shown()).toBe('Web address');
    expect(await focused()).toBe(true);
    expect(await writes()).toEqual([]);
  });

  it('opens a link that goes nowhere as No link when nothing asks otherwise', async () => {
    await open(none);
    expect(await shown()).toBe('No link');
    expect(await address().count()).toBe(0);
  });

  it('finds a collection’s index in the page search, and links it as Collection index does (#6930)', async () => {
    const state = applyOperations(createStarterState('business', 'Studio', false), [
      { type: 'collection.create', collectionId: 'posts' } as EditOperation,
      { type: 'collection.create', collectionId: 'work' } as EditOperation
    ]).state;
    const home = state.site.homePageId;
    const [other, index] = linkableIndexes(state);
    await open({ type: 'page', target: home, newTab: true }, undefined, state);
    await destination(root()).click();
    const search = page.getByRole('combobox', { name: 'Find a page or type an address' });
    // Home and the index both have an address the search matches.
    await search.fill('/');
    await expect.poll(() => page.getByRole('option', { name: `${state.pages[home].title} /` }).count()).toBeGreaterThan(0);
    const option = page.getByRole('option', { name: `${index.name} Collection index ${index.route}` });
    expect(await option.count()).toBe(1);
    await search.fill(index.name);
    const rows = page.locator('.insp-page-pick [role="option"]');
    await expect.poll(() => rows.count()).toBe(1);
    expect(await rows.filter({ hasText: other.route }).count()).toBe(0);
    await option.click();
    await expect.poll(writes).toEqual([{ type: 'collection', target: index.id, newTab: true }]);
    await expect.poll(shown).toBe('Collection index');
    await expect.poll(() => page.evaluate<string>('document.activeElement?.getAttribute("aria-label")')).toBe('Profile collection');
  });

  it('names a draft page as one in the page list, and on the button once it is chosen (#5849)', async () => {
    const state = createStarterState('business', 'Studio', false);
    const [home, draft] = state.site.pageOrder;
    state.pages[draft].draft = true;
    const { title, route } = state.pages[draft];
    await open({ type: 'page', target: home }, undefined, state);
    const button = page.locator('.insp-page-btn');
    await button.click();
    const option = page.getByRole('option', { name: `${title} Draft ${route}` });
    expect(await option.isVisible()).toBe(true);
    expect(await page.getByRole('option').filter({ hasText: 'Draft' }).count()).toBe(1);
    await option.click();
    await expect.poll(writes).toEqual([{ type: 'page', target: draft }]);
    expect(await button.getAttribute('aria-label')).toBe(`Profile link: ${title}, Draft, ${route}`);
  });

  it('offers the sections of an entry and of its page’s layout, keeps the query, and says when one is gone (#6187)', async () => {
    const post = (entryId: string, title: string, body: unknown) => ({
      type: 'entry.create',
      collectionId: 'news',
      entryId,
      title,
      draft: false,
      body
    });
    const state = applyOperations(createStarterState('blank', 'Studio', false), [
      { type: 'collection.create', collectionId: 'news', name: 'News', route: '/news/' },
      post('en_first', 'First', [
        { type: 'h2', id: 'plans', spans: [{ text: 'Plans' }] },
        { type: 'p', spans: [{ text: 'Said ' }, { text: 'a note', id: 'fn-1' }] }
      ]),
      post('en_second', 'Second', [])
    ] as EditOperation[]).state;
    Object.values(state.collections.news.settings.template!.nodes)[0].anchor = 'contact';
    const saved: LinkValue = { type: 'entry', target: 'en_first', anchor: 'gone', query: '?x=1' };
    await open(saved, undefined, state);
    const section = page.getByRole('combobox', { name: 'Profile section of the entry' });
    expect(await section.locator('option').allInnerTexts()).toEqual(['Top of page', '#gone (not found)', 'Plans', 'a note', '#contact']);
    expect(await page.locator('.field-error').innerText()).toContain('“#gone” isn’t in the text of “First”');
    await section.selectOption('contact');
    await expect.poll(writes).toEqual([{ ...saved, anchor: 'contact' }]);
    expect(await page.locator('.field-error').count()).toBe(0);
    await section.selectOption('');
    await expect.poll(async () => (await writes()).at(-1)).toEqual({ type: 'entry', target: 'en_first', query: '?x=1' });
    await section.selectOption('fn-1');
    // Another entry is another page: the section and the query were the old one's.
    await page.getByRole('combobox', { name: 'Profile entry' }).selectOption('en_second');
    await expect.poll(async () => (await writes()).at(-1)).toEqual({ type: 'entry', target: 'en_second' });
  });

  it('offers the site’s own email and phone for words that are them, in one click (#6868)', async () => {
    const state = createStarterState('business', 'Studio', false);
    state.site.identity = { kind: 'Organization', email: 'ann@shop.test', telephone: '+44 20 7946 0018' };
    const emailButton = () => page.getByRole('button', { name: 'Use email from Site details' });
    await open(none, undefined, state, 'ann@shop.test');
    expect(await emailButton().count()).toBe(0);
    await pick('Email');
    expect(await page.getByText('ann@shop.test').isVisible()).toBe(true);
    expect(await writes()).toEqual([]);
    // Nothing offered goes over an address being typed; emptied, it is offered again.
    const field = page.getByRole('textbox', { name: 'Profile email address' });
    await field.fill('sales@shop');
    await expect.poll(() => emailButton().count()).toBe(0);
    await field.fill('');
    await emailButton().click();
    await expect.poll(writes).toEqual([{ type: 'email', target: 'ann@shop.test' }]);
    // Sent for the project it was shown on alone, so a destination saved meanwhile is never written over.
    expect(await page.evaluate('window.edits')).toEqual([{ operations: [], separate: true, expectedRevision: 1 }]);
    await expect.poll(() => field.inputValue()).toBe('ann@shop.test');
    expect(await page.evaluate<string>(`document.activeElement?.getAttribute('aria-label')`)).toBe('Profile email address');
    expect(await emailButton().count()).toBe(0);
    expect(await page.locator('.field-error').count()).toBe(0);
    await context.close();

    await open(none, undefined, state, '+44 (20) 7946-0018');
    await pick('Phone');
    await page.getByRole('button', { name: 'Use phone from Site details' }).click();
    await expect.poll(writes).toEqual([{ type: 'tel', target: '+442079460018' }]);
  });

  it('offers nothing over a link that already goes somewhere, or for other words (#6868)', async () => {
    const state = createStarterState('business', 'Studio', false);
    state.site.identity = { kind: 'Organization', email: 'ann@shop.test' };
    const offer = () => page.getByRole('button', { name: /from Site details/ });
    await open({ type: 'url', target: 'https://example.com' }, undefined, state, 'ann@shop.test');
    await pick('Email');
    expect(await offer().count()).toBe(0);
    await context.close();
    await open(none, undefined, state, 'Email us');
    await pick('Email');
    expect(await offer().count()).toBe(0);
  });

  const search = () => page.getByRole('combobox', { name: 'Find a page or type an address' });
  const option = (name: string | RegExp) => page.getByRole('option', { name });
  const focusedName = () => page.evaluate<string | null>('document.activeElement?.getAttribute("aria-label")');
  const last = async () => (await writes()).at(-1);

  describe('one control for where the link goes (#7083)', () => {
    /** The business starter, its About page with a section linked to before, and one that has no ID yet. */
    const sectioned = () => {
      const state = createStarterState('business', 'Studio', false);
      const about = Object.values(state.pages).find((p) => p.route === '/about/')!;
      const [named, unnamed] = pageSections(state, about.id).filter((x) => !x.nested);
      const anchored = applyOperations(state, [
        { type: 'node.setContent', owner: { kind: 'page', id: about.id }, nodeId: named.nodeId, field: 'anchor', value: 'team' }
      ]).state;
      return { state: anchored, about, home: state.site.homePageId, named, unnamed };
    };

    it('shows a page link as the page and its address with the section, and no other row', async () => {
      const { state, about } = sectioned();
      await open({ type: 'page', target: about.id, anchor: 'team' }, undefined, state);
      expect(await shown()).toBe('About, /about/#team');
      expect(await destination(root()).textContent()).toBe('About/about/#team');
      expect(await page.locator('select, input, textarea').count()).toBe(0);
      expect(await page.locator('.insp-link button').count()).toBe(2); // the destination and the new tab switch
      await page.getByRole('switch', { name: 'Open in a new tab' }).waitFor();
    });

    it('lists the pages, then the other kinds, and picks a page in one click', async () => {
      const { state, about, home } = sectioned();
      await open({ type: 'page', target: home, newTab: true }, undefined, state);
      await destination(root()).click();
      const names = await page.locator('[role="option"] .insp-page-title').allInnerTexts();
      expect(names).toEqual([
        ...state.site.pageOrder.map((p) => state.pages[p].title),
        ...['Section on this page', 'Document', 'Web address', 'Payment link', 'Email', 'Phone', 'No link']
      ]);
      // The page already linked closes the list and saves nothing.
      await option(/^Home/).click();
      expect(await page.getByRole('listbox').count()).toBe(0);
      expect(await writes()).toEqual([]);
      await destination(root()).click();
      await option(/^About/).click();
      expect(await writes()).toEqual([{ type: 'page', target: about.id, newTab: true }]);
      await expect.poll(focusedName).toBe('Profile link: About, /about/');
    });

    it('chooses a section of any page with the mouse, naming one that has no ID in the same edit', async () => {
      const { state, about, home, unnamed } = sectioned();
      await open({ type: 'page', target: home, query: '?a=1', newTab: true }, undefined, state);
      await destination(root()).click();
      await option(/^About/)
        .locator('.insp-link-sections')
        .click();
      // Showing a page's sections chooses nothing.
      expect(await writes()).toEqual([]);
      const sections = page.locator('.insp-page-option.nested');
      expect(await sections.first().innerText()).toBe('Top of page');
      await sections.filter({ hasText: unnamed.label }).first().click();
      const link = (await last())!;
      expect(link).toMatchObject({ type: 'page', target: about.id, newTab: true });
      expect(link.query).toBeUndefined();
      const [edit] = await page.evaluate<Array<{ operations: EditOperation[]; expectedRevision: number }>>('window.edits');
      expect(edit.expectedRevision).toBe(1);
      expect(edit.operations).toEqual([
        { type: 'node.setContent', owner: { kind: 'page', id: about.id }, nodeId: unnamed.nodeId, field: 'anchor', value: link.anchor }
      ]);
      expect(await writes()).toHaveLength(1);
      expect(await shown()).toBe(`About, /about/#${link.anchor}`);
    });

    it('chooses a section with the keyboard, and the top of the page again', async () => {
      const { state, about, home } = sectioned();
      await open({ type: 'page', target: home }, undefined, state);
      await destination(root()).press('a');
      await search().fill('about');
      // The Left arrow is the text's own until a section is highlighted; the Right arrow at its end opens the sections.
      await search().press('ArrowLeft');
      await search().press('ArrowRight');
      expect(await page.locator('.insp-page-option.nested').count()).toBe(0);
      await search().press('ArrowRight');
      await expect.poll(() => page.locator('.insp-page-option.active').innerText()).toBe('Top of page');
      await search().press('ArrowLeft');
      expect(await page.locator('.insp-page-option.nested').count()).toBe(0);
      await search().press('ArrowRight');
      await search().press('ArrowDown');
      await search().press('Enter');
      expect(await writes()).toEqual([{ type: 'page', target: about.id, anchor: 'team' }]);
      await expect.poll(shown).toBe('About, /about/#team');
      // Opened again, it is on that section; the page itself keeps it, and its top is a choice of its own.
      await destination(root()).press('ArrowDown');
      expect(await page.locator('.insp-page-option.active').getAttribute('id')).toMatch(/at:#team$/);
      await search().press('ArrowUp');
      await search().press('Enter');
      expect(await last()).toEqual({ type: 'page', target: about.id });
    });

    it('takes a typed section ID from the list, and warns of one the page doesn’t have', async () => {
      const { state, about } = sectioned();
      await open({ type: 'page', target: about.id, query: '?plan=pro' }, undefined, state);
      await destination(root()).click();
      await option(/^About/)
        .locator('.insp-link-sections')
        .click();
      await page.getByRole('button', { name: 'Type a section ID' }).click();
      expect(await search().inputValue()).toBe('/about/?plan=pro#');
      await page.locator('.field-hint', { hasText: 'Type the section’s ID after the #.' }).waitFor();
      await page.keyboard.type('2025');
      await page.locator('.field-hint', { hasText: 'A section name starts with a letter' }).waitFor();
      await search().press('Enter');
      expect(await writes()).toEqual([]);
      await search().fill('/about/?plan=pro#offer');
      await search().press('Enter');
      expect(await writes()).toEqual([{ type: 'page', target: about.id, query: '?plan=pro', anchor: 'offer' }]);
      await page.locator('.field-error', { hasText: '“#offer” isn’t on About any more' }).waitFor();
      expect(await destination(root()).getAttribute('aria-invalid')).toBe('true');
    });

    it('keeps a section the next page also has, and says when it lets one go', async () => {
      const { state, about, home } = sectioned();
      await open({ type: 'page', target: about.id, anchor: 'team' }, undefined, state);
      // Contact has a section of the same name, so the link goes to it there.
      const contact = Object.values(state.pages).find((p) => p.route === '/contact/')!;
      const [first] = pageSections(state, contact.id).filter((x) => !x.nested);
      const both = applyOperations(state, [
        { type: 'node.setContent', owner: { kind: 'page', id: contact.id }, nodeId: first.nodeId, field: 'anchor', value: 'team' }
      ]).state;
      await context.close();
      await open({ type: 'page', target: about.id, anchor: 'team', query: '?a=1' }, undefined, both);
      // The page already linked keeps its section and query, and saves nothing.
      await destination(root()).click();
      await option(/^About/).click();
      expect(await writes()).toEqual([]);
      await destination(root()).click();
      await option(/^Contact/).click();
      expect(await writes()).toEqual([{ type: 'page', target: contact.id, anchor: 'team' }]);
      expect(await page.getByText('so the link opens at its top').count()).toBe(0);
      await pick('Home');
      expect(await last()).toEqual({ type: 'page', target: home });
      await page.getByText('Home has no “#team” section, so the link opens at its top.').waitFor();
    });

    it('reads a typed address as the canvas does, and keeps what still holds for a web address', async () => {
      const { state, about } = sectioned();
      const was: LinkValue = { type: 'url', target: 'https://old.example', newTab: true, rel: ['sponsored'], count: { event: 'Shop' } };
      await open(was, undefined, state);
      const type = async (text: string) => {
        await destination(root()).click();
        await search().fill(text);
        await search().press('Enter');
      };
      await type('example.com');
      expect(await last()).toEqual({ ...was, target: 'https://example.com' });
      await expect.poll(() => address().inputValue()).toBe('https://example.com');
      await type('/about/#team');
      expect(await last()).toEqual({ type: 'page', target: about.id, anchor: 'team', newTab: true });
      // An address typed without the section is the page's top; picking the page would have kept it.
      await type('/about/');
      expect(await last()).toEqual({ type: 'page', target: about.id, newTab: true });
      await type('hello@example.com');
      expect(await last()).toEqual({ type: 'email', target: 'hello@example.com' });
      await type('+1 555 0100');
      expect(await last()).toEqual({ type: 'tel', target: '+1 555 0100' });
      await type('#team');
      expect(await last()).toEqual({ type: 'anchor', target: 'team' });
      // Words that are no address find pages, and nothing at all when none has them.
      const saved = (await writes()).length;
      await destination(root()).click();
      await search().fill('no such page');
      await page.locator('.insp-note', { hasText: 'No pages match “no such page”.' }).waitFor();
      await search().press('Enter');
      await search().press('Escape');
      await expect.poll(focusedName).toBe('Profile link: Section on this page');
      expect(await writes()).toHaveLength(saved);
    });

    it('takes the same text in the web address field, and its own kind alone in the others', async () => {
      await open({ type: 'url', target: 'https://old.example' });
      await address().fill('example.com');
      await address().press('Enter');
      expect(await last()).toEqual({ type: 'url', target: 'https://example.com' });
      await expect.poll(() => address().inputValue()).toBe('https://example.com');
      // The same address again, without its scheme: nothing to save, and the field shows what is.
      await address().fill('example.com');
      await address().press('Enter');
      await expect.poll(() => address().inputValue()).toBe('https://example.com');
      expect(await writes()).toHaveLength(1);
      await address().fill('hello@example.com');
      await address().press('Enter');
      expect(await last()).toEqual({ type: 'email', target: 'hello@example.com' });
      await expect.poll(focusedName).toBe('Profile email address');
      const email = page.getByRole('textbox', { name: 'Profile email address' });
      await email.fill('example.com');
      await email.press('Enter');
      await page.locator('.field-error', { hasText: 'Use a complete email address' }).waitFor();
      expect(await writes()).toHaveLength(2);
    });

    it('moves to the link control when an address typed in the field is a page’s', async () => {
      const { state, about } = sectioned();
      await open({ type: 'url', target: 'https://old.example' }, undefined, state);
      await address().fill('/about/');
      await address().press('Enter');
      expect(await writes()).toEqual([{ type: 'page', target: about.id }]);
      await expect.poll(focusedName).toBe('Profile link: About, /about/');
    });

    it('gives a section the ID the link already has, when the page had lost it', async () => {
      const { state, about, named } = sectioned();
      const lost = applyOperations(state, [
        { type: 'node.setContent', owner: { kind: 'page', id: about.id }, nodeId: named.nodeId, field: 'anchor', value: '' }
      ]).state;
      const plan = planSectionPick(lost, about.id, named.nodeId)!;
      expect(plan.operations).toHaveLength(1);
      await open({ type: 'page', target: about.id, anchor: plan.anchor }, undefined, lost);
      await destination(root()).click();
      await page.locator('.insp-page-option.nested').filter({ hasText: named.label }).first().click();
      expect(await page.evaluate('window.edits')).toEqual([{ operations: plan.operations, expectedRevision: 1 }]);
    });

    it('opens a page’s sections from a named button too', async () => {
      const { state, about, home } = sectioned();
      await open({ type: 'page', target: home }, undefined, state);
      await destination(root()).press('a');
      await search().fill('about');
      await search().press('Tab');
      expect(await page.evaluate('document.activeElement?.textContent')).toBe('Sections on About');
      await page.keyboard.press('Escape');
      expect(await page.getByRole('listbox').count()).toBe(0);
      expect(await focusedName()).toBe('Profile link: Home, /');
      expect(await writes()).toEqual([]);
      await destination(root()).press('a');
      await search().fill('about');
      await page.getByRole('button', { name: 'Sections on About' }).focus();
      await page.keyboard.press('Enter');
      await expect.poll(() => page.locator('.insp-page-option.active').innerText()).toBe('Top of page');
      await search().press('ArrowDown');
      await search().press('Enter');
      expect(await writes()).toEqual([{ type: 'page', target: about.id, anchor: 'team' }]);
    });

    it('sets a payment link with its price, a document and a section on this page, each with its own picker under it', async () => {
      const { state, home } = sectioned();
      state.assets.assets.a_guide = {
        id: 'a_guide',
        kind: 'document',
        name: 'Price guide.pdf',
        file: 'assets/a_guide.pdf',
        mimeType: 'application/pdf',
        bytes: 1200
      } as unknown as ProjectState['assets']['assets'][string];
      await open({ type: 'page', target: home }, undefined, state);
      await pick('Payment link');
      await expect.poll(focusedName).toBe('Profile checkout link');
      await page.keyboard.type('https://buy.stripe.com/abc123');
      await page.keyboard.press('Enter');
      const price = page.getByRole('textbox', { name: 'Profile price' });
      await price.fill('USD 50');
      await price.press('Enter');
      expect(await last()).toEqual({ type: 'payment', target: 'https://buy.stripe.com/abc123', price: 'USD 50' });
      await destination(root()).press('d');
      await search().fill('document');
      await search().press('Enter');
      const documents = page.getByRole('combobox', { name: 'Profile document' });
      await expect.poll(focusedName).toBe('Profile document');
      expect(await page.getByRole('button', { name: /^Import/ }).count()).toBe(1);
      await documents.selectOption('a_guide');
      expect(await last()).toEqual({ type: 'document', target: 'a_guide' });
      expect(await shown()).toBe('Document');
      await pick('Section on this page');
      await expect.poll(focusedName).toBe('Profile section');
      await page.getByText('Until you choose where it goes, the link still downloads Price guide.pdf.').waitFor();
      await page.keyboard.press('Escape');
      await expect.poll(shown).toBe('Document');
      expect(await last()).toEqual({ type: 'document', target: 'a_guide' });
    });

    it('reaches every kind from the keyboard, and Escape puts the saved link back', async () => {
      const { state, about } = sectioned();
      await open({ type: 'page', target: about.id }, undefined, state);
      // Up from the first page goes round to the last kind.
      await destination(root()).press('ArrowDown');
      await search().fill('');
      for (let i = 0; i < state.site.pageOrder.indexOf(about.id) + 1; i++) await search().press('ArrowUp');
      expect(await page.locator('.insp-page-option.active').innerText()).toBe('No link');
      await search().press('Escape');
      expect(await shown()).toBe('About, /about/');
      await destination(root()).press('w');
      await search().fill('web');
      await search().press('Enter');
      await expect.poll(focused).toBe(true);
      expect(await shown()).toBe('Web address');
      await page.getByText('Until you choose where it goes, the link still goes to the top of About.').waitFor();
      await address().fill('half typed');
      await address().press('Escape');
      await expect.poll(shown).toBe('About, /about/');
      await expect.poll(focusedName).toBe('Profile link: About, /about/');
      await page.waitForTimeout(50);
      expect(await writes()).toEqual([]);
    });
  });
});
