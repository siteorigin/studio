/**
 * Landing a proposal: a set of changes an agent connected to SiteOrigin Studio (src/main/agent-gateway/) worked out on a
 * copy of the project in memory, put on the project as one History step.
 *
 * The proposal knows the project it started from, so the author (or anyone else) may go on editing meanwhile. What the
 * two changed is worked out document by document, and inside a document element by element: changes to different things
 * are both kept, and one thing both changed is a conflict that names it. Newer work is never overwritten. What the
 * merge gives is then checked as a design put on the site is (session-adopt.ts): nothing it would break.
 */
import type { Collection, ProjectState } from '@shared/types';
import { newAuthorReferencesProblem } from '@shared/authors';
import { needsAuthor } from './author-review';
import { lockedChange } from '@engine/locks';
import { sameValue } from '@shared/same';
import { themePinProblem } from '@catalogue/index';
import { introducedDiagnostics, refusalText } from '@pipeline/validate';
import { contentModeOn } from '@pipeline/content-mode';
import { collectionPathOf, docsToState, stateToDocs } from './documents';
import { caseOnlyFile, caseOnlyOnDisk, type AdoptHost } from './session-adopt';
import { DiskConflictError, GuardRefusal, LOCK_UNCHECKED } from './session-shared';

/** What landing needs of the project session: ProjectSession itself. */
export type ProposalHost = Pick<
  AdoptHost,
  | 'dir'
  | 'state'
  | 'revision'
  | 'activeRun'
  | 'unsettled'
  | 'serialize'
  | 'writeBlocked'
  | 'loadProblem'
  | 'savingProblems'
  | 'unloadedEdit'
  | 'persist'
  | 'diskConflict'
>;

/** One thing both the proposal and somebody else changed. */
export interface ProposalConflict {
  /** The document it is in, by its path in the project. */
  document: string;
  /** What it is, in words: `“Pricing” page, element n_card2`. */
  target: string;
  /** The element's ID, when the conflict is on one. */
  nodeId?: string;
}

export type LandProposalResult =
  | {
      ok: true;
      revision: number;
      entryId?: string;
      /** The project already held it all. */ unchanged?: true;
      /** Other work landed since the proposal began, and was kept. */ merged?: true;
    }
  | { ok: false; reason: 'conflict'; message: string; conflicts: ProposalConflict[] }
  | { ok: false; reason: 'blocked' | 'refused'; message: string };

/** The same down to the order of its fields, as a document's text has it. */
const exact = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);
const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
/** An element of a page, layout or design, or a named record: taken whole, so two edits to one are a conflict. */
const isUnit = (v: Record<string, unknown>) => typeof v.id === 'string' && typeof v.kind === 'string';

/** Page and section order is a list of stable IDs. Keep independent insertions only if
 * both sides still contain each original ID exactly once, in its original order. */
function insertionsOnly(base: unknown, next: unknown, live: unknown): string[] | null {
  if (!Array.isArray(base) || !Array.isArray(next) || !Array.isArray(live) || !base.every((id) => typeof id === 'string')) return null;
  const taken = new Set(base);
  if (taken.size !== base.length) return null;
  const gaps = (ids: unknown[]) => {
    const added = Array.from({ length: base.length + 1 }, (): string[] => []);
    let at = 0;
    for (const id of ids) {
      if (typeof id !== 'string') return null;
      if (id === base[at]) at++;
      else {
        if (taken.has(id)) return null;
        taken.add(id);
        added[at].push(id);
      }
    }
    return at === base.length ? added : null;
  };
  const proposed = gaps(next);
  const saved = gaps(live);
  if (!proposed || !saved) return null;
  // Insertion at an index precedes a new sibling there. Appending goes after every
  // saved sibling. The original operations must still replay to exactly this order.
  const ordered = base.flatMap((id, i) => [...proposed[i], ...saved[i], id]);
  return [...ordered, ...saved[base.length], ...proposed[base.length]];
}

/**
 * `live` with what `next` changed since `base`: each key only one side changed is that side's, and one both changed alike
 * is kept. `clash` hears the path of each both changed differently, which keeps what is live.
 */
