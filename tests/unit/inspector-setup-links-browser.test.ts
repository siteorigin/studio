/**
 * The Inspector's notes link where they send the author (#4052): "Site details" in a note about a business detail
 * opens Site details at that detail's field (plain words where Site details is closed to the author, as in Content
 * mode), and a contact form's setup words, folded under its settings, link each form service they name to its own site. The real Inspector and
 * store run in a real browser, over the business starter the engine made.
 */
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import { build, type Rolldown } from 'vite';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { EnumProp, InstanceNode, ListItem, ProjectState } from '@shared/types';
import {
  FORM_FILE_PLANS,
  FORM_SERVICES,
  formServiceSetup,
  NEWSLETTER_FORM_IMPORT,
  NEWSLETTER_IMPORT,
  NEWSLETTER_NOTES,
  NEWSLETTER_PROVIDERS,
  type NewsletterProvider
} from '@shared/form-contract';
import { listThemes, registerPacks } from '@catalogue/index';
import { createStarterState } from '@catalogue/starters';
import { installComponent, makeInstance } from '@engine/install';
import { detailPlaces } from '@engine/business-details';
import { TAGLINE_PROP, taglinePlacements } from '@shared/site-name';
import { SAMPLE_CONTACT } from '@shared/sample-contact';
import { withBuiltin } from './helpers/builtin-form';
// The Inspector reaches the page through the bundle alone: imported here too, so a change to one runs this file.
import '../../src/renderer/src/components/LinkedText.tsx?raw';
import '../../src/renderer/src/lib/site-settings.ts?raw';
import '../../src/renderer/src/panels/SiteDetails.tsx?raw';
import '../../src/renderer/src/panels/inspector/instance.tsx?raw';
import '../../src/renderer/src/panels/inspector/chrome.tsx?raw';

const browserInstalled = existsSync(chromium.executablePath());
const SITE = 'http://inspector-setup-links.test';
const renderer = (path: string) => JSON.stringify(resolve('src/renderer/src', path));

const ENTRY = [
  "import { createElement as h, useState } from 'react';",
  "import { createRoot } from 'react-dom/client';",
  "import { flushSync } from 'react-dom';",
  `import { Inspector } from ${renderer('panels/Inspector')};`,
  `import { useStore } from ${renderer('store')};`,
  `import { SiteSettingsView } from ${renderer('panels/SiteSettings')};`,
  `import { registerPacks } from ${JSON.stringify(resolve('src/catalogue/index'))};`,
  'window.packs = (list) => registerPacks(list);',
  "const root = createRoot(document.getElementById('root'));",
  // Site settings as the editor holds it: built the first time it shows, kept from then on, so a link lands in it.
  "function Centre() { const on = useStore((s) => s.workspace === 'site'); const [built, setBuilt] = useState(false); if (on && !built) setBuilt(true); return h('div', { hidden: !on }, built ? h(SiteSettingsView, { shown: on }) : null); }",
  'window.show = (state, patch) => {',
  "  flushSync(() => useStore.setState({ snapshot: { workspaceKey: 'w', state }, pageId: state.site.homePageId, selection: null, leftTab: null, workspace: null, postView: 'write', mode: 'edit', post: null, postPreviewAt: null, seoSubject: null, ...patch }));",
  "  flushSync(() => root.render(h('div', null, h('div', { id: 'dock-panel-inspect' }, h(Inspector)), h(Centre))));",
  '};',
  'window.chosen = () => { const s = useStore.getState(); return { pageId: s.pageId, nodeId: s.selection?.nodeId }; };',
  "window.where = () => { const s = useStore.getState(); const a = document.activeElement; return { leftTab: s.leftTab, group: s.siteSettingsGroup, toasts: s.toasts.map((t) => t.text), focused: a && a !== document.body ? a.id || a.closest('[id]')?.id || a.tagName : null }; };"
].join('\n');

