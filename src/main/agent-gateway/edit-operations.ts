/**
 * The catalogue's raw edit operations: one entry for each operation of the edit pipeline (shared/ops.ts), for the
 * precise change no checked tool makes. Typed over every operation, so a new one does not compile until it is offered
 * here or left out with a reason.
 */
import { z } from 'zod';
import { OPERATION_SCHEMAS, type EditOperation, type OperationType } from '@shared/ops';
import { OPERATION_POLICY, type OperationDomain } from '@shared/operation-policy';
import { CODE_OPERATIONS } from '@pipeline/developer-mode';
import type { Area, Entry } from './catalogue';

export interface OperationEntry extends Entry {
  kind: 'operation';
  type: OperationType;
  /**
   * The editor's own to make (a collection's settings, an entry): made as the editor makes it, at once, never on a copy.
   */
  author?: true;
}

/** Fields that say the author did something themselves, which no agent says for them: the assistant doesn't take them either. */
export const AUTHOR_ONLY: ReadonlyArray<{ type: OperationType; field: string; set: (value: unknown) => boolean; why: string }> = [
  {
    type: 'site.update',
    field: 'password',
    set: (v) => v !== undefined,
    why: 'the author sets the site’s password, under Site visibility.'
  },
  {
    type: 'page.update',
    field: 'translationUpToDate',
    set: (v) => v !== undefined,
    why: 'the author marks a translation up to date, once they have checked it.'
  },
  {
    type: 'asset.update',
    field: 'altSuggestionUnchecked',
    // Marking words as still to check is honest; saying the author checked them isn't an agent's to say.
    set: (v) => v === false,
    why: 'the author checks AI-written alt text, in Assets.'
  }
];

type Offered = readonly [title: string, keywords?: string];

/** Collections and entries: an assistant's run writes them through its tools alone, so the raw ones are the editor's. */
const AUTHOR = (type: OperationType) => type.startsWith('collection.') || type.startsWith('entry.');

