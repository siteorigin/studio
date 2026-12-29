/** A link path is evidence from rendered pages of one snapshot. Never
 * activate a control or load a URL supplied by the site. Each next page
 * has to resolve independently inside this project. */
import { websiteFormProblems } from '@pipeline/validate';
import { collectionShowsNode, isShellPart, pagesShowing } from '@shared/page-shell';
import { pageProtected, entryProtected } from '@shared/route-protection';
import { siteVisibility } from '@shared/site-visibility';
import { hasDarkPalette } from '@shared/color-scheme';
import { previewPage, type PreviewPage } from '@shared/inspect-target';
import { VIEWPORT_PRESETS } from '@shared/styles';
import type { ProjectState } from '@shared/types';
import { isOutlineControl, shortOutlineName, type PageOutline } from '../review-outline';
import { JOURNEY_ARGS, type JourneyArgs } from './journey-args';
import { withPicturePage } from './preview';
import type { QueryContext } from './queries';

type Target = { name: string; occurrence?: number };
const publicPage = (state: ProjectState, ref: string) => {
  const page = previewPage(state, ref);
  if (
    !page ||
    ('draft' in page && page.draft) ||
    (page.kind === 'page' ? pageProtected(state, state.pages[page.id]) : entryProtected(state, page.collectionId))
  )
    return;
  return page;
};

function stop(outline: PageOutline, target: Target, kind: 'link' | 'control' | 'disclosure') {
  const link = kind === 'link';
  const matches = (outline.reading?.items ?? []).filter(
    (i) => (i.role === 'link' || isOutlineControl(i.role)) && shortOutlineName(i.name) === target.name
  );
  const eligible = kind === 'disclosure' && !target.occurrence ? matches.filter((i) => i.role === 'disclosure') : matches;
  if (!target.occurrence && eligible.length > 1)
    return { reason: 'ambiguous', message: 'Choose an occurrence from inspect_outline at this width.' };
  const item = eligible.find((i) => !target.occurrence || (i.occurrence ?? 1) === target.occurrence);
  if (!item) return { reason: 'missing', message: 'No such accessible name and occurrence. Check the page at this width.' };
  if (item.disabled) return { reason: 'disabled', message: 'The control is disabled.' };
  if (kind === 'disclosure' && item.role !== 'disclosure') return { reason: 'disclosure', message: 'Choose a native disclosure at rest.' };
  if (link && item.role !== 'link') return { reason: 'link', message: 'The selected control is not a link.' };
  if (!link && item.role === 'link') return { reason: 'control', message: 'The selected item is a link. Give the name of a control.' };
  const index = outline.items.findIndex(
    (i) => i.role === item.role && i.name === item.name && i.controlAtRest === undefined && i.occurrence === item.occurrence && !i.disabled
  );
  if (index < 0) return { reason: 'tab', message: 'No matching native Tab stop. Check keyboard navigation at this width.' };
  return { tab: index + 1, item: outline.items[index] };
}

// These are Project health findings for the destination. Several forms
// can share one page, so never attribute a page issue to a named control.
function formIssues(state: ProjectState, page: PreviewPage) {
  const issues = websiteFormProblems(state).flatMap(({ owner, nodeId, code }) => {
    if (!owner || !nodeId) return [];
    const place = { owner, nodeId, code };
    if (owner.kind === 'shell' && isShellPart(owner.id)) {
      const shown =
        page.kind === 'page'
          ? pagesShowing(state, owner.id, nodeId).some((p) => p.id === page.id)
          : collectionShowsNode(state, state.collections[page.collectionId].settings, owner.id, nodeId);
      return shown ? [place] : [];
    }
    if (page.kind === 'page') return owner.kind === 'page' && owner.id === page.id ? [place] : [];
    return owner.kind === (page.kind === 'entry' ? 'template' : 'archive') && owner.id === page.collectionId ? [place] : [];
  });
  return issues.length
    ? { formIssues: issues.slice(0, 8), ...(issues.length > 8 ? { moreFormIssues: issues.length - 8 } : {}) }
    : undefined;
}

function arrivalCheck(state: ProjectState, page: PreviewPage, input: JourneyArgs, result: PageOutline) {
  const { heading } = input;
  const controls: Array<Target & { role: string; tab: number; required?: boolean }> = [];
  const findings = input.controls && formIssues(state, page);
  if (heading && !result.reading?.items.some((x) => x.role === 'heading' && x.name === heading))
    return {
      status: 'blocked',
      arrival: { page: page.route, ...findings },
      reason: 'heading',
      heading,
      message: 'No matching heading on arrival.'
    };
  const arrival = { page: page.route, heading, controls, ...findings };
  const blocked = { status: 'blocked', arrival };
  for (const control of input.controls ?? []) {
    const target = typeof control === 'string' ? { name: control } : control;
    const hit = stop(result, target, 'control');
    if ('reason' in hit) return { ...blocked, ...target, ...hit };
    const { role, required } = hit.item;
    if (target.role && role !== target.role)
      return { ...blocked, ...target, reason: 'role', actual: role, message: 'The control has a different role.' };
    if (target.required !== undefined && Boolean(required) !== target.required)
      return { ...blocked, ...target, reason: 'required', actual: Boolean(required), message: 'The required state does not match.' };
    if (controls.some((c) => c.tab === hit.tab))
      return { ...blocked, ...target, reason: 'duplicate', message: 'Choose a distinct control for each check.' };
    controls.push({ ...target, role, tab: hit.tab, ...(required ? { required } : {}) });
  }
  if (findings)
    return {
      status: 'review',
      reason: 'form_setup',
      arrival,
      message: 'The controls are reachable. Project health found a form setup issue on this page. Check the listed forms separately.'
    };
  return { status: 'verified', arrival };
}

