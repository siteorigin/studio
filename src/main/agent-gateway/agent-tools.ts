/**
 * The catalogue's checked tools: the ones Studio's own assistant builds sites with (src/agent/tools.ts), offered to a
 * connected agent under the same names, since their own descriptions and refusals name each other by them.
 */
import { z } from 'zod';
import { TARGET } from './surface';
import { DESCRIPTIONS } from '@agent/tool-descriptions';
import { PREVIEW_LAYOUT_ARGS } from '@agent/layout-args';
import { TOOL_ARGS, type ToolName } from '@agent/tool-args';
import type { SelectionTarget } from '@agent/selection';
import type { Area, Effect, Entry } from './catalogue';

export interface ToolEntry extends Entry {
  kind: 'tool';
  tool: ToolName;
  /** It works on one element, which the call names. */
  targeted?: true;
}

interface Row {
  /** The entry's ID, when the tool's own name wouldn't make sense to an agent. */
  id?: string;
  title: string;
  effect: Effect;
  area: Area;
  keywords?: string;
  related?: string[];
  summary?: string;
  code?: true;
  liveOnly?: true;
  targeted?: true;
}

const TOOLS: Partial<Record<ToolName, Row>> = {
  read_project: {
    title: 'Read the site and its page index',
    effect: 'read',
    area: 'project',
    keywords: 'overview structure summary list pages inventory routes drafts unpublished website tokens catalog icons',
    related: ['read_page', 'search_components']
  },
  read_page: {
    title: 'Read a page and its sections',
    effect: 'read',
    area: 'page',
    keywords: 'page sections content nodes structure homepage',
    related: ['inspect_element', 'studio_look']
  },
  inspect_element: {
    title: 'Inspect an element or section',
    effect: 'read',
    area: 'page',
    keywords: 'selected section inside node properties fields editable part parts variants header footer where value comes from',
    related: ['set_text', 'inspect_styles', 'style_element', 'find_references']
  },
  read_layout: {
    title: 'Read a collection’s layout',
    effect: 'read',
    area: 'content',
    keywords: 'post template archive',
    related: ['edit_collection_layout']
  },
  search_components: {
    title: 'Find a component',
    effect: 'read',
    area: 'component',
    keywords:
      'contact form section hero pricing features testimonials theme library available insert embed map directions video youtube vimeo player',
    related: ['read_component', 'upsert_page_with_sections']
  },
  read_component: {
    title: 'Read a component’s contract',
    effect: 'read',
    area: 'component',
    keywords: 'editable properties fields variants slots schema shared text labels defaults bindings overrides',
    related: ['find_references']
  },
  search_assets: {
    title: 'Find a library file',
    summary:
      'Find library files by name or description. Continue with offset from nextOffset. Use view_asset to see a library image by assetId.',
    effect: 'read',
    area: 'media',
    keywords: 'photos documents video fonts unused',
    related: ['view_asset', 'find_references', 'import_files', 'asset.update']
  },
  search_site_content: {
    title: 'Search the site’s words',
    effect: 'read',
    area: 'content',
    keywords: 'text across pages occurrences mentions sentence search telephone',
    related: ['replace_site_text', 'revise_site_text'],
    summary: 'Find words on the site: every page, post, component, the header and footer and SEO fields that hold them, with where each is.'
  },
  locate_field: { title: 'Where something is set', effect: 'read', area: 'app', keywords: 'inspector label setting tell the author' },
  list_collection_entries: {
    title: 'List a collection’s entries',
    effect: 'read',
    area: 'content',
    keywords: 'posts drafts unpublished missing excerpts sources batch',
    related: ['read_collection_entry', 'upsert_collection_entry', 'draft_site_copy']
  },
  read_collection_entry: {
    title: 'Read a post or entry',
    effect: 'read',
    area: 'content',
    keywords: 'full text body',
    related: ['edit_entry_text', 'upsert_collection_entry']
  },
  read_site_authors: {
    title: 'Read the authors',
    effect: 'read',
    area: 'content',
    keywords: 'byline bio people credit',
    related: ['update_site_authors']
  },
  inspect_layout: {
    title: 'Measure a page',
    summary:
      'Measure a page, collection index or entry (including drafts by entryId). Use a viewport preset or exact CSS pixel width. Pass refs for boxes and spacing. Add computed for typography, text wrapping, colors, grid tracks and image crops.',
    effect: 'read',
    area: 'check',
    keywords:
      'overflow clipping text contrast readability tap target width responsive gap bounds bounding box position computed CSS resolved font size line height browser grid tracks',
    related: ['compare_layout', 'studio_look', 'validate_project']
  },
  inspect_component: {
    title: 'Stress-test a component',
    effect: 'read',
    area: 'check',
    keywords: 'long empty content variants isolated preview layout phone unplaced proposal fix overflow contrast repair',
    summary:
      'Check a component on phones and desktop with different content and variants. Pass proposal to test unsaved designs. Use suggestRepairs for verified phone fixes, optionally limited to width or contrast.',
    related: ['read_component', 'inspect_layout', 'node.setStyle']
  },
  validate_project: {
    title: 'Check the project',
    effect: 'read',
    area: 'check',
    keywords: 'errors warnings broken links launch ready project health',
    related: ['audit_seo', 'audit_performance', 'check_launch'],
    summary:
      'Check the saved project, or one page, for problems: broken links, missing files, invalid content, contrast and layout at each size.'
  },
  audit_seo: {
    title: 'Audit SEO',
    effect: 'read',
    area: 'seo',
    keywords: 'search engines seo visibility ranking google launch descriptions ai readiness metadata'
  },
  audit_performance: { title: 'Audit page speed', effect: 'read', area: 'check', keywords: 'bytes images launch' },
  fetch_web_page: { title: 'Read a web page', effect: 'read', area: 'content', keywords: 'website competitor old site scrape' },
  map_website: { title: 'Map a website', effect: 'read', area: 'content', keywords: 'old site rebuild sitemap crawl' },
  inspect_website: {
    title: 'Inspect another website’s design',
    effect: 'read',
    area: 'design',
    keywords: 'reference inspiration colors screenshot public'
  },
  list_endpoints: { title: 'List API endpoints', effect: 'read', area: 'code', code: true },
  read_endpoint: { title: 'Read an API endpoint', effect: 'read', area: 'code', code: true },
  read_source: {
    title: 'Read a component’s code',
    effect: 'read',
    area: 'code',
    code: true,
    keywords: 'svelte find search exact selector lines',
    related: ['apply_source_patch']
  },
  list_shopify_catalogue: { title: 'List the shop’s products', effect: 'read', area: 'shop', keywords: 'shopify collections' },
  inspect_unresolved_shopify_bindings: {
    title: 'Find unmatched products',
    effect: 'read',
    area: 'shop',
    keywords: 'shopify broken missing lost connection'
  },
  inspect_source_sample: {
    title: 'Read an external source’s sample',
    effect: 'read',
    area: 'data',
    keywords: 'api json feed airtable sanity'
  },

  replace_site_text: {
    title: 'Replace words across the site',
    effect: 'edit',
    area: 'content',
    keywords: 'rename everywhere email phone',
    related: ['search_site_content', 'revise_site_text']
  },
  upsert_page_with_sections: {
    title: 'Build or change a page',
    effect: 'edit',
    area: 'page',
    keywords: 'contact form gallery faq hero landing homepage about whole section content create',
    related: ['search_components', 'read_component']
  },
  update_site_brand: {
    title: 'Change the site’s brand',
    effect: 'edit',
    area: 'design',
    keywords:
      'colors fonts logo name rename website theme tokens dark palette toggle switch corner radius 404 missing entrance motion section business contact email telephone',
    summary:
      'Set the site name, shared contact details, palette, heading and body fonts, type scale, section entrances or missing page message.'
  },
  update_page_seo: {
    title: 'Change a page’s SEO',
    effect: 'edit',
    area: 'seo',
    keywords: 'search description sharing image noindex title browser social preview'
  },
  update_site_seo: {
    title: 'Change the site’s SEO',
    effect: 'edit',
    area: 'seo',
    keywords: 'public url crawlers identity robots',
    summary: 'Set the public URL, how search engines and AI crawlers may use the site, and the business or person it is about.'
  },
  update_archive_seo: { title: 'Change an archive’s SEO', effect: 'edit', area: 'seo', keywords: 'blog index category' },
  delete_page: { title: 'Delete a page', effect: 'edit', area: 'page', keywords: 'links redirect', related: ['manage_redirects'] },
  manage_pages: {
    title: 'Organize pages',
    effect: 'edit',
    area: 'page',
    keywords: 'reorder draft duplicate order menu home'
  },
  manage_redirects: { title: 'Manage redirects', effect: 'edit', area: 'page', keywords: 'old address' },
  upsert_managed_component: {
    title: 'Design a component',
    effect: 'edit',
    area: 'component',
    keywords: 'custom reusable own section',
    related: ['inspect_component']
  },
  upsert_collection_entry: {
    title: 'Write a post or entry',
    effect: 'edit',
    area: 'content',
    keywords: 'add create new draft unpublished publish blog markdown excerpt summary title retitle',
    summary: 'Create or update one article or collection entry. Send just the fields to change, including title, excerpt or body.',
    related: ['read_collection_entry', 'edit_entry_text']
  },
  edit_entry_text: {
    title: 'Edit an article paragraph',
    effect: 'edit',
    area: 'content',
    keywords: 'post entry text body paragraphs blocks insert append remove replace',
    summary:
      'Read the block with read_collection_entry first. Give the same collectionId and entryId to replace, insert or remove a paragraph. Use write only for the whole article.',
    related: ['read_collection_entry', 'upsert_collection_entry']
  },
  reorder_collection_entries: { title: 'Reorder entries', effect: 'edit', area: 'content' },
  update_collection_term: { title: 'Change a category or tag', effect: 'edit', area: 'content', keywords: 'taxonomy term' },
  define_collection: {
    title: 'Create or shape a collection',
    effect: 'edit',
    area: 'content',
    keywords: 'fields team menu portfolio blog setup archive pagination size per feed RSS',
    summary:
      'Create a collection or change its fields, archive page size, sorting or RSS feed. For one article use upsert_collection_entry.'
  },
  connect_collection_list: { title: 'Show a collection on a page', effect: 'edit', area: 'content', keywords: 'latest posts loop dynamic' },
  update_site_authors: { title: 'Change the authors', effect: 'edit', area: 'content', keywords: 'byline bio' },
  edit_collection_layout: {
    title: 'Change a collection’s layout',
    effect: 'edit',
    area: 'content',
    keywords: 'post template archive display displayed',
    related: ['read_layout']
  },
  update_theme_component: { title: 'Update a theme component', effect: 'edit', area: 'design', keywords: 'newer version' },
  update_theme_release: { title: 'Update the theme', effect: 'edit', area: 'design', keywords: 'newer version release' },
  update_project_brief: { title: 'Change the project brief', effect: 'edit', area: 'project', keywords: 'notes description background' },
  update_project_tasks: { title: 'Change the to-do list', effect: 'edit', area: 'project', keywords: 'tasks todo' },
  apply_source_patch: {
    title: 'Patch a Svelte component file',
    summary: 'Change a component’s code using expectedHash from read_source. Set revision on studio_edit once for the whole batch.',
    effect: 'edit',
    area: 'code',
    keywords: 'svelte patch file',
    code: true,
    related: ['read_source']
  },

  style_selected_element: {
    id: 'style_element',
    title: 'Style an element',
    effect: 'edit',
    area: 'design',
    targeted: true,
    keywords:
      'phone tablet desktop responsive size font weight line height letter spacing color background border shadow hover hide grid columns stack cards focal point objectPosition alignment center corner radius equal position sticky',
    summary:
      'Style a placement or one of its parts locally. To stack cards inside a component, use its grid part from inspect_element with scope "phone" and columns 1. Use stack_grid to reorder children of a plain grid.',
    related: ['stack_grid', 'inspect_element', 'node.setStyle']
  },
  stack_selected_grid: {
    id: 'stack_grid',
    title: 'Stack a grid',
    effect: 'edit',
    area: 'design',
    targeted: true,
    keywords: 'phone cards one per row responsive single column layout',
    summary:
      'Stack the children of a plain grid in one column at one screen size, in the visual order given, and leave the other sizes as they are. For a grid inside a placed component (its cards), use style_element on that part (inspect_element lists it) with columns 1 at scope "phone".',
    related: ['style_element']
  },
  set_selected_text: {
    id: 'set_text',
    title: 'Change an element’s words',
    effect: 'edit',
    area: 'content',
    targeted: true,
    keywords: 'header footer copyright typo heading card title button label correct alt alternative',
    summary:
      'Replace one text field. For a canvas selection, copy editor.selected.target from studio_context and use a key from editor.selected.text as field. Give the complete new text.',
    related: ['set_content', 'replace_site_text']
  },
  update_selected_props: {
    id: 'set_content',
    title: 'Change an element’s content',
    effect: 'edit',
    area: 'content',
    targeted: true,
    keywords:
      'header footer menu link properties image variant alt cta button label destination point hero split proportions breadcrumbs half tab window',
    related: ['inspect_element']
  },
  edit_selected_list: {
    id: 'edit_list',
    title: 'Change a list’s items',
    effect: 'edit',
    area: 'content',
    targeted: true,
    keywords:
      'header footer menu label navigation link card item feature add append remove reorder swap pricing price package plan tier fee faq question answer testimonial team member staff',
    summary:
      'Copy the item ID from read_page or inspect_element into target.itemId. Send just the changed fields. For an existing menu label, update the link in the header or footer links list. Use index only for a move or insert destination, starting at 0.',
    related: ['inspect_element', 'set_text']
  },
  edit_selected_table: {
    id: 'edit_table',
    title: 'Change a table',
    effect: 'edit',
    area: 'content',
    targeted: true,
    keywords: 'cell row column'
  },

  import_remote_image: {
    title: 'Import an image from the web',
    effect: 'edit',
    area: 'media',
    liveOnly: true,
    keywords: 'download url',
    related: ['import_files', 'search_stock_photos']
  },
  insert_saved_component: {
    title: 'Insert a saved component',
    effect: 'edit',
    area: 'component',
    liveOnly: true,
    keywords: 'personal library reuse'
  },
  write_source_converter: {
    title: 'Map an external source’s fields',
    effect: 'edit',
    area: 'data',
    liveOnly: true,
    keywords: 'converter api'
  },
  connect_external_source: {
    title: 'Connect an external source',
    effect: 'edit',
    area: 'data',
    liveOnly: true,
    keywords: 'api json feed sync airtable'
  },
  sync_external_source: { title: 'Sync an external source', effect: 'edit', area: 'data', liveOnly: true, keywords: 'refresh pull' },
  remove_external_source: { title: 'Disconnect an external source', effect: 'edit', area: 'data', liveOnly: true },
  create_endpoint: { title: 'Create an API endpoint', effect: 'edit', area: 'code', code: true, liveOnly: true },
  update_endpoint: { title: 'Change an API endpoint', effect: 'edit', area: 'code', code: true, liveOnly: true },
  delete_endpoint: { title: 'Delete an API endpoint', effect: 'edit', area: 'code', code: true, liveOnly: true },
  declare_endpoint_variables: {
    title: 'Declare endpoint variables',
    effect: 'edit',
    area: 'code',
    code: true,
    liveOnly: true,
    keywords: 'environment secret names'
  },
  connect_shopify_demo: { title: 'Connect the demo shop', effect: 'edit', area: 'shop', liveOnly: true, keywords: 'shopify try' },
  bind_shopify_product: { title: 'Choose a product to show', effect: 'edit', area: 'shop', liveOnly: true, keywords: 'shopify' },
  bind_shopify_collection: { title: 'Choose a shop collection to show', effect: 'edit', area: 'shop', liveOnly: true, keywords: 'shopify' },
  install_shopify_endpoints: {
    title: 'Install the shop’s endpoints',
    effect: 'edit',
    area: 'shop',
    code: true,
    liveOnly: true,
    keywords: 'shopify cart checkout'
  },
  // Asks a server the site names, on this computer: not an edit, and not a plain read either.
  test_endpoint: { title: 'Test an API endpoint', effect: 'act', area: 'code', code: true, keywords: 'request response' }
};

