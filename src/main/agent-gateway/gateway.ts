/**
 * The agent gateway: one connected agent's calls, carried out on the project open in Studio. The agent decides what to
 * do; this binds each call to the project and revision it was meant for, runs it through the same checked edit pipeline
 * as every other edit, and says exactly what happened.
 */
import { createHash, randomUUID } from 'node:crypto';
import { z } from 'zod';
import { MEDIA_QUERIES } from '@shared/responsive-scopes';
import { VIEWPORT_PRESETS } from '@shared/styles';
import { contentModeOn } from '@shared/content-mode';
import { colorSchemeMode } from '@shared/color-scheme';
import { viewScheme } from './view-scheme';
import type { ToolError } from '@shared/ops';
import type { ProjectState } from '@shared/types';
import { labelForOps } from '@agent/operation-tools';
import { pageIndex } from '@agent/context';
import { newMacroMemory } from '@agent/macros';
import { serializeResult } from '@agent/result';
import type { ModelImage } from '@agent/types';
import type { ProjectSession } from '../project/session';
import { AREAS, Catalogue, type Area, type Entry } from './catalogue';
import { impactOf } from './impact';
import { Discovery } from './discovery';
import { agentToolEntries, entryTextInput, selectionOf, toolInput, TOOLS_LEFT_OUT, type ToolEntry } from './agent-tools';
import { AUTHOR_ONLY, operationEntries, OPERATIONS_LEFT_OUT, toOperation, type OperationEntry } from './edit-operations';
import { REQUESTS, type RequestEntry } from './studio-requests';
import { GATEWAY_ENTRIES, type GatewayEntry } from './own-operations';
import { pictureTarget } from './picture-target';
import { renderViews } from './preview';
import { saveProposalReview } from './proposal-review';
import type { ProposalReview } from './review-args';
import { previewPage } from '@shared/inspect-target';
import { QUERIES, type Query, type QueryContext } from './queries';
import { renderEdit } from './responsive-report';
import { selectedNow } from './targets';
import { localStatus } from './local-assistant';
import { editPageFields, planPageFields } from './page-fields';
import { prepareRevisions, reviseText } from './text-revisions';
import { includeNotes, notesChanged, notesMatch, notesVersion } from './notes';
import { copyDrafts, prepareCopy, reviewCopySources, writerSources, keepCopySources } from './copy-drafts';
import { CopyReviews, reviseDrafts } from './copy-review';
import { Answers, Declined, NeedsLive, type Question } from './signals';
import type { Studio } from './studio';
import { cancellation, directEdit, lookProblem, SURFACE, type SurfaceTool } from './surface';
import { PreparedEdits } from './preparation/plans';
import { MAX_RETRY_KEYS, RETRY_KEYS_FULL } from './protocol';
import type { Preparation } from './preparation/local';
import type { Read } from './preparation/bind';
import { Proposal, proposalHost, refusedNow, runLive, runStep, type CallContext, type Step, type StepResult } from './work';

export interface Reply {
  body: Record<string, unknown>;
  images?: Array<{ label: string; image: Required<ModelImage> & { bytes: number } }>;
  isError?: boolean;
}

/** How many revisions back an edit may say it read. */
const REMEMBERED = 40;
const WRONG_PROJECT = 'Give the projectId from studio_context for this opening of the project. Check the target again before continuing.';
const MOVED = 'The project open in Studio changed after this call was sent, so nothing was done. Read studio_context and start again.';
/** Open at once: past it the agent is told to finish some. */
const MAX_PROPOSALS = 12;
/** A call still going after this answers with a job to ask about: clients give up on one that is silent for a minute. */
const PATIENCE_MS = 40_000;
/** How long the author has to answer a question before the call gives up: other changes wait behind it. */
const ASK_MS = 10 * 60_000;
/** A question still open after this long is told to the agent, which can point the author to it. */
const BELL_MS = 1_500;
const JOBS_KEPT = 20;
const REPLIES_KEPT = 200;

export const DECLINED = 'The user chose not to go ahead, so nothing was done.';
const text = (e: unknown) => (e instanceof Error ? e.message : String(e));
const refused = (message: string, more: Record<string, unknown> = {}): Reply => ({
  body: { status: 'refused', message, ...more },
  isError: true
});

export const makeCatalogue = () =>
  new Catalogue([
    ...GATEWAY_ENTRIES,
    ...QUERIES,
    copyDrafts,
    reviseDrafts,
    reviseText,
    editPageFields,
    ...agentToolEntries(),
    ...operationEntries(),
    ...REQUESTS
  ]);

/** studio_look is a tool of its own, and still what someone after a screenshot is looking for. */
const LOOK: Entry = {
  id: 'studio_look',
  title: 'See a page',
  summary:
    'Screenshot, wireframe or numbered map of a page, area, element or card at chosen widths. Compare a proposal with its starting revision or a hover, focus or disclosure preview with the same page at rest. Call studio_look directly.',
  effect: 'read',
  area: 'check',
  kind: 'gateway',
  keywords: [
    'screenshot',
    'picture',
    'render',
    'visual',
    'preview',
    'look',
    'phone',
    'page',
    'layout',
    'dark',
    'light',
    'pixel',
    'crop',
    'region',
    'rectangle',
    'wireframe',
    'annotated',
    'compare',
    'changed',
    'before',
    'after',
    'numbered',
    'edges',
    'section',
    'mode',
    'disclosure',
    'hover',
    'focus',
    'keyboard',
    'menu',
    'faq'
  ],
  schema: SURFACE.studio_look.schema
};

interface Job {
  id: string;
  what: string;
  reply?: Reply;
  done: Promise<Reply>;
  controller: AbortController;
}

/** Share the exact index with browsing and ranking checks. Even a single extra entry
 * changes how much weight discovery gives its words. */
export const discoverableEntries = (catalogue: Catalogue) => [...catalogue.all(), LOOK];

export class Gateway {
  readonly catalogue = makeCatalogue();
  private readonly discovery = new Discovery(discoverableEntries(this.catalogue));
  private readonly proposals = new Map<string, Proposal>();
  private readonly copyReviews = new CopyReviews();
  private readonly plans = new PreparedEdits();
  private readonly seen = new Map<number, ProjectState>();
  // History's "ai" also includes the built-in assistant and other agents.
  // Remember only receipts for changes this connection actually saved.
  private readonly ownSteps = new Set<string>();
  private seenIn: string | null = null;
  /** Revisions and document IDs can recur in a different project or after restarting Studio. */
  private projectId: string | null = null;
  private macros = newMacroMemory();
  private readonly keyed = new Map<string, { fingerprint: string; reply: Promise<Reply> }>();
  /** Forget large results in completion order, never an in-flight call or the fact that a key was used. */
  private readonly completed: string[] = [];
  private readonly retired = new Set<string>();
  private readonly jobs = new Map<string, Job>();
  private readonly previews = new WeakMap<AbortSignal, () => void>();
  /** What each package change worked out would do, by its token, for the question asked before it is made. */
  private readonly packageReviews = new Map<string, string>();
  /** The calls waiting for the author to answer in Studio's window. */
  private readonly waiting = new Set<AbortSignal>();
  /** Told when a call begins to wait for the author, so the agent can say so at once. */
  private readonly bells = new Map<AbortSignal, () => void>();
  private changes: Promise<unknown> = Promise.resolve();
  private changing?: AbortSignal;
  private readonly queued = new Set<AbortSignal>();
  private readonly studio: Studio;
  private readonly patience: number;
  private readonly askFor: number;
  /** Aborted once the agent may no longer connect, or won't come back: nothing it asked for goes on. */
  private readonly ended: AbortSignal;
  private readonly client?: string;

  constructor(
    studio: Studio,
    {
      patience = PATIENCE_MS,
      askFor = ASK_MS,
      client,
      ended = new AbortController().signal
    }: { patience?: number; askFor?: number; ended?: AbortSignal; client?: string } = {}
  ) {
    this.studio = studio;
    this.patience = patience;
    this.askFor = askFor;
    this.ended = ended;
    ended.addEventListener('abort', () => this.plans.clear(), { once: true });
    this.client = client;
  }

