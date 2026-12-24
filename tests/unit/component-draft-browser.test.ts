/**
 * A code component's unsaved work survives the editor stopping: its code and its properties come back together in the
 * source editor, and a new component's name with them, still unsaved. Changed since, they are offered. The real dialogs,
 * copies and store run in a real browser.
 */
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium, type Browser, type Page } from 'playwright';
import { build, type Rolldown } from 'vite';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import type { DraftCopy } from '@shared/draft-copies';
import { createStarterState } from '@catalogue/starters';
import { applyOperations, sourceHash } from '@pipeline/apply';
// Bundled from a string below, which Vitest's import graph can't see: these let a change to them pick this test.
import '../../src/renderer/src/panels/SourceModal.tsx?raw';
import '../../src/renderer/src/components/RecoveredCode.tsx?raw';

const browserInstalled = existsSync(chromium.executablePath());
const SITE = 'http://component-draft.test';
const renderer = (path: string) => JSON.stringify(resolve('src/renderer/src', path));

const ENTRY = [
  "import { createElement as h } from 'react';",
  "import { createRoot } from 'react-dom/client';",
  "import { flushSync } from 'react-dom';",
  `import { NewCodeComponentModal, SourceModal } from ${renderer('panels/SourceModal')};`,
  `import { useStore } from ${renderer('store')};`,
  `import ${renderer('lib/draft-recovery')};`,
  "const modal = window.__new ? { kind: 'newCode' } : { kind: 'source', definitionId: window.__id };",
  "flushSync(() => useStore.setState({ screen: 'editor', modal, settings: { ai: {} }, providers: [], snapshot: { dir: '/projects/site', state: window.__project, revision: window.__revision, workspaceKey: 'w1', conflicts: [], diagnostics: [] } }));",
  "flushSync(() => createRoot(document.getElementById('root')).render(window.__new ? h(NewCodeComponentModal) : h(SourceModal, { definitionId: window.__id })));",
  // A placement's heading changed elsewhere (a collaborator).
  'window.__setHeading = (heading) => flushSync(() => useStore.setState(({ snapshot }) => {',
  '  const state = structuredClone(snapshot.state);',
  '  for (const p of Object.values(state.pages)) for (const n of Object.values(p.nodes)) if (n.definitionId === window.__id) n.props.heading = heading;',
  '  return { snapshot: { ...snapshot, state, revision: snapshot.revision + 1 } };',
  '}));'
].join('\n');

