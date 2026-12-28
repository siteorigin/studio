/** The tools an attempt offers the model: which groups its request opens, and the tools those bring (#2342, #3863). */
import { turnSteers } from '@shared/api';
import { CONTINUE } from '@shared/chat-route';
import { draftFromBrief, readCurrentPageFirst, revisingDraft } from './device-answer';
import { designStep } from './device-advice';
import { buttonReadHint, preservedButton } from './local-buttons';
import { itemPositionHint, listRewrite, namedList, quotedItem } from './local-items';
import { copyOnly, requestedCopy, requestedOpening, starterRewrite } from './paragraph';
import { quotedPassages, quotedReplacement } from './quoted-text';
import { selectionSpacing } from './selection-spacing';
import { buttonRequest, phoneStackRequest } from './selection';
import { projectReadWindow, repeatedProjectReads, repeatsProjectReadCycle, revisitedProjectReads } from './read-guard';
import {
  headingEdit,
  latestSectionRead,
  pageCopyFields,
  pageCopyHint,
  quotedField,
  type SectionRead,
  sectionEditProperties,
  sharedPageHint
} from './section-edit';
import { plainTool } from './tool-definitions';
import { SECTION_READ_HINT } from './device-prompt';
import { SHARED_LINK_EDIT } from './tool-descriptions';
import { updateBriefTool } from './brief-tools';
import { definitionTarget } from './definition';
import { recordedEditorContext } from './editor-message';
import { retrieveExamples } from './examples';
import { canEditContracts, pageLabel } from './scope';
import { updateTasksTool } from './task-tools';
import {
  COMPONENT_BUILD_GROUPS,
  CONFIRMED_GROUPS,
  DESIGN_TOOLS,
  DOMAIN_GROUPS,
  GROUP_IMPLIES,
  GROUP_TOOLS,
  SCHEMA_GROUPS,
  TOOL_GROUPS,
  type ToolGroup,
  addsTools,
  changesTools,
  groupTools,
  groupsForBranches,
  offeredGroups,
  requestToolsTool
} from './tool-groups';
import { TOOL_ROUTER_TIMEOUT_MS, type ToolRouterInput, askToolRouter } from './tool-router';
import {
  ASK_TOOLS,
  REBUILD_TOOLS,
  type RunTools,
  type ToolName,
  attachedComponentTool,
  contentModeRun,
  focusedTools,
  importImageTool,
  libraryTools,
  minimalTool,
  tasksReadTool,
  toolsForRun,
  wireOrder
} from './tools';
import type { ToolDefinition } from './types';
import { currentPhoneReview, phoneMenu } from './local-component-repairs';
import { redirectsToPage } from '@shared/redirects';
import { draftTools } from './variations';
import type { RunAttempt } from './orchestrator-attempt';

/**
 * Tools offered only when the request needs them (#2342, tool-groups.ts): going to a page or an editor view (#1357,
 * #1406), saved versions (#1947), client review editions (#1984), a file to save (#1926) and the personal library
 * (#1970). A group is open from the first step when the app recognises the author's own words for it (`groupAsked`),
 * and from the step after the model asks for it with request_tools otherwise, whatever language the request is in.
 * Each is only ever offered where the run could be given it at all (`groupPossible`): never to a collaborator's
 * request, which never moves the host's editor; a question only reads, goes somewhere or makes a file; and a project
 * open read-only, whose conversations are never written, makes no file and imports nothing.
 */
export function groupPossible(attempt: RunAttempt, g: ToolGroup): boolean {
  const { run, runHost, session, ask, componentTask, gateText, howToAsked, library, imageLibrary, endpointHost, nativeMenu } = attempt;

  // A guest's request is offered only the domains it could be given (#3863): never the host's editor, files or library.
  if (run.delegation && !DOMAIN_GROUPS.has(g)) return false;
  // A new component from Create component has what building one takes, the same on every "continue" of it.
  if (componentTask && DOMAIN_GROUPS.has(g) && !(nativeMenu && COMPONENT_BUILD_GROUPS.has(g))) return false;
  switch (g) {
    case 'open_page':
    case 'editor_views':
      return !howToAsked;
    case 'import_posts':
      return !session.readOnly && !howToAsked;
    case 'versions':
      return !!session.versionsInfo && !!session.reviewVersion;
    case 'restore_version':
      return !ask && !!session.versionsInfo && !!session.reviewVersion && !!session.restoreVersionForRun;
    case 'save_version':
      return !ask && !!session.saveVersionForRun;
    case 'review_editions':
    case 'capture_review_edition':
      return !ask && !!runHost.reviewEditions && !!runHost.captureReviewEdition;
    case 'download':
      return !session.readOnly;
    case 'save_to_library':
    case 'use_library':
      return !ask && !!library;
    case 'import_images':
      return !ask && !session.readOnly && !!imageLibrary;
    // The domains a small model's set leaves out to keep its window, and endpoints and the shop for every model
    // (#3863): each only where the run could be given its tools. A guest's run reaches no source, endpoint, store,
    // preview, History or export measurement of the host's.
    case 'collection_entries':
    case 'seo':
    case 'checks':
      return true;
    case 'assets':
      return (
        ask || attempt.toolCaps.toolSelection === 'compact' || (attempt.toolCaps.toolSelection === 'progressive' && !smallRun(attempt))
      );
    case 'structure':
      return (
        !ask && (attempt.toolCaps.toolSelection === 'compact' || (attempt.toolCaps.toolSelection === 'progressive' && !smallRun(attempt)))
      );
    case 'site_settings':
      return !ask && attempt.toolCaps.toolSelection === 'progressive' && !smallRun(attempt);
    case 'section_details':
      return !ask && (shortCatalogue(attempt) || (attempt.toolCaps.toolSelection === 'progressive' && !smallRun(attempt)));
    case 'page_options':
      return !ask && attempt.toolCaps.toolSelection === 'compact';
    case 'component_details':
      return !ask && !run.delegation && nativeMenu;
    case 'ask_author':
      return ask && attempt.toolCaps.toolSelection === 'compact';
    case 'collection_schema':
    case 'collection_layouts':
    case 'brand':
    case 'page_manage':
    case 'section_blocks':
    case 'selection_fields':
    case 'advanced_styles':
      return !ask;
    // A guest never changes a component's design (checkEditBatch), so it is never offered the tool that makes one.
    case 'components':
      return !run.delegation || ask;
    case 'component_source':
      return (attempt.toolCaps.toolSelection === 'progressive' || attempt.toolCaps.toolSelection === 'compact') && (!run.delegation || ask);
    case 'find_replace':
    case 'shop':
      return true;
    case 'data_sources':
      return !run.delegation;
    case 'remove_source':
      return !ask && !run.delegation;
    case 'api_endpoints':
      return !!endpointHost;
    case 'preview':
      return !run.delegation && !!runHost.controlPreview && !howToAsked;
    case 'undo_redo':
      return !run.delegation && !ask && !!session.stepHistoryForRun && !CONTINUE.test(gateText);
    case 'performance':
      return !run.delegation;
  }
}

/**
 * A small model's run (#3863): it chooses its domains itself, through request_tools, so its first step's tools never
 * hang on the words a request happens to use, in English or any other language ("Watch our videos" asks for no
 * blocks). A larger model's run keeps the shortcut, as its tools for them cost its window little.
 */
export function smallRun(attempt: RunAttempt) {
  return attempt.onlyFocused || focusedTools(attempt.toolCaps);
}

function shortCatalogue(attempt: RunAttempt) {
  return (
    attempt.toolCaps.toolCalling === 'constrained-json' &&
    (attempt.toolCaps.toolSelection === 'compact' || attempt.toolCaps.toolSelection === 'progressive')
  );
}