  /** Answer one call. Never throws: what went wrong is the answer. */
  async call(name: string, args: unknown, signal: AbortSignal): Promise<Reply> {
    if (!Object.hasOwn(SURFACE, name)) return refused(`There is no tool called ${name}. The tools are ${Object.keys(SURFACE).join(', ')}.`);
    const tool = name as SurfaceTool;
    const read = SURFACE[tool].schema.safeParse(args ?? {});
    if (!read.success) return refused(`The arguments don’t fit ${tool}: ${issues(read.error)}`);
    const key = (read.data as { key?: string }).key;
    if (key === undefined) return this.patient(tool, read.data, signal);
    if (this.retired.has(key))
      return refused(
        'This key was already used and its result has expired. Check the project or the destination before doing anything else.',
        {
          changed: 'unknown',
          repeated: true
        }
      );
    const fingerprint = createHash('sha256')
      .update(JSON.stringify([tool, read.data, this.meantFor(tool, read.data)]))
      .digest('hex');
    const earlier = this.keyed.get(key);
    if (earlier) {
      if (earlier.fingerprint !== fingerprint)
        return refused(`The key "${key}" was already used for another call, or in another project. Use a new one for a new change.`);
      const reply = await earlier.reply;
      return { ...reply, body: { ...reply.body, repeated: true } };
    }
    if (this.keyed.size + this.retired.size >= MAX_RETRY_KEYS) return refused(RETRY_KEYS_FULL, { changed: false });
    const reply = this.patient(tool, read.data, signal);
    this.keyed.set(key, { fingerprint, reply });
    const settled = await reply;
    const keep = (result: Reply) => {
      if (result.isError && result.body.changed !== 'unknown') {
        this.keyed.delete(key);
        return;
      }
      this.keyed.set(key, { fingerprint, reply: Promise.resolve(result) });
      this.completed.push(key);
      if (this.completed.length > REPLIES_KEPT) {
        const oldest = this.completed.shift()!;
        this.keyed.delete(oldest);
        this.retired.add(oldest);
      }
    };
    const job = settled.body.status === 'running' ? this.jobs.get(settled.body.job as string) : undefined;
    if (job) void job.done.then(keep);
    else keep(settled);
    return settled;
  }

  /** The answer, or, once a client would be losing patience, the name of the job that will have it. */
  private async patient(tool: SurfaceTool, args: unknown, signal: AbortSignal): Promise<Reply> {
    const own = new AbortController();
    const stop = () => own.abort();
    if (signal.aborted) stop();
    signal.addEventListener('abort', stop, { once: true });
    if (this.ended.aborted) stop();
    this.ended.addEventListener('abort', stop, { once: true });
    // Returning a job ID changes how the answer is collected. The request
    // and the connection can both still cancel it until the work settles.
    const done = this.run(tool, args, own)
      .catch((e: unknown) => refused(text(e)))
      .finally(() => {
        this.ended.removeEventListener('abort', stop);
        signal.removeEventListener('abort', stop);
        this.previews.get(own.signal)?.();
        this.previews.delete(own.signal);
      });
    let timer: NodeJS.Timeout | undefined;
    // A poll has its own timeout. Never nest one job inside another.
    const operation = (args as { operation?: string }).operation;
    if ((tool === 'studio_read' && operation === 'check_job') || (tool === 'studio_act' && operation === 'cancel_job')) return done;
    const late = new Promise<null>((r) => {
      timer = setTimeout(() => r(null), this.patience);
      this.bells.set(own.signal, () => r(null));
    });
    const first = await Promise.race([done, late]);
    clearTimeout(timer);
    this.bells.delete(own.signal);
    if (first) return first;
    const job: Job = { id: `j_${randomUUID()}`, what: operation ?? tool, done, controller: own };
    this.jobs.set(job.id, job);
    void done.then((result) => {
      job.reply = result;
      // A slow job may have started first. Keep it among the newest results when it finally finishes.
      this.jobs.delete(job.id);
      this.jobs.set(job.id, job);
      const finished = [...this.jobs.values()].filter((j) => j.reply);
      if (finished.length > JOBS_KEPT) this.jobs.delete(finished[0].id);
    });
    return this.running(job);
  }

  private waitingOn(signal: AbortSignal) {
    return this.waiting.has(signal) || (this.queued.has(signal) && this.changing !== undefined && this.waiting.has(this.changing));
  }

  private running(job: Job): Reply {
    const { signal } = job.controller;
    const queued = this.queued.has(signal);
    const user = this.waitingOn(signal);
    const ask = `Use studio_read check_job with {"job":"${job.id}"} for the result. Don’t repeat the call.`;
    const why = signal.aborted
      ? 'Studio was asked to stop this job.'
      : user
        ? queued
          ? 'This call is queued. An earlier change needs the user’s answer in Studio.'
          : `Studio is asking the user about ${job.what} in its own window. Tell them to answer there.`
        : queued
          ? 'Waiting for an earlier change to finish.'
          : `${job.what} is still running.`;
    return {
      body: {
        status: 'running',
        job: job.id,
        ...(signal.aborted
          ? { cancellationRequested: true }
          : { ...(queued ? { queued: true } : {}), ...(user ? { waitingFor: 'the user' } : {}) }),
        message: `${why} ${ask}`
      }
    };
  }

  /** Acknowledging a stop request says nothing about what was already
   * committed. check_job retains the outcome, including a late success. */
  cancelJob(id: string): Reply {
    const job = this.jobs.get(id);
    if (!job) return refused('There is no such job on this connection. Check the project before retrying.');
    const requested = !job.reply && !job.controller.signal.aborted;
    if (requested) job.controller.abort();
    return { body: cancellation(id, requested) };
  }

  /** Polling can itself be canceled. This leaves the original call running. */
  async job(id: string, signal: AbortSignal): Promise<Reply> {
    const job = this.jobs.get(id);
    if (!job) return refused(`There is no job ${id}. Its result may have expired. Check the project before retrying.`);
    if (signal.aborted) return refused('Stopped waiting. The job continues unless you use cancel_job.');
    if (job.reply) return job.reply;
    let timer: NodeJS.Timeout | undefined;
    const wait = this.waitingOn(job.controller.signal) ? Math.min(this.patience, BELL_MS) : this.patience;
    let wake!: () => void;
    const late = new Promise<null>((r) => {
      wake = () => r(null);
      timer = setTimeout(wake, wait);
      signal.addEventListener('abort', wake, { once: true });
    });
    try {
      const reply = await Promise.race([job.done, late]);
      return signal.aborted ? refused('Stopped waiting. The job continues unless you use cancel_job.') : (reply ?? this.running(job));
    } finally {
      clearTimeout(timer);
      signal.removeEventListener('abort', wake);
    }
  }

  private async run(tool: SurfaceTool, args: unknown, call: AbortController): Promise<Reply> {
    const { signal } = call;
    this.remember();
    const meant = this.meantFor(tool, args);
    switch (tool) {
      case 'studio_context':
        return this.context();
      case 'studio_find':
        return this.find(args as z.infer<typeof SURFACE.studio_find.schema>);
      case 'studio_describe':
        return this.describe(args as z.infer<typeof SURFACE.studio_describe.schema>);
      case 'studio_read':
        return this.read(args as z.infer<typeof SURFACE.studio_read.schema>, signal);
      case 'studio_look':
        return this.look(args as z.infer<typeof SURFACE.studio_look.schema>, signal);
      case 'studio_edit': {
        const edit = args as z.infer<typeof SURFACE.studio_edit.schema>;
        if (typeof edit.changes === 'string') return this.plans.preview(edit, this.planReader(signal, 'preview'));
        const direct = { ...edit, changes: edit.changes };
        return this.inTurn(signal, meant, () => this.edit(direct, call));
      }
      case 'studio_finish':
        return this.inTurn(signal, meant, () => this.finish(args as z.infer<typeof SURFACE.studio_finish.schema>, signal));
      case 'studio_act': {
        const action = args as z.infer<typeof SURFACE.studio_act.schema>;
        // Never queue a cancellation behind the change it needs to stop.
        if (action.operation === 'cancel_job') return this.act(action, signal);
        return this.inTurn(signal, meant, () => this.act(action, signal));
      }
    }
  }

  /** The opening a call is for: undefined for one that works whatever project is open, or none. */
  private meantFor(tool: SurfaceTool, args: unknown): string | null | undefined {
    const { operation } = args as { operation?: string };
    return tool === 'studio_act' && operation && this.catalogue.get(operation)?.anywhere ? undefined : this.studio.opening();
  }

