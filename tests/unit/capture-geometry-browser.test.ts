/** The drawing and crop must describe the same page the author sees, including after a scroll. */
import { existsSync } from 'node:fs';
import { chromium, type Browser, type Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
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
    await preview.evaluate(() => window.scrollTo(0, 700));
    expect(await inspect('title')).toEqual(report);
  });
  it('keeps hidden descendants out of a boxless wrapper and an invisible target out of a crop', async () => {
    const wrapper = await inspect('hero', 'page');
    const title = await inspect('title', 'page');
    expect(wrapper.matches).toEqual(title.matches);
    expect(wrapper.blocks).toEqual([]);
    for (const name of ['hidden', 'transparent', 'removed']) expect((await inspect(name, 'page')).matches).toEqual([]);
  });
});