/** What each operation is called, or `{ out }`: why an agent isn't offered it. */
const OPERATIONS: Record<OperationType, Offered | { out: string }> = {
  'page.create': ['Create a page'],
  'page.update': ['Change a page’s settings', 'title address route draft seo password header footer'],
  'page.duplicate': ['Duplicate a page'],
  'page.reorder': ['Reorder pages'],
  'page.remove': ['Delete a page', 'links replacement'],
  'page.setHeaderMenu': ['Choose the header menu’s pages', 'navigation'],
  'page.setHome': ['Choose the home page', 'homepage'],
  'node.insert': ['Insert an element or component', 'section heading text image button container'],
  'pattern.insert': ['Insert a theme pattern', 'ready-made section'],
  'theme.applyVariation': ['Apply a style variation', 'palette look preset'],
  'node.remove': ['Remove an element', 'section'],
  'node.removeKeepContent': ['Remove a container, keep its content', 'unwrap'],
  'node.move': ['Move an element', 'section up down position'],
  'node.wrap': ['Group elements in a container', 'wrap'],
  'node.unwrap': ['Ungroup a container'],
  'node.duplicate': ['Duplicate an element', 'section'],
  'node.copy': ['Copy an element elsewhere', 'other page'],
  'node.paste': { out: 'It places what the editor’s own Copy holds; node.copy does the same by ID.' },
  'node.rename': ['Name a layer', 'layers panel'],
  'node.setLocked': { out: 'A lock is the author’s own boundary. Ask them to lock or unlock the section in the editor.' },
  'node.setStyle': ['Set one style', 'phone tablet desktop responsive css property spacing color size grid'],
  'node.setStylePresets': ['Apply a saved style to an element', 'preset class'],
  'node.resetStyles': ['Reset an element’s styles', 'clear override default'],
  'node.setHoverPreset': ['Set a hover effect', 'animation lift'],
  'node.setScrollMotion': ['Set scroll motion', 'animation parallax'],
  'node.setContent': ['Set an element’s content', 'text image link alt html tag'],
  'node.setBinding': ['Bind an element to a property', 'component field'],
  'node.setRepeatSource': ['Repeat an element for a collection', 'loop posts query'],
  'node.setStateAction': ['Set what a press does', 'interaction toggle open close'],
  'instance.setProp': ['Set a component’s property', 'content text image link'],
  'instance.resetProp': ['Reset a component’s property', 'default'],
  'instance.setListSource': ['Fill a list from a collection', 'posts dynamic query'],
  'instance.setChoiceSource': ['Fill a form’s choices from a collection'],
  'instance.listInsert': ['Add a list item', 'card feature'],
  'instance.listRemove': ['Remove a list item', 'card feature'],
  'instance.listMove': ['Move a list item', 'card feature'],
  'instance.editTable': ['Change a component’s table', 'cell row column'],
  'instance.setVariant': ['Choose a component’s variant', 'layout option'],
  'instance.swapComponent': ['Swap a component for another', 'replace design'],
  'token.set': ['Set a design token', 'site styles brand color spacing radius font'],
  'token.setColorScheme': ['Turn a dark palette on or off', 'dark mode'],
  'token.setMotion': ['Set the site’s motion style', 'entrance animation speed'],
  'token.setFontDisplay': ['Set how a font loads', 'swap'],
  'token.setElementDefault': ['Set an HTML element’s default style', 'h1 paragraph'],
  'token.resetAll': ['Reset site styles', 'theme default'],
  'token.create': ['Create a design token', 'custom variable'],
  'token.rename': ['Rename a design token'],
  'token.remove': ['Delete a design token'],
  'token.replace': ['Replace a design token with another'],
  'token.applyPreset': { out: 'Saved styles are applied from the author’s library in Site styles.' },
  'token.applyColorScheme': { out: 'Saved color schemes are applied from the author’s library in Site styles.' },
  'stylePreset.create': ['Create a reusable style', 'class preset'],
  'stylePreset.setStyle': ['Change a reusable style', 'class preset'],
  'stylePreset.rename': ['Rename a reusable style', 'class preset'],
  'stylePreset.remove': ['Delete a reusable style', 'class preset'],
  'site.update': ['Change site settings', 'name logo favicon head code consent language search 404 visibility coming soon'],
  'redirect.add': ['Add a redirect', 'old address'],
  'redirect.update': ['Change a redirect'],
  'redirect.remove': ['Delete a redirect'],
  'shell.localize': ['Give a language its own header or footer', 'translation'],
  'shell.unlocalize': ['Share the header or footer again', 'translation'],
  'brief.update': { out: 'update_project_brief does this.' },
  'handover.update': { out: 'The handover note is the user’s own word to whoever the project goes to. They write it in Studio.' },
  'health.setRule': { out: 'Which health checks count is the user’s own choice, in Project health.' },
  'task.add': { out: 'update_project_tasks does this.' },
  'task.update': { out: 'update_project_tasks does this.' },
  'task.setDone': { out: 'update_project_tasks does this.' },
  'task.move': { out: 'update_project_tasks does this.' },
  'task.remove': { out: 'update_project_tasks does this.' },
  'task.clearCompleted': { out: 'update_project_tasks does this.' },
  'author.create': { out: 'update_site_authors does this.' },
  'author.update': { out: 'update_site_authors does this.' },
  'author.remove': { out: 'update_site_authors does this.' },
  'wordpressMigration.record': { out: 'The WordPress import itself records what it found.' },
  'wordpressMigration.manage': { out: 'The migration scorecard is put away in the editor.' },
  'wordpressMigration.resolve': { out: 'The migration scorecard is worked through in the editor.' },
  'storefront.customize': ['Customize the shop’s pages', 'shopify cart product'],
  'component.create': ['Create an empty component', 'reusable'],
  'component.upsert': { out: 'upsert_managed_component does this, and says what is wrong field by field.' },
  'component.createFromNode': ['Turn an element into a component', 'reusable section'],
  'component.makeUnique': ['Make a placement its own component', 'independent copy'],
  'component.detachInstance': ['Detach a placement', 'plain elements'],
  'component.duplicate': ['Duplicate a component'],
  'component.rename': ['Rename a component'],
  'component.setInsertAs': ['Choose where a component is inserted'],
  'component.fork': ['Copy a theme component into the project', 'customize'],
  'component.convertToCode': ['Turn a component into code', 'svelte'],
  'component.createCode': ['Create a code component', 'svelte'],
  'component.updateSource': { out: 'apply_source_patch does this, bound to the code as it was read.' },
  'component.remove': ['Delete a component'],
  'component.import': { out: 'import_component reads and checks the package first.' },
  'component.setPropSchema': ['Add or change a component’s property', 'field'],
  'component.removePropSchema': ['Remove a component’s property', 'field'],
  'component.orderProperties': ['Order a component’s properties', 'fields'],
  'component.setPropDefault': ['Set a property’s starting value', 'default'],
  'component.setState': ['Add or change a component’s state', 'interactive open tab'],
  'component.removeState': ['Remove a component’s state'],
  'component.setPart': ['Open a part for styling', 'component'],
  'component.removePart': ['Close a part to styling', 'component'],
  'component.setPartVariable': ['Add a layout variable to a part', 'component'],
  'component.removePartVariable': ['Remove a part’s layout variable', 'component'],
  'component.setVariant': ['Add or change a component’s variant', 'option'],
  'component.removeVariant': ['Remove a component’s variant', 'option'],
  'component.setSlot': ['Add or change a component’s slot', 'placeholder'],
  'component.removeSlot': ['Remove a component’s slot', 'placeholder'],
  'component.containerToSlot': ['Turn a container into a slot', 'placeholder'],
  'theme.apply': ['Switch the theme', 'redesign'],
  'theme.refresh': { out: 'update_theme_component and update_theme_release do this, checking what each would change.' },
  'collection.create': ['Create a collection', 'blog posts team portfolio'],
  'collection.update': ['Change a collection’s settings', 'fields address feed comments'],
  'collection.remove': ['Delete a collection'],
  'collection.createTerm': ['Add a category or tag', 'taxonomy'],
  'collection.renameTerm': ['Rename a category or tag', 'taxonomy'],
  'collection.removeTerm': ['Delete a category or tag', 'taxonomy'],
  'entry.create': ['Create an entry', 'post'],
  'entry.update': ['Change an entry', 'post publish date'],
  'entry.reorder': ['Reorder entries', 'post'],
  'entry.remove': ['Delete an entry', 'post'],
  'source.upsert': { out: 'connect_external_source tests the source before it is saved.' },
  'source.remove': { out: 'remove_external_source does this.' },
  'shopify.connect': { out: 'The store is connected in Site settings, where the author gives its key.' },
  'shopify.disconnect': { out: 'The store is disconnected in Site settings.' },
  'shopify.remapBinding': { out: 'remap_shopify_binding does this, once the store has been read.' },
  'asset.add': { out: 'import_files and import_remote_image check a file and copy it in.' },
  'asset.update': ['Change a library file’s details', 'name alt text caption group'],
  'asset.remove': ['Delete a library file', 'image unused'],
  'asset.replace': ['Use another library file everywhere', 'swap image'],
  'asset.relink': { out: 'relink_asset checks the file and copies it in.' },
  'asset.edit': { out: 'edit_image makes the new picture.' },
  'asset.convert': { out: 'convert_image makes the new picture.' },
  'asset.fillAlt': { out: 'asset.update sets an image’s alt text.' }
};

