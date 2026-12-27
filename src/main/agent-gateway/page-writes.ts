/** Keep independent edits in a batch from replacing one another. Both the
 * direct editor and the prepared list must check after resolving the IDs. */
type Change = { operation: string; input: Record<string, unknown> };

const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

// Paths are arrays so dots inside IDs and property names remain literal.
// A whole-list replacement overlaps an update to a field of one list item.
function writes(page: string, { operation, input }: Change): string[][] {
  if (operation === 'page.update' || operation === 'update_page_seo')
    return input.pageId === page
      ? Object.keys(input)
          .filter((k) => k !== 'pageId')
          .map((k) => [page, 'page', k])
      : [];
  const { target } = input;
  if (!record(target) || typeof target.nodeId !== 'string') return [];
  const node = [page, 'node', target.nodeId];
  if (operation === 'set_text')
    return record(target.owner) && target.owner.kind === 'page' && target.owner.id === page ? [[...node, 'props', 'heading']] : [];
  if (target.pageId !== page) return [];
  if (operation === 'set_content') {
    const paths = ['props', 'variants'].flatMap((group) => {
      const values = input[group];
      return record(values) ? Object.keys(values).map((field) => [...node, group, field]) : [];
    });
    for (const key of ['anchor', 'appear']) if (Object.hasOwn(input, key)) paths.push([...node, key]);
    return paths;
  }
  if (operation === 'edit_list' && record(input.fields) && typeof input.prop === 'string' && typeof target.itemId === 'string') {
    const item = [...node, 'props', input.prop, target.itemId];
    return Object.keys(input.fields).map((field) => [...item, field]);
  }
  if (
    operation === 'style_element' &&
    Array.isArray(input.styles) &&
    typeof target.partId === 'string' &&
    typeof input.scope === 'string'
  ) {
    const part = [...node, 'styles', target.partId, input.scope];
    return input.styles.map((s) => [...part, s.property]);
  }
  return [];
}

function overlap(a: string[], b: string[]) {
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) if (a[i] !== b[i]) return false;
  return true;
}

export class PageWrites {
  private readonly written: Array<{ path: string[]; row: number }> = [];
  add(page: string, change: Change, row: number) {
    const paths = writes(page, change);
    if (!paths.length) return 'Check the target and fields for row ' + row + '.';
    for (const path of paths) {
      const other = this.written.find((w) => overlap(w.path, path));
      if (other) return 'Rows ' + other.row + ' and ' + row + ' write the same field. Choose one value.';
      this.written.push({ path, row });
    }
  }
}