async function read(state: ProjectState, input: JourneyArgs, ctx: QueryContext) {
  if (siteVisibility(state.site) !== 'public')
    return 'The website is not public. Use inspect_outline to check the design behind its holding page.';
  const start = publicPage(state, input.pageId);
  if (!start) return 'Start with an unprotected, published page, entry or archive in this project.';
  if (input.scheme === 'dark' && !hasDarkPalette(state.tokens)) return 'This site has one palette. Omit scheme.';
  const expected = input.steps.map((s) => (s.to ? publicPage(state, s.to) : undefined));
  if (expected.some((page, i) => input.steps[i].to && !page))
    return 'Choose an unprotected, published page ID, entry ID or route for each expected destination.';
  const width = typeof input.viewport === 'number' ? input.viewport : VIEWPORT_PRESETS[input.viewport];
  const scheme = input.scheme ?? (hasDarkPalette(state.tokens) ? (ctx.studio.previewScheme() ?? 'light') : undefined);
  const steps: Record<string, unknown>[] = [];
  const evidence = { width, scheme, steps, notChecked: ['clicks', 'site scripts', 'form submission', 'visual layout', 'live hosting'] };
  let page: PreviewPage = start;
  for (let i = 0; ; i++) {
    ctx.signal.throwIfAborted();
    const step = input.steps[i];
    const at = { ...evidence, at: i + 1, page: page.route };
    const visit = await withPicturePage(ctx, state, page.id, async (mount) => {
      if ('error' in mount) return { failure: { status: 'incomplete', message: mount.error } };
      const inspect = async (link?: JourneyArgs['steps'][number]) => {
        ctx.signal.throwIfAborted();
        const view = await ctx.studio.outline(
          mount.url,
          width,
          ctx.signal,
          {
            order: 'tab',
            compareReading: true,
            orderOnly: true,
            offset: 0,
            limit: 600,
            ...(link ? { journeyLink: { name: link.name, occurrence: link.occurrence }, openDisclosure: link.openDisclosure } : {})
          },
          scheme
        );
        if (!view.ok) return view.detail;
        const { outline } = view;
        if (!outline.reading || outline.reading.total !== outline.reading.items.length || outline.total !== outline.items.length)
          return 'The full reading or Tab order was unavailable. Check the page separately.';
        return outline;
      };
      // A forced-open menu could expose links even when the closed menu
      // is unreachable. Require a native stop in a separate resting view.
      let disclosureTab: number | undefined;
      if (step?.openDisclosure) {
        const rest = await inspect();
        if (typeof rest === 'string') return { failure: { status: 'incomplete', message: rest } };
        const disclosure = step.openDisclosure;
        const target = typeof disclosure === 'string' ? { name: disclosure } : disclosure;
        const trigger = stop(rest, target, 'disclosure');
        if ('reason' in trigger) return { failure: { status: 'blocked', disclosure, ...trigger } };
        disclosureTab = trigger.tab;
      }
      const result = await inspect(step);
      if (typeof result === 'string') return { failure: { status: 'incomplete', message: result } };
      return { result, disclosureTab };
    });
    ctx.signal.throwIfAborted();
    if (visit.failure) return { ...at, ...visit.failure };
    const { result, disclosureTab } = visit;
    if (!step) {
      const checked = arrivalCheck(state, page, input, result);
      return { ...(checked.status === 'verified' ? evidence : at), ...checked };
    }
    const { name, occurrence, openDisclosure } = step;
    const named = { name, occurrence, openDisclosure, disclosureTab };
    const blocked = { ...at, ...named, status: 'blocked' };
    const hit = stop(result, step, 'link');
    if ('reason' in hit) return { ...blocked, ...hit };
    const path = hit.item.journeyRoute;
    if (!path)
      return {
        ...blocked,
        reason: 'link',
        message: 'Check this destination separately. Only native links to plain local paths can be traced.'
      };
    const next = publicPage(state, path);
    if (!next || next.route !== path)
      return { ...blocked, reason: 'route', to: path, message: 'No unprotected published page at this exact path in the project.' };
    const wanted = expected[i];
    if (wanted && next.id !== wanted.id)
      return { ...blocked, reason: 'destination', to: next.route, expected: wanted.route, message: 'The link reaches a different page.' };
    steps.push({ page: page.route, ...named, tab: hit.tab, to: next.route });
    page = next;
  }
}

export const journey = {
  id: 'check_journey',
  title: 'Check a visitor journey through the site',
  summary:
    'Trace up to four named links in native Tab order and verify a destination heading and form controls. Uses isolated page previews at one width, including a proposal. Never clicks or submits.',
  detail:
    'Start with pageId. Give steps in order, each with the link name, optional occurrence, native openDisclosure and expected page in to. Use heading and controls for arrival checks. With controls, review form issues for the destination page even if all fields are reachable. Only ordinary local paths can be verified. This checks links and keyboard reach, without running click handlers. Verify actual navigation and submission separately.',
  area: 'check',
  keywords: [
    'visitor',
    'path',
    'flow',
    'journey',
    'navigate',
    'follow',
    'trace',
    'destination',
    'reach',
    'verify',
    'form',
    'contact',
    'funnel',
    'checkout'
  ],
  related: ['inspect_outline', 'studio_look', 'check_responsive'],
  schema: JOURNEY_ARGS,
  read
} as const;