function firstSections(attempt: RunAttempt) {
  const { userMsg, session, ask, componentTask, gateText } = attempt;

  if (
    !shortCatalogue(attempt) ||
    ask ||
    componentTask ||
    attempt.rebuild ||
    (attempt.authority.kind !== 'page' && attempt.authority.kind !== 'site')
  )
    return undefined;
  const state = session.state;
  const pageId = attempt.authority.kind === 'page' ? attempt.authority.pageId : (userMsg.context?.pageId ?? state.site.homePageId);
  const revision = session.revision;
  if (attempt.sectionSample?.revision === revision && attempt.sectionSample.pageId === pageId) return attempt.sectionSample.ids;
  const page = state.pages[pageId];
  const ids = [
    ...retrieveExamples(state, gateText, 4, true, !!state.site.shopify).map((ex) => ex.componentId),
    // Keep both the opening and closing section even when the page has many sections.
    ...(page?.rootIds.length
      ? [page.rootIds[0], page.rootIds.at(-1)!, ...page.rootIds.slice(1, -1)].flatMap((id) => {
          const n = page.nodes[id];
          if (n?.kind !== 'instance') return [];
          const def = state.components[n.definitionId];
          return [def?.owner === 'theme' && def.componentId ? def.componentId : n.definitionId];
        })
      : [])
  ];
  attempt.sectionSample = { revision, pageId, ids };
  return ids;
}

/**
 * Hosted teaching asks the student to choose its groups with request_tools (#4919, #5498). A local recording
 * must present the device's actual menu, including any groups already opened by the author's words.
 */
export function wordsOpen(attempt: RunAttempt, g: ToolGroup): boolean {
  const { teacher, groupAsked } = attempt;
  if (g === 'page_manage' && attempt.removalTarget) return true;
  // Its own list tool, or a small model restyles and blanks the items it was asked to take out.
  if (g === 'selection_fields' && groupAsked[g] && attempt.ad.onDevice && !teacher) return true;
  // Keep the local editing menu small until there is a change to check.
  // Then offer requested checks without spending a turn on request_tools.
  if ((g === 'checks' || g === 'advanced_styles') && attempt.phoneReview) {
    const review = currentPhoneReview(attempt);
    if (review && (g === 'checks' || (review.offer?.revision === attempt.session.revision && !attempt.mutated))) return true;
  }
  if (g === 'checks' && attempt.mutated && attempt.ad.onDevice && !teacher) return groupAsked.checks;

  return (
    teacher !== 'siteorigin' && groupAsked[g] && !(DOMAIN_GROUPS.has(g) && (smallRun(attempt) || attempt.toolCaps.prompt === 'minimal'))
  );
}

export function branchOpen(attempt: RunAttempt, g: ToolGroup): boolean {
  const { branchSources } = attempt;

  if (attempt.branchGroups.from !== branchSources.size)
    attempt.branchGroups = { from: branchSources.size, groups: new Set(groupsForBranches([...branchSources.values()].map((b) => b.diff))) };
  return attempt.branchGroups.groups.has(g);
}

/**
 * The group a whole-site request's editor view is directly about, open from its first step whatever its words
 * (#5496): the search settings of the SEO view and of a collection's index, the open post's entries and the open collection layout's layouts. Read
 * against the run's reach now, so a run the author lets reach the whole site part way through opens it then.
 */
export function viewOpen(attempt: RunAttempt, g: ToolGroup): boolean {
  const { userMsg, shownLayout } = attempt;

  if (attempt.authority.kind !== 'site') return false;
  switch (g) {
    case 'seo':
      return !!userMsg.context?.seo || !!userMsg.context?.listing;
    case 'collection_entries':
      return !!userMsg.context?.post;
    case 'collection_layouts':
      return !!shownLayout;
    default:
      return false;
  }
}

export function groupOpen(attempt: RunAttempt, g: ToolGroup): boolean {
  const { requested, macros } = attempt;

  return (
    groupPossible(attempt, g) &&
    (wordsOpen(attempt, g) ||
      requested.has(g) ||
      branchOpen(attempt, g) ||
      viewOpen(attempt, g) ||
      // A rejected page returns repair instructions. Its next call must be able to name the failed sections.
      (g === 'page_options' && macros.drafts.size > 0))
  );
}

/** A write opened only by the model's reading of the request asks the author first, each time (CONFIRMED_GROUPS). */
export function confirmsWrite(attempt: RunAttempt, g: ToolGroup): boolean {
  const { groupAsked, requested } = attempt;

  return CONFIRMED_GROUPS.has(g) && requested.has(g) && !groupAsked[g];
}

/**
 * A run's tools as they go out (#2072): those that stay as they are first, for a provider's cache, a small model's
 * too (#5497), then those made from the project; from the second request on, those already sent where they were.
 */
export function wireTools(attempt: RunAttempt, run: RunTools): { tools: ToolDefinition[]; stableTools?: number } {
  const { requested, minimal } = attempt;

  if (attempt.answerOnly && attempt.items.at(-1) === attempt.answerOnly) return { tools: [] };
  const tools = minimal ? run.tools.map(minimalTool) : run.tools;
  return wireOrder(tools, attempt.sentOrder, [...requested], run.widenable);
}

/** The run's tools, with update_project_brief when the author's message asked to change the brief. A narrower scope
 *  keeps it: the brief and the to-do list are the author's private notes, so the tools' own grants pass a page's or a
 *  selection's scope check without widening it (#2272). */
export function withBriefTool(attempt: RunAttempt, t: RunTools): RunTools {
  const { briefAllowance, taskAllowance, tasksAsked } = attempt;

  if (t.mode === 'layout' || (!briefAllowance && !taskAllowance && !tasksAsked)) return t;
  const tools = [...t.tools, ...(briefAllowance && t.mode !== 'ask' ? [updateBriefTool(briefAllowance.actions)] : [])];
  // A read of the whole list for a set without read_project (a post's, a small model's selection), when the author's
  // request is about it, so a task the prompt does not list (a done one, or one past its first few) can be found.
  if ((taskAllowance || tasksAsked) && !tools.some((x) => x.name === 'read_project')) tools.push(tasksReadTool());
  // The to-do list's tool, with the actions the author asked for.
  if (taskAllowance && t.mode !== 'ask') tools.push(updateTasksTool(taskAllowance));
  return tools.length === t.tools.length ? t : { ...t, tools };
}

/**
 * The library's own tools (#1970), when the author's message is about it: saving a component to it, and inserting one
 * from it, which a run limited to less than the site asks to widen for. Never a question's, a guest's, or a run
 * limited to one post or layout.
 */
function withLibraryTools(attempt: RunAttempt, t: RunTools, open: (g: ToolGroup) => boolean): RunTools {
  const wanted = { save: open('save_to_library'), use: open('use_library') };
  // An image can be wanted in anything a request changes (#3272): a page, a post, a layout or a component.
  if (open('import_images') && t.mode !== 'ask') t = { ...t, tools: [...t.tools, importImageTool()] };
  // The copied component the author attached (#3476) is placed on a page by its own tool, in a run that may change a
  // page: never a question's, a post's, a layout's or a component design's.
  if (
    attempt.attachedCopy &&
    (t.mode === 'selection' || t.mode === 'page' || t.mode === 'site' || t.mode === 'general') &&
    (attempt.authority.kind === 'site' ||
      attempt.authority.kind === 'page' ||
      (attempt.authority.kind === 'selection' && attempt.authority.owner.kind === 'page'))
  )
    t = { ...t, tools: [...t.tools, attachedComponentTool()] };
  return (wanted.save || wanted.use) && t.mode !== 'ask' && t.mode !== 'layout' && t.mode !== 'entry'
    ? { ...t, tools: [...t.tools, ...libraryTools(wanted).filter((x) => !t.tools.some((y) => y.name === x.name))] }
    : t;
}

