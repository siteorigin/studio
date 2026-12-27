// An element can have a layout box even when a closed answer or a scroller
// paints none of it. Work in viewport coordinates and leave the viewport
// itself out of this calculation. A full-page capture includes later screens.
const parent = Object.getOwnPropertyDescriptor(Node.prototype, 'parentElement').get;
const rect = Element.prototype.getBoundingClientRect;

function hidden(s) {
  return s.clip === 'rect(0px, 0px, 0px, 0px)' || s.clipPath === 'inset(50%)';
}

// A fixed or absolutely positioned box can escape an ancestor's overflow
// until it reaches its containing block. Each clipping axis acts separately.
function* clips(el, content) {
  let placed = content ? 'static' : getComputedStyle(el).position;
  for (let e = content ? el : parent.call(el); e && e !== document.body && e !== document.documentElement; e = parent.call(e)) {
    const s = getComputedStyle(e);
    if (s.display === 'contents') continue;
    if (hidden(s)) {
      yield null;
      return;
    }
    const paint = /paint|strict|content/.test(s.contain);
    const holdsFixed = paint || s.contain.includes('layout') || s.transform !== 'none' || s.filter !== 'none' || s.perspective !== 'none';
    if (!holdsFixed && (placed === 'fixed' || (placed === 'absolute' && s.position === 'static'))) continue;
    const x = paint || s.overflowX !== 'visible';
    const y = paint || s.overflowY !== 'visible';
    if (x || y) yield { x, y, r: rect.call(e), s };
    placed = s.position;
  }
}

// A pixel or less on a clipped axis is the common screen-reader-only pattern.
// The tap-target check skips such controls even when technically painted.
export function clippedAway(el) {
  for (const c of clips(el, false)) if (!c || (c.x && c.r.width <= 1) || (c.y && c.r.height <= 1)) return true;
  return false;
}

/** A visible rectangle for a box or a line of text inside it. */
export function paintedRect(el, r, content = false) {
  if (!content && hidden(getComputedStyle(el))) return null;
  let { left, top, right, bottom } = r;
  for (const clip of clips(el, content)) {
    if (!clip) return null;
    const { x, y, r: b, s } = clip;
    // Overflow clips at the padding edge. The border of a collapsed panel
    // can still have height even though none of its contents show.
    if (x) {
      left = Math.max(left, b.left + parseFloat(s.borderLeftWidth));
      right = Math.min(right, b.right - parseFloat(s.borderRightWidth));
    }
    if (y) {
      top = Math.max(top, b.top + parseFloat(s.borderTopWidth));
      bottom = Math.min(bottom, b.bottom - parseFloat(s.borderBottomWidth));
    }
    if (right <= left || bottom <= top) return null;
  }
  return { x: left, y: top, width: right - left, height: bottom - top };
}
