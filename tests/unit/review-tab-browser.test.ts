import { existsSync } from 'node:fs';
import { chromium, type Browser, type Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bridge } from './bridge-script';
import { reviewCdp } from './helpers/review-cdp';
import { openDisclosure, readOutline, type OutlineRequest } from '../../src/main/review-outline';

describe.skipIf(!existsSync(chromium.executablePath()))('native Tab navigation in a disposable preview', () => {
  const url = 'https://studio.example/festival/';
  let browser: Browser;
  beforeAll(async () => {
    browser = await chromium.launch();
  });
  afterAll(async () => {
    await browser?.close();
  });

  async function visit(html: string, request: Partial<OutlineRequest> = {}, check?: (page: Page) => Promise<void>) {
    const page = await browser.newPage({ viewport: { width: 390, height: 900 } });
    try {
      await page.route('**/*', (route) =>
        route.fulfill({
          contentType: 'text/html; charset=utf-8',
          body: `<!doctype html><title>Workshops</title><body>
        <script>window.__siteoriginPreview={key:'test',mounted:true}</script>
        <main data-so-ctx="page:home" data-so-node="first">${html}</main>`
        })
      );
      await page.goto(url);
      await page.addScriptTag({ content: bridge, type: 'module' });
      const session = reviewCdp(await page.context().newCDPSession(page));
      if (request.openDisclosure) await openDisclosure(session, request.openDisclosure);
      const result = await readOutline(session, url, 390, 900, { order: 'tab', offset: 0, limit: 30, ...request });
      await check?.(page);
      return result;
    } finally {
      await page.close();
    }
  }

  const content = `
    <h1>Choose a day</h1>
    <a href="/friday/?token=PRIVATE">Book</a>
    <a href="/hidden/" tabindex="-1">Book</a>
    <button tabindex="1">Book</button>
    <button disabled>Disabled</button><a inert href="/">Inert</a>
    <a href="/" hidden>Hidden</a>
    <fieldset disabled><button>Inside disabled fieldset</button></fieldset>
    <label><input type="radio" name="day"> Friday</label>
    <label><input type="radio" name="day" checked> Saturday</label>
    <input aria-label="Your name" required value="PRIVATE">
    <details><summary>Details</summary><a href="/map/">Map</a></details>
    <div contenteditable aria-label="Note"></div>`;

  it('opens repeated disclosures using the occurrence from Tab, including earlier controls skipped by the keyboard', async () => {
    const extra =
      '<a href="/learn">Lessons</a><button tabindex="-1">Lessons</button>' +
      '<details><summary>Lessons</summary><a href="/hand/">Hand building</a></details>' +
      '<details><summary>Lessons</summary><a href="/wheel/">Wheel throwing</a></details>';
    const tab = await visit(extra, { group: 'controls' });
    expect(tab.items.filter((i) => i.role === 'disclosure' && i.name === 'Lessons').map((i) => i.occurrence)).toEqual([3, 4]);
    const links = await visit(extra, { group: 'links', openDisclosure: { name: 'Lessons', occurrence: tab.items.at(-1)!.occurrence! } });
    expect(links.items.map((i) => i.name)).toEqual(['Lessons', 'Wheel throwing']);
  });

  it('uses the browser’s actual Tab stops and keeps the reading-order occurrence for pictures', async () => {
    const result = await visit(content);
    expect(result.items.map((item) => [item.role, item.name])).toEqual([
      ['button', 'Book'],
      ['link', 'Book'],
      ['radio', 'Saturday'],
      ['textbox', 'Your name'],
      ['disclosure', 'Details'],
      ['generic', 'Note']
    ]);
    expect(result.items[0]).toMatchObject({ occurrence: 3, area: expect.objectContaining({ width: expect.any(Number) }) });
    expect(result.items[1]).toMatchObject({ occurrence: 1, destination: '/friday/', desc: { node: 'first' } });
    expect(result.items[3]).toMatchObject({ required: true });
    expect(result.total).toBe(6);
    expect(result.counts).toMatchObject({ links: 1, controls: 4, headings: 0 });
    expect(JSON.stringify(result)).not.toMatch(/PRIVATE|Disabled|Friday|Hidden|Map/);
  });

  it('applies the group and offset after the walk, including an opened menu', async () => {
    const first = await visit(content, { openDisclosure: 'Details', group: 'links', limit: 1 });
    expect(first).toMatchObject({ total: 2, nextOffset: 1, items: [{ occurrence: 1, destination: '/friday/' }] });
    const rest = await visit(content, { openDisclosure: 'Details', group: 'links', offset: 1, orderOnly: true });
    expect(rest).toMatchObject({ total: 2, items: [{ role: 'link', name: 'Map', destination: '/map/' }] });
    expect(rest.items[0]).not.toHaveProperty('area');
    expect(rest).not.toHaveProperty('nextOffset');
  });

  it('does not deliver key, focus or submit events to site handlers or activate links', async () => {
    const html = `<form><button>Enter</button></form><a href="/elsewhere/">Leave</a><script>
    window.seen=[];
    for(const type of ['keydown','keyup','focus','blur','input','change','submit','click']) document.addEventListener(type,event=>{
      window.seen.push(type);
      if(type==='keydown') event.preventDefault();
    },true)</script>`;
    const order = await visit(html, {}, async (page) => {
      expect(page.url()).toBe(url);
      expect(await page.evaluate('window.seen')).toEqual([]);
    });
    expect(order.items.map((item) => item.name)).toEqual(['Enter', 'Leave']);
  });

  it('keeps separate stops even when a closed shadow root owns both controls', async () => {
    const html = `<div id="picker"></div><script>
    document.getElementById('picker').attachShadow({mode:'closed'}).innerHTML='<button>Previous</button><button>Next</button>'</script>
    <a href="/">Home</a>`;
    expect((await visit(html)).items.map((item) => item.name)).toEqual(['Previous', 'Next', 'Home']);
  });

  it('carries the original controls from this exact page for a same-view comparison', async () => {
    const result = await visit('<button tabindex="-1">Join</button><button>Join</button>', {
      group: 'controls',
      orderOnly: true,
      compareReading: true
    });
    expect(result.items).toEqual([{ role: 'button', name: 'Join', occurrence: 2 }]);
    expect(result.reading?.items).toEqual([
      { role: 'button', name: 'Join', occurrence: 1 },
      { role: 'button', name: 'Join', occurrence: 2 }
    ]);
  });

  it('does not offer the resting label of a different button when focus changes a name', async () => {
    const result = await visit(`<style>.extra,button:focus .ordinary{display:none}button:focus .extra{display:inline}</style>
    <button>Open</button><button><span class="ordinary">Review</span><span class="extra">Open</span></button>`);
    expect(result.items[1]).toMatchObject({ role: 'button', name: 'Open', controlAtRest: { name: 'Review' } });
    expect(result.items[1]).not.toHaveProperty('occurrence');
  });

  it('rejects a partial walk even when the first page of results would fit', async () => {
    const links = '<a href="/">Home</a>'.repeat(200);
    const last = await visit(links, { offset: 199, limit: 1, orderOnly: true });
    expect(last).toMatchObject({ total: 200, items: [{ name: 'Home', occurrence: 200 }] });
    await expect(visit(links + '<button>Leave</button>', { limit: 1 })).rejects.toThrow(/200 Tab stops/);
  });

  it('distinguishes an empty walk from an unavailable one', async () => {
    expect(await visit('<a tabindex="-1" href="/">Hidden from Tab</a><p>Text</p>')).toMatchObject({ total: 0, items: [] });
    await expect(visit('<button>Before</button><iframe srcdoc="<button>Other</button>"></iframe>')).rejects.toThrow(/embedded|frame/);
    await expect(visit('<button autofocus>Skip to end</button><a href="/">Home</a>')).rejects.toThrow(/already has focus/);
  });
});
