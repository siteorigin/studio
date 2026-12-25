/**
 * Carrying out an agent's changes. They are worked out on a copy of the project in memory (a proposal), each checked
 * by the project session exactly as an edit of the assistant's is, and put on the project whole as one History step
 * (session-proposals.ts), so nothing half made is ever saved and the author can go on editing meanwhile.
 *
 * A change that can't be worked out on a copy (it brings a file, writes an endpoint, or needs the author's say about
 * where a form sends) is made on the project itself as an assistant's run is: held, and either kept whole or put back.
 */
import { randomUUID } from 'node:crypto';
import { formRoutingQuestion, formRoutingReview, type FormRoutingGrant } from '@engine/form-routing';
import { contentModeOn } from '@shared/content-mode';
import { contentModeRefusal } from '@pipeline/content-mode';
import { refuseLocked } from '@engine/locks';
import { applyOperations } from '@pipeline/apply';
import { developerModeCheck, developerModeRefusal } from '@pipeline/developer-mode';
import type { AuthorityGrants } from '@agent/scope';
import type { ToolHost } from '@agent/tools';
import { executeTool } from '@agent/tools';
import { newMacroMemory, type MacroMemory } from '@agent/macros';
import { BRIEF_ACTIONS } from '@agent/brief-tools';
import { TASK_ACTIONS } from '@agent/task-tools';
import { labelForOps } from '@agent/operation-tools';
import { newWebRoom } from '@agent/web-page-tool';
import { withoutFragment } from '@agent/editor-nav';
import type { SelectionTarget } from '@agent/selection';
import type { ToolImage } from '@agent/types';
import { altUnchecked } from '@shared/asset-alt';
import type { InspectLayoutOptions } from '@shared/api';
import { TYPED_YES } from '@shared/api';
import type { EditOperation, ToolError } from '@shared/ops';
import type { ProjectState } from '@shared/types';
import { DRAFT_FORM_ROUTING, type ProjectSession } from '../project/session';
import type { DraftBase } from '../project/session-types';
import type { Answers } from './signals';
import { AUTHOR_ONLY } from './edit-operations';
import type { Studio } from './studio';

/** One step of a change, ready to run: a checked tool's call, or raw operations sent together. */
export type Step =
  | { kind: 'tool'; id: string; tool: string; input: Record<string, unknown>; target?: SelectionTarget }
  | { kind: 'operations'; id: string; operations: EditOperation[] };

export interface StepResult {
  ok: boolean;
  content: Record<string, unknown>;
  image?: ToolImage;
}

/** What the call is given to work with. */
export interface CallContext {
  studio: Studio;
  signal: AbortSignal;
  answers: Answers;
  /** Developer mode, as it is set when the call is made. */
  code: boolean;
  /** The opening of the project the call was sent for: null when none was open. */
  opening: string | null;
}

const refusal = (revision: number, code: ToolError['code'], message: string) => ({
  ok: false as const,
  revision,
  error: { code, message, recoverable: true }
});

/** Library records and packages are made only by the importers that check their files. */
const IMPORTER_ONLY = new Set<EditOperation['type']>([
  'asset.add',
  'asset.relink',
  'asset.convert',
  'asset.edit',
  'component.import',
  'theme.refresh'
]);

/** The tools that compose a theme.refresh of their own, for exactly the versions they checked. */
const THEME_UPDATES = new Set(['update_theme_component', 'update_theme_release']);

/**
 * Why operations are refused before the session looks at them, as the assistant's are (orchestrator-edits.ts), or null.
 * `step`: what sends them.
 */