  /** Changes one after another, each only while it is still wanted and the project it was sent for is still open. */
  private inTurn(signal: AbortSignal, meant: string | null | undefined, work: () => Promise<Reply>): Promise<Reply> {
    const canceled = () => refused('The call was canceled before anything was changed.', { changed: false });
    if (signal.aborted) return Promise.resolve(canceled());
    this.queued.add(signal);
    // If Studio is already showing a question when the edit arrives, it
    // may have rung the first call's bell already.
    const bell = this.waitingOn(signal) ? setTimeout(() => this.bells.get(signal)?.(), Math.min(this.patience, BELL_MS)) : undefined;
    let drop!: () => void;
    const stopped = new Promise<Reply>((resolve) => {
      drop = () => {
        if (!this.queued.delete(signal)) return;
        clearTimeout(bell);
        resolve(canceled());
      };
      signal.addEventListener('abort', drop, { once: true });
    });
    const due = async () => {
      clearTimeout(bell);
      this.queued.delete(signal);
      signal.removeEventListener('abort', drop);
      if (signal.aborted) return canceled();
      if (meant !== undefined && meant !== this.studio.opening()) return refused(MOVED, { changed: false });
      this.changing = signal;
      try {
        return await work();
      } finally {
        this.changing = undefined;
      }
    };
    // A canceled queued caller gets its reply immediately. Leave its empty
    // place in the chain so the next change still waits for the one before.
    const turn = this.changes.then(due, due);
    this.changes = turn.catch(() => undefined);
    return Promise.race([turn, stopped]);
  }

  private ownStep(id?: string): void {
    if (!id) return;
    this.ownSteps.add(id);
    if (this.ownSteps.size > 512) this.ownSteps.delete(this.ownSteps.values().next().value!);
  }

  /** Keep the project as it is now, for an edit made from it later. Another project forgets the one before. */
  private remember(): void {
    const session = this.studio.session();
    const opening = this.studio.opening();
    if (opening !== this.seenIn) {
      this.seen.clear();
      this.ownSteps.clear();
      this.proposals.clear();
      this.plans.clear();
      this.macros = newMacroMemory();
      this.packageReviews.clear();
      this.seenIn = opening;
      this.projectId = opening ? randomUUID() : null;
    }
    if (!session || !opening) return;
    this.seen.delete(session.revision);
    this.seen.set(session.revision, session.state);
    if (this.seen.size > REMEMBERED) this.seen.delete(this.seen.keys().next().value!);
  }

  /** The open project: for a call, the very one it was sent for. */
  private open(ctx?: CallContext): { session: ProjectSession; opening: string } {
    const session = this.studio.session();
    const opening = this.studio.opening();
    if (ctx && ctx.opening !== opening) throw new Error(MOVED);
    if (!session || !opening)
      throw new Error('No project is open in Studio. Use studio_act with open_project or create_project, or ask the user to open one.');
    return { session, opening };
  }

  private proposal(id: string, version?: number): Proposal {
    const p = this.proposals.get(id);
    if (!p || p.opening !== this.studio.opening())
      throw new Error(`There is no open proposal ${id}: it was applied or discarded, or its project was closed.`);
    if (version !== undefined && version !== p.version)
      throw new Error(
        `Proposal ${id} changed since version ${version}. Inspect version ${p.version} with studio_read or studio_look before continuing.`
      );
    return p;
  }

  private async ctx(signal: AbortSignal): Promise<CallContext> {
    const opening = this.studio.opening();
    return {
      studio: this.studio,
      client: this.client,
      signal,
      answers: new Answers((q) => this.askAuthor(q, signal, opening)),
      keepPreview: () => {
        if (!this.previews.has(signal)) this.previews.set(signal, this.studio.keepPreview());
      },
      opening,
      code: await this.studio.developerMode()
    };
  }

  /** Ask the author in Studio's window. Only their own yes or no, given while the call is still wanted, is an answer. */
  private async askAuthor(q: Question, signal: AbortSignal, opening: string | null): Promise<string> {
    const late = AbortSignal.timeout(this.askFor);
    this.waiting.add(signal);
    const bell = setTimeout(
      () => {
        this.bells.get(signal)?.();
        if (signal === this.changing) for (const later of this.queued) this.bells.get(later)?.();
      },
      Math.min(this.patience, BELL_MS)
    );
    let answer: string | null;
    try {
      answer = signal.aborted
        ? null
        : await this.studio.askAuthor(this.client ? { ...q, client: this.client } : q, AbortSignal.any([signal, late]));
    } finally {
      clearTimeout(bell);
      this.waiting.delete(signal);
    }
    if (signal.aborted) throw new Declined('The call was canceled.');
    if (late.aborted) throw new Declined('The user didn’t answer in Studio, so nothing was done. Ask them before sending it again.');
    if (answer === null) throw new Declined(DECLINED);
    if (opening !== this.studio.opening()) throw new Declined(MOVED);
    return answer;
  }

  // -- studio_context, studio_find, studio_describe -------------------------------------------------------------------

  private async context(): Promise<Reply> {
    const opening = this.studio.opening();
    const developerMode = await this.studio.developerMode();
    if (opening !== this.studio.opening()) return refused(MOVED);
    const session = this.studio.session();
    if (!session || !this.studio.opening())
      return {
        body: {
          studio: this.studio.version,
          project: null,
          message:
            'No project is open. list_projects finds one to open with open_project; list_themes and create_project make a new website.',
          can: { developerMode }
        }
      };
    const editor = await this.studio.editor({ report: true });
    if (opening !== this.studio.opening()) return refused(MOVED);
    const { state } = session;
    const selected = 'now' in editor ? await selectedNow(state, editor.now.selection, editor.now.selectionText) : null;
    if (opening !== this.studio.opening()) return refused(MOVED);
    if (state !== session.state) return refused('The project changed while reading the selection. Call studio_context again.');
    this.remember();
    const pages = pageIndex(state);
    const counted = (severity: string) => diagnostics.filter((d) => d.severity === severity).length;
    const diagnostics = session.documentDiagnostics(state);
    return {
      body: {
        studio: this.studio.version,
        projectId: this.projectId,
        screens: { presets: VIEWPORT_PRESETS, mediaQueries: MEDIA_QUERIES, colorSchemeMode: colorSchemeMode(state.tokens) },
        project: { name: state.manifest.workingCopyName ?? state.manifest.name, siteName: state.site.name, folder: session.dir },
        revision: session.revision,
        editor: 'error' in editor ? { unavailable: editor.error } : editorNow(editor.now, selected),
        can: {
          edit: !session.readOnly && !session.activeRun,
          ...(session.readOnly ? { readOnly: session.readOnly.reason } : {}),
          ...(session.activeRun ? { busy: 'Studio’s own assistant is changing the project now.' } : {}),
          contentModeOnly: contentModeOn(state),
          localAssistant: localStatus(this.studio),
          developerMode
        },
        pages: pages.items,
        ...(pages.nextOffset === undefined
          ? {}
          : {
              morePages: pages.total - pages.nextOffset,
              nextPages: { operation: 'read_project', input: { sections: ['pageIndex'], offset: pages.nextOffset } }
            }),
        collections: Object.values(state.collections).map((c) => ({
          id: c.settings.id,
          name: c.settings.name,
          entries: Object.keys(c.entries).length
        })),
        problems: { errors: counted('error'), warnings: counted('warning') },
        ...(session.conflicts.length ? { fileConflicts: session.conflicts.map(({ path, reason }) => ({ path, reason })) } : {}),
        preview: this.studio.runtime().state,
        proposals: [...this.proposals.values()].map((p) => ({
          id: p.id,
          proposalVersion: p.version,
          label: p.label,
          fromRevision: p.baseRevision,
          onlyPages: p.onlyPages
        }))
      }
    };
  }

  private find({ query, effect, area, limit = 8, offset = 0 }: z.infer<typeof SURFACE.studio_find.schema>): Reply {
    if (area !== undefined && !(AREAS as readonly string[]).includes(area))
      return refused(`There is no area "${area}". The areas are ${AREAS.join(', ')}.`);
    if (!query.trim() && !area) {
      const all = discoverableEntries(this.catalogue).filter((e) => !effect || e.effect === effect);
      return {
        body: { areas: AREAS.map((a) => ({ area: a, operations: all.filter((e) => e.area === a).length })).filter((a) => a.operations) }
      };
    }
    const results = this.discovery.search(query, { effect, area: area as Area | undefined, offset, limit: limit + 1 });
    const found = results.slice(0, limit).map((entry) => (entry.id === LOOK.id ? { ...entry, direct: true } : entry));
    return {
      body: {
        found,
        ...(results.length > limit ? { nextOffset: offset + limit } : {}),
        ...(found.length
          ? { next: found[0].id === LOOK.id ? 'Call studio_look directly.' : 'studio_describe gives an operation’s input.' }
          : {
              message:
                'Nothing Studio offers matches that. Try other words, or "" with an area. If it still isn’t here, tell the user Studio can’t do it from here.'
            })
      }
    };
  }

