/**
 * The agent gateway's catalogue (src/main/agent-gateway): everything the app can do is offered to a connected agent or
 * left out for a reason, each operation says enough to be chosen and called, and ordinary words find it.
 */
import { describe, expect, it } from 'vitest';
import Ajv2020 from 'ajv/dist/2020.js';
import { TOOL_ARGS, type ToolName } from '@agent/tool-args';
import { IPC, type IpcChannel } from '@shared/ipc-contract';
import { OPERATION_SCHEMAS } from '@shared/ops';
import { AREAS, jsonSchema } from '../../src/main/agent-gateway/catalogue';
import { Discovery } from '../../src/main/agent-gateway/discovery';
import { agentToolEntries, TOOLS_LEFT_OUT } from '../../src/main/agent-gateway/agent-tools';
import { operationEntries, OPERATIONS_LEFT_OUT } from '../../src/main/agent-gateway/edit-operations';
import { discoverableEntries, makeCatalogue } from '../../src/main/agent-gateway/gateway';
import { CHANNELS_LEFT_OUT, REQUESTS } from '../../src/main/agent-gateway/studio-requests';
import { INSTRUCTIONS, SURFACE } from '../../src/main/agent-gateway/surface';

const catalogue = makeCatalogue();
const entries = catalogue.all();

describe('coverage', () => {
  it('offers every assistant tool or says why not, never both', () => {
    const offered = new Set<string>(agentToolEntries().map((e) => e.tool));
    for (const tool of Object.keys(TOOL_ARGS) as ToolName[])
      expect([tool, offered.has(tool), Object.hasOwn(TOOLS_LEFT_OUT, tool)]).toEqual([tool, offered.has(tool), !offered.has(tool)]);
    for (const tool of Object.keys(TOOLS_LEFT_OUT)) expect(Object.keys(TOOL_ARGS)).toContain(tool);
  });

  it('offers every edit operation or says why not', () => {
    const offered = new Set<string>(operationEntries().map((e) => e.type));
    expect(Object.keys(OPERATION_SCHEMAS).filter((t) => offered.has(t) === OPERATIONS_LEFT_OUT.has(t))).toEqual([]);
  });

  it('uses every request the editor makes or says why not, and names none that is gone', () => {
    const used = new Set<string>(REQUESTS.flatMap((r) => r.channels));
    const reason = (channel: string) =>
      Object.keys(CHANNELS_LEFT_OUT).some((k) => (k.endsWith('*') ? channel.startsWith(k.slice(0, -1)) : k === channel));
    const channels = Object.keys(IPC) as IpcChannel[];
    expect(channels.filter((c) => !used.has(c) && !reason(c))).toEqual([]);
    // One left out by name is not also offered, and names a channel there is.
    expect(Object.keys(CHANNELS_LEFT_OUT).filter((k) => !k.endsWith('*') && (used.has(k) || !Object.hasOwn(IPC, k)))).toEqual([]);
    expect(Object.keys(CHANNELS_LEFT_OUT).filter((k) => k.endsWith('*') && !channels.some((c) => c.startsWith(k.slice(0, -1))))).toEqual(
      []
    );
  });

  it('leaves out what takes a credential', () => {
    const used = new Set<string>(REQUESTS.flatMap((r) => r.channels));
    for (const c of [
      'ai:setKey',
      'figma:setToken',
      'project:hostingConnect',
      'project:gitRemoteConnect',
      'project:setSourceSecret',
      'project:hostingSetEnv'
    ])
      expect(used.has(c)).toBe(false);
  });
});