/** The assistant's tools a connected agent isn't offered, and why. The coverage test holds the two lists to every tool. */
export const TOOLS_LEFT_OUT: Partial<Record<ToolName, string>> = {
  apply_operations: 'Send each operation as its own {operation, input} in one studio_edit. Studio checks and saves the batch together.',
  ask_siteorigin_help: 'read_help and search_help read the documentation itself, with no second model.',
  request_clarification: 'The agent asks its own user.',
  request_wider_scope: 'The agent is not held to a selection.',
  request_tools: 'studio_find and studio_describe do this.',
  open_page: 'show_in_editor opens a page.',
  open_in_editor: 'show_in_editor opens a page; its other views follow the chat.',
  set_preview: 'show_in_editor sets the canvas.',
  step_history: 'undo and redo step History.',
  save_version: 'save_version, the editor’s own request, saves one.',
  list_versions: 'list_versions, the gateway’s own, lists them.',
  review_version: 'review_version, the editor’s own request, compares one.',
  restore_version: 'restore_version, the editor’s own request, restores one.',
  list_review_editions: 'list_review_editions, the editor’s own request, lists them.',
  capture_review_edition: 'capture_review_edition, the editor’s own request, captures one.',
  list_notes: 'list_notes, the editor’s own request, lists them.',
  pin_note: 'add_note, the editor’s own request, pins one.',
  resolve_notes: 'resolve_note, the editor’s own request, resolves one.',
  save_component_to_library: 'save_component_to_library, the editor’s own request, saves one.',
  place_attached_component: 'It places what an author attached to a chat message.',
  read_attached_file: 'It reads what an author attached to a chat message.',
  create_download: 'It attaches a file to a chat reply; an agent writes its own files.',
  propose_design_directions: 'It makes cards for a chat reply.',
  inspect_variation: 'It reads a design a chat message names.',
  consult_frontier: 'It asks a second model.',
  write_component_code: 'It asks a second model; the agent writes the code itself with apply_source_patch.',
  describe_image: 'Use view_asset with the assetId from search_assets to inspect the picture directly.',
  edit_section: 'It works from the last page a small model read; set_content and edit_list do the same by ID.',
  rewrite_page_copy: 'It works from the last page a small model read; set_text does the same by ID.',
  add_section: 'It works from the last page a small model read; upsert_page_with_sections does the same.',
  move_section: 'It works from the last page a small model read; node.move does the same by ID.',
  set_selected_style: 'style_element does this and more.',
  set_selected_button: 'set_content sets a button’s label and link.',
  set_selected_colors: 'style_element sets both.',
  edit_definition_node:
    'It follows a component open in the chat; upsert_managed_component and node operations with owner kind "component" do the same.',
  bind_definition_field: 'node.setBinding does this.',
  manage_component_prop: 'component.setPropSchema and its neighbors do this.',
  manage_component_state: 'component.setState and its neighbors do this.',
  set_component_placement: 'component.setInsertAs does this.',
  style_definition_element: 'node.setStyle with owner kind "component" does this.',
  add_definition_variant: 'component.setVariant does this.',
  insert_definition_node: 'node.insert with owner kind "component" does this.',
  remove_definition_node: 'node.remove with owner kind "component" does this.'
};

