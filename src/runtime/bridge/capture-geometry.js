// Read the same settled page the hidden window is about to photograph. No text or markup leaves the page here.
// The bridge already knows which rendered box belongs to a placement, part or individual list item.
import { CODE_ROOT_CLASS, descOf, findAll, ITEM_CLASS, PARENT, partDesc, partOwner, rectOf, TEXT_ATTR } from './dom.js';
import { paintedRect } from './clipping.js';
import { findingDesc } from './readability.js';
import { pictureOf } from './picture.js';

const PAGE_SECTIONS = new Set(['MAIN', 'SECTION', 'ARTICLE', 'HEADER', 'FOOTER', 'NAV', 'ASIDE', 'FORM']);
const MEDIA = new Set(['IMG', 'VIDEO', 'IFRAME', 'CANVAS', 'SVG', 'OBJECT', 'EMBED']);
const CONTROLS = new Set(['BUTTON', 'INPUT', 'SELECT', 'TEXTAREA']);
const MAX_BLOCKS = 4000;
const shadow = Object.getOwnPropertyDescriptor(Element.prototype, 'shadowRoot').get;

// Floating menus and sticky headers paint over later sections. Keep their children together even if
// the header itself is outside the crop. Don't offer numbers for items hidden under an opaque panel.
function paintOrder(blocks) {
  const panels = blocks.filter((b) => b.panel).slice(-64);
  return blocks
    .sort((a, b) => a.layer - b.layer)
    .filter(
      ({ box, layer }) =>
        !panels.some(
          ({ box: p, layer: above }) =>
            above > layer && p.x <= box.x && p.y <= box.y && p.x + p.width >= box.x + box.width && p.y + p.height >= box.y + box.height
        )
    )
    .map(({ layer, panel, ...block }) => block);
}

function pageBox(r) {
  if (!r || r.width <= 0 || r.height <= 0) return null;
  return { x: r.x + window.scrollX, y: r.y + window.scrollY, width: r.width, height: r.height };
}

/** Chromium identifies the node in the accessibility tree. Use its actual element, including a repeated item. */
export function captureAddress(el, picture = false) {
  if (!(el instanceof Element)) return null;
  const box = pageBox(rectOf(el, 'painted'));
  return { desc: findingDesc(el), box, ...(picture && box ? { picture: pictureOf(el) } : {}) };
}

// A filtered or sorted code list can mark its editable text without declaring
// a repeated part. Its button, artwork and padding still belong to the row.
// Only accept a semantic container inside the placement, never the root or
// one with another item's markers or a slot. A hidden title proves nothing.
const ROW = 'article, li, tr, [role="row"], [role="article"], [role="listitem"]';
function textRow(el) {
  const row = Element.prototype.closest.call(el, ROW);
  if (!row || row === el || Element.prototype.matches.call(row, '[data-so-node], .' + CODE_ROOT_CLASS)) return;
  if (partOwner(row) === partOwner(el) && rectOf(el, 'painted')) return row;
}

function containsOnlyItem(row, seen) {
  const markers = '[data-so-node], [data-so-slot-empty], [' + TEXT_ATTR + '], [class*="' + ITEM_CLASS + '"]';
  if (Element.prototype.matches.call(row, markers)) return false;
  for (const mark of Element.prototype.querySelectorAll.call(row, markers)) if (!seen.has(mark)) return false;
  return true;
}

// A price can carry both a part and a text marker. Count each element
// once and never widen a missing item to the entire placement.
export function* targetElements(target) {
  const seen = new Set();
  const rows = new Set();
  for (const desc of target.members ?? [target]) {
    for (const el of findAll(desc)) {
      if (seen.has(el)) continue;
      seen.add(el);
      yield el;
      if (target.members && desc.bind) {
        const row = textRow(el);
        if (row) rows.add(row);
      }
    }
  }
  for (const row of rows) if (!seen.has(row) && containsOnlyItem(row, seen)) yield row;
}