/** A reference page is never the new page's destination. Use the same
 * tools in group probes so that section details and page options stay reachable. */
function newPageTools(attempt: RunAttempt, available: RunTools, open: (g: ToolGroup) => boolean): RunTools | undefined {
  const { localNewPage, stubsNamed, startState, session } = attempt;
  if (
    !localNewPage ||
    available.mode !== 'site' ||
    turnSteers(attempt.msg).length ||
    !available.tools.some((t) => t.name === 'upsert_page_with_sections')
  )
    return;
  // Restore the usual menu after the first write. If the editor asks
  // the model to finish a new stub, aim the retry at that page alone.
  const [incomplete] = stubsNamed.size === 1 ? stubsNamed : [];
  const finish = incomplete && !Object.hasOwn(startState.pages, incomplete) ? session.state.pages[incomplete] : undefined;
  if (attempt.mutated && !finish) return;
  const route = finish?.route ?? localNewPage.route;
  // After one complete reference, let the model use that information.
  // Page options still open the full reference material when needed.
  const hasReference =
    !finish && (route || localNewPage.menu) && !open('page_options') && latestSectionRead(attempt.items ?? [])?.wholePage;
  const description = finish
    ? 'Finish the new page at the given address. Send the missing sections with their text in props.'
    : hasReference
      ? 'Create the new page with all sections in order. Put each section’s text in props. For more references request page_options.'
      : 'Create the new page in one call. Use a new slug and include all sections.';
  const tools = available.tools
    .filter(
      (t) => t.name === 'upsert_page_with_sections' || (ASK_TOOLS.includes(t.name as ToolName) && !(hasReference && t.name === 'read_page'))
    )
    .map((t) => {
      if (t.name !== 'upsert_page_with_sections') return t;
      const properties = t.parameters.properties as Record<string, unknown>;
      const parameters = route ? { ...t.parameters, properties: { ...properties, slug: { type: 'string', enum: [route] } } } : t.parameters;
      return { ...t, brief: description, description, parameters };
    });
  const buildingPage = finish ? { route, finish: { pageId: finish.id, label: pageLabel(finish.title) } } : localNewPage;
  return { ...available, buildingPage, tools };
}

/** The run's tools with each tool group open as `open` says. */
function buildTools(attempt: RunAttempt, open: (g: ToolGroup) => boolean): RunTools {
  const {
    run,
    userMsg,
    session,
    ask,
    teacher,
    definitionRun,
    componentTask,
    svelteAsked,
    directionsAsked,
    groupAsked,
    notesWanted,
    delegation,
    codeEnabled,
    endpointHost,
    shopifyHost,
    describer,
    codeWriter,
    selected,
    editor,
    attachedFiles,
    branchSources,
    webPages,
    stopAsked,
    importAsked,
    webPageAsked,
    deps
  } = attempt;

  const available = (run.target === 'draft' ? draftTools : (t: RunTools) => t)(
    contentModeRun(
      withLibraryTools(
        attempt,
        withBriefTool(attempt, {
          ...(stopAsked ? { stopAsked } : {}),
          ...(webPageAsked ? { webPageAsked } : {}),
          ...(importAsked || (open('import_posts') && !groupAsked.import_posts) ? { importAsked: true } : {}),
          ...toolsForRun({
            // A small model is offered the preview and History controls only when the request asks for them (#3863).
            editor: delegation ? editor : { ...editor, asked: { preview: open('preview'), history: open('undo_redo') } },
            state: session.state,
            selection: attempt.authority.kind === 'selection' && !attempt.authority.others?.length ? selected : null,
            // Layers selected together are each named by their ID (#2064).
            group: attempt.authority.kind === 'selection' && attempt.authority.others?.length ? attempt.authority.owner : null,
            // A part of a placement (as the run's authority reads it) never changes its component's design.
            ...(attempt.authority.kind === 'selection' ? { selectionPart: !!attempt.authority.part } : {}),
            widened: attempt.authority.kind === 'site' ? selected : null,
            capabilities: attempt.toolCaps,
            openGroup: open,
            firstSections: firstSections(attempt),
            pageMenu: !attempt.mutated && !turnSteers(attempt.msg).length ? attempt.localNewPage?.menu : undefined,
            codeEnabled,
            // Contract edits are visual changes to managed components: offered whenever the run may change a component's
            // design (the whole site, a component edited everywhere, or a selection inside one), with or without
            // Developer mode.
            definitionOps: canEditContracts(attempt.authority),
            definition: definitionRun,
            // Until the user lets the run change more: a small model edits the design with its definition tools.
            definitionTarget: definitionTarget(attempt.authority),
            ...(componentTask ? { task: 'component' as const } : attempt.rebuild ? { task: 'rebuild' as const } : {}),
            // A small site run sent with a post or layout open, or a component's design, is about it, whatever its words (#1961).
            ...(open('components') || (attempt.authority.kind === 'site' && !!userMsg.context?.component)
              ? { componentRequest: true }
              : {}),
            ...(svelteAsked && teacher !== 'siteorigin' ? { svelteRequest: true } : {}),
            ...(open('collection_entries') ? { collectionEntriesRequest: true } : {}),
            ...(open('collection_schema') ? { collectionSchemaRequest: true } : {}),
            ...(open('collection_layouts') ? { collectionLayoutRequest: true } : {}),
            ...(open('brand') ? { brandRequest: true } : {}),
            ...(open('seo') ? { seoRequest: true } : {}),
            ...(open('page_manage') ? { pageManageRequest: true } : {}),
            ...(open('data_sources') ? { sourceRequest: true } : {}),
            ...(open('remove_source') ? { sourceRemoval: true } : {}),
            ...(open('performance') ? { performanceRequest: true } : {}),
            ...(open('find_replace') ? { contentRequest: true } : {}),
            ...(open('section_blocks') ? { blockRequest: true } : {}),
            ...(open('advanced_styles') ? { advancedStyleRequest: true } : {}),
            ...(open('selection_fields') ? { selectionFields: true } : {}),
            // Shop section schemas take room in a small model's request: it asks for them with the shop (#3863).
            ...(open('shop') ? { shopRequest: true } : {}),
            ...(endpointHost ? { endpoints: true } : {}),
            ...(open('api_endpoints') ? { endpointRequest: true } : {}),
            ...(shopifyHost ? { shopify: true } : {}),
            ...(open('shop') ? { shopifyRequest: true } : {}),
            ...(delegation ? { delegated: true } : {}),
            ...(open('open_page') ? { pageRequest: true } : {}),
            ...(open('editor_views') ? { openRequest: true } : {}),
            ...(open('import_posts') ? { importRequest: true } : {}),
            ...(session.readOnly ? { readOnly: true } : {}),
            ...(open('save_version') ? { versionRequest: true } : {}),
            ...(open('versions') ? { versionReadRequest: true } : {}),
            // Only while it may change the whole site.
            ...(open('restore_version') && attempt.authority.kind === 'site' ? { restoreRequest: true } : {}),
            ...(open('review_editions') ? { reviewRequest: true } : {}),
            ...(open('capture_review_edition') ? { captureRequest: true } : {}),
            ...(open('download') ? { downloadRequest: true } : {}),
            ...(directionsAsked && !smallRun(attempt) ? { directionsRequest: true } : {}),
            ...(webPages?.named() && deps.inspectWebsite ? { websiteRequest: true } : {}),
            // Another conversation the request or a message sent into the run names (#5178): its design can be read exactly.
            ...(branchSources.size && !delegation ? { variationRequest: true } : {}),
            ...(describer ? { describer } : {}),
            ...(codeWriter ? { codeWriter } : {}),
            ...(attempt.consult ? { consult: attempt.consult } : {}),
            ...(notesWanted?.list ? { notesRequest: notesWanted } : {}),
            attachedImages: !!userMsg.images?.length,
            attachedFiles: attachedFiles.size > 0,
            ...(webPages?.named() ? { webPages: true } : {}),
            // Studio Help (#5810) for every question, and beside an edit's tools for one that asks how to do something.
            ...(deps.help && !attempt.delegation && (ask || attempt.helpAsked) ? { help: true } : {}),
            ask,
            focused: attempt.onlyFocused,
            page:
              attempt.authority.kind === 'page' && Object.hasOwn(session.state.pages, attempt.authority.pageId)
                ? { route: session.state.pages[attempt.authority.pageId].route }
                : null,
            entry:
              attempt.authority.kind === 'entry'
                ? { collectionId: attempt.authority.collectionId, entryId: attempt.authority.entryId }
                : null,
            layout: attempt.authority.kind === 'template' ? { owner: attempt.authority.owner } : null
          })
        }),
        open
      ),
      session.state
    )
  );
  const builder = newPageTools(attempt, available, open);
  if (builder) return builder;
  // These actions come from read_page, not request_tools. Keep the hint
  // identical in the current menu and in each group probe so read_page stays
  // in the stable prefix when a group opens.
  if (
    sectionEditAuthority(attempt) &&
    attempt.toolCaps.sectionInserts &&
    (available.mode === 'site' || available.mode === 'page') &&
    available.tools.some((t) => t.name === 'upsert_page_with_sections')
  ) {
    available.tools = available.tools.map((tool) =>
      tool.name === 'read_page'
        ? {
            ...tool,
            description: tool.description + ' ' + SECTION_READ_HINT,
            brief: (tool.brief ?? tool.description) + ' ' + SECTION_READ_HINT
          }
        : tool
    );
  }
  const page = attempt.removalTarget && session.state.pages[attempt.removalTarget];
  if (!page || page.id === session.state.site.homePageId) return available;
  // Replacing Home with an empty page is a different operation from sending
  // visitors to Home. Show only the options for removing the named page.
  const tools = available.tools.map((tool) => {
    if (tool.name !== 'delete_page') return tool;
    const properties = { ...(tool.parameters.properties as Record<string, unknown>) };
    properties.pageId = { type: 'string', enum: [page.id, page.route] };
    delete properties.newHome;
    const legacy = redirectsToPage(session.state, page.id).length > 0;
    if (!legacy) delete properties.retireOldAddresses;
    const description =
      'Delete this page after confirmation. Set replacementPageId to the destination ID or route for links ("/" for Home). Set keepAddress true to redirect the deleted page’s address there.' +
      (legacy ? ' Existing redirects go there too unless retireOldAddresses is true.' : '');
    return { ...tool, description, brief: description, parameters: { ...tool.parameters, properties } };
  });
  return { ...available, tools };
}