function heldBack(state: ProjectState, operations: readonly EditOperation[], code: boolean, step?: Step): string | null {
  const updating = step?.kind === 'tool' && THEME_UPDATES.has(step.tool);
  const importer = operations.find((o) => IMPORTER_ONLY.has(o.type) && !(updating && o.type === 'theme.refresh'));
  if (importer)
    return `${importer.type} can't be sent as an edit: the file it names is checked and copied in first. Use studio_find to find the importer.`;
  const shell = operations.some(
    (o) =>
      (o.type === 'node.remove' || o.type === 'node.removeKeepContent') &&
      o.owner.kind === 'shell' &&
      state.site.shell[o.owner.id as 'header' | 'footer']?.rootIds?.includes(o.nodeId)
  );
  for (const o of operations) {
    const own = AUTHOR_ONLY.find((f) => f.type === o.type && f.set((o as unknown as Record<string, unknown>)[f.field]));
    if (own) return `${own.type} does not take ${own.field} from an agent: ${own.why}`;
  }
  if (shell) return 'The shared header and footer can’t be removed, since every page shows them. Change what is in them instead.';
  if (!code) {
    const check = developerModeCheck(state, [...operations]);
    if (typeof check === 'string') return `${check} Developer mode is off: only the author can turn it on, in Settings, General.`;
  }
  return null;
}

/** The grants a tool composed for its own batch, as the session takes them. */
const grantsOf = (g?: AuthorityGrants) => ({
  ...(g?.collectionWrite ? { collectionWrite: g.collectionWrite } : {}),
  ...(g?.sourceWrite ? { sourceWrite: g.sourceWrite } : {}),
  ...(g?.sourceConnect ? { sourceConnect: g.sourceConnect } : {}),
  ...(g?.sourceRemove ? { sourceRemove: g.sourceRemove } : {}),
  ...(g?.briefWrite ? { briefWrite: g.briefWrite } : {}),
  ...(g?.taskWrite ? { taskWrite: g.taskWrite } : {}),
  ...(g?.shopifyWrite ? { shopifyWrite: g.shopifyWrite } : {}),
  ...(g?.authorWrite ? { authorWrite: g.authorWrite } : {})
});

/**
 * Why a proposal's edits are no longer allowed on the project as it is now, or null: the author may have locked what one
 * changes, or changed Developer mode or Content mode, since it was made.
 */
export function refusedNow(p: Proposal, live: ProjectState, code: boolean): string | null {
  const design = (s: ProjectState): ProjectState => ({ ...s, manifest: { ...s.manifest, editingMode: 'content' } });
  // The project as it is now, with each batch made on it in turn, for as long as they can be: a design changed since can
  // make a design change of what was none. After that, each as it was made.
  let now: ProjectState | null = live;
  for (const { before, operations } of p.batches) {
    // Each as it would be made now: what it names may have been locked since.
    for (const o of operations)
      try {
        refuseLocked(live, o);
      } catch (e) {
        return (e as Error).message;
      }
    const source = code ? null : developerModeRefusal(before, operations);
    if (source)
      return `${source} Developer mode was turned off since this was proposed: only the author can turn it on, in Settings, General.`;
    if (!contentModeOn(live)) continue;
    const was = contentModeRefusal(design(before), operations);
    if (was) return was.message;
    if (now)
      try {
        const is = contentModeRefusal(design(now), operations);
        if (is) return is.message;
        now = applyOperations(now, operations).state;
      } catch {
        now = null;
      }
  }
  return null;
}

/** A copy of the project with an agent's changes on it, beside the project it was taken from. */
export class Proposal {
  readonly id = `p_${randomUUID().slice(0, 8)}`;
  readonly opening: string;
  readonly session: ProjectSession;
  readonly base: ProjectState;
  readonly baseRevision: number;
  readonly createdAt = Date.now();
  state: ProjectState;
  /** Counts on from the project's own, so a read of the proposal and one of the project are never taken for each other. */
  revision: number;
  operations: EditOperation[] = [];
  results: unknown[] = [];
  /** Each batch of them, with the copy as it found it. */
  batches: Array<{ before: ProjectState; operations: EditOperation[] }> = [];
  label = '';
  /** What a refused page or component call keeps for a retry that sends only what was wrong: the whole connection's. */
  readonly macros: MacroMemory;

