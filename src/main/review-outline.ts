/** Chromium's reading order and accessible names on the page used for visual review. No form values or child documents. */
import { z } from 'zod';
import { isFocusValue } from '@shared/focus';
import { box, captureArea, descriptor, type ControlPreview, type DisclosurePreview, type ItemDisclosure } from './capture-area';
import { forceControlStyle } from './review-control';
import { tabOrder } from './review-tab';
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
  order?: 'reading' | 'tab';
  compareReading?: boolean;
  /** Resolve only the specified native link in the Tab order. */
  journeyLink?: { name: string; occurrence?: number };
  /** For internal comparisons only. Keep full names until after matching and skip geometry. */
  orderOnly?: boolean;
  openDisclosure?: DisclosurePreview;
  control?: ControlPreview;
  offset: number;
  limit: number;
}
const byRole = new Map((Object.keys(groups) as OutlineGroup[]).flatMap((group) => groups[group].map((role) => [role, group] as const)));

export interface AXNode {
  nodeId: string;
  childIds?: string[];
  ignored: boolean;
  backendDOMNodeId?: number;
  role?: { value: string };
  name?: { value: string };
  properties?: Array<{ name: string; value: { value?: unknown } }>;
}

const percent = z.number().min(0).max(100);
const picture = z.object({
  sourcePixels: z.object({ width: z.number().int().positive(), height: z.number().int().positive() }).nullable(),
  naturalWidth: z.number().int().positive(),
  naturalHeight: z.number().int().positive(),
  pixelRatio: z.number().positive(),
  fit: z.enum(['fill', 'contain', 'cover', 'none', 'scale-down']),
  position: z.string().max(32).refine(isFocusValue).optional(),
  sourceCropPercent: z.object({ x: percent, y: percent, width: percent, height: percent }).optional()
});
const address = z.object({
  desc: descriptor.extend({ inside: z.boolean().optional() }).nullish(),
  box: box.nullish(),
  picture: picture.optional().catch(undefined)
});

const nodeActions = {
  hover: 'function () { return this.isConnected && this.matches(":hover"); }',
  'focus-visible': 'function () { return this.isConnected && this.matches(":focus:focus-visible"); }',
  address: 'function () { return window.__siteoriginPreview?.address?.(this) }',
  picture: 'function () { return window.__siteoriginPreview?.address?.(this, true) }',
  disclosureBox: `function () {
    const details = this.parentElement;
    if (!(details instanceof HTMLDetailsElement) || !details.open) return;
    const { x, y, width, height } = details.getBoundingClientRect();
    return { x: x + scrollX, y: y + scrollY, width, height };
  }`,
  open: `function () {
    const details = this.parentElement;
    if (this.localName !== 'summary' || !(details instanceof HTMLDetailsElement)) return false;
    details.open = true;
    return details.open;
  }`
};

async function onNode(page: CdpPage, backendNodeId: number, action: keyof typeof nodeActions) {
  const { object } = (await page.send('DOM.resolveNode', { backendNodeId })) as { object: { objectId: string } };
  const { result } = (await page.send('Runtime.callFunctionOn', {
    objectId: object.objectId,
    functionDeclaration: nodeActions[action],
    returnByValue: true
  })) as { result: { value: unknown } };
  return result.value;
}