  private describe({ operations, fields }: z.infer<typeof SURFACE.studio_describe.schema>): Reply {
    const missing = operations.filter((id) => !this.catalogue.get(id));
    const contracts = fields
      ? operations.flatMap((id) => this.catalogue.describeFields(id, fields) ?? [])
      : operations.flatMap((id) => this.catalogue.describe(id) ?? []);
    return {
      body: { operations: contracts, ...(missing.length ? { notFound: missing.map((id) => ({ id, why: this.unknown(id) })) } : {}) },
      ...(contracts.length ? {} : { isError: true })
    };
  }

  /** Why there is no such operation, and what to use instead. */
  private unknown(id: string): string {
    if (Object.hasOwn(SURFACE, id)) return `${id} is a tool: call it directly.`;
    const why =
      OPERATIONS_LEFT_OUT.get(id) ?? (Object.hasOwn(TOOLS_LEFT_OUT, id) ? TOOLS_LEFT_OUT[id as keyof typeof TOOLS_LEFT_OUT] : undefined);
    if (why) return `${id} isn’t offered here. ${why}`;
    const near = this.discovery.search(id.replace(/[._]/g, ' '), { limit: 3 }).map((f) => f.id);
    return `There is no operation called ${id}.${near.length ? ` Closest: ${near.join(', ')}.` : ' Use studio_find.'}`;
  }

  private entry(id: string, effect: Entry['effect'], code: boolean): Entry {
    const e = this.catalogue.get(id);
    if (!e) throw new Error(this.unknown(id));
    if (e.effect !== effect) throw new Error(`${id} runs through studio_${e.effect}, not studio_${effect}.`);
    if (e.code && !code)
      throw new Error(`${id} works with code, and Developer mode is off. Only the user can turn it on, in Settings, General.`);
    if (!e.anywhere) this.open();
    return e;
  }

  // -- studio_read and studio_act -------------------------------------------------------------------------------------

  preparation(ctx: CallContext): Preparation {
    const { session } = this.open(ctx);
    return {
      memory: this.plans,
      projectId: this.projectId!,
      revision: session.revision,
      signal: ctx.signal,
      read: this.planReader(ctx.signal, 'check')
    };
  }

  /** One outer call owns the job and cancellation. Resolve only the local
   * inspections needed for preparation. A saved plan can open a preview
   * once. Neither path can apply a change or invoke a live action. */
  private planReader(signal: AbortSignal, mode: 'check' | 'preview'): Read {
    const opening = this.studio.opening();
    return async (tool, args) => {
      signal.throwIfAborted();
      if (this.studio.opening() !== opening) throw new Error(MOVED);
      const parsed = (tool === 'studio_edit' ? directEdit : SURFACE[tool].schema).safeParse(args);
      if (!parsed.success) return refused(issues(parsed.error));
      if (tool === 'studio_edit' && args.mode !== mode) return refused('Use the exact prepared preview.');
      if (tool === 'studio_read' && !['list_notes', 'find_section', 'read_project', 'inspect_copy_batch'].includes(String(args.operation)))
        return refused('Check the project with studio_read first.');
      const call = new AbortController();
      const cancel = () => call.abort();
      signal.addEventListener('abort', cancel, { once: true });
      try {
        const result = await this.run(tool, parsed.data, call);
        signal.throwIfAborted();
        if (this.studio.opening() !== opening) throw new Error(MOVED);
        return result;
      } finally {
        signal.removeEventListener('abort', cancel);
      }
    };
  }

  private async read({ operation, input = {}, proposal }: z.infer<typeof SURFACE.studio_read.schema>, signal: AbortSignal): Promise<Reply> {
    const ctx = await this.ctx(signal);
    const e = this.entry(operation, 'read', ctx.code);
    if (e.kind === 'gateway' || e.kind === 'request') {
      if (proposal) return refused(`${operation} reads the project itself, not a proposal.`);
      const result = await this.request(e as GatewayEntry | RequestEntry, input, ctx);
      // The gateway's project reads choose their own revision. A launch
      // check, for example, waits for pending image copies first. Preserve
      // that revision and identify its opening once, as query reads do.
      // check_job can return a result for another opening unchanged.
      if (e.kind !== 'gateway' || e.anywhere || result.isError) return result;
      this.open(ctx);
      return { ...result, body: { ...result.body, projectId: this.projectId } };
    }
    const { session, opening } = this.open(ctx);
    const args = e.schema.safeParse(input);
    if (!args.success) return refused(`The input doesn’t fit ${e.id}: ${issues(args.error)}`);
    if (proposal && operation === 'audit_performance')
      return refused(`${operation} measures the saved project. Use studio_look or inspect_layout to check the proposal on its page.`);
    const p = proposal ? this.proposal(proposal) : new Proposal(session, opening, session.state, session.revision, this.macros);
    const source = () => {
      signal.throwIfAborted();
      if (this.studio.opening() !== opening) throw new Error(MOVED);
      if (proposal) return this.proposalInfo(p);
      if (session.revision !== p.revision) throw new Error('The project changed while reading. Check the target and try again.');
      return { projectId: this.projectId, revision: p.revision };
    };
    if (e.kind === 'query') {
      const queryContext: QueryContext = { ...ctx, current: source };
      if (proposal) {
        queryContext.proposalBase = { state: p.base, revision: p.baseRevision };
        queryContext.copyChoices = (items) => this.copyReviews.choices(p, items);
      }
      const result = await (e as Query).read(p.state, args.data, queryContext);
      const where = source();
      return typeof result === 'string' ? refused(result, where) : { body: this.fit({ ...result, ...where }, true, undefined, operation) };
    }
    const host = proposalHost(ctx, p);
    // A partial, cancelled or superseded response must not grant access to
    // blocks the caller never saw. Accumulate only completed reads.
    const reading = operation === 'read_collection_entry' ? { ...newMacroMemory(), entryRead: this.macros.entryRead } : undefined;
    if (reading) host.macros = reading;
    const r = await this.stopping(ctx, () => runStep(host, { kind: 'tool', id: e.id, tool: (e as ToolEntry).tool, input }));
    if ('reply' in r) return r.reply;
    const where = source();
    if (operation === 'audit_performance' && r.step.content.status === 'not_measured')
      r.step.content.note = 'No website export has measured this site yet. With the user’s permission, use export_website and audit again.';
    const body = this.fit({ ...r.step.content, ...where }, r.step.ok, undefined, operation);
    if (reading?.entryReadNew && r.step.ok && !body.leftOut) this.macros.entryRead = reading.entryReadNew;
    return {
      body,
      ...(r.step.image ? { images: [{ label: operation, image: r.step.image }] } : {}),
      ...(r.step.ok ? {} : { isError: true })
    };
  }

  /** The result whole, or, when it is too long to send, its start and how to ask for less. */
  private fit(body: Record<string, unknown>, ok = true, revision?: number, operation = ''): Record<string, unknown> {
    if (!ok) return { ...body, status: 'refused', message: said(body) };
    const { ok: _ok, ...cut } = JSON.parse(
      serializeResult({ ok: true, revision, ...body }, operation, body.saved === true && body.status === 'applied')
    ) as Record<string, unknown>;
    return cut;
  }

  private async act({ operation, input = {}, projectId }: z.infer<typeof SURFACE.studio_act.schema>, signal: AbortSignal): Promise<Reply> {
    const ctx = await this.ctx(signal);
    const e = this.entry(operation, 'act', ctx.code);
    if (!e.anywhere && projectId !== this.projectId) return refused(WRONG_PROJECT, { changed: false });
    if (e.kind === 'tool') {
      const invalid = this.invalidInput(e, input);
      if (invalid) return refused(invalid);
      const { session, opening } = this.open(ctx);
      const p = new Proposal(session, opening, session.state, session.revision, this.macros);
      const r = await this.stopping(ctx, () =>
        runStep(proposalHost(ctx, p), { kind: 'tool', id: e.id, tool: (e as ToolEntry).tool, input })
      );
      if ('reply' in r) return r.reply;
      return {
        // Report the project that received the request even if the author
        // changed projects while the endpoint was responding.
        body: { ...this.fit(r.step.content, r.step.ok, p.revision), projectId, status: r.step.ok ? 'done' : 'refused' },
        ...(r.step.ok ? {} : { isError: true })
      };
    }
    const reply = await this.request(e as GatewayEntry | RequestEntry, input, ctx);
    this.remember();
    const session = this.studio.session();
    if (reply.isError) return reply;
    const same = e.anywhere || ctx.opening === this.studio.opening();
    return {
      ...reply,
      body: { status: 'done', ...reply.body, ...(session && same ? { projectId: this.projectId, revision: session.revision } : {}) }
    };
  }

