import { useEffect, useId, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react';
import { Check, ChevronRight, Hash, Search } from 'lucide-react';
import type { LinkValue, ProjectState } from '@shared/types';
import { isDraftPage } from '@engine/published-state';
import { pageContentLanguage } from '../../lib/content-language';
import { isImeComposing } from '../../lib/ime';
import { typedDestination } from '../../lib/link-problems';
import { ltrPath } from '../../lib/ltr-path';
import { rowStep } from '../../lib/row-keys';
import { sectionOptions } from '../../lib/sections';

export type LinkKind = Exclude<LinkValue['type'], 'page'>;

/** Each kind of link by the name the list and the closed control give it. A page is chosen itself, never as a kind. */
export const KIND_NAMES: Record<LinkKind, string> = {
  anchor: 'Section on this page',
  collection: 'Collection index',
  entry: 'Entry',
  document: 'Document',
  feed: 'RSS feed',
  storefront: 'Shopify storefront',
  url: 'Web address',
  payment: 'Payment link',
  email: 'Email',
  tel: 'Phone',
  none: 'No link'
};

/** One row of the open list. Keys: `page:`, `index:`, `kind:` and the ID or kind; `at:` and a section's option value. */
interface Row {
  key: string;
  choose: () => void;
  name: ReactNode;
  route?: string;
  badge?: string;
  /** The page whose sections the row can show under it. */ page?: string;
  nested?: boolean;
  current?: boolean;
}

/** An address as it is typed, rather than words to search for: what is wrong with one is said. */
const ADDRESS = /^(https?:|mailto:|tel:|#|\/)|^\S+@\S/i;
const TYPED = 'typed';

/**
 * Where a link goes, in one control. Closed, it shows the page (its title, then its address with any section) or the
 * kind of link. Open, it is a search field over one list (the APG combobox: focus stays in the field, the arrow keys
 * move through the rows, Enter chooses, Escape closes and changes nothing): the site's pages, then the other kinds of
 * link. A page's sections open under its row, from its chevron or the Right arrow. An address typed in full is read as
 * the canvas link field reads it and offered first. Choosing a kind that needs more leaves its own picker, under this,
 * to the caller.
 */
export function LinkDestination({
  state,
  value: v,
  kind,
  waiting,
  kinds,
  indexes,
  label,
  id,
  invalid,
  gone,
  describedBy,
  refuse,
  onPage,
  onSection,
  onIndex,
  onKind,
  onTyped
}: {
  state: ProjectState;
  /** The saved link. */ value: LinkValue;
  /** The kind shown: the saved link's, or the one being set up. */ kind: LinkValue['type'];
  /** Whether that kind still waits for its destination. */ waiting: boolean;
  /** The kinds offered after the pages, in groups. */ kinds: ReadonlyArray<{ label?: string; kinds: readonly LinkKind[] }>;
  indexes: ReadonlyArray<{ id: string; name: string; route: string }>;
  label: string;
  id: string;
  invalid?: boolean;
  /** Marks a saved destination that is gone, which nothing typed here holds (see the post writer's SAVED_DESTINATION). */ gone?: boolean;
  describedBy?: string;
  /** Why this field can't take a kind of link someone typed the address of, or null when it can. */
  refuse: (type: LinkValue['type']) => string | null;
  onPage: (id: string) => void;
  /** A section of a page: '' for its top, or its option value (lib/sections.ts). */ onSection: (pageId: string, option: string) => void;
  onIndex: (id: string) => void;
  onKind: (kind: LinkKind) => void;
  onTyped: (link: LinkValue) => void;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [active, setActive] = useState<string | null>(null);
  // The page whose sections are listed under it.
  const [inside, setInside] = useState<string | null>(null);
  const listId = useId();
  const btn = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const saved = !waiting && v.type === 'page' ? v : null;
  const page = saved && Object.hasOwn(state.pages, saved.target) ? state.pages[saved.target] : undefined;
  const draft = !!page && isDraftPage(state, page);

  const show = (typed = '') => {
    setQ(typed);
    setActive(null);
    // A link to a section opens on that section.
    setInside(!typed && page && saved?.anchor ? page.id : null);
    setOpen(true);
  };
  const close = (focus: boolean) => {
    // Before the list goes, so a field the choice brings in can take the focus from here.
    if (focus) btn.current?.focus();
    setOpen(false);
    setQ('');
    setActive(null);
    setInside(null);
  };
  const search = (text: string) => {
    setQ(text);
    setActive(null);
    setInside(null);
  };

  const text = q.trim();
  const needle = text.toLowerCase();
  const matches = (...words: string[]) => !needle || words.some((w) => w.toLowerCase().includes(needle));
  const pageRows = (p: string): Row[] => {
    const at = state.pages[p];
    const here = page?.id === p;
    const rows: Row[] = [
      {
        key: `page:${p}`,
        choose: () => onPage(p),
        name: <bdi {...pageContentLanguage(state.site, at)}>{at.title}</bdi>,
        route: at.route,
        badge: isDraftPage(state, at) ? 'Draft' : undefined,
        page: p,
        // With its sections open, the one linked is marked instead.
        current: here && inside !== p
      }
    ];
    if (inside !== p) return rows;
    const { ids, options } = sectionOptions(state, p);
    const anchor = here ? saved?.anchor : undefined;
    // A linked section that is gone, or is no heading's, stays listed until another is chosen.
    if (anchor && !options.some((o) => o.value === `#${anchor}`))
      options.push({ value: `#${anchor}`, text: ids.has(anchor) ? `#${anchor}` : `#${anchor} (not found)` });
    for (const o of [{ value: '', text: 'Top of page' }, ...options])
      rows.push({
        key: `at:${o.value}`,
        choose: () => onSection(p, o.value),
        name: o.text,
        nested: true,
        current: here && o.value === (anchor ? `#${anchor}` : '')
      });
    return rows;
  };
  const groups: Array<{ label: string; shown?: boolean; rows: Row[] }> = [];
  if (open) {
    const pages = state.site.pageOrder.filter((p) => Object.hasOwn(state.pages, p));
    groups.push({
      label: 'Pages',
      rows: pages.filter((p) => matches(state.pages[p].title, state.pages[p].route)).flatMap(pageRows)
    });
    // One collection's index by its name or address; without a search, Collection index stands for them all.
    if (needle)
      groups.push({
        label: 'Collection indexes',
        rows: indexes
          .filter((x) => matches(x.name, x.route))
          .map((x) => ({
            key: `index:${x.id}`,
            choose: () => onIndex(x.id),
            name: <bdi>{x.name}</bdi>,
            route: x.route,
            badge: 'Collection index',
            current: !waiting && v.type === 'collection' && v.target === x.id
          }))
      });
    for (const g of kinds)
      groups.push({
        label: g.label ?? 'No destination',
        shown: !!g.label,
        rows: g.kinds
          .filter((k) => matches(KIND_NAMES[k]))
          .map((k) => ({ key: `kind:${k}`, choose: () => onKind(k), name: KIND_NAMES[k], current: k === kind }))
      });
  }

  // An address typed in full goes where the same text goes on the canvas: to a row already listed when that is the very
  // same place, and otherwise to a row of its own, first.
  const read = open && text ? typedDestination(text, state) : null;
  const link = read && 'link' in read ? read.link : null;
  const refused = link ? refuse(link.type) : null;
  const listed = (key: string) => groups.some((g) => g.rows.some((r) => r.key === key));
  const same =
    link && !link.anchor && !link.query && !link.term && !link.authorId
      ? link.type === 'page' && listed(`page:${link.target}`)
        ? `page:${link.target}`
        : link.type === 'collection' && listed(`index:${link.target}`)
          ? `index:${link.target}`
          : null
      : null;
  if (link && !refused) {
    const typed = () => onTyped(link);
    const row = same ? groups.flatMap((g) => g.rows).find((r) => r.key === same) : undefined;
    // Typed, a page's address alone means its top, where choosing the page keeps the section it can.
    if (row) row.choose = typed;
    else {
      const to = link.type === 'page' && Object.hasOwn(state.pages, link.target) ? state.pages[link.target] : undefined;
      groups.unshift({
        label: 'Typed address',
        rows: [
          {
            key: TYPED,
            choose: typed,
            name: to ? (
              <bdi {...pageContentLanguage(state.site, to)}>{to.title}</bdi>
            ) : link.type === 'page' ? (
              'Page'
            ) : (
              KIND_NAMES[link.type]
            ),
            route: to
              ? `${to.route}${link.query ?? ''}${link.anchor ? `#${link.anchor}` : ''}`
              : link.type === 'anchor'
                ? `#${link.target}`
                : link.type === 'url' || link.type === 'email' || link.type === 'tel'
                  ? link.target
                  : text
          }
        ]
      });
    }
  }
  // A page's address and a bare #: the section's ID is still to be typed.
  const unfinished = /^\/.*#$/.test(text);
  const rows = groups.flatMap((g) => g.rows);
  // Said of an address nothing listed answers: part of a page's address still finds that page.
  const wrong = refused
    ? refused
    : rows.length || !read || !('problem' in read)
      ? null
      : unfinished
        ? 'Type the section’s ID after the #.'
        : ADDRESS.test(text)
          ? read.problem
          : null;
  const has = (key: string) => rows.some((r) => r.key === key);
  // The row Enter takes: the one moved to, else what was typed, else the saved destination, else the first. An address
  // this field can't take highlights nothing, so Enter never takes an unrelated row in its place.
  const resting = () => {
    if (refused) return null;
    if (link) return same ?? TYPED;
    const at = needle ? undefined : (rows.find((r) => r.current && r.nested) ?? rows.find((r) => r.current && r.key !== 'kind:none'));
    return at?.key ?? rows[0]?.key ?? null;
  };
  const current = active !== null && has(active) ? active : resting();
  const activePage = rows.find((r) => r.key === current)?.page;
  const optionId = (key: string) => `${listId}-${key}`;

  // The highlighted row is kept in view by scrolling the list alone, never the Inspector around it.
  useEffect(() => {
    const box = list.current;
    const row = open && current !== null ? document.getElementById(optionId(current)) : null;
    if (!box || !row) return;
    if (row.offsetTop < box.scrollTop) box.scrollTop = row.offsetTop;
    else if (row.offsetTop + row.offsetHeight > box.scrollTop + box.clientHeight)
      box.scrollTop = row.offsetTop + row.offsetHeight - box.clientHeight;
  }, [open, current, needle, inside]); // eslint-disable-line react-hooks/exhaustive-deps

  const choose = (row: Row) => {
    close(true);
    row.choose();
  };
  /** Show a page's sections under it, on the one linked or the first, or put them away. */
  const enter = (p: string) => {
    setInside(p);
    setActive(page?.id === p && saved?.anchor ? `at:#${saved.anchor}` : 'at:');
  };
  const leave = (p: string) => {
    setInside(null);
    setActive(`page:${p}`);
  };
  /** Any ID can be typed after the page's address: one no heading has, or one the page doesn't have yet. */
  const typeId = (p: string) => {
    search(`${state.pages[p].route}${page?.id === p ? (saved?.query ?? '') : ''}#`);
    field.current?.focus();
  };
  const keys = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (isImeComposing(e)) return;
    const at = rows.findIndex((r) => r.key === current);
    const row = rows[at] as Row | undefined;
    const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : e.key === 'PageDown' ? 8 : e.key === 'PageUp' ? -8 : 0;
    // Sections open and close along the row, as a tree's do, once the caret has no text to move through.
    const along = e.shiftKey || e.altKey || e.metaKey || e.ctrlKey ? 0 : rowStep(e.key, e.currentTarget);
    const { selectionStart, selectionEnd, value } = e.currentTarget;
    if (step && rows.length) {
      e.preventDefault();
      // One step past either end goes round, so the kinds after a long list of pages are one press away.
      const next = Math.abs(step) === 1 ? (at < 0 && step < 0 ? -1 : at + step) : Math.max(0, Math.min(rows.length - 1, at + step));
      setActive(rows[(next + rows.length) % rows.length].key);
    } else if (along > 0 && row?.page && selectionStart === value.length && selectionEnd === value.length) {
      e.preventDefault();
      enter(row.page);
    } else if (along < 0 && inside && row && (row.nested || (row.page === inside && !value))) {
      e.preventDefault();
      leave(inside);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (row) choose(row);
    }
  };
  const address = page ? `${page.route}${saved?.anchor ? `#${saved.anchor}` : ''}` : '';
  const says = page ? `${page.title}, ${draft ? 'Draft, ' : ''}${address}` : kind === 'page' ? 'Choose a page' : KIND_NAMES[kind];
  const count = rows.length;
  return (
    <div
      className="insp-page-picker insp-link-to"
      onBlur={(e) => {
        if (open && !e.currentTarget.contains(e.relatedTarget as Node | null)) close(false);
      }}
      // From the search field and the buttons under the list alike.
      onKeyDown={(e) => {
        if (!open || e.key !== 'Escape' || isImeComposing(e)) return;
        e.preventDefault();
        e.stopPropagation();
        close(true);
      }}
    >
      <button
        ref={btn}
        type="button"
        id={id}
        className="select sm insp-page-btn"
        aria-label={`${label}: ${says}`}
        aria-describedby={describedBy}
        aria-invalid={invalid || gone || undefined}
        data-link-gone={gone || undefined}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        onClick={() => (open ? close(false) : show())}
        onKeyDown={(e) => {
          if (open || isImeComposing(e)) return;
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') (e.preventDefault(), show());
          // Typing on it opens the list searched for what was typed (Space stays a press).
          else if (e.key.length === 1 && e.key !== ' ' && !e.metaKey && !e.ctrlKey && !e.altKey) (e.preventDefault(), show(e.key));
        }}
      >
        {page ? (
          <>
            <span className="insp-page-title" {...pageContentLanguage(state.site, page)}>
              {page.title}
            </span>
            {draft && <span className="badge">Draft</span>}
            {/* The section has its own place, so a long address is cut before it is. */}
            <span className="insp-page-route" dir="ltr">
              <span>{ltrPath(page.route)}</span>
              {saved?.anchor && <span>#{saved.anchor}</span>}
            </span>
          </>
        ) : (
          <span className={`insp-page-title${kind === 'page' ? ' faint' : ''}`}>{kind === 'page' ? 'Choose a page…' : says}</span>
        )}
      </button>
      {open && (
        <div className="insp-pick insp-page-pick">
          <label className="insp-page-search-label" htmlFor={`${listId}-q`}>
            Find a page or type an address
          </label>
          <div className="insp-page-search">
            <Search aria-hidden="true" />
            <input
              ref={field}
              id={`${listId}-q`}
              type="text"
              role="combobox"
              className="input sm"
              placeholder="Page, web address, email or phone"
              spellCheck={false}
              aria-expanded="true"
              aria-controls={listId}
              aria-autocomplete="list"
              aria-activedescendant={current !== null ? optionId(current) : undefined}
              aria-describedby={wrong ? `${listId}-wrong` : rows.some((r) => r.page) ? `${listId}-keys` : undefined}
              autoFocus
              value={q}
              onChange={(e) => search(e.target.value)}
              onKeyDown={keys}
            />
          </div>
          {wrong && (
            <p className="field-hint" id={`${listId}-wrong`}>
              {wrong}
            </p>
          )}
          {/* Mounted while open, empty or not, so the field always controls a list; never a tab stop of its own. */}
          <div
            ref={list}
            className="insp-page-list"
            role="listbox"
            id={listId}
            aria-label={label}
            tabIndex={-1}
            hidden={!count}
            onFocus={(e) => e.target === e.currentTarget && field.current?.focus()}
          >
            {groups
              .filter((g) => g.rows.length)
              .map((g) => (
                <div key={g.label} role="group" aria-label={g.label} className="insp-link-group">
                  {g.shown && (
                    <div className="insp-link-group-name" aria-hidden="true">
                      {g.label}
                    </div>
                  )}
                  {g.rows.map((r) => (
                    <div
                      key={r.key}
                      id={optionId(r.key)}
                      role="option"
                      aria-selected={r.key === current}
                      className={`insp-page-option${r.nested ? ' nested' : ''}${r.page ? ' opens' : ''}${r.current ? ' current' : ''}${r.key === current ? ' active' : ''}`}
                      // The field keeps focus: a click chooses without the list closing first.
                      onMouseDown={(e) => e.preventDefault()}
                      onMouseMove={() => r.key !== current && setActive(r.key)}
                      onClick={() => choose(r)}
                    >
                      <span className="insp-page-name">
                        <span className="insp-page-title">{r.name}</span>
                        {r.badge && <span className="badge">{r.badge}</span>}
                      </span>
                      {r.route && (
                        <span className="insp-page-route">
                          <bdi dir="ltr">{ltrPath(r.route)}</bdi>
                        </span>
                      )}
                      {r.current && (
                        <>
                          <Check aria-hidden="true" className="insp-page-check" />
                          <span className="sr-only">, linked now</span>
                        </>
                      )}
                      {/* The pointer's way to the page's sections; the keyboard's is the Right arrow, as the note below says. */}
                      {r.page && (
                        <span
                          className={`insp-link-sections${inside === r.page ? ' open' : ''}`}
                          aria-hidden="true"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (inside === r.page) leave(r.page!);
                            else enter(r.page!);
                          }}
                        >
                          <ChevronRight />
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              ))}
          </div>
          {!count && !wrong && <p className="faint insp-note">No pages match “{text}”.</p>}
          {/* The sections by name, for voice control and anyone tabbing on: seen once it has the focus. */}
          {!inside && activePage && (
            <button
              type="button"
              className="btn btn-sm btn-ghost insp-link-aside insp-link-show"
              onClick={() => {
                enter(activePage);
                field.current?.focus();
              }}
            >
              Sections on {state.pages[activePage].title}
            </button>
          )}
          {inside && (
            <button type="button" className="btn btn-sm btn-ghost insp-link-aside" onClick={() => typeId(inside)}>
              <Hash aria-hidden="true" /> Type a section ID
            </button>
          )}
          {rows.some((r) => r.page) && (
            <p className="insp-link-keys" id={`${listId}-keys`}>
              Press the Right arrow key for a page’s sections.
            </p>
          )}
          {/* Mounted with the list, so a search's count is announced as it changes. */}
          <span className="sr-only" role="status">
            {wrong ?? (!needle ? '' : count ? `${count} ${count === 1 ? 'result' : 'results'}` : `No pages match “${text}”.`)}
          </span>
        </div>
      )}
    </div>
  );
}