function mergeValue(base: unknown, next: unknown, live: unknown, path: string[], clash: (path: string[]) => void): unknown {
  if (exact(next, base) || exact(next, live)) return live;
  if (exact(live, base)) return next;
  if (path.length === 1 && (path[0] === 'pageOrder' || path[0] === 'rootIds')) {
    const combined = insertionsOnly(base, next, live);
    if (combined) return combined;
  }
  // The document itself is always opened: only what is inside it can be a unit.
  if (!isObject(base) || !isObject(next) || !isObject(live) || (path.length && (isUnit(base) || isUnit(next) || isUnit(live)))) {
    // The order an element's own fields were written in says nothing.
    if (sameValue(next, base) || sameValue(next, live)) return live;
    if (sameValue(live, base)) return next;
    clash(path);
    return live;
  }
  // Fields can be a list in themselves (a component's properties): an order only one side changed is that side's.
  const shared = Object.keys(base).filter((key) => Object.hasOwn(next, key) && Object.hasOwn(live, key));
  const order = (o: Record<string, unknown>) => Object.keys(o).filter((key) => shared.includes(key));
  const moved = !exact(order(next), order(base)) && !exact(order(next), order(live));
  if (moved && !exact(order(live), order(base))) clash(path);
  const [first, then] = moved ? [next, live] : [live, next];
  const out: Record<string, unknown> = {};
  const keys = Object.keys(first);
  // What only the other side has goes after what it follows there.
  Object.keys(then).forEach((key, i, all) => {
    if (keys.includes(key)) return;
    // The nodes map records creation order. Only rootIds controls their order on the page.
    if (!moved && path.length === 1 && path[0] === 'nodes') {
      keys.push(key);
      return;
    }
    const after = all.slice(0, i).findLast((k) => keys.includes(k));
    keys.splice(after === undefined ? 0 : keys.indexOf(after) + 1, 0, key);
  });
  for (const key of keys) {
    const [b, n, l] = [base, next, live].map((o) => (Object.hasOwn(o, key) ? o[key] : undefined));
    const value = mergeValue(b, n, l, [...path, key], clash);
    if (value !== undefined) out[key] = value;
  }
  return out;
}

/** Which document this is, as the author would name it. */
export function documentName(path: string, state: ProjectState): string {
  const page = /^siteorigin\/pages\/([^/]+)\.json$/.exec(path)?.[1];
  if (page) return Object.hasOwn(state.pages, page) ? `“${state.pages[page].title}” page` : `page ${page}`;
  const component = /^siteorigin\/components\/([^/]+)\/component\.json$/.exec(path)?.[1];
  if (component)
    return Object.hasOwn(state.components, component) ? `“${state.components[component].name}” component` : `component ${component}`;
  const at = collectionPathOf(path);
  if (at) {
    const c = Object.hasOwn(state.collections, at.collectionId) ? state.collections[at.collectionId] : undefined;
    const name = c ? `“${c.settings.name}” collection` : `collection ${at.collectionId}`;
    return at.entryId ? `${name}, entry ${at.entryId}` : name;
  }
  if (path === 'siteorigin/site.json') return 'site settings, header and footer';
  if (path === 'siteorigin/tokens.json') return 'site styles';
  if (path === 'siteorigin/assets.json') return 'library';
  return path;
}

function conflictAt(document: string, at: string[], state: ProjectState): ProposalConflict {
  const name = documentName(document, state);
  const nodes = at.lastIndexOf('nodes');
  const nodeId = nodes >= 0 ? at[nodes + 1] : undefined;
  if (nodeId) return { document, target: `${name}, element ${nodeId}`, nodeId };
  return { document, target: at.length ? `${name}, ${at.join('.')}` : name };
}

/** An entry stores term IDs. A new assignment can replay successfully even after
 * someone changed the meaning of its ID, for instance from Lighting to Ceramics. */
function changedTopic(base: Collection, edited: Collection, other: Collection, entryId: string): string[] | null {
  const entry = edited.entries[entryId];
  const original = base.entries[entryId];
  if (!entry || original === entry || other.settings === base.settings) return null;
  for (const [tax, ids] of Object.entries(entry.terms)) {
    const before = base.settings.taxonomies[tax];
    const now = other.settings.taxonomies[tax];
    const wanted = edited.settings.taxonomies[tax];
    if (!before || before === now) continue;
    for (const id of ids) {
      if (!before.terms[id] || original?.terms[tax]?.includes(id)) continue;
      const name = now?.terms[id]?.label;
      if (
        (before.label !== now?.label && wanted?.label !== now?.label) ||
        (before.terms[id].label !== name && wanted?.terms[id]?.label !== name)
      )
        return ['terms', tax, id];
    }
  }
  return null;
}