/** The preload bridge: every call is kept and answers nothing, so a page opened in the browser is seen. */
const BRIDGE = `
  window.calls = [];
  const any = (path) => new Proxy(function () {}, {
    get: (_, key) => (key === 'then' || typeof key === 'symbol' ? undefined : any(path ? path + '.' + key : key)),
    apply: (_, __, args) => {
      window.calls.push({ path, args });
      return any('');
    }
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
        name: 'inspector-setup-links',
        enforce: 'pre',
        resolveId: (id, importer) =>
          id === '\0entry' ? id : id.endsWith('.css') && importer && existsSync(resolve(dirname(importer), id)) ? '\0empty' : null,
        load: (id) => (id === '\0entry' ? ENTRY : id === '\0empty' ? '' : null)
      }
    ],
    build: { write: false, minify: false, rolldownOptions: { input: '\0entry', output: { format: 'iife', codeSplitting: false } } }
  })) as Rolldown.RolldownOutput | Rolldown.RolldownOutput[];
  const chunk = (Array.isArray(out) ? out[0] : out).output.find((o) => o.type === 'chunk');
  if (!chunk || chunk.type !== 'chunk') throw new Error('The Inspector did not bundle');
  return chunk.code;
}

/** The business starter, and its Contact details section: its action link shows the sample email address. */
function contactDetails() {
  registerPacks(listThemes());
  const s: ProjectState = createStarterState('business', 'Test Studio', false);
  const place = detailPlaces(s).find((p) => p.owner.kind === 'page' && p.prop === 'actionLink' && p.itemId === undefined);
  if (!place || place.owner.kind !== 'page') throw new Error('The business starter has no Contact details action link');
  return { s, pageId: place.owner.id, nodeId: place.node.id };
}

/** The business starter with a contact form (or a Signup form) sending through `provider`, on top of the home page. */
function contactForm(provider: string, props: Record<string, unknown> = {}, component = 'contact.form') {
  registerPacks(listThemes());
  const s: ProjectState = createStarterState('business', 'Test Studio', false);
  const def = s.components[installComponent(s, component)];
  const node = makeInstance(def, { ...props, provider }) as InstanceNode;
  const home = s.pages[s.site.homePageId];
  home.nodes[node.id] = node;
  home.rootIds.unshift(node.id);
  return { s, def, pageId: home.id, nodeId: node.id };
}

describe.skipIf(!browserInstalled)('Inspector notes that link where they send the author (#4052)', { timeout: 30_000 }, () => {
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

  beforeEach(async () => {
    context = await browser.newContext({ viewport: { width: 800, height: 1400 } });
    context.setDefaultTimeout(5_000);
    page = await context.newPage();
    errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route(`${SITE}/**`, (route) =>
      new URL(route.request().url()).pathname === '/app.js'
        ? route.fulfill({ contentType: 'text/javascript; charset=utf-8', body: script })
        : route.fulfill({
            contentType: 'text/html; charset=utf-8',
            body: `<!doctype html><meta charset="utf-8"><body><div id="root"></div><script>${BRIDGE}</script><script src="/app.js"></script>`
          })
    );
    await page.goto(`${SITE}/`);
    await page.evaluate((list) => (globalThis as unknown as { packs: (l: unknown) => void }).packs(list), listThemes() as unknown);
  });
  afterEach(async () => {
    await context?.close();
    expect(errors).toEqual([]);
  });

  const show = async ({ s, pageId, nodeId }: { s: ProjectState; pageId: string; nodeId: string }) => {
    const selection = { owner: { kind: 'page', id: pageId }, instancePath: [], nodeId };
    await page.evaluate(
      ([st, sel, pg]) => (globalThis as unknown as { show: (a: unknown, b: unknown) => void }).show(st, { selection: sel, pageId: pg }),
      [s, selection, pageId] as const
    );
  };
  const where = () =>
    page.evaluate(() =>
      (
        globalThis as unknown as { where: () => { leftTab: string | null; group: string; toasts: string[]; focused: string | null } }
      ).where()
    );
  const opened = () =>
    page.evaluate(() =>
      (globalThis as unknown as { calls: Array<{ path: string; args: unknown[] }> }).calls
        .filter((c) => c.path === 'app.openExternal')
        .map((c) => c.args[0])
    );
  const note = () => page.getByText('Opens a sample email address.', { exact: false }).first();

  it('opens Site details from a business detail’s note, at the field it names', async () => {
    await show(contactDetails());
    await note().waitFor();
    expect(await note().textContent()).toBe("Opens a sample email address. The site's email address in Site details replaces it.");
    const link = note().getByRole('button', { name: 'Site details' });
    await link.click();
    await expect.poll(where).toMatchObject({ leftTab: 'site', group: 'details', toasts: [], focused: 'site-identity-email' });
  });

  /** Contact details with two link-less rows, one saying the site's email address, under a button that says `action`. */
  const linkless = (action: string) => {
    const shown = contactDetails();
    shown.s.site.identity = { ...shown.s.site.identity, email: 'ann@shop.test' };
    const node = shown.s.pages[shown.pageId].nodes[shown.nodeId] as InstanceNode;
    const none = { type: 'none' as const, target: '' };
    const rows: ListItem[] = [
      { id: 'press', label: 'Press', value: 'Press office', link: none },
      { id: 'mail', label: 'Email', value: 'ann@shop.test', link: none }
    ];
    node.props = { ...node.props, items: rows, actionLabel: action, actionLink: none };
    return shown;
  };
  const offer = (within: string) => page.locator(within).getByRole('button', { name: 'Use email from Site details' });
  const emailKind = (within: string) => page.locator(`${within} select`).filter({ has: page.locator('option[value="email"]') });
  const action = '[data-field="actionLink"]';

  it('offers the site’s email for a button and a row whose own words are that address, and no other (#6868)', async () => {
    await show(linkless('ann@shop.test'));
    await emailKind(action).selectOption('email');
    await offer(action).waitFor();
    for (const id of ['press', 'mail']) {
      await page.locator(`#list-head-${id}`).click();
      await emailKind(`#list-item-${id}`).selectOption('email');
      await page
        .locator(`#list-item-${id}`)
        .getByRole('textbox', { name: /Email address/i })
        .waitFor();
      expect(await offer(`#list-item-${id}`).count()).toBe(id === 'mail' ? 1 : 0);
    }
  });

  it('offers it on the one row selected on the page, and not for a button that says something else (#6868)', async () => {
    const shown = linkless('Email us');
    await show(shown);
    await emailKind(action).selectOption('email');
    await page
      .locator(action)
      .getByRole('textbox', { name: /Email address/i })
      .waitFor();
    expect(await offer(action).count()).toBe(0);
    const owner = { kind: 'page', id: shown.pageId };
    const selection = { owner, instancePath: [shown.nodeId], nodeId: 'method', partId: 'method', itemPath: ['mail'] };
    await page.evaluate(
      ([st, sel, pg]) => (globalThis as unknown as { show: (a: unknown, b: unknown) => void }).show(st, { selection: sel, pageId: pg }),
      [shown.s, selection, shown.pageId] as const
    );
    await emailKind('[data-field="link"]').selectOption('email');
    await offer('[data-field="link"]').waitFor();
  });

  it('opens Site details from a list row’s note, as for sample opening hours before a local business is chosen', async () => {
    const shown = contactDetails();
    const hours = detailPlaces(shown.s).find((p) => p.node.id === shown.nodeId && p.detail === 'openingHours' && p.itemId);
    if (!hours?.itemId) throw new Error('Contact details shows no sample opening hours');
    await show(shown);
    await page.locator(`#list-head-${hours.itemId}`).click();
    const row = page.getByText('Shows sample opening hours.', { exact: false }).first();
    await row.waitFor();
    expect(await row.textContent()).toBe(
      "Shows sample opening hours. Set Published by to Local business in Site details to add the site's opening hours."
    );
    await row.getByRole('button', { name: 'Site details' }).click();
    // No local business yet, so no Opening hours field: Published by, which the note says to set.
    await expect.poll(where).toMatchObject({ leftTab: 'site', group: 'details', toasts: [], focused: 'site-identity-kind' });
  });

  it('opens Site details at Opening hours from a row’s note once the publisher is a local business', async () => {
    const shown = contactDetails();
    shown.s.site.identity = { ...shown.s.site.identity, kind: 'LocalBusiness' };
    const hours = detailPlaces(shown.s).find((p) => p.node.id === shown.nodeId && p.detail === 'openingHours' && p.itemId);
    if (!hours?.itemId) throw new Error('Contact details shows no sample opening hours');
    await show(shown);
    await page.locator(`#list-head-${hours.itemId}`).click();
    const row = page.getByText('Shows sample opening hours.', { exact: false }).first();
    await row.waitFor();
    expect(await row.textContent()).toBe("Shows sample opening hours. The site's opening hours in Site details replace them.");
    await row.getByRole('button', { name: 'Site details' }).click();
    await expect.poll(where).toMatchObject({ leftTab: 'site', group: 'details', toasts: [], focused: 'site-identity-hours' });
  });

  /** The business starter's Contact details, with the contact method showing the sample email selected on its own. */
  const emailMethod = (detail: 'email' | 'telephone' = 'email') => {
    const shown = contactDetails();
    const place = detailPlaces(shown.s).find((p) => p.node.id === shown.nodeId && p.detail === detail && p.itemId && p.field === 'value');
    if (!place?.itemId) throw new Error(`Contact details shows no sample ${detail} method`);
    const node = shown.s.pages[shown.pageId].nodes[shown.nodeId] as InstanceNode;
    const def = shown.s.components[node.definitionId];
    const selection = {
      owner: { kind: 'page', id: shown.pageId },
      instancePath: [shown.nodeId],
      nodeId: def.parts.method.nodeId,
      partId: 'method',
      itemPath: [place.itemId]
    };
    const select = () =>
      page.evaluate(
        ([st, sel, pg]) => (globalThis as unknown as { show: (a: unknown, b: unknown) => void }).show(st, { selection: sel, pageId: pg }),
        [shown.s, selection, shown.pageId] as const
      );
    // The method as the placement comes to keep it, to give it content of its own.
    const item = () => {
      const items = structuredClone((node.props.items ?? def.properties.items.default) as ListItem[]);
      node.props.items = items as never;
      return items.find((x) => x.id === place.itemId)!;
    };
    return { item, select };
  };

  it('offers Site details under a selected contact method’s Value while it shows the sample (#6362)', async () => {
    const method = emailMethod();
    await method.select();
    const value = page.locator('[data-field="value"]');
    const offer = value.getByText('Shows a sample email address.', { exact: false });
    await offer.waitFor();
    expect(await offer.textContent()).toBe("Shows a sample email address. The site's email address in Site details replaces it.");
    // One note for the contact method, as its row in the section's list has.
    expect(await page.getByText('sample email address.', { exact: false }).count()).toBe(1);
    expect(await page.getByText('This contact method only').count()).toBe(1);
    await offer.getByRole('button', { name: 'Site details' }).click();
    await expect.poll(where).toMatchObject({ leftTab: 'site', group: 'details', toasts: [], focused: 'site-identity-email' });
  });

  it('says nothing of Site details under a contact method with an address of its own (#6362)', async () => {
    const method = emailMethod();
    Object.assign(method.item(), { value: 'visits@kloof.test', link: { type: 'email', target: 'visits@kloof.test' } });
    await method.select();
    await page.locator('[data-field="value"]').waitFor();
    expect(await page.getByText('sample email address.', { exact: false }).count()).toBe(0);
  });

  it('says it under Address for a contact method whose words are its own, over the sample link (#6362)', async () => {
    const method = emailMethod();
    method.item().value = 'Write to us';
    await method.select();
    const offer = page.locator('[data-field="link"]').getByText('Opens a sample email address.', { exact: false });
    await offer.waitFor();
    expect(await page.getByText('sample email address.', { exact: false }).count()).toBe(1);
  });

  it('offers Site details under a selected phone method, at the phone number’s field (#6362)', async () => {
    await emailMethod('telephone').select();
    const offer = page.locator('[data-field="value"]').getByText('Shows a sample telephone number.', { exact: false });
    await offer.getByRole('button', { name: 'Site details' }).click();
    await expect.poll(where).toMatchObject({ leftTab: 'site', group: 'details', toasts: [], focused: 'site-identity-telephone' });
  });

  it('says both under a page card’s link to the sample email address (#6362)', async () => {
    registerPacks(listThemes());
    const s: ProjectState = createStarterState('business', 'Test Studio', false);
    const def = s.components[installComponent(s, 'content.pages')];
    // A design whose whole card repeats, so one card's link and words are set from the card.
    def.parts.card = { ...def.parts.card, list: 'items' };
    const node = makeInstance(def) as InstanceNode;
    node.props.items = [{ id: 'i_write', pageLink: { type: 'email', target: SAMPLE_CONTACT.email }, title: 'Write to us' }] as never;
    const home = s.pages[s.site.homePageId];
    home.nodes[node.id] = node;
    home.rootIds.unshift(node.id);
    await page.evaluate(
      ([st, sel, pg]) => (globalThis as unknown as { show: (a: unknown, b: unknown) => void }).show(st, { selection: sel, pageId: pg }),
      [
        s,
        {
          owner: { kind: 'page', id: home.id },
          instancePath: [node.id],
          nodeId: def.parts.card.nodeId,
          partId: 'card',
          itemPath: ['i_write']
        },
        home.id
      ] as const
    );
    const link = page.locator('[data-field="pageLink"]');
    await link.getByText('This card links outside the site’s pages', { exact: false }).waitFor();
    await link.getByRole('button', { name: 'Site details' }).waitFor();
  });

  it('opens Site details from the footer’s tagline while it shows the site’s description', async () => {
    registerPacks(listThemes());
    const s: ProjectState = createStarterState('business', 'Test Studio', false);
    const [footer] = taglinePlacements(s);
    if (!footer) throw new Error('The business starter’s footer has no tagline');
    s.site.description = 'Fresh bread every morning.';
    footer.node.props[TAGLINE_PROP] = s.site.description;
    await page.evaluate(([st, sel]) => (globalThis as unknown as { show: (a: unknown, b: unknown) => void }).show(st, { selection: sel }), [
      s,
      { owner: { kind: 'shell', id: 'footer' }, instancePath: [], nodeId: footer.node.id }
    ] as const);
    const tagline = page.getByText('Shows the site’s description, so changing it in', { exact: false }).first();
    await tagline.waitFor();
    expect(await tagline.textContent()).toBe('Shows the site’s description, so changing it in Site details changes this too.');
    await tagline.getByRole('button', { name: 'Site details' }).click();
    await expect.poll(where).toMatchObject({ leftTab: 'site', group: 'details', toasts: [], focused: 'site-description' });
  });

  it('goes from Telephone to the call button with its own number, and says so beside the field (#6856)', async () => {
    const { s, pageId, nodeId } = contactDetails();
    const node = s.pages[pageId].nodes[nodeId] as InstanceNode;
    node.props.actionLabel = 'Call to book';
    node.props.actionLink = { type: 'tel', target: '+27215550146' };
    s.site.identity = { ...s.site.identity, telephone: '+27 21 555 0157' };
    await page.evaluate(
      ([st, pg]) =>
        (globalThis as unknown as { show: (a: unknown, b: unknown) => void }).show(st, {
          pageId: pg,
          leftTab: 'site',
          workspace: 'site',
          siteSettingsGroup: 'details'
        }),
      [s, s.site.homePageId] as const
    );
    const telephone = page.locator('#site-identity-telephone');
    await telephone.waitFor();
    const hint = page.locator('.own-links');
    const title = s.pages[pageId].title;
    const says = `“Call to book” on “${title}” dials +27215550146. Changing Telephone here won’t change that link.`;
    expect(await hint.textContent()).toBe(says);
    const foot = page.locator('.field-hint', { has: hint });
    const described = async () => (await telephone.getAttribute('aria-describedby'))!.split(' ');
    expect(await described()).toContain(await foot.getAttribute('id'));
    // A number the field can't take leaves the note and its shortcut where they are.
    await telephone.fill('call us');
    await telephone.blur();
    await page.getByText('is not a telephone number', { exact: false }).first().waitFor();
    expect(await hint.textContent()).toBe(says);
    expect(await described()).toContain(await foot.getAttribute('id'));
    await hint.getByRole('button', { name: `“Call to book” on “${title}”` }).click();
    const selected = () => page.evaluate(() => (globalThis as unknown as { chosen: () => { pageId: string; nodeId?: string } }).chosen());
    await expect.poll(selected).toEqual({ pageId, nodeId });
    // It lands in the link's own field.
    await expect.poll(() => page.locator('[data-field="actionLink"]:focus-within').count()).toBe(1);
  });

  it('leaves the words plain where Site details is closed to the author, in Content mode', async () => {
    const shown = contactDetails();
    shown.s.manifest = { ...shown.s.manifest, editingMode: 'content' };
    await show(shown);
    await note().waitFor();
    expect(await note().textContent()).toContain('in Site details replaces it.');
    expect(await note().getByRole('button').count()).toBe(0);
  });

  /** A setup fold under a form's setting, by the name of its summary, and the words it holds. */
  const fold = (summary: string) => page.locator('details', { has: page.locator('summary', { hasText: summary }) });
  const words = (summary: string) => fold(summary).locator('.field-hint');
  const isOpen = async (summary: string) => (await fold(summary).getAttribute('open')) !== null;
  /** A setting's own field, which must hold its fold. */
  const fieldOf = (label: string) => page.locator('.field', { has: page.getByLabel(label, { exact: true }) });
  /** What a setting's input is described by that can be seen, as a screen reader hears it, but for its count of characters. */
  const described = async (label: string) => {
    const ids = ((await page.getByLabel(label, { exact: true }).getAttribute('aria-describedby')) ?? '').split(/\s+/).filter(Boolean);
    const said: string[] = [];
    for (const id of ids) {
      const target = page.locator(`[id="${id}"]:not(.field-count)`);
      if (!(await target.count())) continue;
      expect(await target.isVisible()).toBe(true);
      said.push((await target.textContent()) ?? '');
    }
    return said.join(' ');
  };

  it('folds the endpoint’s setup, whose services open in the browser from the keyboard too (#7052)', async () => {
    await show(contactForm('endpoint'));
    const setup = words('How to get an endpoint');
    await fold('How to get an endpoint').waitFor();
    expect(await isOpen('How to get an endpoint')).toBe(false);
    expect(await setup.isVisible()).toBe(false);
    await fold('How to get an endpoint').locator('summary').focus();
    await page.keyboard.press('Enter');
    await setup.waitFor();
    expect(await setup.textContent()).toBe(FORM_SERVICES.endpoint.setup);
    expect(await setup.getByRole('button').allInnerTexts()).toEqual(['Formspree', 'Basin']);
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await setup.getByRole('button', { name: 'Basin' }).click();
    await expect.poll(opened).toEqual(['https://formspree.io', 'https://usebasin.com']);
  });

  it('links Web3Forms from its access key’s setup', async () => {
    await show(contactForm('web3forms'));
    const setup = words('How to get an access key');
    await fold('How to get an access key').waitFor();
    expect(await isOpen('How to get an access key')).toBe(false);
    await fold('How to get an access key').locator('summary').click();
    await setup.waitFor();
    expect(await setup.getByRole('button').allInnerTexts()).toEqual(['Web3Forms']);
    await setup.getByRole('button', { name: 'Web3Forms' }).click();
    await expect.poll(opened).toEqual(['https://web3forms.com']);
    expect(await setup.textContent()).toBe(FORM_SERVICES.web3forms.setup);
  });

  it('shows only a closed fold under each empty setting, and says the Turnstile key is optional (#7052)', async () => {
    await show(contactForm('endpoint'));
    for (const [label, summary] of [
      ['Form endpoint URL', 'How to get an endpoint'],
      ['Cloudflare Turnstile site key', 'How to set up Turnstile']
    ]) {
      const field = fieldOf(label);
      await field.waitFor();
      const says = (await field.innerText()).split('\n').filter((line) => line && !/^\d+ \/ /.test(line));
      expect(says).toEqual([label, summary]);
      expect(await isOpen(summary)).toBe(false);
      // Neither the fold nor the description it replaces is read with the field.
      expect(await described(label)).toBe('');
      expect(await field.locator('.info-tip').count()).toBe(0);
    }
    const key = page.getByLabel('Cloudflare Turnstile site key', { exact: true });
    expect([await key.inputValue(), await key.getAttribute('placeholder')]).toEqual(['', 'Optional']);
    expect(await page.getByLabel('Form endpoint URL', { exact: true }).getAttribute('placeholder')).not.toBe('Optional');
    await fold('How to set up Turnstile').locator('summary').click();
    expect(await words('How to set up Turnstile').innerText()).toMatch(/^Optional: visitors pass Cloudflare Turnstile’s check/);
  });

  it('keeps a setting’s warning in its description while the fold is closed (#7052)', async () => {
    const secret = `0x4AAAAAAA${'Bq7_k-'.repeat(8)}xy`;
    await show(contactForm('endpoint', { endpoint: 'http://insecure.example/f', turnstileSiteKey: secret }));
    await fold('How to get an endpoint').waitFor();
    expect(await described('Form endpoint URL')).toBe(FORM_SERVICES.endpoint.invalid);
    expect(await described('Cloudflare Turnstile site key')).toMatch(
      /^This is too long for a site key\. If it is the secret key, take it out/
    );
    expect(await page.locator('.field-hint > .field-warning').count()).toBe(2);
    expect(await page.locator('details[open] .field-hint').count()).toBe(0);
  });

  it('gives each form service a fold of its own, closed again when another is chosen (#7052)', async () => {
    const shown = contactForm('netlify');
    // The committed theme's form offers no built-in delivery yet: this one does.
    Object.assign(shown.def, withBuiltin(shown.def));
    await show(shown);
    await fold('How to set up Netlify Forms').locator('summary').click();
    expect(await isOpen('How to set up Netlify Forms')).toBe(true);
    // Both services use the form's name, so it is the same field.
    (shown.s.pages[shown.pageId].nodes[shown.nodeId] as InstanceNode).props.provider = 'builtin';
    await show(shown);
    await fold('How to set up built-in delivery').waitFor();
    expect(await isOpen('How to set up built-in delivery')).toBe(false);
    expect(await words('How to set up built-in delivery').textContent()).toBe(FORM_SERVICES.builtin.setup);
  });

  it('closes the Turnstile fold with the service, one left to the form’s default too, but not as its endpoint changes (#7052)', async () => {
    const shown = contactForm('endpoint');
    const node = shown.s.pages[shown.pageId].nodes[shown.nodeId] as InstanceNode;
    delete (node.props as Record<string, unknown>).provider;
    await show(shown);
    const turnstile = 'How to set up Turnstile';
    await fold(turnstile).locator('summary').click();
    node.props.endpoint = 'https://usebasin.com/f/abc';
    await show(shown);
    await expect.poll(() => words(turnstile).textContent()).toContain('At Basin');
    expect(await isOpen(turnstile)).toBe(true);
    // The same form, now web3forms because its design says so.
    (shown.def.properties.provider as EnumProp).default = 'web3forms';
    await show(shown);
    await fold('How to get an access key').waitFor();
    expect(await isOpen(turnstile)).toBe(false);
  });

  /** A Signup form sending through `provider`. The committed theme's offers no newsletter provider yet: this one does. */
  const signupForm = (provider: NewsletterProvider, props: Record<string, unknown> = {}) => {
    const shown = contactForm(provider.id, props, 'block.signup');
    const menu = shown.def.properties.provider as EnumProp;
    shown.def.source = `${NEWSLETTER_IMPORT}\n${NEWSLETTER_FORM_IMPORT}\n${shown.def.source ?? ''}`;
    shown.def.properties.provider = { ...menu, options: [...menu.options, { value: provider.id, label: provider.label }] };
    for (const { prop, label } of provider.settings) shown.def.properties[prop] = { type: 'string', label, default: '' };
    return shown;
  };

  it('gives each newsletter provider its fold, with its note outside it (#7052)', async () => {
    for (const provider of NEWSLETTER_PROVIDERS.providers) {
      const summary = `How to connect ${provider.label}`;
      const [{ label }] = provider.settings;
      const shown = signupForm(provider);
      await show(shown);
      await fieldOf(label).locator('summary', { hasText: summary }).waitFor();
      expect(await isOpen(summary)).toBe(false);
      expect(await words(summary).textContent()).toBe(provider.setup);
      const note = formServiceSetup(shown.def, { provider: provider.id }, shown.s.site)?.newsletter?.note ?? '';
      expect(await described(label)).toBe(note);
      await fold(summary).locator('summary').click();
      expect(await words(summary).isVisible()).toBe(true);
      expect(await described(label)).toBe(note);
    }
  });

  it('keeps a newsletter setting’s warning and note in view while its fold is closed (#7052)', async () => {
    const provider = NEWSLETTER_PROVIDERS.providers.find((p) => p.id === 'buttondown')!;
    const [{ prop, label, invalid }] = provider.settings;
    const shown = signupForm(provider, { [prop]: 'not a username!' });
    await show(shown);
    await fieldOf(label).locator('summary').waitFor();
    expect(await isOpen('How to connect Buttondown')).toBe(false);
    expect(await described(label)).toBe(`${invalid}${NEWSLETTER_NOTES['native-post']('Buttondown')}`);
  });

  it('keeps the file upload note in view while the fold is closed (#7052)', async () => {
    const fields = [{ id: 'cv', label: 'CV', type: 'file' }];
    await show(contactForm('web3forms', { fields }));
    await fold('How to get an access key').waitFor();
    expect(await isOpen('How to get an access key')).toBe(false);
    expect(await described('Web3Forms access key')).toBe(FORM_FILE_PLANS.web3forms);
  });
});
