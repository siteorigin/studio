import { coverCrop, parseFocus } from '../../shared/focus.ts';

const percent = (fraction) => Math.round(fraction * 1000) / 10;

// The source rectangle an <img> displays before ancestor clipping, masks or transforms.
// Measure the content box in local CSS pixels. A painted box can include a border, zoom
// or rotation. The decoded dimensions reflect the browser's choice from a srcset.
export function pictureOf(el, style) {
  if (!(el instanceof HTMLImageElement) || !el.complete || !el.naturalWidth || !el.naturalHeight) return;
  const s = style ?? getComputedStyle(el);
  const { naturalWidth, naturalHeight } = el;
  const focus = parseFocus(s.objectPosition);
  const picture = {
    naturalWidth,
    naturalHeight,
    pixelRatio: window.devicePixelRatio,
    fit: s.objectFit,
    ...(focus ? { position: s.objectPosition } : {})
  };
  if (!focus || s.objectFit !== 'cover' || (s.objectViewBox && s.objectViewBox !== 'none')) return picture;
  let width = parseFloat(s.width);
  let height = parseFloat(s.height);
  if (s.boxSizing === 'border-box') {
    width -= parseFloat(s.paddingLeft) + parseFloat(s.paddingRight) + parseFloat(s.borderLeftWidth) + parseFloat(s.borderRightWidth);
    height -= parseFloat(s.paddingTop) + parseFloat(s.paddingBottom) + parseFloat(s.borderTopWidth) + parseFloat(s.borderBottomWidth);
  }
  if (!(width > 0 && height > 0)) return picture;
  const { x, y, w, h } = coverCrop(naturalWidth / naturalHeight, width / height, focus);
  return { ...picture, sourceCropPercent: { x: percent(x), y: percent(y), width: percent(w), height: percent(h) } };
}
