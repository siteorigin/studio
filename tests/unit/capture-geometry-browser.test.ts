/** The drawing and crop must describe the same page the author sees, including after a scroll. */
import { existsSync } from 'node:fs';
import { chromium, type Browser, type Page } from 'playwright';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createStarterState } from '@catalogue/starters';
import { draw } from '../../src/main/agent-gateway/drawing';
import type { Block, Box } from '../../src/main/capture-area';
import { bridge } from './bridge-script';

describe.skipIf(!existsSync(chromium.executablePath()))('boxes on an isolated preview', () => {
  let browser: Browser;
  let preview: Page;
  beforeAll(async () => {
    browser = await chromium.launch();
    preview = await browser.newPage({ viewport: { width: 400, height: 800 } });
    await preview.setContent(`<style>body{margin:0}h1{width:158px;font:30px/35px monospace;margin:0}section{padding:20px}</style>
    <div style="height:950px"></div>
    <section data-so-ctx="page:p" data-so-node="hero" style="display:contents">
      <h1 data-so-ctx="page:p" data-so-node="title">Lake house</h1>
      <div style="visibility:hidden;height:190px" data-so-node="hidden" data-so-ctx="page:p">Absent</div>
    </section>
    <div style="opacity:0"><p data-so-node="transparent" data-so-ctx="page:p">Transparent</p></div>
    <form data-so-ctx="page:p" data-so-node="form"><input name="getAttribute" value="Not part of the drawing">
    <input name="children"><input name="childNodes"><button>Book a visit</button></form>
    <svg width="24" height="24"><path d="M0 0 L10 10"/></svg>
    <div style="height:800px"></div><script>window.__siteoriginPreview={key:'preview',mounted:true}</script>`);
    await preview.addScriptTag({ content: bridge, type: 'module' });
  });
  afterAll(async () => {
    await browser?.close();
  });
  const inspect = (node?: string, view = 'wireframe') =>
    preview.evaluate<{
      matches: { x: number; y: number; width: number; height: number }[];
      blocks: Array<{ kind: string; desc?: { node: string } }>;
    }>(`window.__siteoriginPreview.geometry(${JSON.stringify({ view, target: node ? { ctx: 'page:p', node, items: '' } : undefined })})`);
  it('only crops the part painted through a closed disclosure, a hidden label or a scroller', async () => {
    const page = await browser.newPage({ viewport: { width: 390, height: 800 } });
    try {
      await page.setContent(`<style>
        body{margin:0}
        section{width:200px;height:50px;overflow:hidden;display:flex;position:relative}
        article{width:140px;height:50px;flex:none}
        .cut{position:absolute;clip-path:inset(50%)}
        .answer{height:0;overflow:clip}
        .through{overflow:hidden;height:0}
        .popup{position:absolute;top:200px;left:15px;width:60px;height:40px}
        </style>
        <section>
          <article data-so-ctx="page:p" data-so-node="first">First</article>
          <article data-so-ctx="page:p" data-so-node="second">Second</article>
          <article data-so-ctx="page:p" data-so-node="third">Third</article>
        </section>
        <div class="answer"><article data-so-ctx="page:p" data-so-node="answer">The door opens at eight</article></div>
        <div class="cut"><article data-so-ctx="page:p" data-so-node="label">Screen readers</article></div>
        <div class="through"><article class="popup" data-so-ctx="page:p" data-so-node="popup">Menu</article></div>
        <div style="height:2000px">This is what visitors actually see</div>
        <article data-so-ctx="page:p" data-so-node="final">At the end</article>
        <script>window.__siteoriginPreview={key:'preview',mounted:true}</script>`);
      await page.addScriptTag({ content: bridge, type: 'module' });
      const geometry = (node?: string) =>
        page.evaluate<{ matches: Box[]; blocks: Block[] }>(
          'window.__siteoriginPreview.geometry(' +
            JSON.stringify({ view: 'wireframe', height: 'full', target: node ? { ctx: 'page:p', node, items: '' } : undefined }) +
            ')'
        );
      for (const node of ['answer', 'label', 'third']) expect((await geometry(node)).matches, node).toEqual([]);
      expect((await geometry('second')).matches).toEqual([{ x: 140, y: 0, width: 60, height: 50 }]);
      expect((await geometry('popup')).matches).toEqual([{ x: 15, y: 200, width: 60, height: 40 }]);
      expect((await geometry('final')).matches).toEqual([{ x: 0, y: 2050, width: 140, height: 50 }]);
      const wire = await geometry();
      expect(wire.blocks.map((b) => 'desc' in b && b.desc?.node).filter(Boolean)).toEqual(['first', 'second', 'final', 'popup']);
      expect(wire.blocks.filter((b) => b.kind === 'text').every((b) => b.box.y >= 50 || b.box.x + b.box.width <= 200)).toBe(true);
      await page.evaluate("document.querySelector('section').scrollLeft = 220");
      expect((await geometry('first')).matches).toEqual([]);
      expect((await geometry('second')).matches).toEqual([{ x: 0, y: 0, width: 60, height: 50 }]);
      expect((await geometry('third')).matches).toEqual([{ x: 60, y: 0, width: 140, height: 50 }]);
    } finally {
      await page.close();
    }
  });

  it('reports a partial wireframe when a visible component draws inside a shadow root', async () => {
    const page = await browser.newPage({ viewport: { width: 390, height: 800 } });
    try {
      await page.setContent(`<div id="booking"></div><script>window.__siteoriginPreview={key:'preview',mounted:true};
        document.querySelector('#booking').attachShadow({mode:'open'}).innerHTML = '<button>Private row</button>'</script>`);
      await page.addScriptTag({ content: bridge, type: 'module' });
      const result = await page.evaluate("window.__siteoriginPreview.geometry({view:'wireframe'})");
      expect(result).toMatchObject({ truncated: true, shadowContent: true });
      expect(JSON.stringify(result)).not.toContain('Private');
      await page.evaluate("document.querySelector('#booking').hidden = true");
      expect(await page.evaluate("window.__siteoriginPreview.geometry({view:'wireframe'})")).toEqual({ matches: [], blocks: [] });
    } finally {
      await page.close();
    }
  });
  it('finds real lines, media and controls, retaining their IDs without collecting the page text', async () => {
    const report = await inspect('title');
    expect(report.matches).toEqual([{ x: 0, y: 950, width: 158, height: 70 }]);
    expect(report.blocks.filter((b) => b.kind === 'heading')).toHaveLength(2);
    const overview = await inspect();
    expect(report.blocks.filter((b) => b.kind === 'control')).toHaveLength(0);
    expect(overview.blocks.filter((b) => b.kind === 'control')).toHaveLength(4);
    expect(overview.blocks.filter((b) => b.kind === 'media')).toHaveLength(1);
    expect(overview.blocks.some((b) => b.desc?.node === 'form')).toBe(true);
    expect(JSON.stringify(overview)).not.toMatch(/Lake|Absent|Transparent|Not part|Book a visit/);
    await preview.evaluate('window.scrollTo(0, 700)');
    expect(await inspect('title')).toEqual(report);
  });
  it('keeps hidden descendants out of a boxless wrapper and an invisible target out of a crop', async () => {
    const wrapper = await inspect('hero', 'page');
    const title = await inspect('title', 'page');
    expect(wrapper.matches).toEqual(title.matches);
    expect(wrapper.blocks).toEqual([]);
    for (const name of ['hidden', 'transparent', 'removed']) expect((await inspect(name, 'page')).matches).toEqual([]);
  });

  it('unites only the named item’s painted markers, including text without a repeated part', async () => {
    const page = await browser.newPage({ viewport: { width: 390, height: 800 } });
    try {
      await page.setContent(`<style>body {margin:0}p {margin:0;height:30px}</style>
        <section data-so-code data-so-ctx="page:p" data-so-node="times">
          <p data-so-text="items.title#other">Other</p>
          <p data-so-text="items.title#book">Reading</p>
          <p data-so-text="items.time#book">Noon</p>
          <p style="visibility:hidden" data-so-text="items.place#book">Closed</p>
          <aside data-so-code data-so-ctx="page:p" data-so-node="another"><p data-so-text="items.title#book">Elsewhere</p></aside>
        </section><script>window.__siteoriginPreview={key:'preview',mounted:true}</script>`);
      await page.addScriptTag({ content: bridge, type: 'module' });
      const members = ['title', 'time', 'place', 'title'].map((field) => ({
        ctx: 'page:p',
        node: 'times',
        items: '',
        bind: 'items.' + field + '#book'
      }));
      const request = { view: 'page', target: { list: 'items', members } };
      expect(await page.evaluate(`window.__siteoriginPreview.geometry(${JSON.stringify(request)})`)).toEqual({
        matches: [
          { x: 0, y: 30, width: 390, height: 30 },
          { x: 0, y: 60, width: 390, height: 30 }
        ],
        blocks: []
      });
      const wire = await page.evaluate<{ blocks: Block[]; matches: Box[] }>(
        `window.__siteoriginPreview.geometry(${JSON.stringify({ ...request, view: 'wireframe' })})`
      );
      expect(wire.blocks.filter((b) => b.kind === 'marker')).toEqual([
        { kind: 'marker', box: wire.matches[0], desc: members[0] },
        { kind: 'marker', box: wire.matches[1], desc: members[1] }
      ]);
      expect(JSON.stringify(wire)).not.toContain('Reading');
    } finally {
      await page.close();
    }
  });

  it('keeps the controls and padding of one code row without widening ambiguous, hidden or cross-placement matches', async () => {
    const page = await browser.newPage({ viewport: { width: 390, height: 800 } });
    try {
      await page.setContent(
        '<script>window.__siteoriginPreview={key:"preview",mounted:true}</script><style>body{margin:0} article,li,[role="row"]{display:flex;padding:10px;height:80px} p{margin:0;width:130px;height:25px} button{margin-left:auto}</style><section data-so-code data-so-ctx="page:p" data-so-node="times"></section>'
      );
      await page.addScriptTag({ content: bridge, type: 'module' });
      const desc = { ctx: 'page:p', node: 'times', items: '', bind: 'items.title#book' };
      const row = { list: 'items', members: [desc, desc] };
      async function boxes(html: string, target: typeof row | typeof desc = row) {
        await page.evaluate('document.querySelector("section").innerHTML = ' + JSON.stringify(html));
        return page.evaluate<Box[]>('window.__siteoriginPreview.geometry(' + JSON.stringify({ view: 'page', target }) + ').matches');
      }
      const title = '<p data-so-text="items.title#book">Reading</p>';
      const sibling = '<p data-so-text="items.title#next">Supper</p>';
      const first = '<article>' + sibling + '</article>';
      const controls = '<button>Save session</button>';
      const text = { x: 10, y: 10, width: 130, height: 25 };
      for (const pair of [
        ['<article>', '</article>'],
        ['<li>', '</li>'],
        ['<div role="row">', '</div>']
      ]) {
        const card = pair[0] + title + controls + pair[1];
        expect(await boxes(first + card)).toEqual([
          { ...text, y: 110 },
          { x: 0, y: 100, width: 390, height: 100 }
        ]);
        expect(await boxes(card, desc)).toEqual([text]);
      }
      for (const extra of [
        sibling,
        '<p data-so-text="heading">Title</p>',
        '<div data-so-node="embedded">Slot</div>',
        '<div class="card so-oi-abc">Other repeated part</div>',
        '<span data-so-slot-empty="sidebar">Add a note</span>'
      ]) {
        expect(await boxes('<article>' + title + controls + extra + '</article>')).toEqual([text]);
      }
      expect(await boxes('<article><div hidden>' + title + '</div>' + controls + '</article>')).toEqual([]);
      expect(await boxes('<article class="so-code-root">' + title + controls + '</article>')).toEqual([text]);
      expect(await boxes('<article class="so-oi-abc">' + title + controls + '</article>')).toEqual([text]);
      expect(await boxes('<article>' + sibling + controls + '</article>')).toEqual([]);
    } finally {
      await page.close();
    }
  });

  it('draws a floating menu over the headline beneath it, including when the header itself is outside the crop', async () => {
    const page = await browser.newPage({ viewport: { width: 390, height: 800 } });
    try {
      await page.setContent(`<style>
        body,h1 { margin:0 }
        header { height:50px; position:relative; z-index:50 }
        nav { display:none; position:absolute; top:50px; background:white; width:390px; height:150px }
        details[open] + nav { display:block }
        h1 { font:32px/40px monospace }
      </style><header><details><summary>Menu</summary></details><nav><a href="/">Home</a></nav></header>
      <main><h1 data-so-node="under" data-so-ctx="page:p">Under this menu</h1></main>
      <script>window.__siteoriginPreview={key:'preview',mounted:true}</script>`);
      await page.addScriptTag({ content: bridge, type: 'module' });
      const state = createStarterState('business', 'Coast', false);
      const sample = async (y: number) => {
        const area = { x: 0, y, width: 390, height: 200 };
        const blocks = await page.evaluate<Block[]>(
          `window.__siteoriginPreview.geometry({view:'wireframe',area:${JSON.stringify(area)}}).blocks`
        );
        const image = draw(state, 'p', blocks, area, 390, 200, [], false).wireframe();
        const rgb = await sharp(image)
          .removeAlpha()
          .extract({ left: 160, top: 70 - y, width: 1, height: 1 })
          .raw()
          .toBuffer();
        return [...rgb];
      };
      expect(await sample(0)).toEqual([48, 71, 100]);
      await page.locator('summary').click();
      expect(await sample(0)).toEqual([242, 246, 252]);
      expect(await sample(50)).toEqual([242, 246, 252]);
    } finally {
      await page.close();
    }
  });
});
