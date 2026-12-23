import { createElement, useMemo, useState, useId, useRef, useEffect, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown } from 'lucide-react';
import {
  iconFamily,
  isIconName,
  PHOSPHOR_PREFIX,
  PHOSPHOR_WEIGHTS,
  phosphorIcon,
  phosphorValue,
  type IconFamily
} from '@shared/icon-names';
import { ICON_GROUPS, iconTitle, searchIcons } from '@shared/icon-search';
import { shownDrawing } from '@shared/icons';
import { iconColumns, iconGrid, iconRowKey, iconStep, type IconRow } from '../../lib/icon-grid';
import { rememberedIconWeight, rememberIconWeight } from '../../lib/icon-weight';
import { searchSvgIcons, svgIconOptions, type SvgIconOption } from '../../lib/svg-icons';
import { resolveAssetIcon } from '@shared/asset-icons';
import { useStore } from '../../store';
import { isImeComposing } from '../../lib/ime';
import { openMenus, Segmented } from '../../components/ui';
import { WindowedRows, type WindowedRowsApi } from '../../components/WindowedRows';
import { Tooltip } from '../../components/Tooltip';
import { AssetImage } from '../../components/AssetImage';

/**
 * One of the site's icons, drawn from the same data the generated site uses; a library SVG (#2112) as its own file,
 * fitted in the same square.
 */
export function IconGlyph({ name, size = 18 }: { name: string; size?: number }) {
  const svg = useStore((s) => (s.snapshot ? resolveAssetIcon(s.snapshot.state.assets.assets, name) : undefined));
  const devUrl = useStore((s) => (s.runtime.state === 'ready' ? s.runtime.url : null));
  // Its file comes from the preview, so until the preview is ready it holds its place empty.
  if (svg)
    return devUrl ? (
      <AssetImage
        asset={svg}
        devUrl={devUrl}
        original
        alt=""
        aria-hidden="true"
        width={size}
        height={size}
        style={{ width: size, height: size, objectFit: 'contain' }}
      />
    ) : (
      <span aria-hidden="true" style={{ display: 'inline-block', width: size, height: size }} />
    );
  const nodes = shownDrawing(name);
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {nodes.map(([tag, attrs], i) => createElement(tag, { key: i, ...attrs }))}
    </svg>
  );
}

type FamilyFilter = 'all' | IconFamily;
const FILTERS: Array<{ value: FamilyFilter; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'lucide', label: 'Lucide' },
  { value: 'phosphor', label: 'Phosphor' },
  { value: 'brands', label: 'Brands' }
];
const sentence = (s: string) => s[0].toUpperCase() + s.slice(1);

/** The project's SVGs the icon picker offers (#2112), by name. */
function useSvgIcons(): SvgIconOption[] {
  const assets = useStore((s) => s.snapshot?.state.assets.assets);
  const missing = useStore((s) => s.snapshot?.missingAssets);
  return useMemo(() => (assets ? svgIconOptions(assets, missing) : []), [assets, missing]);
}

/**
 * The icon control: a field showing the current icon, which opens a popover over the Inspector (so the fields under it
 * stay where they are) with a search box and every icon drawn as it will look, grouped by what it is for. Search
 * matches names and what icons mean ("email" finds Mail), over every family or the one chosen. A Phosphor icon is listed
 * once, drawn and chosen in the weight set beside the search. The icons are one tab stop: arrow keys move, Enter or a
 * click chooses, Escape closes; a press or focus anywhere else puts it away.
 */
