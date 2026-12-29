/**
 * What the editor of a code component holds unsaved, as the one text its copy keeps for a crash (lib/draft-copies.ts):
 * its code and its properties, and for a component not created yet its name. They are kept and put back together, so a
 * property renamed in both never comes back in one alone.
 */
import type { SchemaRow } from './prop-schema';

export interface ComponentDraft {
  /** A new component's name. */
  name?: string;
  /** The code edited, or null while it is as saved. */
  code: string | null;
  /** The properties edited, or null while they are as saved. */
  rows: SchemaRow[] | null;
}

/** The copy keys whose text is a component's draft, with any set aside beside newer changes (`key~`). */
export const NEW_COMPONENT_DRAFT = 'code:new-component';
export const componentDraftKey = (definitionId: string) => `code:component:${definitionId}`;
const isDraftKey = (key: string) => key.startsWith('code:component:') || /^code:new-component~*$/.test(key);

export const draftText = (d: ComponentDraft): string => JSON.stringify(d);

const isRows = (v: unknown): v is SchemaRow[] =>
  Array.isArray(v) &&
  v.every(
    (r) =>
      !!r &&
      typeof r === 'object' &&
      typeof r.key === 'string' &&
      typeof r.name === 'string' &&
      !!r.schema &&
      typeof r.schema === 'object' &&
      (r.fields === undefined || isRows(r.fields))
  );

export function readDraft(text: string): ComponentDraft | null {
  try {
    const d = JSON.parse(text) as ComponentDraft | null;
    if (!d || typeof d !== 'object') return null;
    return {
      ...(typeof d.name === 'string' ? { name: d.name } : {}),
      code: typeof d.code === 'string' ? d.code : null,
      rows: isRows(d.rows) ? d.rows : null
    };
  } catch {
    return null;
  }
}

/** The rows as a list to read, so two sharing a code name are both there, with options and text not taken yet as typed. */
const listed = (rows: SchemaRow[]): unknown[] =>
  rows.map(({ name, schema, fields, options, drafts }) => ({
    name: name.trim(),
    ...schema,
    ...(fields ? { fields: listed(fields) } : {}),
    ...(options ? { options: options.map(({ label, value }) => ({ label, value })) } : {}),
    ...(drafts ? { refused: Object.fromEntries(Object.entries(drafts).map(([k, d]) => [k, d.text])) } : {})
  }));

/** A kept copy as its notice shows it and Copy copies it: the code itself, what else it holds beside it in a comment. */
export function copyWords(key: string, text: string): string {
  const d = isDraftKey(key) ? readDraft(text) : null;
  if (!d) return text;
  const properties = d.rows && JSON.stringify(listed(d.rows), null, 2);
  const name = d.name?.trim();
  if (d.code === null) return [name, properties].filter(Boolean).join('\n\n');
  return [
    d.code,
    name && `<!-- Name: ${name.replaceAll('-->', '--&gt;')} -->`,
    properties && `<!-- Properties\n${properties.replaceAll('-->', '--\\u003e')}\n-->`
  ]
    .filter(Boolean)
    .join('\n');
}
