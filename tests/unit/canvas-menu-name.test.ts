/**
 * The canvas's element menu starts with the element's name, except from the bar above the page (#7046): that names its
 * one element already. With layers selected together it keeps the name, since the menu acts on that one alone.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ElementRef } from '@shared/types';
import type { ProjectSnapshot } from '@shared/api';
import { createStarterState } from '@catalogue/starters';

vi.stubGlobal('window', {
  builder: { project: { saveLocalState: async () => undefined }, platform: 'darwin' },
  addEventListener: () => undefined
});
vi.stubGlobal('requestAnimationFrame', (run: () => void) => run());

const load = (path: string) => import(/* @vite-ignore */ path);
type Item = { label?: string; heading?: string; separator?: boolean };
type OpenMenu = (ctx: unknown, x: number, y: number, ref: ElementRef, trigger?: unknown) => void;
let openCanvasContextMenu: OpenMenu;
let store: { setState: (p: Record<string, unknown>) => void };

const state = createStarterState('business', 'Acme', false);
const owner = { kind: 'page' as const, id: state.site.homePageId };
const [first, second] = state.pages[owner.id].rootIds;
const elsewhere = Object.values(state.pages).find((p) => p.id !== owner.id && p.rootIds.length > 1)!;
const ref: ElementRef = { owner, instancePath: [], nodeId: first };

beforeEach(async () => {
  vi.resetModules();
  ({ openCanvasContextMenu } = await load('../../src/renderer/src/panels/canvas/context-menu'));
  store = await load('../../src/renderer/src/store');
});

/** The menu's items and accessible name, opened from the bar's More actions or by a right-click on the page. */
function opened(from: 'bar' | 'page', layerSet: unknown = null, selection = ref): { items: Item[]; label: string } {
  store.setState({
    screen: 'editor',
    mode: 'edit',
    pageId: owner.id,
    snapshot: { state, revision: 1, workspaceKey: 'w1', readOnly: null } as unknown as ProjectSnapshot,
    selection,
    layerSet
  });
  const menu = {
    openAt: vi.fn((_trigger: unknown, _items: Item[], _label: string) => undefined),
    open: vi.fn((_x: number, _y: number, _items: Item[], _label: string) => undefined)
  };
  const ctx = {
    state,
    mode: 'edit',
    devMode: false,
    definitionMode: null,
    menu,
    wrapRef: { current: null },
    canvasRef: { current: null },
    startTextEditFromChrome: () => undefined,
    canEditTextFromChrome: () => false,
    announcedMove: async () => undefined,
    moveAxis: 'vertical'
  };
  openCanvasContextMenu(ctx, 10, 10, ref, from === 'bar' ? {} : undefined);
  if (from === 'bar') {
    const [, items, label] = menu.openAt.mock.calls[0];
    return { items, label };
  }
  const [, , items, label] = menu.open.mock.calls[0];
  return { items, label };
}

describe('the name at the top of the canvas’s element menu (#7046)', () => {
  it('is left out from the bar, which shows it: the menu starts at its first command', () => {
    const page = opened('page');
    const bar = opened('bar');
    expect(page.items[0].heading).toBeTruthy();
    expect(bar.items[0].label).toBeTruthy();
    // The same commands in the same order, and the same accessible name.
    const shape = (items: Item[]) => items.map((i) => i.label ?? i.heading ?? '—');
    expect(shape(bar.items)).toEqual(shape(page.items.slice(1)));
    expect(bar.label).toBe(page.label);
    expect(bar.label).toBe(`${page.items[0].heading} actions`);
  });

  it.each([
    ['', { owner, ids: [first, second], anchor: first }],
    [', one of them gone since', { owner, ids: [first, second, 'n_gone'], anchor: first }]
  ])('stays from the bar with several layers selected together%s', (_why, several) => {
    expect(opened('bar', several).items[0].heading).toBe(opened('page').items[0].heading);
  });

  it.each([
    [
      'are on another page',
      { owner: { kind: 'page', id: elsewhere.id }, ids: elsewhere.rootIds.slice(0, 2), anchor: elsewhere.rootIds[0] }
    ],
    ['are down to this one', { owner, ids: [first, 'n_gone'], anchor: first }]
  ])('is left out from the bar when the layers selected together %s', (_why, stale) => {
    expect(opened('bar', stale).items[0].heading).toBeUndefined();
  });

  it('stays when the selection moved on while the menu waited to open: the bar names another element by then', () => {
    expect(opened('bar', null, { ...ref, nodeId: second }).items[0].heading).toBe(opened('page').items[0].heading);
  });
});