  /** One of the gateway's own operations, or the editor's own request. */
  private async request(e: GatewayEntry | RequestEntry, input: Record<string, unknown>, ctx: CallContext): Promise<Reply> {
    const args = e.schema.safeParse(input);
    if (!args.success) return refused(`The input doesn’t fit ${e.id}: ${issues(args.error)}`);
    const studio = this.studio;
    // Asked again of each request: one that takes several must not go on in another project, or once called off.
    const due = () => {
      if (ctx.signal.aborted) throw new Error('The call was canceled.');
      if (!e.anywhere) this.open(ctx);
    };
    try {
      due();
      if (e.kind === 'gateway')
        return await e.run(
          {
            gateway: this,
            studio,
            open: () => this.open(e.anywhere ? undefined : ctx),
            ctx,
            readTool: async (id, toolArgs) => {
              due();
              const result = await this.read({ operation: id, input: toolArgs }, ctx.signal);
              due();
              return result;
            }
          },
          args.data
        );
      const answer = await e.run(
        {
          request: async (channel, ...sent) => {
            if (
              ctx.code &&
              (e.code || channel === 'project:stepHistory' || channel === 'project:restoreVersion') &&
              !(await studio.developerMode())
            )
              throw new Error('Developer mode was turned off. Review the project before trying again.');
            due();
            const result = await studio.request(channel, ...sent);
            // The editor can show the original at once. Agents need the revision with its responsive images.
            if (channel === 'project:importAssets' && ctx.opening === studio.opening()) await studio.copiesMade();
            return result;
          },
          signal: ctx.signal,
          answers: ctx.answers,
          code: ctx.code,
          opening: ctx.opening ?? '',
          revision: () => this.open(ctx).session.revision,
          state: () => this.open(ctx).session.state,
          history: () => this.open(ctx).session.historyInfo().entries,
          ownSteps: this.ownSteps,
          versions: () => this.open(ctx).session.versionsInfo().list,
          packageReviews: this.packageReviews,
          files: studio.files,
          // Never refused for the call being over: that is when it is asked.
          cancel: (id, target) =>
            target === 'git' ? studio.request('project:gitRemoteCancel', id) : studio.request('project:hostingCancel', id)
        },
        args.data
      );
      const failed = !!answer && typeof answer === 'object' && (answer as { ok?: unknown }).ok === false;
      if (failed) {
        const fields = without(answer, 'ok');
        if (fields.code === 'outcome-unknown') {
          const check = e.id === 'push_to_git' ? 'check_git_remote' : e.id === 'add_domain' ? 'list_domains' : 'check_live_site';
          return {
            body: {
              ...fields,
              status: 'unknown',
              changed: 'unknown',
              message: said(answer),
              next: `Use publishing_status and ${check} to check the destination before retrying.`
            },
            isError: true
          };
        }
        return { body: { status: 'refused', ...fields, message: said(answer) }, isError: true };
      }
      const body = plain(answer);
      if (e.id === 'import_component' && ctx.opening === studio.opening() && typeof body.entryId === 'string') this.ownStep(body.entryId);
      return { body: this.fit(body) };
    } catch (err) {
      return refused(text(err));
    }
  }

  /** Run a tool, answering for the refusal or limit it stopped at. */
  private async stopping(
    ctx: CallContext,
    run: () => Promise<StepResult>
  ): Promise<{ step: StepResult } | { reply: Reply; live?: NeedsLive }> {
    let step: StepResult | null = null;
    let thrown: unknown;
    try {
      step = await run();
    } catch (e) {
      thrown = e;
    }
    const stopped = ctx.answers.stopped;
    if (stopped instanceof Declined) return { reply: refused(stopped.message, { changed: false }) };
    if (stopped) return { reply: refused(`This can’t be done here: ${stopped.message}.`), live: stopped };
    if (!step) return { reply: refused(text(thrown)) };
    return { step };
  }

  // -- studio_edit and studio_finish ----------------------------------------------------------------------------------

  private invalidInput(e: Entry, input: Record<string, unknown>): string | null {
    if (e.kind === 'operation') {
      const own = AUTHOR_ONLY.find((f) => f.type === e.id && f.set(input[f.field]));
      if (own) return `${e.id} does not take ${own.field} from an agent: ${own.why}`;
    }
    const parsed = e.schema.safeParse(input);
    return parsed.success ? null : `The input doesn’t fit ${e.id}: ${issues(parsed.error)}`;
  }

  private proposalInfo(p: Proposal) {
    // A picture, measurement or local answer can finish after the agent changes or discards the draft.
    this.proposal(p.id, p.version);
    return this.proposalReceipt(p);
  }

  private proposalReceipt(p: Proposal) {
    return {
      projectId: this.projectId,
      proposal: p.id,
      proposalVersion: p.version,
      fromRevision: p.baseRevision,
      saved: false,
      ...(p.onlyPages ? { onlyPages: p.onlyPages } : {}),
      ...(p.session.revision !== p.baseRevision
        ? { stale: `The project is now at revision ${p.session.revision}. This preview is based on revision ${p.baseRevision}.` }
        : {})
    };
  }

  async exportProposalReview(ctx: CallContext, input: ProposalReview): Promise<Reply> {
    const p = this.proposal(input.proposal, input.proposalVersion);
    const active = () => {
      if (
        ctx.signal.aborted ||
        this.studio.opening() !== p.opening ||
        this.studio.session() !== p.session ||
        p.session.revision !== p.baseRevision ||
        this.proposals.get(p.id) !== p
      )
        return false;
      // Also called by the writer after flushing, just before installing the file.
      if (!this.feedbackCurrent(p)) throw new Error(notesChanged);
      return true;
    };
    const file = await saveProposalReview(ctx, p, input, active, async () => {
      if (p.reviewedNotes.size && !(await this.currentNotes(p))) throw new Error(notesChanged);
    });
    return { body: { ...this.proposalReceipt(p), ...file } };
  }

  private async currentNotes(p: Proposal, version?: string) {
    const all = await this.studio.request('notes:list', p.opening);
    if (!all || this.studio.opening() !== p.opening || (version !== undefined && notesVersion(all.notes) !== version)) return;
    return notesMatch(p.reviewedNotes, all.notes) ? all.notes : undefined;
  }

  /** Synchronous so this can run at the last point a file or journal can be withheld.
   * A pending History move can already supersede the store's last completed write. */
  private feedbackCurrent(p: Proposal) {
    const { reviewedNotes, session } = p;
    return (
      !reviewedNotes.size ||
      (notesMatch(reviewedNotes, session.notesKnown()) &&
        !session
          .notesPending()
          .some(({ changes }) => changes.some((change) => reviewedNotes.has(change.kind === 'pin' ? change.note.id : change.id))))
    );
  }

