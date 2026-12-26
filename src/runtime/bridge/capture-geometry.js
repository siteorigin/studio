// Read the same settled page the hidden window is about to photograph. No text or markup leaves the page here.
// The bridge already knows which rendered box belongs to a placement, part or individual list item.
import { descOf, findAll, partDesc, rectOf } from './dom.js';
import { findingDesc } from './readability.js';

const PAGE_SECTIONS = new Set(['MAIN', 'SECTION', 'ARTICLE', 'HEADER', 'FOOTER', 'NAV', 'ASIDE', 'FORM']);
const MEDIA = new Set(['IMG', 'VIDEO', 'IFRAME', 'CANVAS', 'SVG', 'OBJECT', 'EMBED']);
const CONTROLS = new Set(['BUTTON', 'INPUT', 'SELECT', 'TEXTAREA']);
const MAX_BLOCKS = 4000;

function pageBox(r) {
  if (!r || r.width <= 0 || r.height <= 0) return null;
  return { x: r.x + window.scrollX, y: r.y + window.scrollY, width: r.width, height: r.height };
}

/** Chromium identifies the node in the accessibility tree. Use its actual element, including a repeated item. */
export function captureAddress(el) {
  if (!(el instanceof Element)) return null;
  return { desc: findingDesc(el), box: pageBox(rectOf(el, 'painted')) };
}

export function captureGeometry({ target, view, area, from, height, padding = 0 }) {
  const matches = [];
  const blocks = [];
  if (target) {
    for (const el of findAll(target)) {
      const box = pageBox(rectOf(el, 'painted'));
      if (box) matches.push(box);
      if (matches.length > MAX_BLOCKS) return { error: 'Too many matches. Name one item with itemId.' };
    }
  }
  if (view === 'page' || (target && !matches.length)) return { matches, blocks };
  // Spend the drawing budget on the requested part of a long document. For a target, include the gaps
  // between repeated boxes as well as its padding.
  const start = target ? Math.min(...matches.map((b) => b.y)) - padding : (area?.y ?? from ?? 0);
  const end = target
    ? Math.max(...matches.map((b) => b.y + b.height)) + padding
    : start + (area?.height ?? (height === 'full' ? Infinity : (height ?? 1800)));
  const inView = (b) => b && b.y < end && b.y + b.height > start && (!area || (b.x < area.x + area.width && b.x + b.width > area.x));
  const range = document.createRange();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT);
  let count = 0;
  for (let el = walker.nextNode(); el; el = walker.nextNode()) {
    if (++count > 12000 || blocks.length >= MAX_BLOCKS) return { matches, blocks, truncated: true };
    if (el instanceof SVGElement && el.ownerSVGElement) continue;
    const desc = Element.prototype.hasAttribute.call(el, 'data-so-node') ? descOf(el) : partDesc(el);
    const box = pageBox(rectOf(el, 'painted'));
    if (!inView(box)) continue;
    const style = getComputedStyle(el);
    const tag = String(el.tagName).toUpperCase();
    const media = MEDIA.has(tag) || style.backgroundImage.includes('url(');
    const control =
      CONTROLS.has(tag) || (tag === 'A' && (style.backgroundColor !== 'rgba(0, 0, 0, 0)' || parseFloat(style.borderTopWidth) > 0));
    const section = PAGE_SECTIONS.has(tag);
    if (desc || media || control || section || /grid|flex/.test(style.display)) {
      const kind = media ? 'media' : control ? 'control' : section ? 'section' : 'group';
      blocks.push({ kind, box, ...(desc ? { desc } : {}) });
    }
    if (MEDIA.has(tag) || control) continue;
    // One stripe per actual line, including the short last line of a paragraph.
    for (const node of Object.getOwnPropertyDescriptor(Node.prototype, 'childNodes').get.call(el)) {
      if (node.nodeType !== Node.TEXT_NODE || !node.data.trim()) continue;
      range.selectNodeContents(node);
      for (const rect of range.getClientRects()) {
        if (blocks.length >= MAX_BLOCKS) return { matches, blocks, truncated: true };
        const line = pageBox(rect);
        if (inView(line)) blocks.push({ kind: /^H[1-6]$/.test(tag) || parseFloat(style.fontSize) >= 24 ? 'heading' : 'text', box: line });
      }
    }
  }
  return { matches, blocks };
}