export function IconPicker({
  value,
  onChange,
  label = 'Icon',
  id,
  describedBy
}: {
  value: string;
  onChange: (v: string) => void;
  label?: string;
  id?: string;
  describedBy?: string;
}) {
  const [open, setOpen] = useState(false);
  const svgs = useSvgIcons();
  const svgName = svgs.find((o) => o.value === value)?.name;
  const popId = useId();
  const btn = useRef<HTMLButtonElement>(null);
  const close = (focus: boolean) => {
    setOpen(false);
    if (focus) requestAnimationFrame(() => btn.current?.focus());
  };
  return (
    <div className="insp-icon-picker">
      <button
        ref={btn}
        type="button"
        className="input insp-icon-btn"
        id={id}
        aria-describedby={[describedBy, id ? `${popId}-cur` : undefined].filter(Boolean).join(' ') || undefined}
        aria-label={id ? undefined : `${label}: ${svgName ?? iconTitle(value)}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? popId : undefined}
        onClick={() => (open ? close(false) : setOpen(true))}
      >
        <span className="insp-icon-swatch" aria-hidden="true">
          <IconGlyph name={value} size={16} />
        </span>
        <span className="grow ellipsis" id={`${popId}-cur`}>
          {svgName ?? (isIconName(value) ? iconTitle(value) : 'Choose an icon')}
        </span>
        <ChevronDown aria-hidden="true" className="faint" />
      </button>
      {open && (
        <IconPopover
          id={popId}
          svgs={svgs}
          value={value}
          label={label}
          trigger={btn}
          onClose={close}
          onPick={(k) => {
            if (k !== value) onChange(k);
            close(true);
          }}
        />
      )}
    </div>
  );
}

/** The most results a search names each beside its glyph. */
const FEW = 6;
const rowHeight = (r: IconRow) => r.height;

function IconPopover({
  id,
  svgs,
  value,
  label,
  trigger,
  onPick,
  onClose
}: {
  id: string;
  svgs: readonly SvgIconOption[];
  value: string;
  label: string;
  trigger: React.RefObject<HTMLButtonElement | null>;
  onPick: (k: string) => void;
  onClose: (focus: boolean) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState('');
  const [family, setFamily] = useState<FamilyFilter>('all');
  // Phosphor's icons are shown in the current icon's weight, or the one last used.
  const [weight, setWeight] = useState(() => phosphorIcon(value)?.weight ?? rememberedIconWeight());
  const rowsApi = useRef<WindowedRowsApi>(null);
  // The room a line of icons has, once the popover is laid out at its width.
  const [inner, setInner] = useState(0);
  // Every icon below is by its place in the list, where a Phosphor icon is itself in any weight ("ph:house").
  // The icons' one tab stop: the tile last moved to while it is still shown.
  const [rover, setRover] = useState<string | null>(null);
  // Pointed at and focused are kept apart, so the footer never names one while Enter would take the other.
  const [hovered, setHovered] = useState<string | null>(null);
  const [focused, setFocused] = useState<string | null>(null);
  const [inSearch, setInSearch] = useState(true);
  // Once something has been searched, clearing it announces the whole set again.
  const [searched, setSearched] = useState(false);
  // More of the list past an edge: the fixed part beside that edge takes a hairline and a soft lift, as in the Share
  // popover, so groups under the fold are not taken as missing and no icon is dimmed.
  const [edges, setEdges] = useState({ above: false, below: false });
  const [pos, setPos] = useState<{ left: number; top: number; width: number; maxHeight?: number } | null>(null);
  // The popover's full height, measured while nothing caps it, and where the pointer last was.
  const natural = useRef(0);
  const pointer = useRef('');
  const query = q.trim();
  const searching = !!query;
  // The project's own SVGs (#2112) come first, found by their names; then the bundled icons.
  const groups = useMemo(() => {
    const own = family === 'all' ? searchSvgIcons(svgs, query).map((o) => o.value) : [];
    if (query) return [{ name: '', icons: [...own, ...searchIcons(query, family === 'all' ? undefined : family)] }];
    return [
      ...(own.length ? [{ name: 'Your SVGs', icons: own }] : []),
      ...ICON_GROUPS.filter((g) => family === 'all' || g.family === family)
    ];
  }, [svgs, query, family]);
  const total = groups.reduce((n, g) => n + g.icons.length, 0);
  const first = groups[0]?.icons[0];
  // A search down to a few icons names each one beside its glyph, so none has to be pointed at to be told apart.
  const few = searching && total <= FEW;
  const grid = useMemo(() => (inner ? iconGrid(groups, iconColumns(inner, few)) : []), [groups, inner, few]);
  const svgNames = useMemo(() => new Map(svgs.map((o) => [o.value, o.name])), [svgs]);
  /** The value choosing a listed icon stores: a Phosphor icon's in the weight shown. */
  const valueOf = (k: string) => {
    const icon = phosphorIcon(k);
    return icon ? phosphorValue(icon.name, weight) : k;
  };
  const nameOf = (k: string) => svgNames.get(k) ?? iconTitle(k);
  // The current icon's place, whatever weight it is in.
  const currentIcon = phosphorIcon(value);
  const current = currentIcon ? PHOSPHOR_PREFIX + currentIcon.name : value;
  const isShown = (k: string) => groups.some((g) => g.icons.includes(k));
  const tabStop = rover && isShown(rover) ? rover : query || !isShown(current) ? first : current;
  // While searching, the first result is what Enter in the search box takes, and it is marked as such.
  const next = query && inSearch ? first : undefined;
  const pointed = hovered ?? focused ?? next;
  const named = pointed ? valueOf(pointed) : value;
  // What Enter takes right now: the focused icon, or the first result from the search field.
  const aimed = focused ?? next;
  const target = aimed && valueOf(aimed);

  // The editor's own shortcuts stay out of the way while it is open, as for a menu.
  useEffect(() => {
    openMenus.count++;
    return () => void openMenus.count--;
  }, []);
  // A press anywhere else, or focus going into the preview frame, puts it away; the trigger toggles it itself.
  useEffect(() => {
    const away = (e: PointerEvent) => {
      const t = e.target instanceof Node ? e.target : null;
      if (t && !box.current?.contains(t) && !trigger.current?.contains(t)) onClose(false);
    };
    const intoFrame = () => setTimeout(() => document.activeElement instanceof HTMLIFrameElement && onClose(false));
    document.addEventListener('pointerdown', away, true);
    window.addEventListener('blur', intoFrame);
    return () => {
      document.removeEventListener('pointerdown', away, true);
      window.removeEventListener('blur', intoFrame);
    };
  });
  // Under the trigger, its left edge with the trigger's, or above it when it only fits there. In a window too short for
  // either, it takes the roomier side and its list shrinks to fit, so it never covers its own trigger. It follows the
  // trigger as the Inspector scrolls.
  useLayoutEffect(() => {
    const place = () => {
      const el = box.current;
      const a = trigger.current?.getBoundingClientRect();
      if (!el || !a) return;
      const width = Math.round(Math.min(Math.max(a.width, 272), 440, window.innerWidth - 16));
      if (!el.style.maxHeight) natural.current = el.offsetHeight;
      const h = natural.current;
      const below = window.innerHeight - a.bottom - 14;
      const above = a.top - 14;
      const under = h <= below || (h > above && below >= above);
      const room = under ? below : above;
      const maxHeight = h > room ? Math.max(160, room) : undefined;
      const top = under ? a.bottom + 6 : a.top - 6 - (maxHeight ?? h);
      const left = Math.max(8, Math.min(a.left, window.innerWidth - width - 8));
      setPos((p) =>
        p && p.left === left && p.top === top && p.width === width && p.maxHeight === maxHeight ? p : { left, top, width, maxHeight }
      );
    };
    // Scrolled away, or under the Inspector's sticky head, the trigger is gone from view and the popover goes with it.
    const scrolled = (e: Event) => {
      if (e.target instanceof Node && box.current?.contains(e.target)) return;
      const a = trigger.current?.getBoundingClientRect();
      const at = a && document.elementFromPoint(a.left + a.width / 2, a.top + a.height / 2);
      if (!at || !(trigger.current?.contains(at) || box.current?.contains(at))) onClose(false);
      else place();
    };
    place();
    window.addEventListener('resize', place);
    document.addEventListener('scroll', scrolled, true);
    return () => {
      window.removeEventListener('resize', place);
      document.removeEventListener('scroll', scrolled, true);
    };
  });
  const width = pos?.width;
  useLayoutEffect(() => {
    const l = list.current;
    if (!l || !width) return;
    const { paddingLeft, paddingRight } = getComputedStyle(l);
    setInner(l.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight));
    // Measured again when a search that found nothing gives way to the list.
  }, [width, !total]);
  // Opens with the current icon's row in the middle of the list.
  const opened = useRef(false);
  useLayoutEffect(() => {
    const l = list.current;
    if (!l || !inner || opened.current) return;
    opened.current = true;
    const tile = tileOf(current);
    if (tile) l.scrollTop = tile.offsetTop - (l.clientHeight - tile.offsetHeight) / 2;
  });
  const measure = () => {
    const l = list.current;
    const above = !!l && l.scrollTop > 1;
    const below = !!l && l.scrollTop + l.clientHeight < l.scrollHeight - 2;
    setEdges((e) => (e.above === above && e.below === below ? e : { above, below }));
  };
  // A changed search or family starts at the top, where its first result (what Enter takes) is.
  const lastList = useRef(groups);
  useLayoutEffect(() => {
    if (lastList.current !== groups && list.current) list.current.scrollTop = 0;
    lastList.current = groups;
    measure();
  }, [groups, inner]);

  const tileOf = (k: string) => list.current?.querySelector<HTMLElement>(`[data-icon="${CSS.escape(k)}"]`);
  const go = (k: string | undefined) => {
    const row = iconRowKey(grid, k);
    if (!k || !row) return;
    // Its line may be out of view, so not in the page yet.
    rowsApi.current?.reveal(row);
    const tile = tileOf(k);
    if (!tile) return;
    // A key press is the latest thing the user did: a pointer parked over another tile no longer names it.
    setHovered(null);
    setRover(k);
    tile.focus();
    tile.scrollIntoView({ block: 'nearest' });
  };
  // Lines laid out again (the window resized, the project's SVGs changed) draw the focused icon anew: focus stays on it.
  const wasFocused = useRef<string | null>(null);
  useLayoutEffect(() => {
    const lost = document.activeElement === document.body ? wasFocused.current : null;
    if (!lost) return;
    if (isShown(lost)) go(lost);
    else search.current?.focus();
  }, [grid]);
  useLayoutEffect(() => {
    wasFocused.current = focused;
  }, [focused]);
  const pick = (k: string) => {
    if (iconFamily(k) === 'phosphor') rememberIconWeight(weight);
    onPick(valueOf(k));
  };
  const keys = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const from = e.target as HTMLElement;
    if (from.getAttribute('role') !== 'option') return;
    // Typing while on an icon goes on with the search.
    if (e.key.length === 1 && e.key !== ' ' && !e.metaKey && !e.ctrlKey && !e.altKey) return search.current?.focus();
    if (e.key === 'Backspace') {
      e.preventDefault();
      setQ((v) => v.slice(0, -1));
      setRover(null);
      setHovered(null);
      return search.current?.focus();
    }
    if (!['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    const to = iconStep(grid, from.dataset.icon ?? '', e.key);
    if (to) go(to);
    else if (e.key === 'ArrowUp') search.current?.focus();
  };
  const tile = (k: string, place: number, of: number) => (
    <button
      key={k}
      type="button"
      role="option"
      data-icon={k}
      aria-selected={valueOf(k) === value}
      aria-label={nameOf(valueOf(k))}
      aria-posinset={place}
      aria-setsize={of}
      tabIndex={k === tabStop ? 0 : -1}
      className={`insp-icon-tile${valueOf(k) === value ? ' current' : ''}${k === (hovered ?? next) ? ' pointed' : ''}`}
      onFocus={() => (setFocused(k), setHovered(null))}
      onMouseMove={(e) => {
        // Only a pointer that moved points: the move Chromium sends when a key scrolls tiles under a still pointer is not.
        const at = `${e.clientX},${e.clientY}`;
        if (at === pointer.current) return;
        pointer.current = at;
        if (hovered !== k) setHovered(k);
      }}
      onMouseLeave={() => setHovered(null)}
      onClick={() => pick(k)}
    >
      <IconGlyph name={valueOf(k)} size={20} />
      {few && <span className="ellipsis">{nameOf(valueOf(k))}</span>}
    </button>
  );
  const row = (r: IconRow) =>
    r.kind === 'head' ? (
      // The group carries the name for assistive tech, since this line may be out of view.
      <div key={r.key} data-row={r.key} className="insp-icon-group-name" style={{ height: r.height }} aria-hidden="true">
        {r.name}
      </div>
    ) : (
      <div
        key={r.key}
        data-row={r.key}
        role="presentation"
        className={`insp-icon-row${few ? ' few' : ''}`}
        style={{ height: r.height, gridTemplateColumns: `repeat(${iconColumns(inner, few).columns}, minmax(0, 1fr))` }}
      >
        {r.icons.map((k, i) => tile(k, r.start + i + 1, r.of))}
      </div>
    );
  const blocks = useMemo(
    () =>
      grid.map((g) => ({
        key: g.name || 'found',
        rows: g.rows,
        props: g.name ? { className: 'insp-icon-group', role: 'group', 'aria-label': g.name } : { className: 'insp-icon-group found' }
      })),
    [grid]
  );
  const weighted = family === 'all' || family === 'phosphor';
  const count = total === 1 ? '1 icon' : `${total} icons`;

  return createPortal(
    <div
      ref={box}
      id={id}
      className="insp-icon-pop"
      role="dialog"
      aria-label={`Choose ${label === 'Icon' ? 'an icon' : label}`}
      tabIndex={-1}
      style={pos ?? { left: 0, top: 0, width: 300, opacity: 0 }}
      onBlur={(e) => {
        const to = e.relatedTarget as Node | null;
        // Tabbing or clicking away puts it away; the trigger is part of it.
        if (to && !e.currentTarget.contains(to) && !trigger.current?.contains(to)) onClose(false);
      }}
      onKeyDown={(e) => {
        // Tab past either end goes on from the trigger, so focus continues through the form rather than from the end
        // of the document, where the popover is drawn: forward to the next field, backward onto the trigger itself.
        if (e.key === 'Tab') {
          const stops = [
            ...e.currentTarget.querySelectorAll<HTMLElement>(
              'input, select:not(:disabled), [role="radio"][tabindex="0"], [role="option"][tabindex="0"], .insp-icon-empty button'
            )
          ];
          const edge = e.shiftKey ? stops[0] : stops[stops.length - 1];
          if (document.activeElement !== edge && document.activeElement !== e.currentTarget) return;
          if (e.shiftKey) e.preventDefault();
          trigger.current?.focus();
          onClose(false);
          return;
        }
        if (e.key !== 'Escape' || e.defaultPrevented || isImeComposing(e)) return;
        e.preventDefault();
        e.stopPropagation();
        onClose(true);
      }}
    >
      <div className={`insp-icon-head${edges.above ? ' lifted' : ''}`}>
        <input
          ref={search}
          type="search"
          className="input sm insp-icon-search"
          placeholder="Search icons"
          aria-label="Search icons"
          value={q}
          autoFocus
          onFocus={() => setInSearch(true)}
          onBlur={() => setInSearch(false)}
          onChange={(e) => (setQ(e.target.value), setRover(null), setHovered(null), setSearched(true))}
          onKeyDown={(e) => {
            if (isImeComposing(e)) return;
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              go(tabStop);
            } else if (e.key === 'Enter' && next) {
              e.preventDefault();
              pick(next);
            }
          }}
        />
        <Tooltip state={weighted ? 'The weight Phosphor icons are drawn in' : 'Only Phosphor icons have weights'}>
          <select
            className="select sm insp-icon-weight"
            aria-label="Phosphor weight"
            disabled={!weighted}
            value={weight}
            onChange={(e) => {
              const to = PHOSPHOR_WEIGHTS.find((w) => w === e.target.value) ?? 'regular';
              setWeight(to);
              rememberIconWeight(to);
            }}
          >
            {PHOSPHOR_WEIGHTS.map((w) => (
              <option key={w} value={w}>
                {sentence(w)}
              </option>
            ))}
          </select>
        </Tooltip>
        <Segmented
          full
          label="Icon family"
          value={family}
          options={FILTERS}
          onChange={(v) => (setFamily(v), setRover(null), setHovered(null), setSearched(true))}
        />
      </div>
      {total ? (
        <div
          ref={list}
          className="insp-icon-list"
          role="listbox"
          aria-label={label}
          onKeyDown={keys}
          onScroll={measure}
          // A wheel moves the list on purpose, so the icon then under the still pointer is pointed at.
          onWheel={() => (pointer.current = '')}
          onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setFocused(null)}
        >
          <WindowedRows
            api={rowsApi}
            blocks={blocks}
            row={row}
            height={rowHeight}
            firstRows={0}
            keep={[iconRowKey(grid, focused), iconRowKey(grid, tabStop)]}
          />
        </div>
      ) : (
        <div className="insp-icon-empty">
          <p className="insp-icon-echo">No icons match “{query}”.</p>
          <p className="faint">
            {family === 'all'
              ? 'Try a word for what it shows, like phone, team or delivery.'
              : `This looked in ${FILTERS.find((f) => f.value === family)!.label} only. Choose All to look in every family.`}
          </p>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              setQ('');
              setHovered(null);
              search.current?.focus();
            }}
          >
            Clear search
          </button>
        </div>
      )}
      {/* Names the icon pointed at, moved to, or that Enter would take; each tile already names itself to assistive tech. */}
      <div className={`insp-icon-foot${edges.below && total ? ' lifted' : ''}`} aria-hidden="true">
        <IconGlyph name={named} size={16} />
        <span className="grow ellipsis">{nameOf(named)}</span>
        {target && named !== target ? (
          // Pointing at one icon while Enter would take another: the footer says which Enter takes.
          <span className="insp-icon-note">Enter picks {nameOf(target)}</span>
        ) : named === value ? (
          <span className="insp-icon-note">Current</span>
        ) : next && named === valueOf(next) ? (
          <span className="insp-icon-note">Enter to choose</span>
        ) : null}
      </div>
      {/* Mounted with the popover, so each search's result, and what Enter would choose, is announced. */}
      <span className="sr-only" role="status">
        {query
          ? first
            ? `${count}. Enter chooses ${nameOf(valueOf(first))}.`
            : `No icons match “${query}”.`
          : searched
            ? `${family === 'all' ? 'All ' : ''}${count}.`
            : ''}
      </span>
    </div>,
    document.body
  );
}
