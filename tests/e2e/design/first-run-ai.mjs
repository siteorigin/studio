// Design capture for setting AI up on first run: what a person who has just installed Studio sees about AI, how they
// download the built-in offline model (Studio One) and follow it to ready, how SiteOrigin AI reads while it is coming
// soon, and where their own key goes. Opt-in only, never part of `npm run test:e2e`, and it needs no build of the app:
//
//   DESIGN_CAPTURE=1 [DESIGN_CAPTURE_DIR=/abs/out] node tests/e2e/design/first-run-ai.mjs
//
// The real App runs in Chromium with the editor's stylesheets behind a stand-in for the preload, as the Welcome browser
// tests do: a fresh install's settings (nothing acknowledged, no key, no model), its providers, and the offline models'
// status as the main process reports it. A download is driven by pushing `app:editorModels` events the way the main
// process sends them, so every state holds still. Each capture checks its state on screen after it settles and throws
// rather than write a wrong image. Files are `{state}--{theme}.png`.
import { mkdirSync, readdirSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';
import { build } from 'vite';

if (process.env.DESIGN_CAPTURE !== '1') {
  console.log('first-run AI capture: set DESIGN_CAPTURE=1 to run');
  process.exit(0);
}
const OUT = process.env.DESIGN_CAPTURE_DIR ?? join(realpathSync(tmpdir()), 'so-design-capture', 'first-run-ai');
mkdirSync(OUT, { recursive: true });
const SITE = 'http://first-run-ai.test';
const src = (path) => JSON.stringify(resolve('src', path));
const ONLY = process.env.DESIGN_STATES?.split(',').filter(Boolean);

const ENTRY = `
import ${src('renderer/src/styles/index.css')};
import { createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from ${src('renderer/src/App')};
import { TooltipProvider } from ${src('renderer/src/components/Tooltip')};
import { followEditorLocale } from ${src('renderer/src/lib/i18n')};
followEditorLocale();
createRoot(document.getElementById('root')).render(h(TooltipProvider, null, h(App)));
window.ready = true;
`;

const GB = 1e9;
const SIZES = { 'local-0.8b': 0.61 * GB, 'local-2b': 1.53 * GB, 'local-4b': 3.42 * GB };
const MEMORY = { 'local-0.8b': 1.4 * GB, 'local-2b': 2.6 * GB, 'local-4b': 4.8 * GB };
/** One size's row, as the main process reports it. */
const row = (target, phase = 'available', received = 0) => ({
  target,
  precision: 'q6',
  memoryBytes: MEMORY[target],
  version: 'qwen35-studio-4',
  bytes: SIZES[target],
  received,
  ...(phase === 'downloading' ? { transfer: { lastByteAt: Date.now(), secondsLeft: (SIZES[target] - received) / 12e6 } } : {}),
  phase
});
/** The offline models' status on an Apple silicon Mac with 16 GB, nothing downloaded. */
const status = (sequence, rows = {}, extra = {}) => ({
  sequence,
  platform: 'darwin-arm64',
  downloads: process.env.DESIGN_LOCKED !== '1',
  memory: { total: 16 * 1024 ** 3, available: 9 * 1024 ** 3 },
  diskAvailable: 212 * GB,
  recommended: 'local-2b',
  recommendedPrecision: 'q6',
  performance: 'auto',
  memoryTarget: 0,
  resolvedPerformance: 'balanced',
  activePrecision: null,
  active: null,
  models: ['local-4b', 'local-2b', 'local-0.8b'].map((t) => rows[t] ?? row(t)),
  ...extra
});

const provider = (id, label, configured, extra = {}) => ({
  id,
  label,
  configured,
  source: configured && id !== 'siteorigin' ? 'stored' : null,
  storage: 'local-file',
  models: [],
  ...extra
});
/** A fresh install's providers: no key anywhere, the local server's address unchecked. */
const PROVIDERS = [
  provider('siteorigin', 'SiteOrigin AI', false, { comingSoon: true }),
  provider('openai', 'OpenAI', false),
  provider('anthropic', 'Anthropic', false),
  provider('local', 'Local model', true)
];
/** A fresh install's settings. */
const SETTINGS = {
  appearance: 'system',
  language: 'en',
  developerMode: false,
  externalEditor: { kind: 'system' },
  gitSnapshots: false,
  liveRelayUrl: null,
  shortcuts: { askAi: 'Mod+J' },
  ai: {
    enabled: true,
    provider: 'openai',
    models: { siteorigin: 'studio-two', openai: 'gpt-6.2-sol', anthropic: 'claude-sonnet-5-5', local: '' },
    local: { baseURL: 'http://127.0.0.1:8080/v1', allowRemote: false, toolMode: 'native', contextWindow: null, modelsByServer: {} },
    routing: 'fixed',
    frontier: null,
    editorModel: null,
    sendOnEnter: true,
    setupAcknowledged: false
  }
};

const BRIDGE = (settings, models) => `
  const never = () => new Promise(() => {});
  const listeners = {};
  window.__settings = ${JSON.stringify(settings)};
  window.__status = ${JSON.stringify(models)};
  window.__providers = ${JSON.stringify(PROVIDERS)};
  window.__actions = [];
  window.__emit = (event, payload) => (listeners[event] ?? []).forEach((fn) => fn(payload));
  const merge = (a, b) => {
    if (!b || typeof b !== 'object' || Array.isArray(b)) return b;
    const out = { ...(a ?? {}) };
    for (const k of Object.keys(b)) out[k] = merge(out[k], b[k]);
    return out;
  };
  const answers = {
    'app.getSettings': () => window.__settings,
    'app.setSettings': (patch) => (window.__settings = merge(window.__settings, patch)),
    'app.editorModels': () => window.__status,
    'app.changeEditorModel': (target, action, precision) => { window.__actions.push([target, action, precision]); return window.__status; },
    'app.editorLocale': () => ({ locale: 'en', language: 'en' }),
    'ai.providers': () => window.__providers,
    'ai.bundledModel': () => ({ state: 'unavailable' }),
    'projects.recents': () => [],
    'projects.recentChoices': () => [],
    'projects.warm': () => undefined,
    'project.feed': () => null
  };
  const fn = (path) => new Proxy(function () {}, {
    get: (_, key) => (key === 'then' || typeof key === 'symbol' ? undefined : fn(path + '.' + key)),
    apply: (_, __, args) => (path in answers ? Promise.resolve(answers[path](...args)) : never())
  });
  window.builder = new Proxy(
    {
      platform: 'darwin',
      on: (event, cb) => { (listeners[event] ??= []).push(cb); return () => {}; },
      menuReady() {}, menuReceived() {}, menuDialogState() {}, leaveResult() {}, setPreviewScheme() {}
    },
    { get: (t, k) => (k in t ? t[k] : typeof k === 'symbol' || k === 'then' ? undefined : fn(k)) }
  );
`;

const out = await build({
  configFile: false,
  root: process.cwd(),
  logLevel: 'silent',
  resolve: {
    alias: Object.fromEntries(
      ['shared', 'engine', 'generator', 'pipeline', 'catalogue', 'agent', 'runtime'].map((n) => [`@${n}`, resolve('src', n)])
    )
  },
  define: { 'process.env.NODE_ENV': '"production"' },
  plugins: [
    {
      name: 'first-run-ai-capture',
      enforce: 'pre',
      resolveId: (id, importer) => (id === '\0entry' ? id : importer && /editor-module$/.test(id) ? '\0editor' : null),
      load: (id) =>
        id === '\0entry'
          ? ENTRY
          : id === '\0editor'
            ? 'export const editorModule = () => null; export const loadEditor = () => new Promise(() => {});'
            : null
    }
  ],
  build: {
    write: false,
    minify: false,
    modulePreload: false,
    cssCodeSplit: false,
    rolldownOptions: {
      input: '\0entry',
      output: {
        format: 'es',
        entryFileNames: 'app.js',
        assetFileNames: 'assets/[name][extname]',
        chunkFileNames: 'chunks/[name]-[hash].js'
      }
    }
  }
});
const files = new Map();
for (const o of (Array.isArray(out) ? out[0] : out).output) files.set(o.fileName, o.type === 'chunk' ? o.code : o.source);
const sheets = [...files.keys()].filter((f) => f.endsWith('.css'));
const TYPES = { js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8' };

const browser = await chromium.launch({ headless: true });
const errors = [];
const written = [];
const LAPTOP = { width: 1440, height: 900 };
const SMALL = { width: 1100, height: 700 };

/** A fresh window in `theme`, on Welcome after it has loaded. */
async function open(theme, { settings = SETTINGS, models = status(1), viewport = LAPTOP } = {}) {
  const context = await browser.newContext({ viewport, colorScheme: theme, reducedMotion: 'reduce' });
  context.setDefaultTimeout(10_000);
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route(`${SITE}/**`, (route) => {
    const path = new URL(route.request().url()).pathname.slice(1);
    if (!path)
      return route.fulfill({
        contentType: 'text/html; charset=utf-8',
        body: `<!doctype html><html lang="en" dir="ltr" data-appearance="${theme}"><meta charset="utf-8"><style>@layer tokens, reset, base, primitives, layout, components;</style>${sheets.map((s) => `<link rel="stylesheet" href="/${s}">`).join('')}<style>html,body,#root{height:100%;margin:0}</style><body><div id="root"></div><script>${BRIDGE(settings, models)}</script><script type="module" src="/app.js"></script>`
      });
    const body = files.get(path);
    return body === undefined
      ? route.fulfill({ status: 404 })
      : route.fulfill({ contentType: TYPES[path.split('.').pop()] ?? 'application/octet-stream', body: Buffer.from(body) });
  });
  await page.goto(`${SITE}/`);
  await page.waitForFunction('window.ready === true');
  await page.waitForSelector('.welcome-hero, .welcome', { timeout: 15_000 });
  await page.mouse.move(viewport.width - 4, viewport.height - 4);
  await page.waitForTimeout(400);
  return { context, page, theme };
}

/** Opens the first-run choice's Studio One step, or says this version has none. */
async function toOffline(w) {
  const start = w.page.locator('.ai-onboarding [data-option="offline"]');
  if (!(await start.isVisible())) return false;
  await start.click();
  await w.page.locator('.ai-onboarding [data-action="download"]').waitFor();
  return true;
}
/** Downloads the standard size, with progress arriving over a few seconds so the time left can be worked out. */
async function downloadTo(w, fraction) {
  await w.page.locator('.ai-onboarding [data-action="download"]').click();
  const steps = [0.2, 0.26, 0.32, fraction];
  for (const [i, f] of steps.entries()) {
    await emit(w.page, status(2 + i, { 'local-2b': row('local-2b', 'downloading', f * SIZES['local-2b']) }));
    await w.page.waitForTimeout(1100);
  }
}
/** Settings, AI assistant, at its offline models: from the first-run choice's More options, or the rail before it. */
async function openSettings(w) {
  const more = w.page.locator('.ai-onboarding-more');
  if (await more.isVisible()) await more.click();
  else
    await w.page
      .getByRole('button', { name: /^Offline (editor|AI)/ })
      .first()
      .click();
  await w.page.locator('.editor-models').first().waitFor();
  await w.page.locator('.editor-models').first().scrollIntoViewIfNeeded();
}
const emit = (page, models) => page.evaluate((s) => ((window.__status = s), window.__emit('app:editorModels', s)), models);

/** Writes the page, or the box of `crop` with a margin; `check` must be visible and contain `text`. */
async function shot(w, state, { check, text, crop } = {}) {
  const { page, theme } = w;
  await page.waitForTimeout(250);
  if (check) {
    const el = page.locator(check).first();
    if (!(await el.isVisible())) throw new Error(`state "${state}": ${check} is not on screen; refusing to write`);
    if (text && !(await el.innerText()).includes(text))
      throw new Error(`state "${state}": ${check} does not say "${text}"; refusing to write`);
  }
  const path = join(OUT, `${state}--${theme}.png`);
  if (crop) {
    const box = await page.locator(crop).first().boundingBox();
    if (!box) throw new Error(`state "${state}": ${crop} has no box; refusing to write`);
    const size = page.viewportSize();
    const x = Math.max(0, Math.floor(box.x - 24));
    const y = Math.max(0, Math.floor(box.y - 24));
    await page.screenshot({
      path,
      clip: {
        x,
        y,
        width: Math.min(size.width - x, Math.ceil(box.width + 48)),
        height: Math.min(size.height - y, Math.ceil(box.height + 48))
      }
    });
  } else await page.screenshot({ path });
  written.push(path);
}

/** Every state, each from a fresh window. A state that this version of the app cannot reach says so and is skipped. */
const STATES = {
  /** The very first window after installing. */
  async welcome(theme) {
    const w = await open(theme);
    await shot(w, 'welcome');
    return w;
  },
  /** The first-run AI choice, when the app shows one: the step a person starts on. */
  async 'setup-choose'(theme) {
    const w = await open(theme);
    const dialog = w.page.locator('.ai-onboarding');
    if (!(await dialog.isVisible())) return (w.context.close(), 'no first-run AI choice in this version');
    await shot(w, 'setup-choose', { check: '.ai-onboarding', text: 'Coming soon', crop: '.modal' });
    return w;
  },
  /** The same choice in a small laptop window. */
  async 'setup-choose-small'(theme) {
    const w = await open(theme, { viewport: SMALL });
    if (!(await w.page.locator('.ai-onboarding').isVisible())) return (w.context.close(), 'no first-run AI choice in this version');
    await shot(w, 'setup-choose-small', { check: '.ai-onboarding' });
    return w;
  },
  /** Studio One's step before the download: what it is and what it takes. */
  async 'setup-confirm'(theme) {
    const w = await open(theme);
    if (!(await toOffline(w))) return (w.context.close(), 'no first-run AI choice in this version');
    await shot(w, 'setup-confirm', { check: '.ai-onboarding [data-action="download"]', crop: '.modal' });
    return w;
  },
  /** Studio One downloading from the first-run step, a third of the way, with the time left measured. */
  async 'setup-downloading'(theme) {
    const w = await open(theme);
    if (!(await toOffline(w))) return (w.context.close(), 'no first-run AI choice in this version');
    await downloadTo(w, 0.36);
    await shot(w, 'setup-downloading', { check: '.ai-onboarding .ai-download-time', text: 'left', crop: '.modal' });
    return w;
  },
  /** The download paused. */
  async 'setup-paused'(theme) {
    const w = await open(theme);
    if (!(await toOffline(w))) return (w.context.close(), 'no first-run AI choice in this version');
    await downloadTo(w, 0.36);
    await emit(w.page, status(9, { 'local-2b': row('local-2b', 'paused', 0.36 * SIZES['local-2b']) }));
    await shot(w, 'setup-paused', { check: '.ai-onboarding [data-action="resume"]', crop: '.modal' });
    return w;
  },
  /** The connection dropped part way. */
  async 'setup-error'(theme) {
    const w = await open(theme);
    if (!(await toOffline(w))) return (w.context.close(), 'no first-run AI choice in this version');
    await downloadTo(w, 0.36);
    await emit(
      w.page,
      status(9, {
        'local-2b': { ...row('local-2b', 'error', 0.36 * SIZES['local-2b']), error: 'The connection to the download server was lost.' }
      })
    );
    await shot(w, 'setup-error', { check: '.ai-onboarding [role="alert"]', crop: '.modal' });
    return w;
  },
  /** Downloaded and starting for the first time. */
  async 'setup-starting'(theme) {
    const w = await open(theme);
    if (!(await toOffline(w))) return (w.context.close(), 'no first-run AI choice in this version');
    await downloadTo(w, 0.9);
    await emit(w.page, status(9, { 'local-2b': row('local-2b', 'loading', SIZES['local-2b']) }));
    await shot(w, 'setup-starting', { check: '.ai-onboarding', text: 'Starting', crop: '.modal' });
    return w;
  },
  /** Downloaded, but it couldn't start: the download is kept, and a smaller size is offered. */
  async 'setup-failed'(theme) {
    const w = await open(theme);
    if (!(await toOffline(w))) return (w.context.close(), 'no first-run AI choice in this version');
    await downloadTo(w, 0.9);
    await emit(
      w.page,
      status(9, {
        'local-2b': {
          ...row('local-2b', 'error', SIZES['local-2b']),
          canReload: true,
          error: 'Studio One ran out of memory while starting.'
        }
      })
    );
    await shot(w, 'setup-failed', { check: '.ai-onboarding [data-action="smaller"]', crop: '.modal' });
    return w;
  },
  /** From a failed start, Try a smaller size: the confirm step again, with the next size down. */
  async 'setup-smaller'(theme) {
    const w = await open(theme);
    if (!(await toOffline(w))) return (w.context.close(), 'no first-run AI choice in this version');
    await downloadTo(w, 0.9);
    await emit(w.page, status(9, { 'local-2b': { ...row('local-2b', 'error', SIZES['local-2b']), canReload: true } }));
    await w.page.locator('.ai-onboarding [data-action="smaller"]').click();
    await shot(w, 'setup-smaller', { check: '.ai-onboarding [data-action="download"]', text: '610 MB', crop: '.modal' });
    return w;
  },
  /** Started: ready to use. */
  async 'setup-ready'(theme) {
    const w = await open(theme);
    if (!(await toOffline(w))) return (w.context.close(), 'no first-run AI choice in this version');
    await downloadTo(w, 0.9);
    await emit(
      w.page,
      status(9, { 'local-2b': row('local-2b', 'ready', SIZES['local-2b']) }, { active: 'local-2b', activePrecision: 'q6' })
    );
    await shot(w, 'setup-ready', { check: '.ai-onboarding [data-action="done"]', crop: '.modal' });
    return w;
  },
  /** Your own key: the step for a hosted provider's key. */
  async 'setup-key'(theme) {
    const w = await open(theme);
    const start = w.page.locator('.ai-onboarding [data-option="key"]');
    if (!(await start.isVisible())) return (w.context.close(), 'no first-run AI choice in this version');
    await start.click();
    await shot(w, 'setup-key', { check: '.ai-onboarding [data-action="connect"]', crop: '.modal' });
    return w;
  },
  /** Welcome after Set up later, with Studio One downloading in the background: the rail says where it stands. */
  async 'welcome-downloading'(theme) {
    const w = await open(theme);
    if (!(await toOffline(w))) return (w.context.close(), 'no first-run AI choice in this version');
    await downloadTo(w, 0.36);
    await w.page.locator('.ai-onboarding [data-action="background"]').click();
    await w.page.waitForTimeout(300);
    await shot(w, 'welcome-downloading', { check: '.welcome-offline', text: 'AI assistant' });
    return w;
  },
  /** Welcome's Ask AI column, once the first-run step is put off: its own setup. */
  async 'finder-setup'(theme) {
    const w = await open(theme);
    const later = w.page.locator('.ai-onboarding [data-action="later"]');
    if (await later.isVisible()) await later.click();
    await w.page.waitForTimeout(300);
    await shot(w, 'finder-setup', { check: '.welcome-finder', crop: '.welcome-finder' });
    return w;
  },
  /** Settings, AI assistant: where the offline models are managed. */
  async 'settings-offline'(theme) {
    const w = await open(theme);
    await openSettings(w);
    await w.page.waitForTimeout(500);
    await shot(w, 'settings-offline', { check: '.editor-models', crop: '.modal' });
    return w;
  },
  /** Paused partway, then the disk filled up: Resume waits for room, and says how much. */
  async 'setup-paused-full'(theme) {
    const w = await open(theme);
    if (!(await toOffline(w))) return (w.context.close(), 'no first-run AI choice in this version');
    await downloadTo(w, 0.36);
    await emit(w.page, status(9, { 'local-2b': row('local-2b', 'paused', 0.36 * SIZES['local-2b']) }, { diskAvailable: 0.3 * GB }));
    await shot(w, 'setup-paused-full', { check: '.ai-onboarding [data-action="resume"][disabled]', crop: '.modal' });
    return w;
  },
  /** First run on a computer with 0.4 GB free: no size fits, so Studio One can't be offered and says what it needs. */
  async 'setup-nospace'(theme) {
    const w = await open(theme, { models: status(1, {}, { diskAvailable: 0.4 * GB }) });
    await shot(w, 'setup-nospace', { check: '.ai-onboarding', crop: '.modal' });
    return w;
  },
  /** 1.2 GB free: Standard no longer fits, so Small is recommended in the setup and in Settings, and Standard says why. */
  async 'settings-tight'(theme) {
    const w = await open(theme, { models: status(1, {}, { diskAvailable: 1.2 * GB }) });
    await openSettings(w);
    await w.page.waitForTimeout(500);
    await shot(w, 'settings-tight', { check: '.editor-models', crop: '.modal' });
    return w;
  },
  /** The same Settings with one size downloading. */
  async 'settings-downloading'(theme) {
    const w = await open(theme);
    await openSettings(w);
    await emit(w.page, status(2, { 'local-2b': row('local-2b', 'downloading', 0.52 * GB) }));
    await w.page.waitForTimeout(500);
    await shot(w, 'settings-downloading', { check: '.editor-models progress', crop: '.modal' });
    return w;
  }
};

const THEMES = (process.env.DESIGN_THEMES ?? 'light,dark').split(',');
const skipped = [];
for (const [state, run] of Object.entries(STATES)) {
  if (ONLY && !ONLY.includes(state)) continue;
  for (const theme of THEMES) {
    const result = await run(theme);
    if (typeof result === 'string') {
      skipped.push(`${state}--${theme}: ${result}`);
      continue;
    }
    await result.context.close();
  }
}
await browser.close();

const onDisk = readdirSync(OUT).filter((f) => f.endsWith('.png'));
for (const path of written) if (!onDisk.includes(path.split('/').pop())) throw new Error(`${path} was not written`);
if (errors.length) console.log('page errors:\n' + [...new Set(errors)].join('\n'));
for (const s of skipped) console.log('skipped ' + s);
console.log(`first-run AI capture: ${written.length} images in ${OUT}`);