/**
 * The groups this step could be given and has not been (#2342): those whose tools the run would have with every group
 * it may be given open, and does not have now, or has with other parameters (SCHEMA_GROUPS, #3863).
 */
function groupMenu(attempt: RunAttempt, actual: RunTools): { menu: ToolGroup[]; probe?: RunTools } {
  const closed = TOOL_GROUPS.filter((g) => groupPossible(attempt, g) && !groupOpen(attempt, g));
  if (!closed.length) return { menu: [] };
  const probe = buildTools(attempt, (g) => groupPossible(attempt, g));
  const operationGroups = new Set(Object.values(actual.operationGroups ?? {}));
  // A group that changes a tool the run has (its schema, as the page tool's blocks or open_in_editor's import views)
  // is told by that tool's parameters, with that group alone opened: another group may change the same tool.
  const menu = closed.filter((g) => {
    // Several domains extend the same operation union. Compare membership, so a different group changing
    // apply_operations cannot make a group appear, and we never rebuild a full tool list per operation domain.
    if (operationGroups.has(g)) return true;
    if (g === 'structure') return addsTools(actual, probe, DESIGN_TOOLS.structure);
    if (g === 'site_settings') return false;
    // A compact selection gains image lookup with the fields that can take an image. Opening
    // assets alone cannot bring it, even though the all-groups probe includes search_assets.
    if (g === 'assets') return actual.progressive === true && addsTools(actual, probe, ['search_assets', 'describe_image']);
    if (g === 'components' && actual.progressive)
      return addsTools(
        actual,
        probe,
        GROUP_TOOLS.components.filter(
          (name) => name !== 'apply_operations' && (attempt.ask || !['read_component', 'search_components'].includes(name))
        )
      );
    if (!changesTools(actual, probe, GROUP_TOOLS[g])) return false;
    if (!SCHEMA_GROUPS.has(g)) return addsTools(actual, probe, GROUP_TOOLS[g]);
    const alone = new Set<ToolGroup>([g, ...(GROUP_IMPLIES[g] ?? [])]);
    return changesTools(
      actual,
      buildTools(attempt, (x) => groupOpen(attempt, x) || (alone.has(x) && groupPossible(attempt, x))),
      GROUP_TOOLS[g]
    );
  });
  return { menu, probe };
}

export function openedTools(before: RunTools, next: RunTools, groups: ToolGroup[]) {
  return [...new Set(groups.flatMap((g) => [g, ...(GROUP_IMPLIES[g] ?? [])]).flatMap((g) => groupTools(g, before.operationGroups)))].filter(
    (name) => changesTools(before, next, [name])
  );
}

/** For recording only, once per teacher run. Probe each choice independently before the project or scope changes.
 * E.g. advanced_styles can widen operations, expose a selection tool or expose a component tool, depending on the view. */
export function describeFirstMenu(attempt: RunAttempt, before: RunTools, initialMenu: ToolGroup[]) {
  const initialGroupTools: Record<string, string[]> = {};
  for (const group of initialMenu) {
    const asked = new Set<ToolGroup>([group, ...(GROUP_IMPLIES[group] ?? [])]);
    const next = buildTools(attempt, (g) => groupOpen(attempt, g) || (asked.has(g) && groupPossible(attempt, g)));
    initialGroupTools[group] = openedTools(before, next, [group]);
  }
  return { initialMenu, initialGroupTools };
}

function sectionEditAuthority(attempt: RunAttempt) {
  const { authority } = attempt;
  return attempt.toolCaps.sectionEdits &&
    !attempt.ask &&
    !attempt.delegation &&
    !attempt.rebuild &&
    attempt.run.target !== 'draft' &&
    (authority.kind === 'site' || authority.kind === 'page')
    ? authority
    : undefined;
}

// With a selection, "first heading" might refer to the selected block.
// Keep explicit hero color instructions available in page scope.
function pageHeadingEdit(attempt: RunAttempt, pageId: string, read?: SectionRead) {
  const pair = headingEdit(attempt.session.state, pageId, attempt.userMsg.text, read);
  if (pair && !('background' in pair) && attempt.selected) return;
  return pair;
}

function headingReadDescription(pair: NonNullable<SectionRead['pairedHeading']>) {
  if ('paragraphs' in pair) return 'Read the named section to check its heading and all paragraphs.';
  if ('eyebrow' in pair) return 'Read the hero to check its heading and the line above it.';
  if ('lead' in pair) return 'Read the first section to check its heading and introduction.';
  return 'Read the hero to check its heading and local color controls.';
}

