/** Both hidden measurement hosts share the editor's origin and can inherit
 * app zoom. Chromium snaps the iframe edges to physical pixels, which can
 * turn 767px into 768px and select a different layout. Keep one device
 * pixel per CSS pixel here without changing the editor's zoom or the
 * hidden window's size. */
import { measuringFrameStyle } from '@shared/measuring-frame';
import type { PaletteScheme } from '@shared/color-scheme';
import type { CdpPage } from './review-shot';

export function setMeasurementScale(page: CdpPage) {
  // Zero keeps the window dimensions. The component frame can resize
  // to several different widths during a single visit.
  return page.send('Emulation.setDeviceMetricsOverride', { width: 0, height: 0, deviceScaleFactor: 1, mobile: false });
}

/** At the emulated scale, devicePixelRatio is just the host's app zoom.
 * Chromium applies CSS zoom in single precision. Aim one float above 1
 * so rounding the inverse cannot drop the scale below it. At 91% even
 * that tiny shortfall rounds line heights down on every card. */
export function measuringFrame({ width, scheme, sessionId }: { width: number; scheme?: PaletteScheme; sessionId: string }) {
  return `const frame = document.createElement('iframe');
  frame.name = ${JSON.stringify(sessionId)};
  frame.setAttribute('sandbox', 'allow-scripts allow-same-origin');
  frame.setAttribute('aria-hidden', 'true');
  frame.tabIndex = -1;
  frame.inert = true;
  Object.assign(frame.style, ${JSON.stringify(measuringFrameStyle(width, scheme))});
  const scale = window.devicePixelRatio;
  if (scale !== 1) frame.style.zoom = (1 + 2 ** -23) / scale;`;
}
