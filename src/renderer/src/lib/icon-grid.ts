/** The icon picker's grid, worked out from its icons rather than the page: only the rows near the view are drawn. */

/** The narrowest an icon's tile gets, and the space between tiles. */
const TILE = 36;
const GAP = 2;
const NAMED_ROW = 36;
export const HEAD_ROW = 32;

/** A group's name, or a line of its icons: `icons`, the first of them the group's `start`th of `of`. */
export interface IconRow {
  key: string;
  /** Which rows are one height, for the list that draws them. */
  size?: string;
  kind: 'head' | 'icons';
  name: string;
  icons: readonly string[];
  start: number;
  of: number;
  height: number;
}
export interface IconGridGroup {
  /** Empty for a search's results, which have no name over them. */
  name: string;
  rows: IconRow[];
}

/** How many tiles fit a line `width` wide, and how tall one is: square, or a line of its own with its name (`named`). */
export function iconColumns(width: number, named: boolean): { columns: number; tile: number } {
  if (named) return { columns: 1, tile: NAMED_ROW };
  const columns = Math.max(1, Math.floor((width + GAP) / (TILE + GAP)));
  return { columns, tile: Math.floor((width - GAP * (columns - 1)) / columns) };
}

/** `groups` laid out in lines `columns` wide, a named one under its name. */
export function iconGrid(
  groups: ReadonlyArray<{ name: string; icons: readonly string[] }>,
  { columns, tile }: { columns: number; tile: number }
): IconGridGroup[] {
  return groups.map(({ name, icons }) => {
    const rows: IconRow[] = name
      ? [{ key: `${name}:head`, kind: 'head', name, icons: [], start: 0, of: icons.length, height: HEAD_ROW }]
      : [];
    const height = tile + GAP;
    for (let start = 0; start < icons.length; start += columns)
      rows.push({
        key: `${name}:${start / columns}`,
        kind: 'icons',
        size: `icons-${height}`,
        name,
        icons: icons.slice(start, start + columns),
        start,
        of: icons.length,
        height
      });
    return { name, rows };
  });
}

/**
 * The icon an arrow key, Home or End moves to from `from`: the next or previous in reading order, or the one above or
 * below it, in the next line's last place when that line is shorter. Null past either end.
 */
export function iconStep(groups: readonly IconGridGroup[], from: string, key: string): string | null {
  const lines = groups.flatMap((g) => g.rows.filter((r) => r.kind === 'icons'));
  const line = lines.findIndex((l) => l.icons.includes(from));
  if (line < 0) return null;
  const at = lines[line].icons.indexOf(from);
  if (key === 'Home') return lines[0].icons[0];
  if (key === 'End') return lines[lines.length - 1].icons.at(-1)!;
  if (key === 'ArrowRight') return lines[line].icons[at + 1] ?? lines[line + 1]?.icons[0] ?? null;
  if (key === 'ArrowLeft') return lines[line].icons[at - 1] ?? lines[line - 1]?.icons.at(-1) ?? null;
  const to = lines[line + (key === 'ArrowDown' ? 1 : -1)]?.icons;
  return to ? to[Math.min(at, to.length - 1)] : null;
}

/** The key of the line an icon is in, or null when it is not shown. */
export function iconRowKey(groups: readonly IconGridGroup[], icon: string | null | undefined): string | null {
  if (icon) for (const g of groups) for (const r of g.rows) if (r.icons.includes(icon)) return r.key;
  return null;
}