function headingForm(pair: NonNullable<SectionRead['pairedHeading']>) {
  const exact = (value: string) => ({ type: 'string', enum: [value] });
  if ('paragraphs' in pair)
    return sectionForm(
      'Set the heading and all supplied paragraphs in one call. Studio has the paragraphs. Send only nodeId, field, action and the exact new heading in text.',
      {
        nodeId: exact(pair.nodeId),
        field: exact('heading'),
        action: exact('set'),
        text: exact(pair.text)
      }
    );
  const { nodeId, text, ...values } = pair;
  const description =
    'eyebrow' in pair
      ? 'Set the heading in text and the line above it in values.eyebrow in one call.'
      : 'lead' in pair
        ? 'Set both requested passages in one call. Put the heading in text and the introduction in values.lead.'
        : 'Set the hero heading and its local background and text colors together. Keep the site palette unchanged.';
  return sectionForm(description, {
    nodeId: exact(nodeId),
    field: exact('heading'),
    action: exact('set'),
    text: exact(text),
    values: requiredFields(Object.fromEntries(Object.entries(values).map(([key, value]) => [key, exact(value)])))
  });
}

/** A section is only addressable from the current request's most recent page read.
 * This runs before there is any history on the first turn, and again when the tool runs. */
export function sectionRead(attempt: RunAttempt) {
  const authority = sectionEditAuthority(attempt);
  if (!authority) return;
  const read = latestSectionRead(attempt.items ?? [], authority.kind === 'site' ? attempt.userMsg.text : undefined);
  if (!read || (authority.kind === 'page' && (read.shared || read.pageId !== authority.pageId))) return;
  if (!turnSteers(attempt.msg).length) {
    const repair = attempt.buttonRepair;
    if (
      authority.kind === 'page' &&
      repair &&
      repair.revision === read.revision &&
      repair.pageId === read.pageId &&
      read.props.get(repair.nodeId)?.[repair.field] === ''
    ) {
      read.replacement = repair;
      return read;
    }
    if (
      attempt.selected?.partId &&
      attempt.ad.onDevice &&
      !attempt.teacher &&
      !attempt.mutated &&
      !read.shared &&
      attempt.selected.owner.kind === 'page' &&
      attempt.selected.owner.id === read.pageId
    ) {
      read.replacement = quotedItem(attempt.session.state, read.pageId, attempt.selected.nodeId, attempt.userMsg.text, read);
      if (read.replacement) return read;
    }
    if (
      !read.shared &&
      !attempt.selected &&
      !attempt.msg.questions?.length &&
      attempt.ad.onDevice &&
      !attempt.teacher &&
      !attempt.mutated
    ) {
      const button = preservedButton(attempt.session.state, read.pageId, attempt.userMsg.text);
      if (button) {
        const { nodeId, field, text, label } = button;
        if (read.props.get(nodeId)?.[field] === label) read.replacement = { nodeId, field, text };
        else read.buttonHint = buttonReadHint(button);
        return read;
      }
    }
    if (authority.kind === 'page' && attempt.ad.onDevice && !attempt.teacher && !attempt.mutated) {
      read.pairedHeading = pageHeadingEdit(attempt, read.pageId, read);
      read.listRewrite = listRewrite(attempt.session.state, read, attempt.userMsg.text);
    }
    read.copy = pageCopyFields(attempt.session.state, read, attempt.userMsg.text);
    if (authority.kind === 'page' && !read.copy && attempt.ad.onDevice && !attempt.teacher)
      read.replacement = quotedField(attempt.session.state, read, attempt.userMsg.text);
  }
  if (read.wholePage && attempt.toolCaps.sectionInserts && quotedPassages(attempt.userMsg.text).some((text) => text.length >= 32))
    read.passage = true;
  return read;
}

/** An on-device editor can spend the whole context opening unrelated groups
 * while looking for a tool that does not exist. After three discovery-only
 * turns let it use what it has, ask for clarification or finish. A read or
 * edit makes any remaining groups available again. */
function discoveryOnly(attempt: RunAttempt) {
  if (!attempt.toolCaps.sectionEdits) return false;
  const items = attempt.items ?? [];
  let count = 0;
  for (let i = items.length - 1; i >= 0; i--) {
    const item = items[i];
    if (item.kind === 'user') break;
    if (item.kind !== 'assistant') continue;
    if (!item.toolCalls.length || item.toolCalls.some((call) => call.name !== 'request_tools')) break;
    if (++count === 3) return true;
  }
  return false;
}

function focusedSelection(attempt: RunAttempt, actual: RunTools): RunTools | undefined {
  if (
    !attempt.ad?.onDevice ||
    attempt.teacher ||
    attempt.ask ||
    attempt.delegation ||
    attempt.rebuild ||
    attempt.run.target === 'draft' ||
    attempt.authority.kind !== 'selection' ||
    attempt.authority.others?.length ||
    !attempt.selected ||
    turnSteers(attempt.msg).length ||
    attempt.mutated
  )
    return;
  const state = attempt.session.state;
  const request = attempt.userMsg.text;
  const single = actual.tools.find((t) => t.name === 'set_selected_style');
  const spacing = single && selectionSpacing(state, attempt.selected, request, attempt.session.revision);
  if (spacing) {
    const one = (value: string) => ({ type: 'string', enum: [value] });
    const description =
      'Set the selected section at the requested size. For a relative value Studio chooses the adjacent spacing step from this site.';
    return {
      ...actual,
      selectionFocus: spacing,
      tools: [
        {
          ...single,
          brief: description,
          description,
          parameters: {
            type: 'object',
            properties: { scope: one(spacing.scope), property: one(spacing.property), value: one(spacing.value) },
            required: ['scope', 'property', 'value'],
            additionalProperties: false
          }
        },
        ...actual.tools.filter((t) => t.name === 'request_clarification' || t.name === 'request_wider_scope')
      ]
    };
  }
  const button = actual.tools.some((t) => t.name === 'set_selected_button') && buttonRequest(state, attempt.selected, request);
  const focus = button
    ? { name: 'set_selected_button' as const, button }
    : actual.tools.some((t) => t.name === 'stack_selected_grid') && phoneStackRequest(state, attempt.selected, request);
  if (!focus) return;
  const action = actual.tools.find((t) => t.name === focus.name)!;
  const properties = {
    ...(action.parameters.properties as Record<string, unknown>),
    ...(focus.name === 'set_selected_button'
      ? {
          field: { type: 'string', enum: [focus.button.field] },
          page: { type: 'string', enum: [focus.button.route] }
        }
      : { scope: { type: 'string', enum: ['phone'] } })
  };
  const description =
    focus.name === 'stack_selected_grid'
      ? 'The grid and all its items are inside the selection. Save the phone layout in one call with scope phone. ' +
        (focus.sequence || focus.columnOrder
          ? 'Use the order in selection.phoneLayout.'
          : focus.pairs
            ? 'List each image followed by its description.'
            : 'List each item once in the requested visual order.') +
        ' Other widths and the order in Layers stay unchanged.'
      : action.description;
  return {
    ...actual,
    selectionFocus: focus,
    tools: [
      { ...action, description, brief: description, parameters: { ...action.parameters, properties } },
      ...(focus.name === 'set_selected_button'
        ? actual.tools.filter((t) => t.name === 'request_clarification' || t.name === 'request_wider_scope')
        : [])
    ]
  };
}