  constructor(session: ProjectSession, opening: string, base: ProjectState, baseRevision: number, macros = newMacroMemory()) {
    this.macros = macros;
    this.session = session;
    this.opening = opening;
    this.base = this.state = base;
    this.baseRevision = this.revision = baseRevision;
  }

  get changed() {
    return this.state !== this.base;
  }

  /** Where it stands, to go back to when a later step fails. */
  mark(): () => void {
    const { state, revision, operations, results, batches, label } = this;
    return () => Object.assign(this, { state, revision, operations, results, batches, label });
  }
}

/** The run a read names: never one that holds the project, so nothing it reaches can write. */
const READS = 'agent-read';

/** The parts of a host that are the same wherever the change is made. */
function sharedHost(ctx: CallContext, session: ProjectSession, target?: SelectionTarget) {
  const { studio, signal, answers } = ctx;
  const run = studio.runHost(session);
  const web = newWebRoom(200_000);
  let turn = 0;
  let pages: ReturnType<Studio['webPages']> | undefined;
  // The agent names the address on its user's behalf: each is allowed as it is asked for, and the fetcher keeps to the
  // public web either way.
  const named = (url: string) => {
    pages ??= studio.webPages(signal);
    pages.name(url);
    return pages;
  };
  const room = () => web.left(++turn);
  const library = run.library?.() ?? null;
  return {
    run,
    host: {
      signal,
      developerMode: () => ctx.code,
      siteWide: () => true,
      tasksReadable: () => true,
      delegated: () => false,
      // An agent acts for the author, whose request this is: every action the brief and to-do tools have.
      briefWrite: () => ({ actions: BRIEF_ACTIONS }),
      taskWrite: () => ({ actions: TASK_ACTIONS, queueAdds: true }),
      ask: async (question, choices) => answers.ask(question, choices),
      confirm: async (question, choices, detail) => answers.ask(question, choices, detail),
      ...(target ? { selection: () => target } : {}),
      ...(run.fileDiagnostics ? { fileDiagnostics: () => run.fileDiagnostics!() } : {}),
      ...(run.keptSampleContacts ? { keptSampleContacts: () => run.keptSampleContacts!() } : {}),
      performance: () => run.performance?.() ?? null,
      ...(run.inspectComponent ? { inspectComponent: (steps, scheme) => run.inspectComponent!(steps, signal, scheme) } : {}),
      ...(library
        ? {
            savedComponents: async () => (await library.list(session.state)).filter((c) => ctx.code || !c.code)
          }
        : {}),
      webPages: { read: (url) => named(url).read(url), room, took: (n) => web.took(n) },
      siteMaps: {
        map: (url) => named(url).map(url),
        grant: (urls) => pages?.grant(urls),
        room,
        took: (n) => web.took(n)
      },
      inspectWebsite: async (url) => ({ result: await studio.inspectWebsite(url, signal), seesPictures: true, compact: false })
    } satisfies Partial<ToolHost>
  };
}

