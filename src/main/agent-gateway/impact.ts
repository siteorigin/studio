/** Scope and evidence for one checked batch, from the same document comparison on preview and on save. */
import { describeOps, pagesTouched } from '@agent/report';
import { pagesShowingChange } from '@agent/preview-check';
import { pageAlternates } from '@generator/route-languages';
import { introducedDiagnostics, type Diagnostic } from '@pipeline/validate';
import { isShellPart, pagesShowing, shellCollections } from '@shared/page-shell';
import type { EditOperation } from '@shared/ops';
import type { PageSeo, ProjectState } from '@shared/types';
import { collectionPathOf, componentDocPath, stateToDocs } from '../project/documents';
import type { ProjectSession } from '../project/session';
import { documentName } from '../project/session-proposals';

const PAGE_DOC = /^siteorigin\/pages\/([^/]+)\.json$/;

// A description may be visible on many pages even when only one stored
// field changed. Prove the latter from the complete document comparison,
// independently of which operation (or sequence of operations) produced it.
function onlySeoChange(before: ProjectState, after: ProjectState, documents: string[]) {
  const pageId = documents.length === 1 && PAGE_DOC.exec(documents[0])?.[1];
  if (!pageId || !Object.hasOwn(before.pages, pageId) || !Object.hasOwn(after.pages, pageId)) return;
  const previous = before.pages[pageId];
  const page = after.pages[pageId];
  if (JSON.stringify({ ...previous, seo: undefined }) !== JSON.stringify({ ...page, seo: undefined })) return;
  const keys = Object.keys({ ...previous.seo, ...page.seo }) as (keyof PageSeo)[];
  const fields = keys.filter((k) => JSON.stringify(previous.seo[k]) !== JSON.stringify(page.seo[k])).sort();
  if (fields.length) return { pageId, route: page.route, fields };
}

const problem = (d: Diagnostic) => ({
  severity: d.severity,
  message: d.message,
  ...(d.owner ? { owner: d.owner } : {}),
  ...(d.nodeId ? { nodeId: d.nodeId } : {})
});

function affectedPages(operations: EditOperation[], before: ProjectState, after: ProjectState, documents: string[]): Set<string> | 'all' {
  const [was, now] = [pagesTouched(operations, before), pagesTouched(operations, after)];
  if (was === 'all' || now === 'all') return 'all';
  // And any page changed along with them (a page's other language, linked to it).
  // The mark that its translation has something to check again is the author's note, not a change to the page.
  const shown = (state: ProjectState, id: string) =>
    Object.hasOwn(state.pages, id) ? JSON.stringify({ ...state.pages[id], translationReview: undefined }) : '';
  const along = documents.flatMap((path) => PAGE_DOC.exec(path)?.[1] ?? []).filter((id) => shown(before, id) !== shown(after, id));
  // Its other languages' heads name each page's versions: one hidden, moved or renamed to another language changes them too.
  const named = (state: ProjectState, id: string) =>
    Object.hasOwn(state.pages, id) ? JSON.stringify(pageAlternates(state, state.pages[id])) : '[]';
  const linked = Object.keys(after.pages).filter((id) => named(before, id) !== named(after, id));
  return new Set([...was, ...now, ...along, ...linked]);
}

const pageName = (id: string, before: ProjectState, after: ProjectState) => {
  const page = Object.hasOwn(after.pages, id) ? after.pages[id] : Object.hasOwn(before.pages, id) ? before.pages[id] : undefined;
  return page ? `${page.title} (${id})` : id;
};

/** The pages that actually use a shared element, accounting for hidden and translated headers and footers. */
function shellReach(operations: EditOperation[], state: ProjectState) {
  const pages = new Set<string>();
  const collections = new Map<string, ReturnType<typeof shellCollections>[number]>();
  if (!operations.length) return;
  for (const op of operations) {
    if (!('owner' in op) || op.owner.kind !== 'shell' || !isShellPart(op.owner.id) || !('nodeId' in op) || typeof op.nodeId !== 'string')
      return;
    const tree = state.site.shell[op.owner.id];
    if (!Object.hasOwn(tree.nodes, op.nodeId)) return;
    for (const page of pagesShowing(state, op.owner.id, op.nodeId)) pages.add(page.id);
    for (const c of shellCollections(state, op.owner.id, op.nodeId)) collections.set(c.id, c);
  }
  return { pages, collections: [...collections.values()] };
}

/** A managed design is visible through its placements. Code can also declare global styles. */
function designReach(documents: string[], state: ProjectState) {
  if (!documents.length) return;
  const changed = new Set(documents);
  const ids = Object.values(state.components)
    .filter((d) => d.kind === 'managed' && changed.has(componentDocPath(d.id)))
    .map((d) => d.id);
  if (ids.length === changed.size) return pagesShowingChange(state, ids);
}