// Whole-page edits need a read that includes the target. An older device
// may still supply a nodeId when the tool offers only pageId. Keep its menu
// read-only if the receipt covers just an unrelated part of the page.
function focusedPageRead(attempt: RunAttempt, actual: RunTools, pageId: string, partial: boolean): RunTools | undefined {
  if (turnSteers(attempt.msg).length || !actual.tools.some((t) => t.name === 'read_page')) return;
  // An internal request for a correction starts a new read boundary.
  // Only offer the assignment after the model has seen the empty field.
  const repair = attempt.buttonRepair;
  const refresh = repair?.pageId === pageId && repair.revision === attempt.session.revision;
  if (attempt.mutated && !refresh) return;
  const page = attempt.session.state.pages[pageId];
  if (!page) return;
  const request = attempt.userMsg.text;
  const literal = attempt.ad?.onDevice && !attempt.teacher && quotedReplacement(request, page.title);
  const story =
    attempt.turns === 1 &&
    copyOnly(request) &&
    requestedOpening(request).lead &&
    requestedCopy(page, request).some((t) => t.field === 'paragraph');
  if (!refresh && !(literal && partial) && !story) return;
  const description = refresh
    ? 'Read this section to check the empty button label.'
    : literal
      ? 'Read this page with pageId alone to find the original quoted wording. Omit nodeId.'
      : 'Read this page once with pageId alone to find the introduction and story.';
  const properties = {
    pageId: { type: 'string', enum: [pageId] },
    ...(refresh ? { nodeId: { type: 'string', enum: [repair.nodeId] } } : {})
  };
  return {
    ...actual,
    tools: actual.tools
      .filter((t) => t.name === 'read_page' || t.name === 'request_clarification')
      .map((t) => (t.name === 'read_page' ? { ...t, description, brief: description, parameters: { ...t.parameters, properties } } : t))
  };
}

// For a verified target the model only needs to fill in one form.
// The executor rechecks each field against the same revision.
function requiredFields(properties: Record<string, unknown>) {
  return { type: 'object', properties, required: Object.keys(properties), additionalProperties: false };
}

function sectionForm(description: string, properties: Record<string, unknown>): ToolDefinition {
  return { ...plainTool('edit_section'), description, brief: description, parameters: requiredFields(properties) };
}

