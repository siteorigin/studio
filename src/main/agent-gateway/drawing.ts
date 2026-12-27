/** A layout drawing from the painted boxes. Only numbers and our own shapes go into the SVG. */
import { resolveLayoutTargets, targetRef } from '@agent/layout-targets';
import type { LayoutTarget } from '@agent/layout-args';
import { codeTextField, parseCodeText } from '@shared/code-text';
import { descOf, inspectionRef, refLabel } from '@shared/model';
import type { InspectionDesc } from '@shared/inspection';
import type { ProjectState } from '@shared/types';
import type { Box, Block } from '../capture-area';
import type { Look } from './picture';
import { localPictureItem, pictureOwner } from './picture-target';

type LegendTarget = LayoutTarget & { field?: string };
export type Legend = Array<{ number: number; label: string; target: LegendTarget }>;

/** Pictures and the accessibility tree address the very same placement, part or item. */
export function renderedTarget(state: ProjectState, desc: InspectionDesc) {
  const ref = inspectionRef(state, desc);
  if (!ref || (desc.part && ref.partId !== desc.part)) return;
  return { target: targetRef(ref), match: ref.match };
}

const intersects = (a: Box, b: Box) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
const round = (n: number) => Math.round(n * 10) / 10;

function shape({ kind, box }: Block): string {
  const { x, y, width: w, height: h } = box;
  const r = Math.min(8, w / 5, h / 5);
  const rect = (fill: string, stroke: string, radius = r) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${radius}" fill="${fill}" stroke="${stroke}"/>`;
  switch (kind) {
    case 'marker':
      return '';
    case 'section':
      return rect('#f2f6fc', '#acc1dc', 2);
    case 'group':
      return rect('none', '#c1cfdf');
    case 'media':
      return rect('#dce9f6', '#94aecb') + `<path d="M${x} ${y}l${w} ${h}m0 -${h}l-${w} ${h}" stroke="#a4bdd5" fill="none"/>`;
    case 'control':
      return rect('#a0ddd5', '#238a80');
    case 'heading':
    case 'text': {
      const bold = kind === 'heading';
      const height = round(h * (bold ? 0.62 : 0.48));
      return `<rect x="${x}" y="${round(y + (h - height) / 2)}" width="${w}" height="${height}" rx="${Math.min(3, height / 2)}" fill="${bold ? '#304764' : '#90a4ba'}"/>`;
    }
  }
}

/** Prefer a visible, styleable part to a second badge on the same row. Only turn a
 * text binding into a row address if the same crop would find that exact marker. */
function labelTarget(
  state: ProjectState,
  pageId: string,
  block: Block,
  field?: string
): { target: LegendTarget; label: string } | undefined {
  if (field && block.kind !== 'marker') return;
  const rendered = block.desc && renderedTarget(state, block.desc);
  if (!rendered || rendered.match) return;
  const { target } = rendered;
  const found = resolveLayoutTargets(state, pageId, [target]);
  if (!found.ok) return;
  const ref = found.targets[0];
  if (block.kind !== 'marker') return { target, label: refLabel(state, ref) };
  const path = parseCodeText(block.desc.bind);
  if (!path?.itemId || target.partId) return;
  const item = localPictureItem(state, ref, path.itemId);
  if (item?.def.kind !== 'code' || item.list !== path.prop || (field && path.field !== field)) return;
  const text = codeTextField(item.def.properties, path);
  if ('problem' in text) return;
  const { ctx, node, items } = descOf(state, ref);
  if (ctx !== block.desc.ctx || node !== block.desc.node || items !== block.desc.items) return;
  return {
    target: { ...target, itemId: path.itemId, ...(field ? { field } : {}) },
    label: refLabel(state, ref) + ' ' + (field ? text.label : 'item')
  };
}