/**
 * The project with what `next` changed since `base` made in `live`, or what both changed. `merged`: something else had
 * changed too, and was kept.
 */
export function mergeProposal(
  base: ProjectState,
  next: ProjectState,
  live: ProjectState
): { state: ProjectState; merged: boolean; unchanged: boolean } | { conflicts: ProposalConflict[] } {
  if (live === base) return { state: next, merged: false, unchanged: next === base };
  const [was, now, held] = [stateToDocs(base), stateToDocs(next), stateToDocs(live)];
  const out = new Map(held);
  const conflicts: ProposalConflict[] = [];
  let unchanged = true;
  for (const path of new Set([...was.keys(), ...now.keys()])) {
    const [b, n, l] = [was.get(path), now.get(path), held.get(path)];
    if (n === b || n === l) continue;
    if (l === b) {
      unchanged = false;
      if (n === undefined) out.delete(path);
      else out.set(path, n);
      continue;
    }
    // Both changed it. One that either removed, or that is not a document of parts, is a conflict whole.
    if (b === undefined || n === undefined || l === undefined || !path.endsWith('.json')) {
      conflicts.push(conflictAt(path, [], live));
      continue;
    }
    const before = JSON.parse(l) as unknown;
    const value = mergeValue(JSON.parse(b), JSON.parse(n), before, [], (at) => conflicts.push(conflictAt(path, at, live)));
    if (!exact(value, before)) {
      unchanged = false;
      out.set(path, JSON.stringify(value));
    }
  }
  // An entry one side added to a collection the other deleted: never dropped with it.
  for (const path of out.keys()) {
    const at = collectionPathOf(path);
    if (!at?.entryId) continue;
    const { collectionId, entryId } = at;
    if (!out.has(`siteorigin/collections/${collectionId}/collection.json`)) {
      conflicts.push(conflictAt(path, [], live));
      continue;
    }
    const original = base.collections[collectionId];
    const proposed = next.collections[collectionId];
    const saved = live.collections[collectionId];
    if (!original || !proposed || !saved || saved.settings === proposed.settings) continue;
    const term = changedTopic(original, proposed, saved, entryId) ?? changedTopic(original, saved, proposed, entryId);
    if (term) conflicts.push(conflictAt(path, term, live));
  }
  if (conflicts.length) return { conflicts };
  return { state: unchanged ? live : docsToState(out, live), merged: true, unchanged };
}

const CALLED_OFF = 'The call was canceled before anything was changed.';

export interface LandOptions {
  /** Name to display in History. */
  agentName?: string;
  /** Reapply the proposal as a checked, non-writing edit of the current
   * project. Required if it changed while the proposal was open. */
  replay?: (live: ProjectState) => Promise<ProjectState | string>;
  /** Check the impact of the actual merge, including references added after the proposal began. */
  review?: (live: ProjectState, after: ProjectState) => string | null;
  /** Asked again as it is about to be saved. */
  stillWanted?: () => boolean;
  /** Synchronous approval at the journal boundary for inputs outside the document revision. */
  beforeCommit?: () => string | null;
  /** Why the author's settings, as they are now, no longer allow it. */
  refusal?: (live: ProjectState) => Promise<string | null>;
}

/**
 * Put a proposal on the project: what `next` changed since `base`, as one History step called `label`. Refused, with
 * nothing changed, when the project can't be written now, when somebody changed the same thing since `base`, and when
 * what it would leave breaks anything. `refusal` is asked once it has its turn, of the project as it is then.
 */
