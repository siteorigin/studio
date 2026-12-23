// The icon picker's grid (#7053): its lines and where the arrow keys go are worked out from the icons, since only the
// lines near the view are in the page.
import { describe, expect, it } from 'vitest';
import { HEAD_ROW, iconColumns, iconGrid, iconRowKey, iconStep } from '../../src/renderer/src/lib/icon-grid';

const grid = iconGrid(
  [
    { name: 'One', icons: ['a', 'b', 'c', 'd', 'e'] },
    { name: 'Two', icons: ['f', 'g', 'h', 'i'] }
  ],
  { columns: 3, tile: 38 }
);

describe('icon grid', () => {
  it('fits square tiles to the width, and gives a named result a line of its own', () => {
    expect(iconColumns(226, false)).toEqual({ columns: 6, tile: 36 });
    expect(iconColumns(225, false)).toEqual({ columns: 5, tile: 43 });
    expect(iconColumns(10, false).columns).toBe(1);
    expect(iconColumns(400, true).columns).toBe(1);
  });

  it('lays each group out under its name, each line knowing its icons’ places', () => {
    expect(grid.map((g) => g.rows.map((r) => (r.kind === 'head' ? r.name : r.icons.join(''))))).toEqual([
      ['One', 'abc', 'de'],
      ['Two', 'fgh', 'i']
    ]);
    expect(grid[0].rows.map((r) => r.height)).toEqual([HEAD_ROW, 40, 40]);
    expect(grid[0].rows[2]).toMatchObject({ start: 3, of: 5 });
    expect(new Set(grid.flatMap((g) => g.rows.map((r) => r.key))).size).toBe(6);
    // Results of a search have no name over them.
    expect(iconGrid([{ name: '', icons: ['a'] }], { columns: 3, tile: 38 })[0].rows.map((r) => r.kind)).toEqual(['icons']);
    expect(iconRowKey(grid, 'e')).toBe(grid[0].rows[2].key);
    expect(iconRowKey(grid, 'z')).toBeNull();
  });

  it('moves in reading order and between lines, across groups', () => {
    const step = (from: string, key: string) => iconStep(grid, from, key);
    expect(step('e', 'ArrowRight')).toBe('f');
    expect(step('f', 'ArrowLeft')).toBe('e');
    expect(step('b', 'ArrowDown')).toBe('e');
    // A shorter line is entered at its end.
    expect(step('c', 'ArrowDown')).toBe('e');
    expect(step('h', 'ArrowUp')).toBe('e');
    expect(step('e', 'ArrowDown')).toBe('g');
    expect(step('g', 'Home')).toBe('a');
    expect(step('a', 'End')).toBe('i');
    for (const [from, key] of [
      ['a', 'ArrowLeft'],
      ['a', 'ArrowUp'],
      ['i', 'ArrowRight'],
      ['i', 'ArrowDown'],
      ['z', 'ArrowDown']
    ])
      expect(step(from, key), `${from} ${key}`).toBeNull();
  });
});