export function impactOf(
  session: ProjectSession,
  before: ProjectState,
  after: ProjectState,
  operations: EditOperation[],
  results: unknown[]
) {
  const [was, now] = [stateToDocs(before), stateToDocs(after)];
  const documents = [...new Set([...was.keys(), ...now.keys()])].filter((path) => was.get(path) !== now.get(path));
  const name = (path: string) => documentName(path, now.has(path) ? after : before);
  const touched = affectedPages(operations, before, after, documents);
  const onlyPageSeo = onlySeoChange(before, after, documents);
  // Even when only one page currently shows it, a shared document is outside a page-only change.
  function beyond(only?: string[]): string | null {
    if (!only) return null;
    const unknown = only.filter((id) => !Object.hasOwn(before.pages, id) && !Object.hasOwn(after.pages, id));
    if (unknown.length) return `onlyPages names no page of this site: ${unknown.join(', ')}.`;
    const shared = documents.filter((path) => !PAGE_DOC.test(path));
    if (touched === 'all' && onlyPageSeo) {
      const { pageId, fields } = onlyPageSeo;
      return `Nothing changed. Updating ${fields.join(', ')} on ${pageName(pageId, before, after)} can reach beyond onlyPages. Page lists can display the page description or sharing image. Confirm the wider scope with the author before proceeding.`;
    }
    if (touched === 'all' || shared.length)
      return `Nothing was changed: this reaches beyond the pages in onlyPages, through ${shared.map(name).join(', ') || 'something every page shares'}. Change the page’s own placement instead, or tell the user what else would change.`;
    const others = [...touched].filter((id) => !only.includes(id));
    return others.length
      ? `Nothing was changed: this would also change ${others.map((id) => pageName(id, before, after)).join(', ')}.`
      : null;
  }
  // A check discards its working copy. An ID it generated would point at
  // nothing when an agent starts the actual preview. Report stable names.
  function checkedName(path: string) {
    const at = !was.has(path) && collectionPathOf(path);
    if (at && at.entryId) {
      const collection = after.collections[at.collectionId];
      const entry = collection?.entries[at.entryId];
      if (entry) return `“${collection.settings.name}” collection, new entry “${entry.title}”`;
    }
    return name(path);
  }
  function checkedProblem({ severity, message, owner }: Diagnostic) {
    const page = owner?.kind === 'page' ? after.pages[owner.id] : undefined;
    return { severity, message, ...(page ? { route: page.route } : {}) };
  }
  function report(disposable = false) {
    const shell = touched === 'all' ? shellReach(operations, after) : undefined;
    const designs = touched === 'all' && !shell ? designReach(documents, after) : undefined;
    const ids = touched === 'all' ? (shell ? [...shell.pages] : (designs?.pages ?? after.site.pageOrder)) : [...touched];
    const shown = ids.slice(0, 60);
    const created = (id: string) => disposable && !Object.hasOwn(before.pages, id) && Object.hasOwn(after.pages, id);
    const createdPages = shown.filter(created).map((id) => {
      const { title, route, draft } = after.pages[id];
      return { title, route, draft: !!draft };
    });
    const pageIds = shown.filter((id) => !created(id));
    const all = touched === 'all' && ids.length === Object.keys(after.pages).length;
    // A title can be visible in navigation throughout the site. Keep
    // that reach for onlyPages and review, but run page-specific advice
    // on the changed documents. Cross-page checks still see both sites.
    const edited = new Set(documents.flatMap((path) => PAGE_DOC.exec(path)?.[1] ?? []));
    const pages = edited.size > 0 && edited.size === documents.length && edited.size < after.site.pageOrder.length ? edited : undefined;
    const introduced = introducedDiagnostics(session.documentDiagnostics(before, pages), session.documentDiagnostics(after, pages));
    return {
      changes: describeOps(operations, before, after, results).map((c) => c.label),
      affected: {
        pages: all
          ? `All ${ids.length} pages`
          : shown.map((id) => (created(id) ? `${after.pages[id].title} (${after.pages[id].route})` : pageName(id, before, after))),
        pageIds,
        ...(createdPages.length ? { createdPages } : {}),
        ...(ids.length > shown.length ? { morePages: ids.length - shown.length } : {}),
        ...(shell?.collections.length ? { collections: shell.collections } : {}),
        ...(designs?.collectionIds.length ? { collectionIds: designs.collectionIds } : {}),
        ...(onlyPageSeo ? { onlyPageSeo } : {}),
        ...(touched === 'all' && !shell && !designs
          ? {
              scope: onlyPageSeo
                ? 'Only page metadata changed. Page lists can display its description or sharing image.'
                : 'A shared change can reach these pages. Check the relevant placements before applying it.'
            }
          : {}),
        documents: documents.map(disposable ? checkedName : name)
      },
      checked: { structure: 'passed', newProblems: introduced.map(disposable ? checkedProblem : problem) },
      notChecked: [
        'how it looks (studio_look)',
        ...(pages ? ['page advice on unchanged pages'] : []),
        'the whole site before launch (check_launch)'
      ]
    };
  }
  return { beyond, report };
}