const AREA: Record<OperationDomain, Area> = {
  page: 'page',
  navigation: 'page',
  tree: 'page',
  component: 'component',
  design: 'design',
  site: 'project',
  project: 'project',
  asset: 'media',
  collection: 'content',
  entry: 'content',
  source: 'data',
  commerce: 'shop'
};

/** Raw operations an agent isn't offered, by type: why, and what to use. */
export const OPERATIONS_LEFT_OUT: ReadonlyMap<string, string> = new Map(
  Object.entries(OPERATIONS).flatMap(([type, o]) => ('out' in o ? [[type, o.out] as const] : []))
);

/** The operation's fields without its type, which is the entry's ID. One whose own rules read the whole of it keeps it. */
function fieldsOf(type: OperationType): z.ZodType {
  const schema = OPERATION_SCHEMAS[type] as unknown as z.ZodObject;
  const own = AUTHOR_ONLY.filter((f) => f.type === type).map((f) => [f.field, true] as const);
  try {
    return schema.omit({ type: true, ...Object.fromEntries(own) });
  } catch {
    return schema;
  }
}

export function operationEntries(): OperationEntry[] {
  return (Object.entries(OPERATIONS) as Array<[OperationType, Offered | { out: string }]>).flatMap(([type, o]) => {
    if ('out' in o) return [];
    const [title, keywords] = o;
    const author = AUTHOR(type);
    const said = (OPERATION_SCHEMAS[type] as z.ZodType).description;
    const summary = said ? (said.length > 300 ? `${title}. ${said.slice(0, said.indexOf('. ') + 1)}`.trim() : said) : `${title}.`;
    return [
      {
        id: type,
        type,
        kind: 'operation',
        title,
        summary,
        ...(said && said !== summary ? { detail: said } : {}),
        effect: 'edit',
        area: AREA[OPERATION_POLICY[type].domain],
        schema: fieldsOf(type),
        ...(CODE_OPERATIONS.has(type) ? { code: true } : {}),
        ...(author ? { author: true, liveOnly: true } : {}),
        ...(keywords ? { keywords: keywords.split(' ') } : {})
      } satisfies OperationEntry
    ];
  });
}

export const toOperation = (entry: OperationEntry, input: Record<string, unknown>) => ({ ...input, type: entry.type }) as EditOperation;
