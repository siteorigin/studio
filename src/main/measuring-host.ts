/** Both hidden measurement hosts share the editor's origin and can inherit
 * app zoom. Chromium snaps the iframe edges to physical pixels, which can
 * turn 767px into 768px and select a different layout. Keep one device
 * pixel per CSS pixel here without changing the editor's zoom or the
 * hidden window's size. */
import { measuringFrameStyle } from '@shared/measuring-frame';
import type { PaletteScheme } from '@shared/color-scheme';
import type { CdpPage } from './review-shot';

const TELL_MS = 2000;
const FOLLOW = { autoAttach: true, waitForDebuggerOnStart: true, flatten: true };

/** Navigation can move the host into a new process. Configure that host once it has loaded,
 * before making the preview frame. Frames in separate processes need the same media features. */
export function measurementHost(
  page: CdpPage,
  { scheme, reduceMotion }: { scheme?: PaletteScheme; reduceMotion?: boolean },
  stopped: () => boolean
) {
  const features = [
    ...(scheme ? [{ name: 'prefers-color-scheme', value: scheme }] : []),
    ...(reduceMotion ? [{ name: 'prefers-reduced-motion', value: 'reduce' }] : [])
  ];
  const media = { features };
  async function configure() {
    if (stopped()) return;
    // Zero keeps the window dimensions. A component can be checked at multiple widths.
    await page.send('Emulation.setDeviceMetricsOverride', { width: 0, height: 0, deviceScaleFactor: 1, mobile: false });
    if (!features.length || stopped()) return;
    await page.send('Emulation.setEmulatedMedia', media);
    if (!stopped()) await page.send('Target.setAutoAttach', FOLLOW);
  }

  function attached(params: Record<string, unknown>) {
    const child = params.sessionId;
    if (typeof child !== 'string') return;
    const type = (params.targetInfo as { type?: unknown } | undefined)?.type;
    // A frame held on startup must also be released if a command never answers.
    // The inspection separately confirms the palette the frame actually read.
    let timer: ReturnType<typeof setTimeout> | undefined;
    let resumed = false;
    const resume = () => {
      if (resumed) return;
      resumed = true;
      clearTimeout(timer);
      if (stopped()) return;
      void page.send('Runtime.runIfWaitingForDebugger', {}, child).catch(() => undefined);
    };
    if (type !== 'iframe') return resume();
    timer = setTimeout(resume, TELL_MS);
    void Promise.allSettled([page.send('Emulation.setEmulatedMedia', media, child), page.send('Target.setAutoAttach', FOLLOW, child)]).then(
      resume
    );
  }
  return { configure, attached };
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