  private async edit(a: z.infer<typeof directEdit>, call: AbortController): Promise<Reply> {
    const { signal } = call;
    const ctx = { ...(await this.ctx(signal)), stop: () => call.abort() };
    const { session, opening } = this.open(ctx);
    const projectId = this.projectId;
    const drafting = a.changes.some((c) => c.operation === copyDrafts.id || c.operation === reviseDrafts.id);
    const fields = a.changes.some((c) => c.operation === editPageFields.id);
    const revising = a.changes.some((c) => c.operation === reviseText.id);
    const checking = a.mode === 'check';
    // A check takes the isolated preview path, including every refusal to run
    // a live operation. Nothing is retained and the author is never prompted.
    const mode = checking ? 'preview' : (a.mode ?? (a.proposal || drafting || revising || fields ? 'preview' : 'apply'));
    if (a.render && mode !== 'preview') return refused('Set mode to check or preview to render without saving.', { changed: false });
    if (checking) {
      if (a.proposal !== undefined || drafting)
        return refused('Use preview for copy drafts or to work with an existing proposal.', { changed: false });
      ctx.answers = new Answers(async () => {
        throw new Declined('Checking this edit would require a decision from the author.');
      });
    }
    if (session.readOnly) return refused(session.readOnly.reason);

    if ((!a.proposal || a.projectId !== undefined) && a.projectId !== this.projectId) return refused(WRONG_PROJECT, { changed: false });
    if (
      a.proposal ? a.proposalVersion === undefined || a.revision !== undefined : a.revision === undefined || a.proposalVersion !== undefined
    )
      return refused('Give projectId and revision from studio_context for a new change, or proposal and proposalVersion to extend one.', {
        changed: false
      });
    const at = a.revision ?? session.revision;
    if (checking && at !== session.revision)
      return refused('Check at the current revision from studio_context.', { revision: session.revision, changed: false });
    const from = a.proposal ? null : at === session.revision ? session.state : this.seen.get(at);
    if (from === undefined)
      return refused(
        `Revision ${at} isn’t one this connection has read lately. The project is at ${session.revision}: read what you are changing again.`,
        {
          revision: session.revision
        }
      );

    if (!checking && !a.proposal && mode === 'preview' && this.proposals.size >= MAX_PROPOSALS)
      return refused(`${MAX_PROPOSALS} proposals are open. Apply or discard some first: ${[...this.proposals.keys()].join(', ')}.`);

    const base = a.proposal ? this.proposal(a.proposal, a.proposalVersion) : undefined;
    let p = base ? base.extend() : new Proposal(session, opening, from!, at, checking ? newMacroMemory('transient') : this.macros);
    if (a.changes.some((change) => change.fromCopy !== undefined)) {
      const sources = await writerSources(p.state, a.changes);
      if (typeof sources === 'string') return refused(sources, { changed: false });
      p.copySources = keepCopySources(p.copySources, sources);
    }
    let review: Record<string, unknown> | undefined;
    let withChoices: Record<string, unknown> | undefined;
    let wording: { revisions: Record<string, unknown>[]; verify(state: ProjectState): boolean } | undefined;
    if (fields) {
      if (mode !== 'preview' || a.changes.length !== 1)
        return refused('Send edit_page_fields alone in check or preview mode. Review the proposal before using studio_finish.', {
          changed: false
        });
      if (p.baseRevision !== session.revision)
        return refused('The project changed. Confirm the fields at the current revision.', { changed: false });
      const input = editPageFields.schema.safeParse(a.changes[0].input);
      if (!input.success) return refused('The input doesn’t fit edit_page_fields: ' + issues(input.error), { changed: false });
      const plan = planPageFields(p.state, input.data.rows);
      if (typeof plan === 'string') return refused(plan, { changed: false });
      if ('unresolved' in plan)
        return {
          body: this.fit({
            status: 'needs_input',
            projectId,
            revision: at,
            ...(base ? this.proposalInfo(base) : {}),
            saved: false,
            changed: false,
            unresolved: plan.unresolved,
            next: 'Retry all rows with exact matches. Use nodeId or item.value for a chosen ID. See find_section for more choices.'
          })
        };
      if (!input.data.reviewShared) p.onlyPages ??= plan.pages;
      a = { ...a, changes: plan.changes };
    }
    if (revising) {
      if (mode !== 'preview' || a.changes.length !== 1)
        return refused('Send revise_site_text alone in check or preview mode. Review the proposal before using studio_finish.', {
          changed: false
        });
      if (p.baseRevision !== session.revision)
        return refused('The project changed. Check the current wording before preparing revisions.', { changed: false });
      const input = reviseText.schema.safeParse(a.changes[0].input);
      if (!input.success) return refused('The input doesn’t fit revise_site_text: ' + issues(input.error), { changed: false });
      const version = input.data.notesVersion;
      const notes = version || p.reviewedNotes.size ? await this.currentNotes(p, version) : [];
      if (!notes) return refused(notesChanged, { changed: false });
      if (session.revision !== at)
        return refused('The project changed while reading feedback. Read studio_context again.', { changed: false });
      if (version) p.reviewedNotes = includeNotes(p.reviewedNotes, notes, input.data.items);
      const plan = await prepareRevisions(p.state, input.data, notes);
      if (plan.unresolved)
        return {
          body: this.fit({
            status: 'needs_input',
            projectId,
            revision: at,
            ...(base ? this.proposalInfo(base) : {}),
            saved: false,
            changed: false,
            unresolved: plan.unresolved,
            next: 'No changes made. Check each unresolved row. Retry the full list with an exact phrase, a page or a matchId from this revision.'
          })
        };
      wording = plan;
      if (!base) p.reviewWords = plan.revisions.map(({ pageId, from, to }) => ({ pageId, from, to }));
      a = { ...a, changes: plan.changes };
    }
    if (drafting) {
      if (mode !== 'preview' || a.changes.length !== 1)
        return refused('Send one copy draft or correction alone in preview mode. Review before applying it with studio_finish.');
      if (p.baseRevision !== session.revision)
        return refused('The project changed. Start a new draft at the current revision from studio_context.');
      if (a.changes[0].operation === reviseDrafts.id) {
        if (!base) return refused('Give the proposal and proposalVersion from the copy draft.');
        const input = reviseDrafts.schema.safeParse(a.changes[0].input);
        if (!input.success) return refused(`The input doesn’t fit revise_copy_drafts: ${issues(input.error)}`);
        const revised = this.copyReviews.revise(base, input.data);
        if (typeof revised === 'string') return refused(revised, { changed: false });
        p = revised.p;
        p.reviewedNotes = base.reviewedNotes;
        review = revised.review;
        a = { ...a, changes: revised.changes };
      } else {
        const input = copyDrafts.schema.safeParse(a.changes[0].input);
        if (!input.success) return refused(`The input doesn’t fit draft_site_copy: ${issues(input.error)}`);
        const revision = p.baseRevision;
        const prepared = await prepareCopy(
          p.state,
          input.data,
          ctx,
          () => session.revision === revision && this.studio.opening() === opening
        );
        if (typeof prepared === 'string')
          return refused(prepared, {
            changed: false,
            next: 'To continue without a local model, use inspect_copy_batch with sources true, then provide your own answers.'
          });
        if (!prepared.changes.length)
          return {
            body: {
              status: 'unchanged',
              projectId,
              saved: false,
              revision,
              review: prepared.review,
              ...(base ? this.proposalInfo(base) : {})
            }
          };
        this.copyReviews.remember(p, prepared);
        review = prepared.review;
        withChoices = prepared.withChoices;
        a = { ...a, changes: prepared.changes };
      }
    }
    const entries = a.changes.map((c) => this.entry(c.operation, 'edit', ctx.code) as ToolEntry | OperationEntry);
    for (const [i, e] of entries.entries()) {
      const invalid = this.invalidInput(e, a.changes[i].input);
      if (invalid)
        return refused(invalid, {
          failedStep: i + 1,
          changed: false,
          code: 'INVALID_ARGUMENT',
          next: `studio_describe ${e.id} gives its input.`
        });
    }
    const steps = this.steps(a.changes, entries, 0);
    if (typeof steps === 'string') return refused(steps);

    // Something that can only be done on the project itself: made there, held until all of it is in.
    const only = entries.find((e) => e.liveOnly);
    if (only && (mode === 'preview' || a.proposal)) return this.noPreview(only.id);
    if (only) return this.live(a, entries, session, ctx, at);

    if (a.onlyPages) p.onlyPages = p.onlyPages ? p.onlyPages.filter((id) => a.onlyPages!.includes(id)) : a.onlyPages;
    const outcomes: Array<Record<string, unknown>> = [];
    for (const [i, step] of steps.entries()) {
      // A checked tool is given the revision as the steps before it left it.
      const now = step.kind === 'tool' ? this.toolStep(entries, step, p.revision) : step;
      const r = await this.stopping(ctx, () => runStep(proposalHost(ctx, p, now), now));
      if ('reply' in r) {
        if (!r.live) return r.reply;
        if (mode === 'preview' || a.proposal) return this.noPreview(step.id, r.live.message);
        ctx.answers.stopped = null;
        return this.live(a, entries, session, ctx, at);
      }
      if (!r.step.ok) {
        return this.failed(r.step, step.id, i, steps.length, session, a.proposal);
      }
      outcomes.push({ operation: step.id, ...r.step.content });
    }
    if (checking && (opening !== this.studio.opening() || session.revision !== at))
      return refused('The project changed during the check. Read studio_context again.', { changed: false });
    if (!p.changed && !p.operations.length) {
      // Correcting the only draft back to its original words leaves no
      // changes. Retire that proposal so an old receipt cannot apply it.
      if (base && drafting && !checking) {
        if (signal.aborted || opening !== this.studio.opening() || session.revision !== at)
          return refused('The project changed during the correction. Review the proposal again.', { changed: false });
        this.proposals.delete(base.id);
        return {
          body: {
            status: 'unchanged',
            projectId,
            revision: at,
            saved: false,
            discarded: base.id,
            message: 'The correction restored the original words. Studio discarded the empty proposal.'
          }
        };
      }
      return {
        body: {
          status: 'unchanged',
          projectId,
          message: 'The project already is as this asks.',
          revision: session.revision,
          results: outcomes
        }
      };
    }
    p.label = a.label ?? (p.label || labelForOps(p.operations, p.state, entries[0]?.title));

    if (mode === 'preview') {
      if (signal.aborted) return refused('The call was canceled.', { changed: false });
      if (base?.copySources.length) {
        const sources = reviewCopySources(p.copySources, base.state, p.state, { previous: base.copySources, manual: !drafting });
        if (typeof sources === 'string') return refused(sources, { changed: false });
        p.copySources = sources;
      }
      if (wording && !wording.verify(p.state))
        return refused('The revised words could not be verified in the same fields. Check the page text and try separate edits.', {
          changed: false
        });
      const impact = impactOf(session, p.base, p.state, p.operations, p.results);
      const beyond = impact.beyond(p.onlyPages);
      if (beyond) return refused(beyond, { changed: false });
      if (opening !== this.studio.opening()) return refused(MOVED, { changed: false });
      const rendered = a.render ? await renderEdit(p.state, a.render, ctx) : undefined;
      if (p.reviewedNotes.size && (!(await this.currentNotes(p)) || !this.feedbackCurrent(p)))
        return refused(notesChanged, { changed: false });
      if (opening !== this.studio.opening() || ((checking || wording || fields) && session.revision !== at))
        return refused('The project changed during the check. Read studio_context again.', { changed: false });
      // Wording changes only touch existing fields. Keep those stable
      // locations on both receipts so warnings can be compared exactly.
      const scope = impact.report(checking && !revising);
      const report = {
        ...(wording ? { revisions: wording.revisions } : {}),
        ...scope,
        ...(rendered ? { rendered } : {})
      };
      // Confirm every row before retaining a proposal. If this is an extension,
      // leave the previous proposal intact until the review fits in its reply.
      const oversized = () =>
        refused(
          fields
            ? 'The field review does not fit in one reply. Try fewer rows.'
            : 'The complete wording review does not fit in one reply. Try a shorter list.',
          { changed: false }
        );
      if (checking) {
        const body = this.fit({ status: 'checked', projectId, revision: at, saved: false, ...report });
        return (wording || fields) && body.truncated ? oversized() : { body };
      }
      const preview = {
        status: 'proposed',
        ...this.proposalReceipt(p),
        label: p.label,
        ...report,
        ...(review ? { review } : wording || fields ? {} : { results: outcomes }),
        next: review
          ? 'Check wording and facts. Use revise_copy_drafts on this version for exceptions, or studio_finish to apply or discard.'
          : 'Nothing is saved. studio_look with this proposal shows it; studio_finish applies or discards it.'
      };
      // Optional lists must never displace the edit receipt or item numbers.
      // A large render can occupy the space we left for the sources.
      const full = withChoices ? this.fit({ ...preview, review: withChoices }) : undefined;
      const body = full && !full.truncated ? full : this.fit(preview);
      if ((wording || fields) && body.truncated) return oversized();
      if (
        !body.truncated &&
        !review &&
        !scope.checked.newProblems.length &&
        !scope.affected.morePages &&
        (!rendered || (rendered.complete && !rendered.review))
      )
        p.reviewedImpact = JSON.stringify(scope);
      this.proposals.set(p.id, p);
      return { body };
    }
    const landed = await this.land(p, signal);
    // A proposal that could not land stays open for another look.
    if (a.proposal && !landed.isError) this.proposals.delete(p.id);
    return landed.isError ? landed : { body: this.fit({ ...landed.body, results: outcomes }, true, session.revision) };
  }

