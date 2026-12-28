/** Visit native Tab stops on the one-use review page. A fresh accessibility
 * tree distinguishes controls inside shadow roots, even the separate fields
 * of a date input. document.activeElement alone would give the same host.
 */
import type { AXNode } from './review-outline';
import type { CdpPage } from './review-shot';

const MAX_STOPS = 200;
const tab = { key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 };

export async function tabOrder(page: CdpPage, signal?: AbortSignal) {
  const stops: AXNode[] = [];
  const seen = new Set<number>();

  // Never send keys to a child document. Its scripts may run in a
  // different renderer. Inspect native properties outside the site world.
  const { frameTree } = (await page.send('Page.getFrameTree')) as { frameTree: { frame: { id: string }; childFrames?: unknown[] } };
  const { executionContextId: contextId } = (await page.send('Page.createIsolatedWorld', { frameId: frameTree.frame.id })) as {
    executionContextId: number;
  };
  async function check(expression: string) {
    const { result } = (await page.send('Runtime.evaluate', { contextId, expression, returnByValue: true })) as {
      result?: { value?: unknown };
    };
    return result?.value === true;
  }

  function hasFocus(node: AXNode) {
    return (
      !node.ignored && node.role?.value !== 'RootWebArea' && node.properties?.some((p) => p.name === 'focused' && p.value.value === true)
    );
  }

  async function focused() {
    const { result } = (await page.send('Runtime.evaluate', {
      contextId,
      expression: 'document.querySelector(":focus")',
      objectGroup: 'tab'
    })) as {
      result?: { subtype?: string; objectId?: string };
    };
    if (result?.subtype === 'null') return;
    const { objectId } = result ?? {};
    if (objectId) {
      // In the usual case only the current control needs to cross CDP.
      const partial = (await page.send('Accessibility.getPartialAXTree', { objectId, fetchRelatives: false })) as { nodes: AXNode[] };
      let active = partial.nodes.filter(hasFocus);
      if (!active.length) {
        // :focus may be the host of a closed or native shadow root.
        const full = (await page.send('Accessibility.getFullAXTree')) as { nodes: AXNode[] };
        active = full.nodes.filter(hasFocus);
      }
      const [node] = active;
      if (active.length === 1 && node.backendDOMNodeId && node.role?.value) return { node, id: node.backendDOMNodeId };
    }
    throw new Error('Chromium could not identify the current Tab stop. Check keyboard navigation in a browser.');
  }

  // Only the hidden WebContents receives these two key events. Suspend
  // the site's scripts first so no key, focus or blur handler runs.
  await page.send('Emulation.setScriptExecutionDisabled', { value: true });
  try {
    if (frameTree.childFrames?.length || !(await check('window.length === 0 && !document.querySelector("iframe, frame, object, embed")')))
      throw new Error('This page has embedded content. Check its keyboard navigation in a browser.');
    await page.send('Emulation.setFocusEmulationEnabled', { enabled: true });
    if (await focused()) throw new Error('A control already has focus. Check its initial keyboard order in a browser.');
    for (;;) {
      signal?.throwIfAborted();
      for (const type of ['rawKeyDown', 'keyUp']) await page.send('Input.dispatchKeyEvent', { type, ...tab });
      const current = await focused();
      // In a browser Tab can leave the content area. In a hidden editor
      // window Chromium cycles directly back to the first stop.
      if (!current || current.id === stops[0]?.backendDOMNodeId) return stops;
      if (seen.has(current.id)) throw new Error('Tab returned to a control before completing the page. Check the focus loop in a browser.');
      if (stops.length >= MAX_STOPS)
        throw new Error('More than ' + MAX_STOPS + ' Tab stops. Inspect the reading order or check keyboard navigation in a browser.');
      seen.add(current.id);
      stops.push(current.node);
    }
  } finally {
    await page.send('Runtime.releaseObjectGroup', { objectGroup: 'tab' });
    await page.send('Emulation.setFocusEmulationEnabled', { enabled: false });
    await page.send('Emulation.setScriptExecutionDisabled', { value: false });
  }
}