/** The preload bridge: the copies kept are read back as given, every set written and every edit applied is recorded. */
const BRIDGE = `
  const any = (path) => new Proxy(function () {}, {
    get: (_, key) => (key === 'then' || typeof key === 'symbol' ? undefined : any(path ? path + '.' + key : key)),
    apply: () => any('')
  });
  window.__applied = [];
  window.__writes = [];
  window.__holdCheck = () => { window.__held = new Promise((done) => (window.__finishCheck = () => ((window.__held = null), done()))); };
  const answers = {
    readSource: async () => window.__source,
    validateSource: async () => {
      if (window.__held) await ((window.__checking = true), window.__held);
      return { ok: true, errors: [], diagnostics: [], props: null };
    },
    draftCopies: async () => ({ token: 'token', copies: window.__kept }),
    keepDraftCopies: async (opening, token, seq, copies) => (window.__writes.push(copies), true),
    apply: async (batch) => (window.__applied.push(batch), { ok: true, revision: 2 })
  };
  const project = new Proxy({}, { get: (_, key) => answers[key] ?? any('project.' + String(key)) });
  window.builder = new Proxy({}, { get: (_, key) => (key === 'project' ? project : key === 'then' ? undefined : any(String(key))) });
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
        name: 'component-draft',
        enforce: 'pre',
        resolveId: (id) => (id === '\0entry' ? id : null),
        load: (id) => (id === '\0entry' ? ENTRY : null)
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
  if (!chunk || chunk.type !== 'chunk') throw new Error('the source editor did not bundle');
  return chunk.code;
}

describe.skipIf(!browserInstalled)("a code component's unsaved work survives the editor stopping", { timeout: 60_000 }, () => {
  let browser: Browser;
  let script: string;
  let page: Page;
  let errors: string[];
  const source = '<script>\n  let { heading } = $props();\n</script>\n\n<p>{heading}</p>\n';
  const made = applyOperations(createStarterState('blank', 'Test Studio', false), [
    {
      type: 'component.createCode',
      name: 'Greeting',
      source,
      properties: { heading: { type: 'string', label: 'Heading', default: 'Hello' } }
    }
  ]);
  const { state } = applyOperations(made.state, [
    {
      type: 'node.insert',
      owner: { kind: 'page', id: made.state.site.homePageId },
      parentId: null,
      definitionId: made.results[0].definitionId as string,
      props: { heading: 'Good morning' }
    }
  ]);
  const def = Object.values(state.components).find((d) => d.name === 'Greeting')!;
  const theme = Object.values(createStarterState('business', 'Themed', false).components).find(
    (d) => d.owner === 'theme' && d.kind === 'code'
  )!;
  const json = (v: unknown) => JSON.stringify(v).replace(/</g, '\\u003c');

  beforeAll(async () => {
    [script, browser] = await Promise.all([bundle(), chromium.launch({ headless: true })]);
  }, 180_000);
  afterAll(async () => {
    await browser?.close();
  }, 60_000);
  afterEach(async () => {
    await page.context().close();
    expect(errors).toEqual([]);
  });

  let next: { isNew: boolean; kept: DraftCopy[]; revision: number; id: string };
  const open = async (over: Partial<typeof next> = {}) => {
    next = { isNew: false, kept: [], revision: 1, id: def.id, ...over };
    page = await (await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' })).newPage();
    page.setDefaultTimeout(10_000);
    errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route(`${SITE}/**`, (route) => {
      if (new URL(route.request().url()).pathname === '/app.js')
        return route.fulfill({ contentType: 'text/javascript; charset=utf-8', body: script });
      const shown =
        next.id === def.id ? { source, path: def.sourcePath, editable: true } : { source, path: 'theme.svelte', editable: false };
      const project = { ...state, components: { ...state.components, [theme.id]: theme } };
      const globals = `window.__project = ${json(project)}; window.__id = ${json(next.id)}; window.__new = ${next.isNew}; window.__revision = ${next.revision}; window.__kept = ${json(next.kept)}; window.__source = ${json({ ...shown, hash: sourceHash(source) })};`;
      return route.fulfill({
        contentType: 'text/html; charset=utf-8',
        body: `<!doctype html><meta charset="utf-8"><body><div id="root"></div><script>${BRIDGE}${globals}</script><script src="/app.js"></script>`
      });
    });
    await page.goto(`${SITE}/`);
    await page.locator('.cm-content').waitFor();
  };
  const lastWrite = () => page.evaluate<DraftCopy[]>('window.__writes.length ? window.__writes[window.__writes.length - 1] : []');
  /** The editor stopped and loaded again, with what it last sent to be kept. */
  const crash = async (holds: string, over: Partial<typeof next> = {}) => {
    await expect.poll(async () => JSON.stringify(await lastWrite())).toContain(holds);
    next = { ...next, kept: await lastWrite(), ...over };
    await page.reload();
    await page.locator('.cm-content').waitFor();
  };
  const properties = () => page.getByRole('tab', { name: /^Properties/ }).click();
  const relabel = async (label: string) => {
    await properties();
    await page.locator('.schema-row-toggle').first().click();
    await page.locator('.schema-label').first().fill(label);
    await page.locator('.schema-label').first().press('Tab');
  };
  const typeCode = async (text: string) => {
    await page.getByRole('tab', { name: 'Svelte source' }).click();
    await page.locator('.cm-content').click();
    await page.keyboard.press('ControlOrMeta+End');
    await page.keyboard.insertText(text);
  };
  const offer = () => page.getByRole('group', { name: 'Changes kept from before the editor stopped' });

  it('puts back property changes made without touching the code, and saves them', async () => {
    await open();
    await relabel('Greeting words');
    await crash('Greeting words');
    await expect.poll(() => page.locator('.code-title').textContent()).toContain('Unsaved changes');
    await properties();
    expect(await page.locator('.schema-rows').textContent()).toContain('Greeting words');
    expect(await offer().count()).toBe(0);
    await page.locator('button.code-save').click();
    await expect.poll(() => page.evaluate('window.__applied.length')).toBe(1);
    const [batch] = await page.evaluate<Array<{ operations: unknown[] }>>('window.__applied');
    expect(batch.operations[0]).toMatchObject({
      type: 'component.updateSource',
      source,
      properties: { heading: { label: 'Greeting words' } }
    });
  });

  it('offers code and properties together when the project changed since, and Use my changes takes both', async () => {
    await open();
    await relabel('Greeting words');
    await typeCode('<p>More</p>');
    await crash('<p>More</p>', { revision: 4 });
    await offer().waitFor();
    expect(await page.locator('.code-title').textContent()).not.toContain('Unsaved changes');
    await offer().getByRole('button', { name: 'Use my changes' }).click();
    await expect.poll(() => page.locator('.cm-content').textContent()).toContain('<p>More</p>');
    await properties();
    expect(await page.locator('.schema-rows').textContent()).toContain('Greeting words');
  });

  const NOTE = 'Replaces the saved property of this name. Saving clears what placements set in it.';
  const readd = async (type: string, holds = 'Good morning') => {
    await open();
    await page.evaluate(`window.__setHeading(${json(holds)})`);
    await properties();
    await page.locator('.schema-row-toggle').first().click();
    await page.getByRole('button', { name: 'Remove property Heading' }).click();
    await page.getByRole('button', { name: 'Add property' }).first().click();
    await page.locator('.schema-label').first().fill('Heading');
    await page.locator('.schema-label').first().press('Tab');
    await page.locator('.schema-row select').first().selectOption(type);
  };
  const savedOp = async () => {
    await page.locator('button.code-save').click();
    await expect.poll(() => page.evaluate('window.__applied.length')).toBe(1);
    return (await page.evaluate<Array<{ operations: unknown[] }>>('window.__applied'))[0].operations[0];
  };

  it('says a property added again with a type that cannot hold what placements set clears it', async () => {
    await readd('boolean');
    await page.getByText(NOTE).waitFor();
    expect(await savedOp()).toMatchObject({ readded: ['heading'], properties: { heading: { type: 'boolean' } } });
  });

  it('says nothing of a property added again with the same type or one that can hold what placements set', async () => {
    await readd('richtext');
    expect(await page.getByText(NOTE).count()).toBe(0);
    await page.locator('.schema-row select').first().selectOption('string');
    expect(await page.getByText(NOTE).count()).toBe(0);
    const op = await savedOp();
    expect(op).toMatchObject({ properties: { heading: { type: 'string' } } });
    expect(op).not.toHaveProperty('readded');
  });

  it('clears nothing the author was not told of when a placement changes while the code is checked', async () => {
    await readd('number', '42');
    expect(await page.getByText(NOTE).count()).toBe(0);
    await page.evaluate('window.__holdCheck()');
    await page.locator('button.code-save').click();
    await expect.poll(() => page.evaluate('window.__checking')).toBe(true);
    await page.evaluate("window.__setHeading('Sold out')");
    await page.evaluate('window.__finishCheck()');
    await expect.poll(() => page.evaluate('window.__applied.length')).toBe(1);
    const [batch] = await page.evaluate<Array<{ operations: unknown[] }>>('window.__applied');
    expect(batch.operations[0]).toMatchObject({ properties: { heading: { type: 'number' } } });
    // The engine refuses this one, as the words fit no number, and the note now says what saving again clears.
    expect(batch.operations[0]).not.toHaveProperty('readded');
    await page.getByText(NOTE).waitFor();
  });

  it("puts back a new component's name, properties and code", async () => {
    await open({ isNew: true });
    await page.getByLabel('Name', { exact: true }).fill('Booking widget');
    await relabel('Main words');
    await typeCode('<p>More</p>');
    await crash('<p>More</p>');
    await expect.poll(() => page.getByLabel('Name', { exact: true }).inputValue()).toBe('Booking widget');
    expect(await page.locator('.cm-content').textContent()).toContain('<p>More</p>');
    await properties();
    expect(await page.locator('.schema-rows').textContent()).toContain('Main words');
    expect(await page.evaluate('window.__applied.length')).toBe(0);
  });

  it("puts back a new component's name alone", async () => {
    await open({ isNew: true });
    await page.getByLabel('Name', { exact: true }).fill('Booking widget');
    await crash('Booking widget');
    await expect.poll(() => page.getByLabel('Name', { exact: true }).inputValue()).toBe('Booking widget');
  });

  it("says how to edit a copy of a theme's code, which has no Convert to code", async () => {
    await open({ id: theme.id });
    expect(await page.locator('.code-foot-note').textContent()).toBe(
      'This code belongs to the theme. To edit a copy of it, choose Make an editable copy… in its menu under Components.'
    );
  });
});