describe('contracts', () => {
  it('gives clients valid JSON Schemas they can compile and no conflicting instructions for private editor fields', () => {
    const ajv = new Ajv2020({ strict: false, validateFormats: false });
    for (const t of Object.values(SURFACE)) ajv.compile(jsonSchema(t.schema) as object);
    for (const e of entries) {
      const schema = catalogue.describe(e.id)!.input as { properties?: Record<string, unknown> };
      expect(() => ajv.compile(schema), e.id).not.toThrow();
      if (e.kind !== 'operation') continue;
      expect(schema.properties, e.id).not.toHaveProperty('type');
      expect(JSON.stringify(schema), e.id).not.toMatch(/internal:|not offered to the model|editor-only, not offered/i);
    }
    const create = ajv.compile(catalogue.describe('component.create')!.input as object);
    expect(create({ name: 'Promo', definitionId: 'proj.promo-k3j9x' })).toBe(true);
    expect(create({ name: 'Promo', definitionId: 'not a component ID' })).toBe(false);
    const code = ajv.compile(catalogue.describe('component.createCode')!.input as object);
    const draft = { name: 'Print schedule', source: '<p>Doors at 11</p>' };
    expect(code(draft)).toBe(true);
    expect(code({ ...draft, definitionId: 'code.print-schedule-x3j9p' })).toBe(true);
    for (const id of ['proj.print-schedule-x3j9p', 'code.print--schedule-x3j9p', 'code.hours', 'code.card-1234', 'code.card-ABCDE'])
      expect(code({ ...draft, definitionId: id }), id).toBe(false);
  });

  it('describes every operation with an input an agent can be sent', () => {
    for (const e of entries) {
      const d = catalogue.describe(e.id)!;
      expect(d.description.length, e.id).toBeGreaterThan(10);
      expect(AREAS, e.id).toContain(e.area);
      expect(JSON.stringify(d.input), e.id).toMatch(/"(type|anyOf|oneOf)"/);
    }
  });

  it('keeps each summary short enough for a list', () => {
    expect(entries.filter((e) => e.summary.length > 420).map((e) => [e.id, e.summary.length])).toEqual([]);
  });

  it('says how to identify an existing list item before the first write', () => {
    const update = catalogue.describe('edit_list')!;
    expect(update.description).toMatch(/target\.itemId/);
    expect(update.description).toMatch(/index.*(move|insert)/i);
    expect(update.input).toHaveProperty('properties.target.properties.itemId');
    expect(update.input).not.toHaveProperty('properties.itemId');
  });

  it('keeps what an agent reads small: eight tools, and each operation’s input', () => {
    const size = (v: unknown) => JSON.stringify(v).length;
    const surface = Object.values(SURFACE).map((t) => [t.description, jsonSchema(t.schema)]);
    expect(surface).toHaveLength(8);
    expect(size([INSTRUCTIONS, surface])).toBeLessThan(10_000);
    const big = entries.map((e) => [e.id, size(catalogue.describe(e.id))] as const).filter(([, n]) => n > 20_000);
    // A whole component and every site setting: what they take is what they are.
    expect(big.map(([id]) => id).sort()).toEqual(['site.update', 'upsert_managed_component']);
    expect(Math.max(...big.map(([, n]) => n))).toBeLessThan(50_000);
  });

  it('takes a target’s part once, and says a key that isn’t one', () => {
    const style = catalogue.get('style_element')!.schema;
    const styles = [{ property: 'columns', value: 1 }];
    const target = { pageId: 'p', nodeId: 'n', partId: 'grid' };
    expect(style.safeParse({ target, scope: 'phone', styles }).error?.issues).toBeUndefined();
    expect(style.safeParse({ target, scope: 'phone', styles, partId: 'grid' }).success).toBe(false);
  });

  it('relates only operations there are', () => {
    const known = new Set([...entries.map((e) => e.id), ...Object.keys(SURFACE)]);
    expect(entries.flatMap((e) => (e.related ?? []).filter((r) => !known.has(r)).map((r) => `${e.id} → ${r}`))).toEqual([]);
  });

  it('distinguishes a new link’s default from the label visitors already see', () => {
    const page = catalogue.describe('page.update')!;
    expect(JSON.stringify(page.input)).toMatch(/navLabel[^}]*edit_list/);
    expect(catalogue.get('edit_list')!.summary).toContain('menu label');
  });

  it('never asks an agent for the revision the gateway binds itself', () => {
    for (const e of agentToolEntries().filter((t) => t.effect === 'edit'))
      expect(JSON.stringify(catalogue.describe(e.id)!.input), e.id).not.toContain('"expectedRevision"');
  });

  it('asks before anything public or irreversible', () => {
    for (const id of ['publish_website', 'push_to_git', 'roll_back_publish', 'delete_version', 'apply_package_change', 'add_domain'])
      expect(catalogue.get(id)!.summary, id).toMatch(/user is asked first/);
  });
});