/** Re-chosen each turn, because the user can widen a selection run to the whole site part way through, and the model can ask for more. */
export function runTools(attempt: RunAttempt): RunTools {
  const { constrainedJson, minimal } = attempt;

  const actual = buildTools(attempt, (g) => groupOpen(attempt, g));
  // The first menu is assembled before writeRequest populates attempt.ctx.
  const context = attempt.userMsg.context;
  // Component Studio's isolated preview is not available in Ask. Keep
  // only reads the current design already offers for an explicit review.
  if (attempt.componentReviewOnly) {
    const tools = actual.tools.filter(
      (t) => t.name === 'inspect_component' || t.name === 'read_source' || ASK_TOOLS.includes(t.name as ToolName)
    );
    const read = { ...actual, tools };
    return phoneMenu(attempt, read) ?? read;
  }
  if (
    attempt.ask &&
    attempt.ad?.onDevice &&
    !attempt.teacher &&
    !attempt.delegation &&
    !attempt.selected &&
    context?.pageId &&
    !context.post &&
    !context.mentions?.length &&
    !attempt.userMsg.images?.length &&
    attempt.run.target !== 'draft' &&
    !turnSteers(attempt.msg).length &&
    attempt.turns <= 1 &&
    actual.tools.some((t) => t.name === 'read_page')
  ) {
    const { pageId } = context;
    const { text } = attempt.userMsg;
    if (
      draftFromBrief(attempt.startState, pageId, text) ||
      revisingDraft(text, attempt.earlier.slice(attempt.replayFrom).findLast((m) => m?.role === 'user')?.text)
    )
      return { ...actual, freshDraft: true, tools: [] };
    if (
      attempt.toolCaps.pageEvidence &&
      !attempt.run.learn &&
      !context.component &&
      !context.template &&
      !context.listing &&
      !context.seo &&
      readCurrentPageFirst(attempt.startState, pageId, text)
    ) {
      const parameters = requiredFields({ pageId: { type: 'string', enum: [pageId] } });
      return {
        ...actual,
        pageEvidence: true,
        initialPageRead: { pageId },
        tools: actual.tools.filter((t) => t.name === 'read_page').map((t) => ({ ...t, parameters }))
      };
    }
  }
  const excerpt = attempt.localExcerpt;
  if (excerpt && actual.mode === 'entry') {
    if (excerpt.offset !== null) return { ...actual, tools: actual.tools.filter((t) => t.name === 'read_collection_entry') };
    if (excerpt.intent === 'suggest') return { ...actual, tools: [] };
    const read = actual.tools.filter((t) => t.name === 'read_collection_entry' || t.name === 'request_clarification');
    if (excerpt.intent === 'read' || attempt.mutated) return { ...actual, tools: read };
    const { collectionId, entryId } = excerpt.target;
    const custom = excerpt.intent === 'custom';
    const description = custom
      ? 'Change only this post’s excerpt as requested. Preserve the entire article.'
      : 'Choose the single sentence that best describes the subject named in the title. Save the exact sentence, including its punctuation, as the excerpt.';
    const parameters = requiredFields({
      collectionId: { type: 'string', enum: [collectionId] },
      entryId: { type: 'string', enum: [entryId] },
      excerpt: custom
        ? excerpt.clear
          ? { type: 'string', enum: [''] }
          : { type: 'string', minLength: 1, maxLength: 320 }
        : { type: 'string', enum: excerpt.sentences }
    });
    const tools: ToolDefinition[] = actual.tools
      .filter((t) => t.name === 'upsert_collection_entry')
      .map((t) => ({ ...t, description, brief: description, parameters }));
    if (custom) tools.push(...read);
    return { ...actual, tools };
  }
  const limited = focusedSelection(attempt, actual);
  if (limited) return limited;
  const offer = attempt.localBrand;
  if (offer && actual.mode === 'site' && !turnSteers(attempt.msg).length) {
    const brand = actual.tools.find((t) => t.name === 'update_site_brand');
    if (brand) {
      const description = offer.palette
        ? 'Change the brand color and its derived shades. Keep the existing light backgrounds and other colors.'
        : 'Apply the supplied site details together in one call.';
      const fields = Object.entries(offer.values).map(([name, value]) => [name, { type: 'string', enum: [value] }]);
      const tools = offer.palette ? actual.tools.filter((t) => ASK_TOOLS.includes(t.name as ToolName)) : [];
      if (!attempt.mutated)
        tools.unshift({ ...brand, description, brief: description, parameters: requiredFields(Object.fromEntries(fields)) });
      return { ...actual, tools, localBrand: offer };
    }
  }
  // The guard keeps the original read receipts even when the prompt budget
  // has shortened one. Only the next local request needs this reminder.
  const phone = phoneMenu(attempt, actual);
  if (phone) return phone;
  const last = attempt.items?.at(-1);
  if (
    attempt.toolCaps.sectionEdits &&
    !attempt.ask &&
    !attempt.delegation &&
    last?.kind === 'tool_result' &&
    !last.isError &&
    attempt.recentReadResults.size >= 2
  ) {
    const reads = projectReadWindow(attempt.items, new Map(attempt.recentReadResults), attempt.recentReadResults.size);
    const repeated = repeatedProjectReads(reads) >= 2 || repeatsProjectReadCycle(reads, 2);
    if (repeated || (attempt.ad.onDevice && !attempt.teacher && revisitedProjectReads(reads, 2))) actual.repeatedRead = true;
    // Pause a single repeated lookup for one step while creating a page.
    // Keep a batch of references available until the normal cycle limit.
    if (actual.buildingPage && repeated && last.name === 'read_page' && reads.at(-2)?.kind === 'assistant')
      actual.tools = actual.tools.filter((t) => t.name !== 'read_page');
  }
  if (
    attempt.toolCaps.pageEvidence &&
    attempt.ask &&
    !attempt.delegation &&
    attempt.run.target !== 'draft' &&
    actual.tools.some((t) => t.name === 'read_page')
  )
    actual.pageEvidence = true;
  // Make it my own (#3478) keeps to its own tools, whatever the request's words or the run's reach would add.
  // Its prompt names no describer either: describe_image is not among them.
  if (attempt.rebuild) {
    const { describer: _describer, ...kept } = actual;
    return { ...kept, tools: actual.tools.filter((t) => REBUILD_TOOLS.includes(t.name as ToolName)), rebuild: attempt.rebuild };
  }
  if (
    !actual.buildingPage &&
    (actual.mode === 'site' || actual.mode === 'page') &&
    actual.tools.some((t) => t.name === 'upsert_page_with_sections')
  ) {
    const authority = sectionEditAuthority(attempt);
    if (authority?.kind === 'site') actual.sharedLinks = true;
    const read = sectionRead(attempt);
    if (authority && !attempt.mutated && attempt.turns <= 1 && attempt.ad.onDevice && !attempt.teacher && !turnSteers(attempt.msg).length) {
      const { selected, userMsg, session } = attempt;
      const item =
        selected?.partId && selected.owner.kind === 'page' && quotedItem(session.state, selected.owner.id, selected.nodeId, userMsg.text);
      const pageId = authority.kind === 'page' ? authority.pageId : undefined;
      const pair = pageId ? pageHeadingEdit(attempt, pageId) : undefined;
      const nodeId = pair?.nodeId ?? (pageId && !selected ? namedList(session.state, pageId, userMsg.text)?.node.id : undefined);
      const target =
        item && selected ? { pageId: selected.owner.id, nodeId: item.nodeId } : pageId && nodeId ? { pageId, nodeId } : undefined;
      if (target) {
        const description = item
          ? 'Read the selected section to locate the quoted item.'
          : pair
            ? headingReadDescription(pair)
            : 'Read the named list to check its rows and fields.';
        const properties = { pageId: { type: 'string', enum: [target.pageId] }, nodeId: { type: 'string', enum: [target.nodeId] } };
        return {
          ...actual,
          initialPageRead: target,
          tools: actual.tools
            .filter((t) => t.name === 'read_page')
            .map((t) => ({
              ...t,
              description,
              brief: description,
              parameters: { ...t.parameters, properties, required: Object.keys(properties) }
            }))
        };
      }
    }
    if (authority?.kind === 'page' && (!read?.replacement || read.revision !== attempt.session.revision)) {
      const first = focusedPageRead(attempt, actual, authority.pageId, !read?.wholePage || read.revision !== attempt.session.revision);
      if (first) return first;
    }
    if (read && read.revision === attempt.session.revision) {
      if (read.pairedHeading) return { ...actual, tools: [headingForm(read.pairedHeading)] };
      if (read.listRewrite) {
        const { nodeId, field, fields, supplied } = read.listRewrite;
        const address = {
          nodeId: { type: 'string', enum: [nodeId] },
          field: { type: 'string', enum: [field] },
          action: { type: 'string', enum: ['set'] }
        };
        if (supplied) {
          const description =
            'Set the list to the ' +
            supplied.length +
            ' priced entries from the request, in order. Studio has all the rows. Send only nodeId, field and action.';
          return { ...actual, tools: [sectionForm(description, address)] };
        }
        const keys = fields.length === 1 ? `the ${fields[0]} key` : `all ${fields.length} keys (${fields.join(', ')})`;
        const description = `Replace the entire list in one call. Send all new rows in order in values.rows. Omit IDs. Each row must include ${keys} even if a value is empty. Use "" for missing details.`;
        const row = requiredFields(Object.fromEntries(fields.map((k) => [k, { type: 'string' }])));
        const form = sectionForm(description, {
          ...address,
          values: requiredFields({ rows: { type: 'array', items: row, minItems: 3, maxItems: 40 } })
        });
        return { ...actual, tools: [form] };
      }
      if (read.replacement) {
        const { nodeId, field } = read.replacement;
        const label = read.replacement === attempt.buttonRepair;
        const description = label
          ? 'Set the empty button label to the exact words requested. Keep its page link.'
          : 'Set the matching field to the exact second quoted passage. Only this field contains the original wording.';
        const properties = {
          nodeId: { type: 'string', enum: [nodeId] },
          action: { type: 'string', enum: ['set'] },
          field: { type: 'string', enum: [field] },
          ...(read.replacement.item ? { item: { type: 'integer', enum: [read.replacement.item] } } : {}),
          text: label || read.replacement.item ? { type: 'string', enum: [read.replacement.text] } : { type: 'string' }
        };
        return {
          ...actual,
          literal: true,
          tools: [...actual.tools.filter((t) => t.name === 'request_clarification'), sectionForm(description, properties)]
        };
      }
      // For a multi-section rewrite, present a single form for this full
      // page read. An individual section read still opens the regular editor.
      if (read.copy) {
        const rewrite = plainTool('rewrite_page_copy');
        const offered = rewrite.parameters.properties as Record<string, unknown>;
        const required = Object.keys(read.copy);
        const properties = Object.fromEntries(required.map((key) => [key, offered[key]]));
        const clear = read.copy.quote?.clear;
        if (read.focusedCopy && read.copy.introduction && starterRewrite(attempt.session.state, read.pageId, attempt.userMsg.text)) {
          if (properties.heading)
            properties.heading = { ...(properties.heading as object), description: 'Short title naming the service.' };
          properties.introduction = {
            ...(properties.introduction as object),
            description: 'Say what you do and for whom. Use only the facts supplied in the request.'
          };
          properties.paragraph = {
            ...(properties.paragraph as object),
            description: 'With few facts, make this a single question to the reader ending in a question mark.'
          };
        }
        if (clear) properties.quote = { type: 'string', enum: [''] };
        const description =
          rewrite.description +
          ' Send ' +
          required.join(', ') +
          ' in one call.' +
          (read.copy.introduction
            ? ' For example, put the service in the heading. In introduction, say what you do with the visitor. With few facts, use paragraph to ask what they would like to try.'
            : ' In paragraph, replace the named story.') +
          (clear ? ' Include quote: "" to clear the separate quote.' : '') +
          (read.focusedCopy ? '' : ' Read an individual section for other changes.');
        actual.tools = [
          ...actual.tools,
          { ...rewrite, description, brief: description, parameters: { ...rewrite.parameters, properties, required } }
        ];
        if (read.focusedCopy) {
          // This read covered the entire, text-only request. Keep the form
          // together instead of inviting a second read that loses half the
          // targets. Any steer or revision change restores the regular menu.
          return {
            ...actual,
            tools: actual.tools.filter((t) => t.name === 'rewrite_page_copy' || t.name === 'request_clarification')
          };
        }
      } else if (read.props.size) {
        const tool = plainTool('edit_section');
        const properties = tool.parameters.properties as Record<string, unknown>;
        const parameters = {
          ...tool.parameters,
          properties: sectionEditProperties(read, properties, attempt.session.state),
          ...(read.shared ? { required: ['nodeId', 'action', 'field', 'text'] } : {})
        };
        const full = read.shared ? SHARED_LINK_EDIT : tool.description;
        const brief = read.shared ? SHARED_LINK_EDIT : tool.brief;
        const links = read.namedSections?.map((s) => s.route + '#' + s.nodeId);
        const sectionHint = links?.length
          ? ' For a link to the quoted section set text to ' + links.join(' or ') + '. Studio creates or reuses its public anchor.'
          : '';
        const names = read.shared ? sharedPageHint : itemPositionHint;
        const paragraph = read.passage ? ' Use add_section for a paragraph after a section. An insert here adds a list item.' : '';
        const grouped = read.paragraphs?.size
          ? ' To replace a paragraph made of styled spans, set field "paragraph" on its parent ' +
            [...read.paragraphs.keys()].slice(0, 8).join(', ') +
            '. Supply new words distinct from the introduction. Separate paragraphs with a blank line.'
          : '';
        const page = attempt.session.state.pages[read.pageId];
        const plain =
          !read.shared && [...read.props.keys()].some((key) => page?.nodes[key]?.kind === 'text')
            ? ' On a plain text layer set field "text". To clear just the words, set text to "". For multiple text fields from this read, send one set call per field together.'
            : '';
        const copy = pageCopyHint(attempt.session.state, read, attempt.userMsg.text);
        const hint = (copy || grouped + plain) + sectionHint + names(attempt.session.state, read, attempt.userMsg.text) + paragraph;
        actual.tools = [...actual.tools, { ...tool, description: full + hint, ...(brief ? { brief: brief + hint } : {}), parameters }];
      }
      if (attempt.toolCaps.sectionInserts && read.wholePage && !read.focusedCopy) {
        const insert = plainTool('add_section');
        if (read.passage) {
          const hint = ' For one paragraph, put the entire quote in body. Leave heading and eyebrow empty unless requested.';
          insert.description += hint;
          if (insert.brief) insert.brief += hint;
        }
        const fields = { ...(insert.parameters.properties as Record<string, unknown>) };
        // Only top-level page sections can be insertion points or moved as a section.
        const roots = attempt.session.state.pages[read.pageId]?.rootIds.filter((id) => read.props.has(id)) ?? [];
        const after = { type: 'string', enum: ['start', 'end', ...roots] };
        // "start" and "end" alone cannot distinguish a reference from the destination.
        // Keep a single page as simple as before. A move already names a specific node.
        if (!read.confirmRoute) delete fields.route;
        const parameters: Record<string, unknown> = { ...insert.parameters, properties: { ...fields, after } };
        if (read.confirmRoute) {
          const hint = ' Confirm the destination with route. Read that whole page last.';
          insert.description += hint;
          if (insert.brief) insert.brief += hint;
          parameters.required = [...(insert.parameters.required as string[]), 'route'];
        }
        actual.tools = [...actual.tools, { ...insert, parameters }];
        if (roots.length > 1) {
          const move = plainTool('move_section');
          const nodeId = { type: 'string', enum: roots };
          actual.tools.push({ ...move, parameters: { ...move.parameters, properties: { nodeId, after } } });
        }
      }
    }
  }
  const step = designStep(attempt, actual);
  if (step) return step;
  if (attempt.run?.deviceAdvice?.component && last?.kind === 'tool_result' && last.name === 'consult_frontier' && !last.isError)
    actual.adviceStep =
      'Use the reference for style only. Choose a section with the requested fields. Check all copy and prices against the saved page. Say which options are missing.';
  if (discoveryOnly(attempt)) return actual;
  const { menu, probe } = groupMenu(attempt, actual);
  if (!menu.length || !probe) return actual;
  // The tools the run has that a group on the menu would change, directly or through what it brings (#5497): they go
  // out after those that stay as they are, so opening it changes the request only from there.
  const opened = new Map(probe.tools.map((t) => [t.name, JSON.stringify(t)]));
  const widenable = actual.tools.filter((t) => opened.has(t.name) && opened.get(t.name) !== JSON.stringify(t)).map((t) => t.name);
  return {
    ...actual,
    tools: [...actual.tools, requestToolsTool(menu, minimal || !!actual.focused || constrainedJson)],
    ...(widenable.length ? { widenable } : {})
  };
}

