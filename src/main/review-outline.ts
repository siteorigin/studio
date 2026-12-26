/** Chromium's reading order and accessible names on the page used for visual review. No form values or child documents. */
import { z } from 'zod';
import { box, captureArea, descriptor } from './capture-area';
import type { CdpPage } from './review-shot';

const groups = {
  headings: ['heading'],
  links: ['link'],
  controls: [
    'button',
    'DisclosureTriangle',
    'checkbox',
    'radio',
    'switch',
    'tab',
    'textbox',
    'searchbox',
    'combobox',
    'listbox',
    'slider',
    'spinbutton',
    'menuitem',
    'menuitemcheckbox',
    'menuitemradio',
    'togglebutton'
  ],
  landmarks: ['banner', 'navigation', 'main', 'complementary', 'contentinfo', 'search', 'form', 'region'],
  images: ['image']
};
export type OutlineGroup = keyof typeof groups;
export interface OutlineRequest {
  group?: OutlineGroup;
  offset: number;
  limit: number;
}
const byRole = new Map((Object.keys(groups) as OutlineGroup[]).flatMap((group) => groups[group].map((role) => [role, group] as const)));

interface AXNode {
  nodeId: string;
  childIds?: string[];
  ignored: boolean;
  backendDOMNodeId?: number;
  role?: { value: string };
  name?: { value: string };
  properties?: Array<{ name: string; value: { value?: unknown } }>;
}

const address = z.object({ desc: descriptor.extend({ inside: z.boolean().optional() }).nullish(), box: box.nullish() });

/** The AX tree gives us exact nodes, so two links with the same name never have to be matched by text. */
async function locate(page: CdpPage, backendNodeId: number | undefined, width: number, height: number) {
  if (!backendNodeId) return {};
  try {
    const { object } = (await page.send('DOM.resolveNode', { backendNodeId })) as { object: { objectId: string } };
    const { result } = (await page.send('Runtime.callFunctionOn', {
      objectId: object.objectId,
      functionDeclaration: 'function () { return window.__siteoriginPreview?.address?.(this) }',
      returnByValue: true
    })) as { result: { value: unknown } };
    const parsed = address.safeParse(result.value);
    if (parsed.success) {
      const { desc, box } = parsed.data;
      const crop = box && captureArea({ area: box }, width, height, undefined);
      return { ...(desc ? { desc } : {}), ...(crop && typeof crop !== 'string' ? { area: crop.bounds } : {}) };
    }
  } catch {
    // A node can go away after the tree was read. Its name is still evidence, its address is unknown.
  }
  return {};
}

/** Only the site's own routes and external origins. Leave query strings, credentials and contact details out. */
function destination(raw: unknown, pageUrl: string) {
  if (typeof raw !== 'string') return;
  try {
    const url = new URL(raw, pageUrl);
    if (url.protocol === 'mailto:') return 'email';
    if (url.protocol === 'tel:') return 'telephone';
    if (!['http:', 'https:'].includes(url.protocol)) return;
    const page = new URL(pageUrl);
    if (url.origin !== page.origin) return url.origin;
    return url.pathname === page.pathname ? 'this page' : url.pathname.slice(0, 300);
  } catch {
    return;
  }
}

export async function readOutline(page: CdpPage, url: string, width: number, height: number, request: OutlineRequest) {
  const { nodes } = (await page.send('Accessibility.getFullAXTree')) as { nodes: AXNode[] };
  const root = nodes.find((n) => n.role?.value === 'RootWebArea');
  if (!root) throw new Error('Chromium could not read the accessibility tree.');
  const index = new Map(nodes.map((n) => [n.nodeId, n]));
  const pending = [root.nodeId];
  const counts = { headings: 0, links: 0, controls: 0, landmarks: 0, images: 0 };
  const picked: AXNode[] = [];
  let total = 0;
  // DevTools sends the tree breadth first. Follow its children in reading order, even through presentational wrappers.
  while (pending.length) {
    const node = index.get(pending.pop()!);
    if (!node) continue;
    index.delete(node.nodeId);
    const role = node.role?.value;
    if (node !== root && (role === 'RootWebArea' || role === 'Iframe' || role === 'IframePresentational')) continue;
    const children = node.childIds ?? [];
    for (let i = children.length - 1; i >= 0; i--) pending.push(children[i]);
    const group = role && byRole.get(role);
    if (!group || node.ignored) continue;
    counts[group]++;
    if (request.group && request.group !== group) continue;
    if (total++ >= request.offset && picked.length < request.limit) picked.push(node);
  }
  const items = await Promise.all(
    picked.map(async (node) => {
      const property = (name: string) => node.properties?.find((p) => p.name === name)?.value.value;
      const role = node.role!.value;
      const name = node.name?.value ?? '';
      const level = property('level');
      const expanded = property('expanded');
      const to = role === 'link' ? destination(property('url'), url) : undefined;
      return {
        role,
        name: name.length > 180 ? name.slice(0, 179) + '…' : name,
        ...(role === 'heading' && typeof level === 'number' ? { level } : {}),
        ...(typeof expanded === 'boolean' ? { expanded } : {}),
        ...(property('disabled') === true ? { disabled: true } : {}),
        ...(property('required') === true ? { required: true } : {}),
        ...(to ? { destination: to } : {}),
        ...(await locate(page, node.backendDOMNodeId, width, height))
      };
    })
  );
  const next = request.offset + items.length;
  return { counts, total, items, ...(next < total ? { nextOffset: next } : {}) };
}

export type PageOutline = Awaited<ReturnType<typeof readOutline>>;