/** The host `step` of a change to `p` runs against: the copy alone, whatever it does. */
export function proposalHost(ctx: CallContext, p: Proposal, step?: Step): ToolHost {
  const { studio, signal, answers } = ctx;
  const { run, host } = sharedHost(ctx, p.session, step?.kind === 'tool' ? step.target : undefined);
  return {
    ...host,
    macros: p.macros,
    runStart: () => p.base,
    assetRemovals: new Map(),
    state: () => p.state,
    revision: () => p.revision,
    diagnostics: () => p.session.documentDiagnostics(p.state),
    compileAll: () => studio.compile(p.session, p.state),
    inspectLayout: (pageId, width, opts) =>
      p.changed ? inspectProposal(ctx, p, pageId, width, opts) : run.inspectLayout(pageId, width, opts ?? {}),
    // Files are brought in only for a change that lands: it is made on the project itself, which can put them back.
    addLibraryFont: async () => answers.needLive('it adds a font’s files to the project'),
    fontsourceFamilies: async () => answers.needLive('it looks a font up to add its files to the project'),
    importImage: async () => answers.needLive('it downloads a picture into the project'),
    insertSaved: async () => answers.needLive('it brings a saved component’s files into the project'),
    // Read alone here: what changes them is made on the project itself.
    ...(run.sources ? { sources: run.sources(signal, READS, signal) } : {}),
    ...(run.endpoints ? { endpoints: run.endpoints(p.session, READS, signal) ?? undefined } : {}),
    ...(run.shopify ? { shopify: run.shopify(p.session, READS, signal, signal) ?? undefined } : {}),
    apply: async (operations, expectedRevision, label, _key, grants) => {
      if (signal.aborted) return refusal(p.revision, 'CANCELLED', 'The call was canceled.');
      const held = heldBack(p.state, operations, ctx.code, step);
      if (held) return refusal(p.revision, 'SCOPE_MISMATCH', held);
      const draft: DraftBase = { state: p.state, revision: p.revision };
      const r = await p.session.apply(
        { operations, expectedRevision },
        { label, source: 'ai', draft, codeAllowed: ctx.code, ...grantsOf(grants) }
      );
      // Where a form sends, the site's head code and the like are allowed by the author, on the project itself.
      if (!r.ok && r.error?.message === DRAFT_FORM_ROUTING) answers.needLive('it changes something only the author can allow');
      if (!r.ok || !draft.landed) return { ...r, ok: false as const };
      p.batches = [...p.batches, { before: p.state, operations }];
      p.state = draft.landed.state;
      p.revision = r.revision;
      p.operations = [...p.operations, ...operations];
      p.results = [...p.results, ...draft.landed.results];
      p.label ||= label;
      return r;
    }
  };
}

/** The page as the proposal has it, laid out and measured on a page of its own: neither the project nor the canvas moves. */
async function inspectProposal(ctx: CallContext, p: Proposal, pageId: string, width: number, opts: InspectLayoutOptions = {}) {
  return onProposalPage(ctx, p.state, p.opening, pageId, (path) =>
    ctx.studio.inspectPage({ requestId: randomUUID(), pageId, width, ...opts }, ctx.signal, {
      state: () => p.state,
      pageUrl: () => (ctx.studio.previewUrl() ? `${ctx.studio.previewUrl()}${path}` : null)
    })
  );
}

/** `use` with the address of `pageId` as `state` has it, which goes again once it is done. */
export async function onProposalPage<T>(
  { studio }: Pick<CallContext, 'studio'>,
  state: ProjectState,
  opening: string,
  pageId: string,
  use: (path: string) => Promise<T>
): Promise<T | { error: string }> {
  if (!Object.hasOwn(state.pages, pageId))
    return { error: 'Only a site’s own pages can be shown from a proposal. Apply it to see its posts and archives.' };
  const made = await studio.preparePage(state, pageId, opening);
  if (!made.ok) return { error: made.message };
  try {
    return await use(made.path);
  } finally {
    await studio.releasePage(made.key).catch(() => undefined);
  }
}

/** Run one step against `host`. */
export async function runStep(host: ToolHost, step: Step): Promise<StepResult> {
  if (step.kind === 'operations') {
    // As apply_operations has it: new words for alt text still to check stay marked so, until the author checks them.
    for (const o of step.operations)
      if (o.type === 'asset.update' && o.altSuggestion?.trim() && altUnchecked(host.state().assets.assets[o.assetId]))
        o.altSuggestionUnchecked = true;
    const r = await host.apply(step.operations, host.revision(), labelForOps(step.operations, host.state()), randomUUID());
    return r.ok
      ? { ok: true, content: { results: r.results ?? [], ...(r.codeWarnings ? { codeWarnings: r.codeWarnings } : {}) } }
      : { ok: false, content: { error: r.error } };
  }
  const r = await executeTool(step.tool, JSON.stringify(step.input), host, randomUUID());
  const { ok: _ok, revision: _revision, ...content } = r.content;
  return { ok: r.ok, content, ...(r.image ? { image: r.image } : {}) };
}