  /** The changes as steps: raw operations that follow each other are sent together, as they may only make sense whole. */
  private steps(
    changes: Array<{ operation: string; input: Record<string, unknown> }>,
    entries: Array<ToolEntry | OperationEntry>,
    revision: number
  ): Step[] | string {
    const steps: Step[] = [];
    // Edits can advance block positions for later steps in this batch only.
    // A discarded proposal or failed preview cannot move a saved read.
    const article = { ...newMacroMemory(), entryRead: this.macros.entryRead };
    for (const [i, e] of entries.entries()) {
      const { input } = changes[i];
      if (e.kind === 'operation') {
        const last = steps.at(-1);
        // A collection grant applies to precisely its own consecutive operations. Other steps keep their own checks.
        if (last?.kind === 'operations' && last.collection === e.collection) {
          last.operations.push(toOperation(e, input));
          if (!last.id.split(', ').includes(e.id)) last.id += `, ${e.id}`;
        } else steps.push({ kind: 'operations', id: e.id, title: e.title, operations: [toOperation(e, input)], collection: e.collection });
        continue;
      }
      if (e.tool === 'edit_entry_text') {
        const { collectionId, entryId, ...args } = entryTextInput.parse(input);
        if (args.action === 'write' && args.block !== undefined)
          return 'Use replace for one block. Omit block only to write the whole article.';
        if (args.action === 'remove' && args.text !== undefined) return 'Use replace for new words. Omit text to remove one block.';
        steps.push({ kind: 'tool', id: e.id, tool: e.tool, input: args, article: { collectionId, entryId, macros: article } });
        continue;
      }
      const target = e.targeted ? selectionOf(input.target) : undefined;
      if (typeof target === 'string') return `${e.id}: ${target}`;
      steps.push({ kind: 'tool', id: e.id, tool: e.tool, input: toolInput(e, input, revision), ...(target ? { target } : {}) });
    }
    return steps;
  }

  private toolStep(entries: Array<ToolEntry | OperationEntry>, step: Extract<Step, { kind: 'tool' }>, revision: number): Step {
    const e = entries.find((x): x is ToolEntry => x.kind === 'tool' && x.id === step.id)!;
    return { ...step, input: toolInput(e, step.input, revision) };
  }

  private noPreview(id: string, why = 'it changes files or connections, not only the site’s documents'): Reply {
    return refused(
      `${id} can’t be previewed: ${why}. Nothing was changed. Apply it with mode "apply" as a change of its own, which one Undo takes back.`
    );
  }

  private failed(step: StepResult, id: string, at: number, of: number, session: ProjectSession, proposal?: string): Reply {
    const error = step.content.error as ToolError | undefined;
    const rest = of > 1 ? ` None of the ${of} steps was kept.` : '';
    return refused(`${id}: ${error?.message ?? 'The change was refused.'}${rest}`, {
      ...without(step.content, 'error'),
      code: error?.code,
      ...(error?.details ? { details: error.details } : {}),
      failedStep: at + 1,
      ...(error?.code === 'INVALID_ARGUMENT' ? { next: `studio_describe ${id.split(', ')[0]} gives its input.` } : {}),
      changed: false,
      ...(proposal ? { proposal } : {}),
      revision: session.revision
    });
  }