/**
 * How many groups the model, and the branches the request's messages name (#5178), had opened when the request's
 * context was last written, and the step that first had them.
 */
export function openedGroups(attempt: RunAttempt) {
  const { requested, delegation, branchSources } = attempt;

  return (
    requested.size +
    TOOL_GROUPS.filter((g) => groupPossible(attempt, g) && branchOpen(attempt, g) && !requested.has(g)).length +
    // And the editor view's own group (#5496), which a run widened to the whole site part way through opens then.
    TOOL_GROUPS.filter((g) => groupPossible(attempt, g) && viewOpen(attempt, g) && !requested.has(g) && !branchOpen(attempt, g)).length +
    // inspect_variation, which a message sent into the run brings when it names the first branch.
    (branchSources.size && !delegation ? 1 : 0)
  );
}

/**
 * Ask the pre-turn tool router (#5501) which of the groups request_tools offers this request's first step should bring,
 * and open those with it. Only for a focused run on a native model, the author's own and not a teacher's (whose
 * recordings teach the choice through request_tools, #5498), and only on the request's first attempt: a handoff's
 * tier chooses its own. Whatever it answers outside the menu is ignored, and a router that fails or is slow leaves
 * the first step as it was; either way request_tools still offers every group left closed.
 */
export async function routeFirstStep(attempt: RunAttempt, base: RunTools, sent: readonly ToolDefinition[]): Promise<boolean> {
  const { run, userMsg, ctl, signal, teacher, limitMs, requested, routed, requestItem, deps } = attempt;

  const router = deps.routeToolGroups;
  if (!router || teacher || ctl.carried || attempt.toolCaps.toolCalling !== 'native' || !base.focused) return false;
  const menu = offeredGroups(base.tools.find((t) => t.name === 'request_tools'));
  if (!menu.length) return false;
  const { initialGroupTools } = describeFirstMenu(attempt, base, menu);
  const input: ToolRouterInput = {
    message: userMsg.text,
    editorContext: recordedEditorContext([requestItem], userMsg.text) ?? null,
    toolMode: base.mode,
    focused: true,
    // Sorted, as a router example records them (teacherNote).
    openGroups: TOOL_GROUPS.filter((g) => groupOpen(attempt, g)).sort(),
    tools: sent.map((t) => t.name),
    groups: menu.map((g) => ({ name: g, tools: initialGroupTools[g] ?? [] }))
  };
  const left = limitMs - (attempt.activeMs + Date.now() - attempt.lastResume);
  const decision = await askToolRouter(router, input, signal, Math.max(0, Math.min(TOOL_ROUTER_TIMEOUT_MS, left)));
  if (decision === 'cancelled') throw new Error('Canceled');
  // What it chose, with what each brings, that the run could be given and does not have open already.
  for (const g of decision.chosen.flatMap((c) => [c, ...(GROUP_IMPLIES[c] ?? [])]))
    if (groupPossible(attempt, g) && !groupOpen(attempt, g)) routed.add(g);
  for (const g of routed) requested.add(g);
  run.learn?.({
    type: 'tool_router',
    source: 'pre_turn_router',
    outcome: decision.outcome,
    eligible: menu,
    chosen: decision.chosen,
    opened: TOOL_GROUPS.filter((g) => routed.has(g)),
    ignored: decision.ignored,
    ms: decision.ms,
    ...(decision.error ? { error: decision.error } : {})
  });
  return true;
}

/**
 * The first request, with the groups the router opened, is more than the model's window holds: they close again and
 * the step goes as it would have without the router, request_tools offering them. False when it opened none.
 */
export function dropRouted(attempt: RunAttempt, why: string): boolean {
  const { run, requested, routed } = attempt;

  if (!routed.size) return false;
  const groups = TOOL_GROUPS.filter((g) => routed.has(g));
  for (const g of routed) requested.delete(g);
  routed.clear();
  // The request is written again, and its tools ordered afresh, whatever else opened meanwhile.
  attempt.contextGroups = -1;
  attempt.sentOrder = [];
  run.learn?.({ type: 'tool_router', source: 'pre_turn_router', discarded: why, groups });
  return true;
}
