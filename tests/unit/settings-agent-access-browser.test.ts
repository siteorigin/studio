/**
 * App settings › General › AI agents: agents may connect only once turned on, and then the setup to give one is shown
 * with who is connected. The real Settings dialog and store run in a real browser over a fake preload bridge.
 */
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import { build, type Rolldown } from 'vite';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';

const browserInstalled = existsSync(chromium.executablePath());
const SITE = 'http://settings-agent-access.test';
const src = (path: string) => JSON.stringify(resolve('src', path));

const ENTRY = [
  "import { createElement as h } from 'react';",
  "import { createRoot } from 'react-dom/client';",
  "import { flushSync } from 'react-dom';",
  `import { SettingsModal } from ${src('renderer/src/panels/SettingsModal')};`,
  `import { useStore } from ${src('renderer/src/store')};`,
  'window.mount = (agentAccess) => {',
  "  const settings = { appearance: 'system', developerMode: false, externalEditor: { kind: 'system' }, gitSnapshots: false, agentAccess, liveRelayUrl: null, shortcuts: { askAi: 'Mod+J' }, ai: { provider: 'openai', models: { openai: 'm', anthropic: 'm', local: '' }, local: { baseURL: 'http://127.0.0.1:9/v1', allowRemote: false, toolMode: 'native', contextWindow: null, modelsByServer: {} }, sendOnEnter: true, setupAcknowledged: false } };",
  '  window.bridge.settings = settings;',
  '  window.bridge.notice = () => useStore.getState().toasts.at(-1);',
  '  window.bridge.retry = () => window.bridge.notice()?.action?.run();',
  "  flushSync(() => useStore.setState({ settings, providers: [], modal: { kind: 'settings', tab: 'general' } }));",
  "  flushSync(() => createRoot(document.getElementById('root')).render(h(SettingsModal)));",
  '};'
].join('\n');

const CONFIG = {
  claude: "claude mcp add-json siteorigin-studio '{}'",
  codex: '[mcp_servers.siteorigin-studio]',
  json: '{ "mcpServers": {} }'
};