describe('finding an operation', () => {
  const discovery = new Discovery(discoverableEntries(catalogue));
  const top = (query: string, n = 3) => discovery.search(query, { limit: n }).map((f) => f.id);

  it.each([
    ['List the text fields on this component', 'read_component'],
    ['Which properties can I set on this widget?', 'read_component'],
    ['Read this component’s text fields', 'read_component'],
    ['Batch edit fields across pages', 'edit_page_fields'],
    ['Check a client’s requested edits in pinned comments', 'prepare_feedback'],
    ['Prepare the edits from our pinned notes', 'prepare_feedback'],
    ['Leave a comment for a colleague', 'add_note'],
    ['Add a comment to this page', 'add_note'],
    ['What comments did the client leave?', 'list_notes'],
    ['Which comments have not been resolved?', 'list_notes'],
    ['List the review notes', 'list_notes'],
    ['Prepare a list of changes to the wording', 'revise_site_text'],
    ['Preview these copy corrections from review notes', 'revise_site_text'],
    ['Add alternative text for a photograph', 'set_text'],
    ['Set alt text on this image', 'set_text'],
    ['Compress a photo for the web', 'make_web_copy'],
    ['Rename the current page to “Studio”', 'page.update'],
    ['Rename a saved component', 'rename_saved_component'],
    ['Check on a pending job', 'check_job'],
    ['What happened to my long running request', 'check_job'],
    ['Stop the running job', 'cancel_job'],
    ['Cancel the pending request', 'cancel_job'],
    ['Rename this page', 'page.update'],
    ['Rename my page', 'page.update'],
    ['Retitle the selected page', 'page.update'],
    ['Change the title and URL of this page', 'page.update'],
    ['Show the page titles', 'read_project']
  ])('ranks the requested action first for “%s”', (query, id) => {
    expect(top(query, 1)).toEqual([id]);
  });
  it('has something to discover in every advertised area', () => {
    for (const area of AREAS) expect(discovery.search('', { area }), area).not.toHaveLength(0);
    expect(discovery.search('documentation', { area: 'help' })[0]?.id).toBe('search_help');
    expect(discovery.search('client review', { area: 'review' }).map((x) => x.id)).toContain('export_review_sheet');
  });

  it.each([
    ['our phone number changed', 'update_site_brand'],
    ['add a map', 'search_components'],
    ['remove a testimonial', 'edit_list'],
    ['cookie banner', 'site.update'],
    ['make the columns equal width', 'style_element'],
    ['copy this section to another page', 'node.copy'],
    ['open the link in a new tab', 'set_content'],
    ['embed a youtube video', 'search_components'],
    ['make the header stick to the top', 'style_element'],
    ['round the corners', 'style_element'],
    ['center the heading', 'style_element'],
    ['make the hero shorter', 'style_element'],
    ['the text is too small on phones', 'style_element'],
    ['what changed since last week', 'list_history'],
    ['add another team member', 'edit_list'],
    ['change our telephone number', 'update_site_brand'],
    ['map the pages of this website', 'map_website'],
    ['add a Vimeo player', 'search_components'],
    ['find a video in my files', 'search_assets'],
    ['show the last few edits', 'list_history'],
    ['duplicate this block on a different page', 'node.copy'],
    ['make the subheading bigger', 'style_element'],
    ['centre this button', 'style_element'],
    ['keep this button centred', 'style_element'],
    ['centring the heading', 'style_element'],
    ['add a staff member', 'edit_list'],
    ['reset visitor consent', 'site.update']
  ])('recognises the editing intent in “%s”', (query, id) => {
    expect(top(query)[0]).toBe(id);
  });

  it.each([
    ['batch edit fields across pages', 'edit_page_fields'],
    ['update mixed list items and phone styles in one batch', 'edit_page_fields'],
    ['change several component properties on multiple pages', 'edit_page_fields'],
    ['prepare the client’s list of text changes', 'revise_site_text'],
    ['preview several copy corrections across pages', 'revise_site_text'],
    ['apply the wording revisions from a client email', 'revise_site_text'],
    ['give a colleague the source project', 'export_project'],
    ['share the editable site with my team', 'export_project'],
    ['hand off as SvelteKit source', 'export_project'],
    ['give a developer the source', 'export_project'],
    ['hand over the Studio project for editing', 'export_project'],
    ['give me the source code of this component', 'read_source'],
    ['give us the code for the selected component', 'read_source'],
    ['share the source of the custom component', 'read_source'],
    ['download the project code', 'export_project'],
    ['zip up the static files', 'export_website'],
    ['download the HTML website', 'export_website'],
    ['export HTML to send a client', 'export_website'],
    ['export the website for my team', 'export_website'],
    ['send the statically rendered site to the client', 'export_website'],
    ['save a round of screenshots for client approval', 'capture_review_edition'],
    ['hand off the selection to the assistant', 'show_in_editor'],
    ['find a selector in the code', 'read_source'],
    ['find the exact CSS in a custom component', 'read_source'],
    ['fix the component code', 'apply_source_patch'],
    ['patch the Svelte file', 'apply_source_patch'],
    ['patch a server file', 'patch_code_file'],
    ['replace text in a project file', 'patch_code_file']
  ])('distinguishes handoff, static export and code work for “%s”', (query, id) => {
    expect(top(query, 1)).toEqual([id]);
  });

  it('does not treat a question about Developer mode as a request to export the project', () => {
    expect(top('developer mode')).not.toContain('export_project');
  });

  it.each([
    ['rename the website to “Bell Street Auctions”', 'update_site_brand'],
    ['change the shared business email and its mail links', 'update_site_brand'],
    ['give visitors a switch between light and dark', 'update_site_brand'],
    ['stop the sections fading in when they come into view', 'update_site_brand'],
    ['what visitors see on a page that does not exist', 'update_site_brand'],
    ['call the page at /location/ “Visit us”', 'page.update'],
    ['make a draft copy of /plans/ called “New terms”', 'page.duplicate'],
    ['change the preview when people share /classes/', 'update_page_seo'],
    ['add a trail of parent pages above the introduction', 'set_content'],
    ['change the suggested alt text in the image library', 'asset.update'],
    ['retitle a piece in my collection', 'upsert_collection_entry'],
    ['replace just one article paragraph', 'edit_entry_text'],
    ['insert a paragraph into a post', 'edit_entry_text'],
    ['give the article a short teaser', 'upsert_collection_entry'],
    ['add “Spring menu” to the tags available in “news”', 'collection.createTerm'],
    ['set the 404 message and the missing page heading', 'update_site_brand'],
    ['switch off section entrance animations across the site', 'update_site_brand'],
    ['change the menu label for /workshops/', 'page.update'],
    ['change the navigation label of /about/ to “Our potters”', 'edit_list'],
    ['set the menu label for /people/ to “Tutors”', 'edit_list'],
    ['rename the page /spring/', 'page.update'],
    ['duplicate this page as a draft', 'page.duplicate'],
    ['give me an empty draft page at /pilates/', 'page.create'],
    ['set a browser title on this page', 'update_page_seo'],
    ['change the link preview title and description', 'update_page_seo'],
    ['change the link preview title and summary on /team/ to “Our recent posts” and “Meet the authors”', 'update_page_seo'],
    ['make the split hero columns equal', 'set_content'],
    ['show breadcrumbs in the introduction', 'set_content'],
    ['update the price of this package', 'edit_list'],
    ['edit the answer on a frequently asked question', 'edit_list'],
    ['change just this article excerpt', 'upsert_collection_entry'],
    ['alter the number of posts per page in an archive', 'define_collection'],
    ['put complete posts in my RSS feed', 'define_collection'],
    ['where is this huge font size coming from', 'inspect_styles'],
    ['if I change this footer which other pages get it', 'find_references'],
    ['which pages still say Riverside Bakery', 'search_site_content'],
    ['show the unpublished articles in the journal', 'list_collection_entries'],
    ['let me see the full text of the latest article', 'read_collection_entry'],
    ['who can I pick to credit as the writer', 'read_site_authors'],
    ['check a WordPress export before importing anything', 'review_content_import'],
    ['I moved the photo to a different folder. Reconnect it', 'relink_asset'],
    ['which components have I saved for reuse', 'list_saved_components'],
    ['reverse the last change I made', 'undo'],
    ['which products in the store have lost their connection', 'inspect_unresolved_shopify_bindings'],
    ['stack the cards on phones', 'style_element'],
    ['which style wins on mobile', 'inspect_styles'],
    ['show generated CSS', 'read_generated_css'],
    ['read the headings in order', 'inspect_outline'],
    ['tab order of a page', 'inspect_outline'],
    ['which controls are reachable with the keyboard', 'inspect_outline'],
    ['check accessible names of links and buttons', 'inspect_outline'],
    ['find images missing an alternative', 'inspect_outline'],
    ['how much of the photo is cropped', 'inspect_outline'],
    ['adjust the focal point of the photo', 'style_element'],
    ['add alternative text for a photograph', 'set_text'],
    ['which grid tracks does the browser render', 'inspect_layout'],
    ['compare card positions across widths', 'compare_layout'],
    ['how does the headline wrap across breakpoints', 'compare_layout'],
    ['compare text line breaks on phones', 'compare_layout'],
    ['did the boxes move at the phone breakpoint', 'compare_layout'],
    ['find the box that makes the page scroll sideways', 'inspect_layout'],
    ['is the phone page wider than the display', 'inspect_layout'],
    ['where was this website last published', 'publishing_status'],
    ["what articles haven't been published yet", 'list_collection_entries'],
    ['who hosts this website', 'publishing_status'],
    ['where is this component used', 'find_references'],
    ['fix a typo in a heading', 'set_text'],
    ['edit only the card title', 'set_text'],
    ['let me finish editing the price myself', 'show_in_editor'],
    ['where does the old company name appear', 'search_site_content'],
    ['make me a new business site', 'create_project'],
    ['create a contact page', 'upsert_page_with_sections'],
    ['check text contrast', 'inspect_layout'],
    ['verify the public site after publishing', 'check_live_site'],
    ['change the footer', 'set_content'],
    ['add a blog post', 'upsert_collection_entry'],
    ['go live', 'publish_website'],
    ['undo my last change', 'undo'],
    ['upload a photo', 'import_files'],
    ['see a library image', 'view_asset'],
    ['hand this selection to the assistant', 'show_in_editor'],
    ['ask the local 2B model for a second opinion', 'ask_local_assistant'],
    ['draft copy offline', 'ask_local_assistant'],
    ['bulk write search descriptions with the local model', 'draft_site_copy'],
    ['draft blog post excerpts', 'draft_site_copy'],
    ['choose an exact sentence for each excerpt', 'draft_site_copy'],
    ['use verbatim quotes for article descriptions', 'draft_site_copy'],
    ['rewrite my FAQ questions in a batch', 'draft_site_copy'],
    ['give me one preview of rewritten text for all the cards', 'draft_site_copy'],
    ['copy a unique literal phrase into article excerpts', 'draft_site_copy'],
    ['preview the numbered sentences I picked as excerpts', 'draft_site_copy'],
    ['use my chosen quotes as search descriptions without a model', 'draft_site_copy'],
    ['rewrite the questions across the whole FAQ with AI', 'draft_site_copy'],
    ['fill all missing meta descriptions', 'draft_site_copy'],
    ['correct or omit one of the draft suggestions', 'revise_copy_drafts'],
    ['inspect original sentence choices for a draft', 'inspect_copy_choices'],
    ['change one suggested excerpt', 'revise_copy_drafts'],
    ['generate snippets for search results', 'draft_site_copy'],
    ['write website descriptions locally', 'draft_site_copy'],
    ['which pages mention pottery', 'search_site_content'],
    ['list all the pages of this website', 'read_project'],
    ['swap two cards', 'edit_list'],
    ['point the button to this page', 'set_content'],
    ['add a fourth plan to my pricing cards', 'edit_list'],
    ['how many pages use this photograph', 'find_references'],
    ['the text is running off the screen', 'inspect_layout'],
    ['send the editable site to my client', 'export_project'],
    ['save this block for reuse on another website', 'save_component_to_library'],
    ['customise this one copy of a component', 'component.makeUnique'],
    ['set up a collection', 'define_collection'],
    ['delete a page', 'delete_page'],
    ['change brand colors', 'update_site_brand'],
    ['is the site ready to launch', 'check_launch'],
    ['make a new website', 'create_project'],
    ['replace a phone number everywhere', 'replace_site_text'],
    ['turn on dark mode', 'token.setColorScheme'],
    ['add a section to the homepage', 'upsert_page_with_sections'],
    ['install an npm package', 'review_package_change'],
    ['redirect an old url', 'manage_redirects'],
    ['save a backup', 'save_version'],
    ['import from wordpress', 'review_content_import'],
    ['reorder pages', 'manage_pages'],
    ['add a contact form', 'upsert_page_with_sections'],
    ['hide on mobile', 'style_element']
  ])('%s → %s', (query, id) => {
    expect(top(query)).toContain(id);
  });

  it.each([
    ['what is on my homepage', 'read_page'],
    ['view component source', 'read_source'],
    ['what did the last agent change', 'list_history'],
    ['how big is the gap between the title and button', 'inspect_layout'],
    ['review the entire site on mobile', 'review_site_layout'],
    ['check every page for overflow and contrast', 'review_site_layout'],
    ['how does the pricing page work on a phone', 'check_responsive'],
    ['is this site ready to go public', 'check_launch']
  ])('suggests a read first for “%s”', (query, id) => {
    expect(top(query, 1)).toEqual([id]);
  });

  it.each([
    ['customise the colour', 'customize the color'],
    ['summarise articles locally', 'summarize articles locally'],
    ['customisation of the main colour', 'customization of the main color'],
    ['theme catalogue', 'theme catalog'],
    ['centre this button', 'center this button'],
    ['centred logo', 'centered logo'],
    ['centring an image', 'centering an image'],
    ['image licences', 'image licenses']
  ])('keeps the ranking for “%s”', (a, b) => {
    expect(top(a)).not.toEqual([]);
    expect(top(a)).toEqual(top(b));
  });

  it('puts an exact ID first, filters, and finds nothing for nonsense', () => {
    for (const { id } of entries) expect(top(id, 1), id).toEqual([id]);
    const reads = discovery.search('page', { effect: 'read', limit: 40 });
    expect(reads.map((f) => f.id)).toContain('read_page');
    expect(reads.every((f) => f.effect === 'read')).toBe(true);
    const pages = discovery.search('redirect', { area: 'page' });
    expect(pages.map((f) => f.id)).toContain('manage_redirects');
    expect(pages.every((f) => f.area === 'page')).toBe(true);
    expect(top('zzqx')).toEqual([]);
  });
});