export interface LiveOutcome {
  revision: number;
  entryId?: string;
  base: ProjectState;
  state: ProjectState;
  operations: EditOperation[];
  results: unknown[];
  steps: StepResult[];
}

/**
 * Make `steps` on the project itself, held as an assistant's run holds it: all of them kept as one History step, or,
 * when one fails or a person has to decide something, all put back.
 */
export async function runLive(
  given: CallContext,
  session: ProjectSession,
  steps: Step[],
  label: string,
  /** The revision the change was made for: the project moved on from it is left as it is. */
  at: number,
  /** The step as it is sent, once the ones before it have moved the project to `revision`. */
  sent: (step: Step, revision: number) => Step = (step) => step
): Promise<{ ok: true; outcome: LiveOutcome } | { ok: false; message: string; steps: StepResult[]; restored: boolean }> {
  // The author's Stop ends it as its caller's going away does.
  const halt = new AbortController();
  const ctx = { ...given, signal: AbortSignal.any([given.signal, halt.signal]) };
  const { studio, signal, answers } = ctx;
  const runId = `agent_${randomUUID()}`;
  const operations: EditOperation[] = [];
  const results: unknown[] = [];
  const done: StepResult[] = [];
  /** The step being made. */
  let running: Step | undefined;
  const undo = async () => {
    const r = await session.abortRun();
    return r.restored && !r.conflict;
  };
  let settled = false;
  let held = false;
  try {
    const busy = await session.beginRun(runId);
    if (busy) {
      settled = true;
      return { ok: false, message: busy, steps: [], restored: true };
    }
    held = true;
    studio.hold(runId, () => halt.abort());
    // Only now can nobody else change it.
    const base = session.state;
    const early = signal.aborted
      ? 'The call was canceled.'
      : session.revision === at
        ? null
        : `The project moved from revision ${at} to ${session.revision}. Read what you are changing again.`;
    ctx.code = await studio.developerMode();
    if (early) {
      settled = true;
      return { ok: false, message: early, steps: [], restored: await undo() };
    }
    const { run, host } = sharedHost(ctx, session);
    const library = run.library?.() ?? null;
    const fonts = run.fontLibrary?.() ?? null;
    const images = run.images?.() ?? null;
    const live: ToolHost = {
      ...host,
      macros: newMacroMemory(),
      runStart: () => session.runStartState?.() ?? base,
      assetRemovals: new Map(),
      state: () => session.state,
      revision: () => session.revision,
      diagnostics: () => session.documentDiagnostics(session.state),
      compileAll: () => run.compileAll(),
      inspectLayout: (pageId, width, opts) => run.inspectLayout(pageId, width, opts ?? {}),
      ...(run.sources ? { sources: run.sources(signal, runId, signal) } : {}),
      ...(run.endpoints ? { endpoints: run.endpoints(session, runId, signal) ?? undefined } : {}),
      ...(run.shopify ? { shopify: run.shopify(session, runId, signal, signal) ?? undefined } : {}),
      ...(library
        ? {
            insertSaved: async (saved, place, revision) => {
              const r = await library.insert(runId, saved.id, saved.digest, place, revision, signal);
              return { ...r, revision: session.revision };
            }
          }
        : {}),
      ...(fonts
        ? {
            fontsourceFamilies: () => fonts.fontsource(signal),
            addLibraryFont: async (ref) => {
              const r = await fonts.add(runId, ref, signal);
              return r.ok && r.family && r.stack
                ? {
                    ok: true,
                    family: r.family,
                    stack: r.stack,
                    ops: r.ops ?? [],
                    revision: session.revision,
                    ...(r.note ? { note: r.note } : {})
                  }
                : refusal(session.revision, 'CONFLICT', r.message ?? 'The font could not be added.');
            }
          }
        : {}),
      ...(images
        ? {
            importImage: async (image) => {
              const problem = images.problem(image.url);
              if (problem) return refusal(session.revision, 'VALIDATION_FAILED', `The image was not imported: ${problem}.`);
              const r = await images.add(runId, { ...image, url: withoutFragment(image.url) }, signal);
              return r.ok
                ? { ...r, revision: session.revision }
                : refusal(session.revision, 'VALIDATION_FAILED', `The image was not imported: ${r.message.replace(/\.$/, '')}.`);
            }
          }
        : {}),
      apply: async (ops, expectedRevision, stepLabel, key, grants) => {
        if (signal.aborted) return refusal(session.revision, 'CANCELLED', 'The call was canceled.');
        const held = heldBack(session.state, ops, ctx.code, running);
        if (held) return refusal(session.revision, 'SCOPE_MISMATCH', held);
        const send = (formRouting?: FormRoutingGrant) =>
          session.apply(
            { operations: ops, expectedRevision },
            {
              label: stepLabel,
              source: 'ai',
              runId,
              history: false,
              idempotencyKey: `${runId}:${key}${formRouting ? ':allowed' : ''}`,
              codeAllowed: ctx.code,
              ...grantsOf(grants),
              ...(formRouting ? { formRouting } : {})
            }
          );
        let r = await send();
        const review = r.ok ? null : formRoutingReview(r.error);
        if (review) {
          const { text, choices, allow } = formRoutingQuestion(review.changes, review);
          const answer = answers.ask(text, [...choices]);
          if (answer !== allow && !TYPED_YES.test(answer))
            return refusal(
              session.revision,
              'SCOPE_MISMATCH',
              'The author kept it as it is, so nothing was changed. Send the rest without that change.'
            );
          const grant = session.grantFormRouting(review.id);
          if (!grant)
            return refusal(session.revision, 'STALE_REVISION', 'The project changed while the question was asked. Read it again.');
          r = await send(grant);
        }
        if (r.ok) {
          operations.push(...ops);
          results.push(...(r.results ?? []));
        }
        return r;
      }
    };
    for (const next of steps) {
      const step = (running = sent(next, session.revision));
      const r = await runStep(step.kind === 'tool' && step.target ? { ...live, selection: () => step.target! } : live, step);
      done.push(r);
      if (answers.stopped) throw answers.stopped;
      if (!r.ok || signal.aborted) {
        settled = true;
        const restored = await undo();
        const message = signal.aborted
          ? 'The call was canceled.'
          : ((r.content.error as ToolError | undefined)?.message ?? 'The change was refused.');
        return { ok: false, message, steps: done, restored };
      }
    }
    const state = session.state;
    const kept = await session.completeRun(label, undefined, () => !signal.aborted);
    settled = true;
    if (!kept) {
      const restored = session.activeRun?.id === runId ? await undo() : true;
      const message = signal.aborted ? 'The call was canceled.' : 'The change could not be kept, so it was put back.';
      return { ok: false, message, steps: done, restored };
    }
    const entry = session.historyInfo().entries.findLast((e) => e.runId === runId);
    return {
      ok: true,
      outcome: { revision: session.revision, ...(entry ? { entryId: entry.id } : {}), base, state, operations, results, steps: done }
    };
  } catch (e) {
    // A run that failed to begin may still hold the project, and another's never is this one's to end.
    const restored = settled || session.activeRun?.id !== runId || (await undo());
    if (restored) throw e;
    return { ok: false, message: (e as Error).message, steps: done, restored };
  } finally {
    if (held) studio.hold(null);
  }
}
