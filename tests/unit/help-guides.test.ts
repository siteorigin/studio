/** How the Help window groups its topics, over the articles that ship (`documentation/`). */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { GUIDE_CATEGORIES, groupGuides } from '../../src/renderer/src/lib/help-guides';

const EN = join(__dirname, '..', '..', 'documentation', 'en');
const shipped = readdirSync(EN, { recursive: true, encoding: 'utf8' })
  .filter((f) => f.endsWith('.md') && !/(^|[\\/])_/.test(f))
  .map((f) => /^id: (\S+)$/m.exec(readFileSync(join(EN, f), 'utf8'))![1])
  .sort();
const guides = (ids: readonly string[]) => ids.map((article) => [{ article }]);

describe('the groups of guides in Help', () => {
  it('gives every shipped article exactly one group', () => {
    const { groups, ungrouped } = groupGuides(guides(shipped));
    expect(ungrouped.map(([s]) => s.article)).toEqual([]);
    expect(groups.flatMap((g) => g.items.map(([s]) => s.article)).sort()).toEqual(shipped);
  });

  it('names only articles that ship', () => {
    for (const cat of GUIDE_CATEGORIES) for (const id of cat.articles) expect(shipped, id).toContain(id);
  });

  it('puts the guides a group names first, leaves out empty groups and keeps the rest apart', () => {
    const { groups, ungrouped } = groupGuides(guides(['content.authors', 'content.writing', 'editing.collections', 'other.topic']));
    expect(groups.map((g) => [g.id, g.items.map(([s]) => s.article)])).toEqual([
      ['content', ['editing.collections', 'content.writing', 'content.authors']]
    ]);
    expect(ungrouped.map(([s]) => s.article)).toEqual(['other.topic']);
  });
});
