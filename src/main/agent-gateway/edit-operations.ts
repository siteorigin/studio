/**
 * The catalogue's raw edit operations: one entry for each operation of the edit pipeline (shared/ops.ts), for the
 * precise change no checked tool makes. Typed over every operation, so a new one does not compile until it is offered
 * here or left out with a reason.
 */
import { z } from 'zod';
import { CODE_CANVAS, CODE_MOTION_SHORT, CODE_SOURCE_BASICS } from '@agent/code-guidance';
import { CODE_DEFINITION_ID, PROJECT_DEFINITION_ID } from '@shared/component-ids';
import { OPERATION_SCHEMAS, type EditOperation, type OperationType } from '@shared/ops';
import { OPERATION_POLICY, type OperationDomain } from '@shared/operation-policy';
import { CODE_OPERATIONS } from '@pipeline/developer-mode';
import type { Area, Entry } from './catalogue';

export interface OperationEntry extends Entry {
  kind: 'operation';
  type: OperationType;
  /** Group collection and entry operations under their own exact grant. */
  collection?: true;
}

/** Fields that say the author did something themselves, which no agent says for them: the assistant doesn't take them either. */
export const AUTHOR_ONLY: ReadonlyArray<{ type: OperationType; field: string; set: (value: unknown) => boolean; why: string }> = [
  ...(['page.create', 'page.update'] as const).map((type) => ({
    type,
    field: 'liveAddress',
    set: (v: unknown) => v !== undefined,
    why: 'the importer records a page’s original live address. Use redirect.add for an old address.'
  })),
  {
    type: 'page.update',
    field: 'importedFrom',
    set: (v) => v !== undefined,
    why: 'only the importer records where a page came from.'
  },
  {
    type: 'redirect.add',
    field: 'oldUrl',
    set: (v) => v !== undefined,
    why: 'the importer records the original website. Give the old path in from.'
  },
  {
    type: 'collection.update',
    field: 'sourceId',
    set: (v) => v !== undefined,
    why: 'the author detaches a collection from its source in the editor.'
  },
  {
    type: 'collection.update',
    field: 'bringLinksHome',
    set: (v) => v !== undefined,
    why: 'the author decides where links go when detaching a collection.'
  },
  ...(['entry.create', 'entry.update'] as const).map((type) => ({
    type,
    field: 'imported',
    set: (v: unknown) => v !== undefined,
    why: 'only the importer records where an entry came from.'
  })),
  {
    type: 'asset.remove',
    field: 'fontUses',
    set: (v) => v !== undefined,
    why: 'the author decides how to replace a font in use, in Assets.'
  },
  {
    type: 'instance.swapComponent',
    field: 'allowDrops',
    set: (v) => v !== undefined,
    why: 'choose a component with room for the content, or explicitly clear the fields the user wants removed first.'
  },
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

/** What each operation is called, or `{ out }`: why an agent isn't offered it. */
const OPERATIONS: Record<OperationType, Offered | { out: string }> = {
  'page.create': ['Create a page', 'blank empty draft unpublished'],
  'page.update': [
    'Change a page’s title, URL, default menu label or settings',
    'rename url address route draft seo password header footer'
  ],
  'page.duplicate': ['Duplicate a page', 'draft copy clone unpublished'],
  'page.reorder': ['Reorder pages'],
  'page.remove': ['Delete a page', 'links replacement'],
  'page.setHeaderMenu': ['Choose the header menu’s pages', 'navigation'],
  'page.setHome': ['Choose the home page', 'homepage'],
  'node.insert': ['Insert an element or component', 'section heading text image button container'],
  'pattern.insert': ['Insert a theme pattern', 'ready-made section'],
  'theme.applyVariation': ['Apply a style variation', 'palette look preset'],
  'node.remove': ['Remove an element', 'section'],
  'node.removeKeepContent': ['Remove a container, keep its content', 'unwrap'],
  'node.move': ['Move an element or section', 'up down position above below reposition'],
  'node.wrap': ['Group elements in a container', 'wrap'],
  'node.unwrap': ['Ungroup a container'],
  'node.duplicate': ['Duplicate an element', 'section'],
  'node.copy': ['Copy an element or section to another page', 'duplicate other page'],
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
  'token.set': ['Set a design token', 'site styles brand color spacing radius font scale'],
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
  'site.update': [
    'Change site settings',
    'name logo favicon head code visitor cookie banner consent language search 404 visibility coming soon'
  ],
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
  'component.makeUnique': ['Make a placement its own component', 'independent copy customize unique'],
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
  'collection.createTerm': ['Add a category or tag', 'taxonomy category tag tags'],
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
  'asset.update': ['Change a library file’s details', 'name alt text caption group library image suggestion'],
  'asset.remove': ['Delete a library file', 'image unused'],
  'asset.replace': ['Replace a library image or file everywhere', 'swap logo asset'],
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

// Unlike a single editor gesture, an external batch can name an object and then immediately build on it.
// Describe those choices in terms a caller can use. Keep the original field validators.
const placeholderPrices = 'Paths of placeholder prices supplied with this write, such as "plans[0].price", for the author to check.';
const batchId = (prefix: string, example: string) =>
  `To refer to it later in this batch, choose a fresh ID like ${prefix}${example} (${prefix} followed by 4 to 32 lowercase letters or digits). Omit for automatic assignment.`;
const newNodeId = batchId('n_', 'schedule');
const FIELD_HELP: Partial<Record<OperationType, Record<string, string>>> = {
  'page.create': { pageId: batchId('pg_', 'weekend') },
  'page.update': {
    navLabel: 'Default label when adding this page to a menu. For an existing link use edit_list on the header or footer.',
    linksTo:
      'When making a draft, redirect links from published pages to this published page ID. Links on drafts and in synced entries stay as they are.',
    dropMenuItems: 'When making a draft, remove its header and footer menu items.'
  },
  'page.duplicate': { translation: 'Link the copy as a translation of this page in the chosen language, with its own address.' },
  'node.insert': {
    newNodeId,
    startStyles:
      'Starting styles for a basic element, by size and state. These are the styles Reset restores. Use node.setStyle for overrides.',
    samplePrices: placeholderPrices
  },
  'node.duplicate': {
    newNodeId,
    index: 'Zero-based position of the copy among its siblings. Defaults to just after the original.'
  },
  'instance.setProp': { samplePrices: placeholderPrices },
  'site.update': { adoptDetail: 'Keep the listed occurrences of the new email or phone number linked to Site details as it changes.' },
  'shell.localize': {
    newNodeIds: 'Fresh IDs for the top-level copies in order. Use n_ followed by 4 to 32 lowercase letters or digits, as in n_schedule.'
  },
  'component.create': {
    definitionId: 'Choose a fresh ID such as proj.offer-card-k3j9x to place it later in this batch. Otherwise Studio assigns one.'
  },
  'component.createCode': {
    definitionId:
      'Choose a fresh ID such as code.print-schedule-x3j9p to place this component later in the same batch. Otherwise Studio assigns one.',
    source: `${CODE_SOURCE_BASICS} ${CODE_CANVAS} ${CODE_MOTION_SHORT} Place the component with node.insert using the chosen or returned definitionId. Inspect the placement with studio_look. To revise the shared source, use read_source and apply_source_patch with its hash.`
  },
  'entry.create': { entryId: batchId('en_', 'workshop') }
};

/** The operation's fields without its type, which is the entry's ID, or fields reserved for Studio. */
function fieldsOf(type: OperationType): z.ZodType {
  const schema = OPERATION_SCHEMAS[type] as unknown as z.ZodObject;
  const own = AUTHOR_ONLY.filter((f) => f.type === type).map((f) => [f.field, true] as const);
  const fields = schema.omit({ type: true, ...Object.fromEntries(own) }).strict();
  const help = FIELD_HELP[type];
  if (!help) return fields;
  const overrides = Object.entries(help).map(([key, description]) => {
    const field =
      (type === 'component.create' || type === 'component.createCode') && key === 'definitionId'
        ? z
            .string()
            .regex(type === 'component.createCode' ? CODE_DEFINITION_ID : PROJECT_DEFINITION_ID)
            .optional()
        : (fields.shape[key] as z.ZodType);
    return [key, field.describe(description)];
  });
  return fields.extend(Object.fromEntries(overrides));
}

export function operationEntries(): OperationEntry[] {
  return (Object.entries(OPERATIONS) as Array<[OperationType, Offered | { out: string }]>).flatMap(([type, o]) => {
    if ('out' in o) return [];
    const [title, keywords] = o;
    const collection = type.startsWith('collection.') || type.startsWith('entry.');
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
        ...(collection ? { collection: true } : {}),
        ...(keywords ? { keywords: keywords.split(' ') } : {})
      } satisfies OperationEntry
    ];
  });
}

export const toOperation = (entry: OperationEntry, input: Record<string, unknown>) => ({ ...input, type: entry.type }) as EditOperation;