  /** Put a proposal on the project as one step, or say what stands in its way. */
  private async land(p: Proposal, signal: AbortSignal, brief = false): Promise<Reply> {
    if (p.opening !== this.studio.opening()) return refused('The project this proposal was made in is no longer open.');
    // An author can reopen the project as a save completes. The receipt
    // belongs to the opening that performed the save.
    const projectId = this.projectId;
    let report: Record<string, unknown> = {};
    let asPreviewed = false;
    const r = await p.session.landProposal(p.base, p.state, p.label, {
      agentName: this.client,
      replay: async (live) => p.replay(live, await this.studio.developerMode(), signal),
      review: (live, after) => {
        if (live !== p.base) {
          const sources = reviewCopySources(p.copySources, p.state, after);
          if (typeof sources === 'string') return sources;
        }
        const impact = impactOf(p.session, live, after, p.operations, p.results);
        const beyond = impact.beyond(p.onlyPages);
        if (beyond) return beyond;
        report = impact.report();
        // Compare what the client saw with the final report inside the
        // session queue. A different revision always gets a fresh receipt.
        asPreviewed =
          brief && p.session.revision === p.baseRevision && p.reviewedImpact !== undefined && p.reviewedImpact === JSON.stringify(report);
        return null;
      },
      stillWanted: () => !signal.aborted && this.studio.opening() === p.opening,
      beforeCommit: () => (this.feedbackCurrent(p) ? null : notesChanged),
      refusal: async (live) => {
        const blocked = refusedNow(p, live, await this.studio.developerMode());
        if (blocked) return blocked;
        if (p.reviewedNotes.size && !(await this.currentNotes(p))) return notesChanged;
        return null;
      }
    });
    if (!r.ok)
      return {
        body: {
          status: r.reason === 'conflict' ? 'conflict' : 'refused',
          message: r.message,
          ...(r.reason === 'conflict'
            ? { conflicts: r.conflicts, next: 'Read those parts again, then make the change afresh from the project as it is now.' }
            : {}),
          changed: false,
          revision: p.session.revision
        },
        isError: true
      };
    this.remember();
    this.ownStep(r.entryId);
    if (r.unchanged)
      return { body: { status: 'unchanged', projectId, message: 'The project already is as this asks.', revision: r.revision } };
    return {
      body: {
        status: 'applied',
        projectId,
        label: p.label,
        saved: true,
        ...(asPreviewed && !r.merged ? { proposal: p.id, proposalVersion: p.version, asPreviewed: true } : report),
        revision: r.revision,
        fromRevision: p.baseRevision,
        ...(r.merged ? { merged: 'Other work saved since then was kept.' } : {}),
        undo: { steps: 1, ...(r.entryId ? { historyEntry: r.entryId } : {}) }
      }
    };
  }

  /** Changes that can only be made on the project itself, as one held run. */
  private async live(
    a: z.infer<typeof directEdit>,
    entries: Array<ToolEntry | OperationEntry>,
    session: ProjectSession,
    ctx: CallContext & { stop(): void },
    at: number
  ): Promise<Reply> {
    if (at !== session.revision)
      return refused(
        `This change is made on the project itself, which moved from revision ${at} to ${session.revision}. Read what you are changing again.`,
        {
          revision: session.revision
        }
      );
    if (a.onlyPages) return refused('onlyPages can’t be checked before a change made on the project itself. Send it without, on its own.');
    const steps = this.steps(a.changes, entries, session.revision);
    if (typeof steps === 'string') return refused(steps);
    const label = a.label ?? this.catalogue.get(a.changes[0].operation)!.title;
    const projectId = this.projectId;
    let r: Awaited<ReturnType<typeof runLive>>;
    try {
      r = await runLive(ctx, session, steps, label, at, (step, revision) =>
        step.kind === 'tool' ? this.toolStep(entries, step, revision) : step
      );
    } catch (e) {
      return refused(`${text(ctx.answers.stopped ?? e)} The project was put back as it was.`, { revision: session.revision });
    }
    if (!r.ok) {
      const last = r.steps.at(-1);
      const id = steps[r.steps.length - 1]?.id;
      if (!r.restored)
        return refused(`${r.message} Some of it could not be put back: look at the project before going on.`, {
          changed: 'unknown',
          revision: session.revision
        });
      return last && id
        ? this.failed(last, id, r.steps.length - 1, steps.length, session)
        : refused(r.message, { changed: false, revision: session.revision });
    }
    this.remember();
    const { outcome } = r;
    this.ownStep(outcome.entryId);
    return {
      body: this.fit(
        {
          status: 'applied',
          projectId,
          label,
          saved: true,
          revision: outcome.revision,
          fromRevision: at,
          undo: { steps: outcome.entryId ? 1 : 0, ...(outcome.entryId ? { historyEntry: outcome.entryId } : {}) },
          ...impactOf(session, outcome.base, outcome.state, outcome.operations, outcome.results).report(),
          results: outcome.steps.map((s, i) => ({ operation: steps[i].id, ...s.content }))
        },
        true,
        outcome.revision
      )
    };
  }

  private async finish(
    { proposal, proposalVersion, action, label, brief }: z.infer<typeof SURFACE.studio_finish.schema>,
    signal: AbortSignal
  ): Promise<Reply> {
    const p = this.proposal(proposal, proposalVersion);
    if (action === 'discard') {
      this.proposals.delete(p.id);
      return { body: { status: 'discarded', projectId: this.projectId, proposal, saved: false, revision: p.session.revision } };
    }
    if (label) p.label = label;
    const landed = await this.land(p, signal, brief);
    if (landed.isError) return { ...landed, body: { ...landed.body, proposal } };
    this.proposals.delete(p.id);
    return {
      body: this.fit(landed.body)
    };
  }

  // -- studio_look ----------------------------------------------------------------------------------------------------

  private async look(a: z.infer<typeof SURFACE.studio_look.schema>, signal: AbortSignal): Promise<Reply> {
    const ctx = await this.ctx(signal);
    const { session, opening } = this.open(ctx);
    const p = a.proposal ? this.proposal(a.proposal) : new Proposal(session, opening, session.state, session.revision, this.macros);
    const problem = lookProblem(a);
    if (problem) return refused(problem);
    let pageId = a.pageId ?? a.target?.pageId ?? (a.target?.owner?.kind === 'page' ? a.target.owner.id : undefined);
    if (!pageId) {
      const editor = await this.studio.editor({ report: true });
      pageId = 'now' in editor ? editor.now.page?.id : undefined;
      if (!pageId) return refused('The editor shows no page now. Give a pageId from studio_context.');
    }
    const page = previewPage(p.state, pageId);
    if (!page) return refused(`There is no page for ${pageId}. Give a page ID, an entry ID with its own page, or a site route.`);
    // An explicit preference also shows how a new dark palette changes
    // what a visitor who already prefers dark would see in the old site.
    const before = !a.scheme && a.compare && a.baseline !== 'rest' ? p.base : undefined;
    const { scheme, error } = viewScheme(this.studio, p.state, a.scheme, before);
    if (error) return refused(error);
    const target = pictureTarget(p.state, page.id, a.target);
    if (typeof target === 'string') return refused(target);
    const { views, images, legend, ok } = await renderViews(ctx, p, page, { ...a, scheme }, target);
    if (opening !== this.studio.opening()) return refused(MOVED);
    if (signal.aborted) return refused('The call was canceled.');
    return {
      body: this.fit({
        ...(a.proposal
          ? { ...this.proposalInfo(p), ...(a.compare && !a.baseline ? { comparedWithRevision: p.baseRevision } : {}) }
          : {
              saved: true,
              projectId: this.projectId,
              revision: p.revision,
              ...(session.revision === p.revision ? {} : { stale: `The project is now at revision ${session.revision}.` })
            }),
        page,
        view: a.view ?? 'page',
        ...(a.baseline ? { baseline: a.baseline } : {}),
        ...(a.openDisclosure ? { openDisclosure: a.openDisclosure } : {}),
        ...(a.control ? { control: a.control } : {}),
        ...(legend.length ? { legend } : {}),
        views,
        notChecked: [
          'other pages',
          ...(a.control
            ? ['layout measurements', 'actual pointer and keyboard events', 'motion']
            : a.openDisclosure
              ? ['layout measurements', 'other interactions and motion']
              : ['hover, menus and motion']),
          'other browsers'
        ]
      }),
      images,
      ...(ok ? {} : { isError: true })
    };
  }
}

const issues = (e: z.ZodError) =>
  e.issues
    .slice(0, 8)
    .map((i) => `${i.path.join('.') || 'input'}: ${i.message}`)
    .join('; ');

const without = (value: unknown, key: string): Record<string, unknown> => {
  const { [key]: _gone, ...rest } = (value ?? {}) as Record<string, unknown>;
  return rest;
};

/** An answer as fields: an object as it is, anything else under a name. */
const plain = (answer: unknown): Record<string, unknown> => {
  if (Array.isArray(answer)) return { items: answer };
  if (answer && typeof answer === 'object') return without(answer, 'ok');
  return { result: answer ?? null };
};

const said = (answer: unknown): string => {
  const a = answer as { message?: unknown; detail?: unknown; error?: { message?: unknown } };
  for (const m of [a.message, a.error?.message, a.detail]) if (typeof m === 'string' && m) return m;
  return 'Studio refused it without saying why.';
};

/** The canvas as an agent reads it. */
function editorNow(
  now: Extract<Awaited<ReturnType<Studio['editor']>>, { now: unknown }>['now'],
  selected: Awaited<ReturnType<typeof selectedNow>>
): Record<string, unknown> {
  const { page, width, mode, scheme, panel, studio } = now;
  return { page: page ?? null, selected, width, mode, scheme, ...(panel ? { panel } : {}), ...(studio ? { studio } : {}) };
}
