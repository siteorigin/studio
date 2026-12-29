/** Occupied text lines in a single flow. Read text fragments, never the enclosing inline boxes, which can
 * include padding, empty lines and copies of their descendants. No text or markup leaves the page. */
import { CHILD_NODES, parentOf } from './readability.js';

const mid = (r) => (r.top + r.bottom) / 2;
const sameLine = (a, b) => Math.abs(mid(a) - mid(b)) <= Math.min(a.height, b.height) * 0.3;

function horizontal(style) {
  if (
    style.writingMode !== 'horizontal-tb' ||
    +style.columnCount > 1 ||
    style.columnWidth !== 'auto' ||
    style.rotate !== 'none' ||
    style.scale.includes('-') ||
    style.textOverflow === 'ellipsis' ||
    style.webkitLineClamp !== 'none'
  )
    return false;
  if (style.transform === 'none') return true;
  const m = new DOMMatrixReadOnly(style.transform);
  return m.is2D && m.b === 0 && m.c === 0 && m.d > 0;
}

// Word boundaries can cross an emphasis span or a link. Segment the combined string. Binary search the word
// ends for the first one on the final line so even a long paragraph needs only a handful of range reads.
function wordsAtEnd(text, runs, lines, range) {
  const endings = [];
  for (const part of new Intl.Segmenter(undefined, { granularity: 'word' }).segment(text))
    if (part.isWordLike) endings.push(part.index + part.segment.length);
  if (lines.length === 1) return endings.length;
  const last = lines.at(-1).rect;
  let low = 0;
  let high = endings.length;
  while (low < high) {
    const i = (low + high) >> 1;
    const end = endings[i];
    const { node, start } = runs.findLast((run) => run.start < end);
    range.setStart(node, 0);
    range.setEnd(node, end - start);
    if ([...range.getClientRects()].some((r) => r.width && r.height && sameLine(r, last))) high = i;
    else low = i + 1;
  }
  return endings.length - low;
}

export function textFlowOf(el, deadline) {
  // Missing evidence must not turn a successful box measurement into an error.
  try {
    if (!(el instanceof HTMLElement) || Date.now() > deadline) return;
    let ancestors = 0;
    for (let a = el; a; a = parentOf(a)) if (++ancestors > 64 || !horizontal(getComputedStyle(a))) return;
    const range = document.createRange();
    const lines = [];
    const runs = [];
    let text = '';
    let nodes = 0;
    function collect(root, style) {
      for (const child of CHILD_NODES.call(root)) {
        if (++nodes > 64 || Date.now() > deadline) return false;
        if (child.nodeType === Node.ELEMENT_NODE) {
          if (!(child instanceof HTMLElement)) return false;
          const s = getComputedStyle(child);
          if (s.display === 'none') continue;
          if (
            !horizontal(s) ||
            !['inline', 'contents'].includes(s.display) ||
            s.position !== 'static' ||
            s.verticalAlign !== 'baseline' ||
            s.visibility !== 'visible' ||
            +s.opacity === 0
          )
            return false;
          if (child.localName === 'br') text += '\n';
          else if (!collect(child, s)) return false;
        } else if (child.nodeType === Node.TEXT_NODE) {
          if (child.length + text.length > 1024) return false;
          runs.push({ node: child, start: text.length });
          text += child.data;
          if (!child.data.trim()) continue;
          // Near-zero leading can put distinct rows at the same coordinates.
          if (parseFloat(style.lineHeight) < parseFloat(style.fontSize) * 0.6) return false;
          range.selectNodeContents(child);
          for (const r of range.getClientRects()) {
            if (!r.width || !r.height) continue;
            const line = lines.at(-1);
            if (line && sameLine(line.rect, r)) {
              line.left = Math.min(line.left, r.left);
              line.right = Math.max(line.right, r.right);
            } else {
              if (lines.length >= 32 || (line && mid(r) - mid(line.rect) < Math.min(line.rect.height, r.height) * 0.6)) return false;
              lines.push({ rect: r, left: r.left, right: r.right });
            }
          }
        }
      }
      return true;
    }
    if (!collect(el, getComputedStyle(el)) || !lines.length || Date.now() > deadline) return;
    return {
      widths: lines.map((l) => Math.round(l.right - l.left)),
      lastLineWords: wordsAtEnd(text, runs, lines, range)
    };
  } catch {
    return;
  }
}