/** One number for the same address in all widths and both revisions. Never guess a target for unmarked content. */
export function draw(
  state: ProjectState,
  pageId: string,
  blocks: Block[],
  bounds: Box,
  width: number,
  height: number,
  legend: Legend,
  labels: boolean,
  focus?: Look['target']
) {
  const { x, y } = bounds;
  const svg = (shapes: string) =>
    Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${x} ${y} ${bounds.width} ${bounds.height}" preserveAspectRatio="none">${shapes}</svg>`
    );
  const visible = blocks.filter((b) => intersects(b.box, bounds));
  const ink = visible.filter(({ kind }) => kind === 'text' || kind === 'heading' || kind === 'control').map((b) => b.box);
  const badges: Box[] = [];
  const numbers: number[] = [];
  const marks: string[] = [];
  let omitted = 0;
  const scale = bounds.width / width;
  const side = 20 * scale;
  const gap = 2 * scale;
  const seen = new Set<string>();
  const owner = focus?.itemId ? pictureOwner(pageId, focus) : undefined;
  const anchors = labels ? visible.filter((b) => b.desc).sort((a, b) => Number(a.kind === 'marker') - Number(b.kind === 'marker')) : [];
  for (const b of anchors) {
    const found = labelTarget(state, pageId, b, focus?.field);
    if (!found) continue;
    const { target, label } = found;
    // Padding gives the agent context. Keep section labels and neighbouring items
    // off the words of the row it asked to inspect.
    if (
      owner &&
      focus &&
      (target.owner.kind !== owner.kind ||
        target.owner.id !== owner.id ||
        target.nodeId !== focus.nodeId ||
        target.itemId !== focus.itemId ||
        (focus.partId && target.partId !== focus.partId))
    )
      continue;
    const key = JSON.stringify(target);
    if (seen.has(key)) continue;
    seen.add(key);
    const known = legend.find((entry) => JSON.stringify(entry.target) === key);
    if (!known && (legend.length >= 32 || JSON.stringify(legend).length + key.length > 5600)) {
      omitted++;
      continue;
    }
    const left = Math.max(x, b.box.x);
    const top = Math.max(y, b.box.y);
    const right = Math.min(x + bounds.width, b.box.x + b.box.width);
    const bottom = Math.min(y + bounds.height, b.box.y + b.box.height);
    // Prefer the nearest empty margin for a short label or price. Never cover words just to keep
    // the badge inside the box. An anchor in a corner works for larger groups.
    const outside = [
      [left - side - gap, top],
      [left, top - side - gap],
      [right + gap, top],
      [left, bottom + gap]
    ];
    const inside = [
      [left, top],
      [right - side, top],
      [left + side + gap, top],
      [left, bottom - side],
      [right - side, bottom - side],
      [(left + right - side) / 2, top],
      [(left + right - side) / 2, bottom - side]
    ];
    const small = bottom - top < side * 3;
    const candidates = (small ? [...outside, ...inside] : [...inside, ...outside])
      .map(([bx, by]) => ({ x: bx, y: by, width: side, height: side }))
      .filter(
        (r) =>
          r.x >= x &&
          r.y >= y &&
          r.x + side <= x + bounds.width &&
          r.y + side <= y + bounds.height &&
          !badges.some((other) => intersects(other, r))
      );
    const badge = candidates.find((r) => !ink.some((other) => intersects(other, r))) ?? candidates[0];
    if (!badge) {
      omitted++;
      continue;
    }
    badges.push(badge);
    const number = known?.number ?? legend.length + 1;
    if (target.partId && target.itemId) seen.add(JSON.stringify({ owner: target.owner, nodeId: target.nodeId, itemId: target.itemId }));
    if (!known) legend.push({ number, label: label.slice(0, 70), target });
    numbers.push(number);
    marks.push(
      `<g transform="translate(${badge.x} ${badge.y}) scale(${scale})"><rect x="0.75" y="0.75" width="18.5" height="18.5" rx="6" stroke="#fff" stroke-width="1.5" fill="#3d36bd"/><text x="10" y="14" text-anchor="middle" font-family="sans-serif" font-size="11" font-weight="bold" fill="white">${number}</text></g>`
    );
  }
  return {
    wireframe: () =>
      svg(`<rect x="${x}" y="${y}" width="${bounds.width}" height="${bounds.height}" fill="#fff"/>` + visible.map(shape).join('')),
    overlay: svg(marks.join('')),
    numbers,
    omitted
  };
}