const bridge = (failed: string | null) => `
  window.bridge = { calls: [], settings: null, said: () => {}, copied: '', delay: 0 };
  Object.defineProperty(navigator, 'clipboard', { value: {writeText: async (s) => {window.bridge.copied=s}} });
  const b = window.bridge;
  const answers = {
    'app.liveRelayEnv': () => null,
    'app.agentAccess': () => ({ config: ${JSON.stringify(CONFIG)}, connected: [], failed: ${JSON.stringify(failed)} }),
    'app.getSettings': () => b.settings,
    'app.setSettings': async (patch) => { if(b.delay) await new Promise(r=>setTimeout(r,b.delay)); b.settings = { ...b.settings, ...patch }; if(b.fail){b.fail=false; throw new Error('Disk full');} return b.settings; },
    'ai.localModels': () => ({ ok: false, models: [], message: 'Offline.' }),
    'ai.localContext': () => ({ server: '', reportedWindow: null }),
    'ai.providers': () => []
  };
  const any = (path) => new Proxy(function () {}, {
    get: (_, key) => (key === 'then' || typeof key === 'symbol' ? undefined : key === 'platform' ? 'darwin' : any(path ? path + '.' + key : key)),
    apply: (_, __, args) => {
      if (path === 'on') { if (args[0] === 'agents:changed') b.said = args[1]; return () => {}; }
      b.calls.push([path, ...args]);
      return Promise.resolve(answers[path] ? answers[path](...args) : undefined);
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
        name: 'settings-agent-access',
        enforce: 'pre',
        resolveId: (id, importer) =>
          id === '\0entry' ? id : id.endsWith('.css') && importer && existsSync(resolve(dirname(importer), id)) ? '\0empty' : null,
        load: (id) => (id === '\0entry' ? ENTRY : id === '\0empty' ? '' : null)
      }
    ],
    build: { write: false, minify: false, rolldownOptions: { input: '\0entry', output: { format: 'iife', codeSplitting: false } } }
  })) as Rolldown.RolldownOutput | Rolldown.RolldownOutput[];
  const chunk = (Array.isArray(out) ? out[0] : out).output.find((o) => o.type === 'chunk');
  if (!chunk || chunk.type !== 'chunk') throw new Error('The settings dialog did not bundle');
  return chunk.code;
}

type Bridge = { calls: Array<[string, ...unknown[]]> };

describe.skipIf(!browserInstalled)('letting AI agents connect, from Settings', { timeout: 30_000 }, () => {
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

  const mount = async (saved: boolean, failed: string | null = null) => {
    context = await browser.newContext({ viewport: { width: 1000, height: 900 } });
    context.setDefaultTimeout(5_000);
    page = await context.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route(`${SITE}/**`, (route) =>
      new URL(route.request().url()).pathname === '/app.js'
        ? route.fulfill({ contentType: 'text/javascript; charset=utf-8', body: script })
        : route.fulfill({
            contentType: 'text/html; charset=utf-8',
            body: `<!doctype html><meta charset="utf-8"><body><div id="root"></div><script>${bridge(failed)}</script><script src="/app.js"></script>`
          })
    );
    await page.goto(`${SITE}/`);
    await page.evaluate((s) => (globalThis as unknown as { mount(s: unknown): void }).mount(s), saved);
  };
  const saves = () =>
    page.evaluate(() =>
      (globalThis as unknown as { bridge: Bridge }).bridge.calls.filter((c) => c[0] === 'app.setSettings').map((c) => c[1])
    );

  beforeEach(() => {
    errors = [];
  });
  afterEach(async () => {
    await context?.close();
    expect(errors).toEqual([]);
  });

  const agents = (connected: Array<{ client: string; since: number }>) =>
    page.evaluate((c) => (globalThis as unknown as { bridge: { said(c: unknown): void } }).bridge.said(c), connected);
  const toggle = () => page.locator('#settings-agent-access');
  const status = () => page.getByTestId('agent-status');

  it('is off until turned on, and then gives the setup and follows who is connected', async () => {
    await mount(false);
    await toggle().waitFor();
    expect(await status().count()).toBe(0);
    await toggle().click();
    await expect.poll(saves).toEqual([{ agentAccess: true }]);
    await expect.poll(() => status().textContent()).toBe('No agent is connected.');
    const preview = page.locator('.settings-agents-config');
    expect(await preview.textContent()).toBe(CONFIG.claude);
    expect(await preview.getAttribute('dir')).toBe('ltr');
    for (const [client, text] of [
      ['Claude Code', CONFIG.claude],
      ['Codex', CONFIG.codex],
      ['JSON', CONFIG.json]
    ]) {
      await page.getByRole('radio', { name: client }).click();
      expect(await preview.textContent()).toBe(text);
      const copy = page.getByRole('button', { name: 'Copy agent setup' });
      await copy.click();
      expect(await copy.textContent()).toContain('Copied');
      expect(await page.evaluate(() => (globalThis as unknown as { bridge: { copied: string } }).bridge.copied)).toBe(text);
    }
    expect(await page.getByRole('button', { name: 'Copy agent setup' }).count()).toBe(1);
    await agents([
      { client: 'Codex', since: 1 },
      { client: 'Claude Code', since: 2 },
      { client: 'Codex', since: 3 }
    ]);
    await expect.poll(() => status().textContent()).toBe('Connected: Codex (2), Claude Code.');
    await agents([]);
    await expect.poll(() => status().textContent()).toBe('No agent is connected.');
    await toggle().click();
    await expect.poll(() => status().count()).toBe(0);
  });

  it('waits for the app to finish saving before another change', async () => {
    await mount(false);
    await page.evaluate(() => {
      (globalThis as unknown as { bridge: { delay: number } }).bridge.delay = 800;
    });
    await toggle().click();
    expect(await toggle().isDisabled()).toBe(true);
    await toggle().evaluate((button) => (button as unknown as { click(): void }).click());
    await expect.poll(() => toggle().isDisabled()).toBe(false);
    expect(await saves()).toEqual([{ agentAccess: true }]);
    await toggle().click();
    await expect.poll(saves).toEqual([{ agentAccess: true }, { agentAccess: false }]);
    await expect.poll(() => status().count()).toBe(0);
  });

  it('explains a temporary disconnection, retries the save and clears the notice', async () => {
    await mount(true);
    type Test = { bridge: { fail: boolean; notice: () => { text: string; action: { label: string } } | undefined; retry: () => void } };
    await page.evaluate(() => {
      (globalThis as unknown as Test).bridge.fail = true;
    });
    const notice = () => page.evaluate(() => (globalThis as unknown as Test).bridge.notice()?.text);
    await toggle().click();
    await expect.poll(notice).toMatch(/reconnect.*restart/i);
    expect(await notice()).toContain('Disk full');
    expect(await status().count()).toBe(0);
    await page.evaluate(() => (globalThis as unknown as Test).bridge.retry());
    await expect.poll(saves).toEqual([{ agentAccess: false }, { agentAccess: false }]);
    await expect.poll(notice).toBeUndefined();
  });

  it('says when the connection couldn’t be opened', async () => {
    await mount(true, 'EACCES');
    await expect.poll(() => page.locator('.field-error').textContent()).toMatch(/couldn’t open the connection for agents/);
    expect(await page.getByRole('alert').textContent()).toContain('EACCES');
    expect(await status().count()).toBe(0);
  });
});
