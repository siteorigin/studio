/** Style a link or control in a disposable Chromium preview. Never move
 * focus, dispatch pointer events, follow a link or submit a form. */
import type { ControlPreview } from './capture-area';
import type { CdpPage } from './review-shot';

interface Child {
  nodeId: number;
  nodeType: number;
  children?: Child[];
}

export async function forceControlStyle(page: CdpPage, backendNodeId: number, state: ControlPreview['state']) {
  // Asking Chromium for a single node also returns the path from the
  // document to it. Keep just that ancestry, not the page's DOM.
  const parents = new Map<number, number>();
  const stop = page.listen((method, params) => {
    if (method !== 'DOM.setChildNodes') return;
    // Native details elements can carry their whole subtree in the
    // parent's event, without a second event for their own children.
    const branches = [params as { parentId: number; nodes: Child[] }];
    while (branches.length) {
      const { parentId, nodes } = branches.pop()!;
      for (const node of nodes) {
        if (node.nodeType !== 1) continue;
        parents.set(node.nodeId, parentId);
        if (node.children?.length) branches.push({ parentId: node.nodeId, nodes: node.children });
      }
    }
  });
  try {
    await page.send('DOM.enable');
    await page.send('CSS.enable');
    const { root } = (await page.send('DOM.getDocument', { depth: 0 })) as { root: { nodeId: number } };
    const { nodeIds } = (await page.send('DOM.pushNodesByBackendIdsToFrontend', { backendNodeIds: [backendNodeId] })) as {
      nodeIds: number[];
    };
    const id = nodeIds[0];
    if (!id) throw new Error('The control is no longer available.');
    // A real pointer also hovers the ancestors. A menu or photo reveal
    // often depends on the surrounding list item's :hover rule. Chromium
    // already propagates focus-within up to the containing elements.
    const path = [id];
    if (state === 'hover') {
      for (;;) {
        const parent = parents.get(path.at(-1)!);
        if (parent === root.nodeId) break;
        if (!parent || path.length >= 96) throw new Error('Could not identify the control’s ancestors for this hover preview.');
        path.push(parent);
      }
    }
    const classes = state === 'hover' ? ['hover'] : ['focus', 'focus-visible', 'focus-within'];
    const set = async (enabled: boolean) => {
      const forcedPseudoClasses = enabled ? classes : [];
      await Promise.all(path.map((nodeId) => page.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses })));
    };
    await set(true);
    return set;
  } finally {
    stop();
  }
}
