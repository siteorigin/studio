/** Describe how each input was filled without echoing its value. Keys are
 * JSON pointers into the change input. A caller-supplied object is one
 * value, even if a string inside it looks like a placeholder. */
import type { z } from 'zod';
import type { guide } from './runbook-inputs';

type Guide = z.infer<typeof guide>;
export const slotName = (value: unknown) => (typeof value === 'string' && /^\$[a-zA-Z]\w*$/.test(value) ? value.slice(1) : undefined);
export const resolved = (bindings: Map<string, unknown>, slot: string, key: string) =>
  bindings.has(slot) && (slot !== 'heading' || key === 'target');

const shared = new Set(['update_site_brand', 'update_site_seo', 'update_project_brief', 'redirect.add']);
function setting(operation: string, path: string, value: unknown, blank: boolean) {
  // Mark service content for review by default. Only exempt the controls
  // that specify how to perform an edit, e.g. which property to write.
  if (operation === 'set_text') return path === '/field';
  if (operation === 'style_element') return ['/scope', '/target/partId'].includes(path) || /^\/styles\/\d+\/(?:property|value)$/.test(path);
  if (operation === 'edit_entry_text' || operation === 'update_project_brief') return path === '/action';
  if (operation === 'edit_list' && ['/prop', '/action', '/index'].includes(path)) return true;
  if (operation === 'upsert_page_with_sections') {
    if ((path === '/slug' && value === '/') || path === '/addToHeaderNav') return true;
    if (/^\/sections\/\d+\/componentId$/.test(path)) return true;
    if (blank && value === '') return true;
    path = path.replace(/^\/sections\/\d+/, '');
  }
  if (['set_content', 'edit_list', 'upsert_page_with_sections'].includes(operation)) {
    if (path.startsWith('/variants/') || path === '/appear' || path === '/props/headingLevel' || path === '/props/headingEntrance')
      return true;
    if (/\/(?:link|\w+Link)\/type$/.test(path)) return true;
  }
  return typeof value === 'boolean' && !shared.has(operation);
}

export type InputSource = { inputs: Record<string, string>; review?: string[]; siteWide?: boolean };
export function inputSources({ steps, focus, requires }: Guide, bindings: Map<string, unknown>, values: Record<string, unknown>) {
  const used = new Set<string>();
  if (focus) {
    used.add('node');
    if (focus.item) used.add('item');
    if (focus.equals) used.add(focus.equals.value);
  }
  if (bindings.has('selection')) used.add('selection');
  const sources: InputSource[] = [];
  for (const step of steps) {
    if (step.tool !== 'studio_edit') continue;
    const { operation, input } = step;
    const review: string[] = [];
    const inputs: Record<string, string> = {};
    function visit(key: string, value: unknown, parent: string) {
      const path = parent + '/' + key.replaceAll('~', '~0').replaceAll('/', '~1');
      const slot = slotName(value);
      if (slot) {
        if (resolved(bindings, slot, key)) inputs[path] = 'studio';
        else {
          inputs[path] = '$' + slot;
          used.add(slot);
        }
        return;
      }
      if (value && typeof value === 'object' && Object.keys(value).length) {
        for (const [child, v] of Object.entries(value)) visit(child, v, path);
        return;
      }
      inputs[path] = 'service';
      if (!setting(operation, path, value, !!requires)) review.push(path);
    }
    for (const [key, value] of Object.entries(input)) visit(key, value, '');
    sources.push({ inputs, ...(review.length ? { review } : {}), ...(shared.has(operation) ? { siteWide: true } : {}) });
  }
  const unusedValues = Object.keys(values).filter((key) => !used.has(key));
  return {
    details: { sources, ...(unusedValues.length ? { unusedValues } : {}) },
    review: !!unusedValues.length || sources.some((s) => s.siteWide || s.review)
  };
}