export function landProposal(
  session: ProposalHost,
  base: ProjectState,
  next: ProjectState,
  label: string,
  { stillWanted = () => true, beforeCommit, refusal, review, replay, agentName }: LandOptions = {}
): Promise<LandProposalResult> {
  return session.serialize(async (): Promise<LandProposalResult> => {
    const refuse = (message: string, reason: 'blocked' | 'refused' = 'refused'): LandProposalResult => ({ ok: false, reason, message });
    if (!stillWanted()) return refuse(CALLED_OFF, 'blocked');
    const blocked = await session.writeBlocked();
    if (blocked) return refuse(blocked.error?.message ?? LOCK_UNCHECKED, 'blocked');
    if (session.activeRun)
      return refuse('SiteOrigin Studio’s own assistant is changing the project. Try again once it has finished.', 'blocked');
    const live = session.state;
    // The proposal was checked under the mode it began in: a design change is not let through one turned on since.
    if (contentModeOn(live) && !contentModeOn(base))
      return refuse('Content mode was turned on since this proposal began, so it was not applied. Start it again.');
    const why = await refusal?.(live);
    if (why) return refuse(why);
    const merge = mergeProposal(base, next, live);
    if ('conflicts' in merge) {
      const names = merge.conflicts.map((c) => c.target);
      return {
        ok: false,
        reason: 'conflict',
        conflicts: merge.conflicts,
        message: `Nothing was applied: ${names.slice(0, 5).join('; ')}${names.length > 5 ? `; and ${names.length - 5} more` : ''} changed in the project since this proposal began. The newer work was kept.`
      };
    }
    if (merge.unchanged) return { ok: true, unchanged: true, revision: session.revision };
    let after = merge.state;
    // Each edit was held to the locks of the project it began from: what was locked, or moved into a lock, since is held here.
    const lock = merge.merged ? lockedChange(live, after) : null;
    if (lock)
      return refuse(
        `Nothing was applied: it would change “${lock.name}”, which is locked now. Start again from the project as it is, or ask the author to unlock it.`
      );
    // What the author allows by name is asked about in a change of its own: two that ask nothing can still add up to one.
    if (needsAuthor(live, after))
      return refuse(
        'Nothing was applied. Together these edits would change where visitor messages or searches go, visitor consent or what code runs. This needs a change only the author can allow. Make it separately in Studio.'
      );
    const docs = { before: stateToDocs(live), after: stateToDocs(after) };
    if (merge.merged) {
      // A field-by-field merge cannot see, for example, that an image
      // being removed was just made the site icon. Conversely, replay alone
      // can change new placements or overwrite a more recent author edit.
      // Require both paths to agree on every document before saving.
      const changed =
        'Nothing was applied. This edit would now change different content. Review the current project and make a fresh proposal.';
      if (!replay) return refuse(changed);
      let checked: ProjectState | string;
      try {
        checked = await replay(live);
      } catch (e) {
        return refuse('Nothing was applied. ' + (e as Error).message);
      }
      if (typeof checked === 'string') return refuse('Nothing was applied. ' + checked);
      const verified = stateToDocs(checked);
      if (verified.size !== docs.after.size || [...verified].some(([path, value]) => docs.after.get(path) !== value))
        return refuse(changed);
      // Replay shares untouched documents with live. Do not retain all
      // the documents parsed again by the three-way merge.
      after = checked;
    }
    const problem =
      themePinProblem(after) ??
      caseOnlyFile(live, after, docs) ??
      caseOnlyOnDisk(
        session.dir,
        [...docs.after.keys()].filter((p) => !docs.before.has(p))
      ) ??
      newAuthorReferencesProblem(live, after) ??
      (await session.loadProblem(after));
    if (problem) return refuse(problem);
    const introduced = introducedDiagnostics(session.savingProblems(live), session.savingProblems(after));
    if (introduced.length) return refuse(refusalText(after, introduced));
    const outside = review?.(live, after);
    if (outside) return refuse(outside);
    const unloaded = await session.unloadedEdit(new Set());
    if (unloaded)
      return refuse(
        `${unloaded} changed outside the app and has not loaded yet, so nothing was applied. Try again in a moment.`,
        'blocked'
      );
    try {
      const guard = () => {
        const message = stillWanted() ? beforeCommit?.() : CALLED_OFF;
        return message ? { code: 'CANCELLED' as const, message, recoverable: false } : null;
      };
      const ev = await session.persist(after, { label, source: 'ai', agentName, wholeProject: true, guard });
      return {
        ok: true,
        revision: session.revision,
        ...(ev.entryId ? { entryId: ev.entryId } : {}),
        ...(merge.merged ? { merged: true } : {})
      };
    } catch (e) {
      if (e instanceof GuardRefusal) return refuse(e.refusal.message, 'blocked');
      if (e instanceof DiskConflictError && !session.unsettled) return refuse(session.diskConflict(e).message, 'blocked');
      throw e;
    }
  });
}