export function selectionOf(raw: unknown): SelectionTarget | string {
  const r = TARGET.safeParse(raw);
  if (!r.success) return `target: ${r.error.issues.map((i) => `${i.path.join('.') || 'it'}: ${i.message}`).join('; ')}`;
  const { pageId, owner, nodeId, partId, itemId } = r.data;
  if (!pageId === !owner) return 'target: name either pageId or owner.';
  return {
    owner: owner ?? { kind: 'page', id: pageId! },
    nodeId,
    ...(partId ? { partId } : {}),
    ...(itemId ? { itemId } : {})
  } as SelectionTarget;
}

/** Said in an agent's terms: it names the element, where the assistant is told which one is selected. */
const reworded = (text: string) =>
  text
    .replace(/\b[Tt]he selected element\b/g, (m) => (m[0] === 'T' ? 'The target element' : 'the target element'))
    .replace('You cannot see image contents.', '')
    .trim()
    .replace(/\bstyle_selected_element\b/g, 'style_element')
    .replace(/\bupdate_selected_props\b/g, 'set_content')
    .replace(/\bedit_selected_list\b/g, 'edit_list')
    .replace(/ Call it at most once per step[^.]*\.[^.]*without the user replying\./, '');

/** A first sentence or two for a list, and the rest for describe. */
function split(text: string): { summary: string; detail?: string } {
  if (text.length <= 240) return { summary: text };
  const at = text.slice(0, 240).lastIndexOf('. ');
  const cut = at > 40 ? at + 1 : text.indexOf('. ', 40) + 1;
  return cut > 0 && cut < text.length ? { summary: text.slice(0, cut), detail: text.slice(cut).trim() } : { summary: text };
}