/** A row's visible markers are one region, rounded outwards as for a picture crop. */
export function rowReport(els) {
  if (!els.length) return { visible: false, elements: [] };
  let left = Infinity,
    top = Infinity,
    right = -Infinity,
    bottom = -Infinity;
  for (const el of els) {
    const b = pageBox(rectOf(el, 'painted'));
    if (!b) continue;
    left = Math.min(left, Math.floor(b.x));
    top = Math.min(top, Math.floor(b.y));
    right = Math.max(right, Math.ceil(b.x + b.width));
    bottom = Math.max(bottom, Math.ceil(b.y + b.height));
  }
  const visible = left !== Infinity;
  const box = visible ? { x: left, y: top, width: right - left, height: bottom - top } : null;
  return { visible, elements: [{ visible, box }] };
}

export function captureGeometry({ target, view, area, from, height, padding = 0 }) {
  const matches = [];
  const blocks = [];
  if (target) {
    for (const el of targetElements(target)) {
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
  const layers = new WeakMap();
  let shadowContent = false;
  const finish = (truncated = false) => ({
    matches,
    blocks: paintOrder(blocks),
    ...(truncated || shadowContent ? { truncated: true } : {}),
    ...(shadowContent ? { shadowContent } : {})
  });
  let count = 0;
  for (let el = walker.nextNode(); el; el = walker.nextNode()) {
    if (++count > 12000 || blocks.length >= MAX_BLOCKS) return finish(true);
    if (el instanceof SVGElement && el.ownerSVGElement) continue;
    const style = getComputedStyle(el);
    const floating = ['fixed', 'sticky', 'absolute'].includes(style.position) && !(Number(style.zIndex) < 0);
    const layer =
      layers.get(PARENT.call(el)) ?? (style.position !== 'static' && Number(style.zIndex) > 0 ? Number(style.zIndex) : floating ? 1 : 0);
    if (layer) layers.set(el, layer);
    const box = pageBox(rectOf(el, 'painted'));
    if (!inView(box)) continue;
    if (shadow.call(el)) shadowContent = true;
    const desc = Element.prototype.hasAttribute.call(el, 'data-so-node') ? descOf(el) : partDesc(el);
    // A menu or schedule may expose its rows only through text bindings. Keep the
    // marker separate from the painted shapes so it never counts as a layout change.
    const bind = Element.prototype.getAttribute.call(el, TEXT_ATTR);
    if ((!desc?.partItem || target?.bind === bind) && bind?.includes('#') && bind.length <= 2048) {
      const owner = partOwner(el);
      if (owner) blocks.push({ layer, kind: 'marker', box, desc: { ...descOf(owner), bind } });
      if (blocks.length >= MAX_BLOCKS) return finish(true);
    }
    const tag = String(el.tagName).toUpperCase();
    const media = MEDIA.has(tag) || style.backgroundImage.includes('url(');
    const control =
      CONTROLS.has(tag) || (tag === 'A' && (style.backgroundColor !== 'rgba(0, 0, 0, 0)' || parseFloat(style.borderTopWidth) > 0));
    const panel = layer > 0 && style.backgroundColor.startsWith('rgb(') && (floating || PAGE_SECTIONS.has(tag));
    const section = PAGE_SECTIONS.has(tag) || panel;
    if (desc || media || control || section || /grid|flex/.test(style.display)) {
      const kind = media ? 'media' : control ? 'control' : section ? 'section' : 'group';
      blocks.push({ layer, panel, kind, box, ...(desc ? { desc } : {}) });
    }
    if (MEDIA.has(tag) || control) continue;
    // One stripe per actual line, including the short last line of a paragraph.
    for (const node of Object.getOwnPropertyDescriptor(Node.prototype, 'childNodes').get.call(el)) {
      if (node.nodeType !== Node.TEXT_NODE || !node.data.trim()) continue;
      range.selectNodeContents(node);
      for (const rect of range.getClientRects()) {
        if (blocks.length >= MAX_BLOCKS) return finish(true);
        const line = pageBox(paintedRect(el, rect, true));
        if (inView(line))
          blocks.push({ layer, kind: /^H[1-6]$/.test(tag) || parseFloat(style.fontSize) >= 24 ? 'heading' : 'text', box: line });
      }
    }
  }
  return finish();
}