/** The AX tree gives us exact nodes, so two links with the same name never have to be matched by text. */
async function locate(page: CdpPage, backendNodeId: number | undefined, width: number, height: number, images: boolean) {
  if (!backendNodeId) return {};
  try {
    const parsed = address.safeParse(await onNode(page, backendNodeId, images ? 'picture' : 'address'));
    if (parsed.success) {
      const { desc, box, picture } = parsed.data;
      const crop = box && captureArea({ area: box }, width, height, undefined);
      return {
        ...(desc ? { desc } : {}),
        ...(crop && typeof crop !== 'string' ? { area: crop.bounds } : {}),
        ...(images && picture ? { picture } : {})
      };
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

// Check just the requested link, by the same DOM identity that received
// Tab. An ARIA role or a destination string alone does not make a native
// anchor. Do not follow the URL or expose its parameters or credentials.
async function journeyRoute(page: CdpPage, node: AXNode, url: string) {
  const { backendDOMNodeId: backendNodeId } = node;
  if (!backendNodeId) return;
  const actual = node.properties?.find((p) => p.name === 'url')?.value.value;
  if (typeof actual !== 'string') return;
  try {
    const { node: element } = (await page.send('DOM.describeNode', { backendNodeId })) as {
      node: { localName: string; attributes?: string[] };
    };
    if (element.localName !== 'a') return;
    const attrs = new Map<string, string>();
    const pairs = element.attributes ?? [];
    for (let i = 0; i < pairs.length; i += 2) attrs.set(pairs[i], pairs[i + 1]);
    const href = attrs.get('href');
    if (
      !href?.startsWith('/') ||
      href.startsWith('//') ||
      /[?#\\]/.test(href) ||
      attrs.has('download') ||
      attrs.has('ping') ||
      (attrs.get('target') && attrs.get('target')?.toLowerCase() !== '_self')
    )
      return;
    const link = new URL(href, url);
    if (link.origin !== new URL(url).origin || link.href !== new URL(actual, url).href) return;
    const route = decodeURI(link.pathname);
    if (route.length <= 512) return route;
  } catch {
    // A disappearing anchor or malformed address cannot verify a step.
  }
}

async function readingOrder(page: CdpPage) {
  const { nodes } = (await page.send('Accessibility.getFullAXTree')) as { nodes: AXNode[] };
  const root = nodes.find((n) => n.role?.value === 'RootWebArea');
  if (!root) throw new Error('Chromium could not read the accessibility tree.');
  const index = new Map(nodes.map((n) => [n.nodeId, n]));
  const pending = [root.nodeId];
  const result: AXNode[] = [];
  // DevTools sends the tree breadth first. Follow its children in reading order, even through presentational wrappers.
  while (pending.length) {
    const node = index.get(pending.pop()!);
    if (!node) continue;
    index.delete(node.nodeId);
    const role = node.role?.value;
    if (node !== root && (role === 'RootWebArea' || role === 'Iframe' || role === 'IframePresentational')) continue;
    const children = node.childIds ?? [];
    for (let i = children.length - 1; i >= 0; i--) pending.push(children[i]);
    if (role && byRole.has(role) && !node.ignored) result.push(node);
  }
  return result;
}

const disclosure = 'DisclosureTriangle';

/** Match the name the agent can actually copy. Long names can share the
 * same prefix, so count duplicates after clipping to the reply budget. */
export function shortOutlineName(name: string) {
  if (name.length <= 180) return name;
  // Avoid splitting a UTF-16 pair at the ellipsis.
  return name.slice(0, name.codePointAt(178)! > 0xffff ? 178 : 179) + '…';
}

function outlineName(node: AXNode) {
  return shortOutlineName(node.name?.value?.trim() ?? '');
}

export function isOutlineControl(role: string) {
  return role === 'disclosure' || byRole.get(role) === 'controls';
}

function controlName(node: AXNode) {
  const group = byRole.get(node.role!.value);
  return group === 'links' || group === 'controls' ? outlineName(node) : undefined;
}

function controlNode(nodes: AXNode[], { name, occurrence }: Pick<ControlPreview, 'name' | 'occurrence'>) {
  const matches = nodes.filter((node) => controlName(node) === name);
  if (!matches.length) throw new Error('No link or control has that name at this width. Check inspect_outline.');
  if (!occurrence && matches.length !== 1)
    throw new Error('Several links or controls have this name. Give the occurrence from inspect_outline at this width.');
  const found = matches[(occurrence ?? 1) - 1];
  if (!found?.backendDOMNodeId) throw new Error('No such control occurrence. Check inspect_outline at this width.');
  return found;
}

/** Apply CSS pseudo-classes to the exact accessible object. Check it
 * again after layout and capture in case the page replaced it. */
export async function styleControl(page: CdpPage, control: ControlPreview) {
  const node = controlNode(await readingOrder(page), control);
  if (control.state === 'focus-visible' && !node.properties?.some((p) => p.name === 'focusable' && p.value.value === true))
    throw new Error('This control cannot receive focus at this width.');
  const id = node.backendDOMNodeId!;
  const set = await forceControlStyle(page, id, control.state);
  // A hover can itself change the label or reveal a second link. Bind
  // once, then measure and verify the original DOM node by identity.
  return {
    set,
    measure: (width: number, height: number) => controlArea(page, node, width, height),
    async verify(enabled = true) {
      const current = (await readingOrder(page)).find((n) => n.backendDOMNodeId === id);
      if (current?.role?.value !== node.role!.value || (await onNode(page, id, control.state)) !== enabled)
        throw new Error('The control changed during the preview. Check inspect_outline and try again.');
    }
  };
}

async function controlArea(page: CdpPage, node: AXNode, width: number, height: number) {
  const { model } = (await page.send('DOM.getBoxModel', { backendNodeId: node.backendDOMNodeId })) as { model: { border: number[] } };
  const xs = model.border.filter((_, i) => i % 2 === 0);
  const ys = model.border.filter((_, i) => i % 2 !== 0);
  const x = Math.min(...xs),
    y = Math.min(...ys);
  const area = box.safeParse({ x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y });
  const crop = area.success && captureArea({ area: area.data }, width, height, undefined);
  if (!crop || typeof crop === 'string') throw new Error('The styled control has no visible box at this width.');
  return { role: node.role!.value === disclosure ? 'disclosure' : node.role!.value, area: crop.bounds };
}

function namedDisclosure(nodes: AXNode[], target: DisclosurePreview) {
  if (typeof target !== 'string') {
    // inspect_outline counts all controls and links with the name,
    // including those omitted from the current group or Tab order.
    const match = controlNode(nodes, target);
    if (match.role?.value !== disclosure) throw new Error('This occurrence is not a native disclosure. Check inspect_outline at rest.');
    return match;
  }
  const matches = nodes.filter((node) => node.role?.value === disclosure && outlineName(node) === target);
  if (matches.length > 1)
    throw new Error('Several disclosures have that name. Give the name and occurrence from inspect_outline at this width.');
  if (!matches.length) throw new Error('No native disclosure has that name at this width. Check inspect_outline with group controls.');
  return matches[0];
}

/** The question's nearest marked part must belong to this exact placement and row. */
async function inItem(page: CdpPage, id: number, item: ItemDisclosure['item']) {
  const result = address.safeParse(await onNode(page, id, 'address'));
  const desc = result.success && result.data.desc;
  return (
    desc &&
    desc.ctx === item.ctx &&
    desc.node === item.node &&
    desc.items === item.items &&
    desc.partItem === item.partItem &&
    (!item.part || desc.part === item.part)
  );
}

async function disclosureInItem(page: CdpPage, nodes: AXNode[], { item }: ItemDisclosure) {
  const summaries = nodes.filter((node) => node.role?.value === disclosure);
  if (summaries.length > 200) throw new Error('Too many disclosures to check by item. Use the name and occurrence from inspect_outline.');
  const matches = await Promise.all(
    summaries.map(async (n) => (n.backendDOMNodeId && (await inItem(page, n.backendDOMNodeId, item)) ? n : undefined))
  );
  const found = matches.filter((n) => n !== undefined);
  if (found.length !== 1) throw new Error('Expected one native disclosure on the item at this width. Check inspect_outline.');
  return found[0];
}

/** Only set the open property of a native details element. A matching link, button or form is never activated. */
export async function openDisclosure(page: CdpPage, target: DisclosurePreview | ItemDisclosure) {
  const nodes = await readingOrder(page);
  const byItem = typeof target === 'object' && 'item' in target;
  const { backendDOMNodeId } = byItem ? await disclosureInItem(page, nodes, target) : namedDisclosure(nodes, target);
  if (!backendDOMNodeId) throw new Error('The disclosure is no longer available.');
  if ((await onNode(page, backendDOMNodeId, 'open')) !== true) throw new Error('This is not a native disclosure.');
  // Opening it can reveal another summary with the same name, or even
  // rename this one. Verify the original DOM node after the page settles.
  return {
    async measure(width: number, height: number) {
      const area = box.safeParse(await onNode(page, backendDOMNodeId, 'disclosureBox'));
      if (!area.success) return;
      const crop = captureArea({ area: area.data }, width, height, undefined);
      if (typeof crop !== 'string') return crop.bounds;
    },
    async verify() {
      const node = (await readingOrder(page)).find((n) => n.backendDOMNodeId === backendDOMNodeId);
      if (node?.role?.value !== disclosure) throw new Error('The disclosure changed while the preview was loading.');
      if (byItem && !(await inItem(page, backendDOMNodeId, target.item))) throw new Error('The disclosure changed item during capture.');
      if (!node.properties?.some((p) => p.name === 'expanded' && p.value.value === true))
        throw new Error('The disclosure closed while the preview was loading.');
    }
  };
}

export async function readOutline(
  page: CdpPage,
  url: string,
  width: number,
  height: number,
  request: OutlineRequest,
  signal?: AbortSignal
) {
  const reading = await readingOrder(page);
  // Name occurrences belong to the page at rest, including controls
  // skipped by the keyboard. A screenshot starts with that same page.
  const seen = new Map<string, number>();
  const controls = new Map<number, { name: string; occurrence: number }>();
  for (const node of reading) {
    const name = controlName(node);
    if (!name) continue;
    const occurrence = (seen.get(name) ?? 0) + 1;
    seen.set(name, occurrence);
    if (node.backendDOMNodeId) controls.set(node.backendDOMNodeId, { name, occurrence });
  }

  function addressAtRest(node: AXNode): { occurrence?: number; controlAtRest?: { name: string; occurrence?: number } | null } {
    const name = controlName(node);
    const initial = node.backendDOMNodeId ? controls.get(node.backendDOMNodeId) : undefined;
    if (!initial) return request.order === 'tab' && name ? { controlAtRest: null } : {};
    const occurrence = (seen.get(initial.name) ?? 0) > 1 ? { occurrence: initial.occurrence } : {};
    if (initial.name !== name) return { controlAtRest: { name: initial.name, ...occurrence } };
    return occurrence;
  }

  async function select(nodes: AXNode[]) {
    const counts = { headings: 0, links: 0, controls: 0, landmarks: 0, images: 0 };
    let other = 0;
    const picked: AXNode[] = [];
    let total = 0;
    for (const node of nodes) {
      const group = byRole.get(node.role!.value);
      if (group) counts[group]++;
      else other++;
      if (request.group && request.group !== group) continue;
      if (total++ >= request.offset && picked.length < request.limit) picked.push(node);
    }
    const items = await Promise.all(
      picked.map(async (node) => {
        const property = (name: string) => node.properties?.find((p) => p.name === name)?.value.value;
        const role = node.role!.value;
        const level = property('level');
        const expanded = property('expanded');
        const to = role === 'link' ? destination(property('url'), url) : undefined;
        const wanted = request.journeyLink;
        const original = wanted && node.backendDOMNodeId ? controls.get(node.backendDOMNodeId) : undefined;
        const route =
          wanted &&
          nodes !== reading &&
          role === 'link' &&
          property('disabled') !== true &&
          original?.name === wanted.name &&
          controlName(node) === wanted.name &&
          (wanted.occurrence ? original.occurrence === wanted.occurrence : seen.get(wanted.name) === 1)
            ? await journeyRoute(page, node, url)
            : undefined;
        return {
          role: role === disclosure ? 'disclosure' : role,
          name: request.orderOnly ? (node.name?.value?.trim() ?? '') : outlineName(node),
          ...addressAtRest(node),
          ...(role === 'heading' && typeof level === 'number' ? { level } : {}),
          ...(typeof expanded === 'boolean' ? { expanded } : {}),
          ...(property('disabled') === true ? { disabled: true } : {}),
          ...(property('required') === true ? { required: true } : {}),
          ...(to ? { destination: to } : {}),
          ...(route ? { journeyRoute: route } : {}),
          ...(request.orderOnly ? {} : await locate(page, node.backendDOMNodeId, width, height, request.group === 'images'))
        };
      })
    );
    const next = request.offset + items.length;
    return { counts: other ? { ...counts, other } : counts, total, items, ...(next < total ? { nextOffset: next } : {}) };
  }

  // A live region might change on a second load. Use the very tree we
  // consulted before pressing Tab to compare the two orders.
  const before = request.compareReading ? await select(reading) : undefined;
  const result = await select(request.order === 'tab' ? await tabOrder(page, signal) : reading);
  return { ...result, ...(before ? { reading: before } : {}) };
}

export type PageOutline = Awaited<ReturnType<typeof readOutline>>;