// The editor pins this tool to an open article. A connected agent names the
// same keys it used to read the entry, independent of the author's selection.
export const entryTextInput = TOOL_ARGS.edit_entry_text.extend(
  TOOL_ARGS.read_collection_entry.pick({ collectionId: true, entryId: true }).shape
);

export function agentToolEntries(): ToolEntry[] {
  return (Object.entries(TOOLS) as Array<[ToolName, Row]>).map(([tool, row]) => {
    const said = row.summary ? { summary: row.summary, detail: reworded(DESCRIPTIONS[tool]) } : split(reworded(DESCRIPTIONS[tool]));
    let schema = (tool === 'inspect_layout' ? PREVIEW_LAYOUT_ARGS : TOOL_ARGS[tool]) as unknown as z.ZodObject;
    if (tool === 'edit_entry_text') schema = entryTextInput;
    // The gateway binds each change to the project it was read from, so no call repeats the revision.
    if (schema instanceof z.ZodObject && 'expectedRevision' in schema.shape) schema = schema.omit({ expectedRevision: true });
    if (schema instanceof z.ZodObject && 'scope' in schema.shape && tool === 'apply_source_patch') schema = schema.omit({ scope: true });
    if (row.targeted) {
      // The target names the part and item, once.
      const twice = (['partId', 'itemId'] as const).filter((k) => k in schema.shape);
      schema = schema.omit(Object.fromEntries(twice.map((k) => [k, true])) as Record<string, true>).extend({ target: TARGET });
    }
    // A key that isn't one is said, never dropped: a misplaced one would change something else.
    if (schema instanceof z.ZodObject) schema = schema.strict();
    return {
      id: row.id ?? tool,
      kind: 'tool',
      tool,
      title: row.title,
      ...said,
      effect: row.effect,
      area: row.area,
      schema,
      ...(row.code ? { code: true } : {}),
      ...(row.liveOnly ? { liveOnly: true } : {}),
      ...(row.targeted ? { targeted: true } : {}),
      ...(row.keywords ? { keywords: row.keywords.split(' ') } : {}),
      ...(row.related ? { related: row.related } : {})
    } satisfies ToolEntry;
  });
}

/** The tool's own arguments, with what the gateway knows filled in. */
export function toolInput(entry: ToolEntry, input: Record<string, unknown>, revision: number): Record<string, unknown> {
  const shape = (TOOL_ARGS[entry.tool] as { shape?: Record<string, unknown> }).shape ?? {};
  const { target, ...own } = input;
  const at = (target ?? {}) as Record<string, unknown>;
  return {
    ...(entry.targeted ? own : input),
    ...(entry.targeted && at.partId && 'partId' in shape ? { partId: at.partId } : {}),
    ...(entry.targeted && at.itemId && 'itemId' in shape ? { itemId: at.itemId } : {}),
    ...('expectedRevision' in shape ? { expectedRevision: revision } : {}),
    // The whole site is the agent's to change; what it did change is reported from what landed.
    ...(entry.tool === 'apply_source_patch' ? { scope: { kind: 'site' } } : {})
  };
}
