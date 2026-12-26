/**
 * The agent gateway: one connected agent's calls, carried out on the project open in Studio. The agent decides what to
 * do; this binds each call to the project and revision it was meant for, runs it through the same checked edit pipeline
 * as every other edit, and says exactly what happened.
 */
import { createHash, randomUUID } from 'node:crypto';
import { z } from 'zod';
import { contentModeOn } from '@shared/content-mode';
import type { ToolError } from '@shared/ops';
import { commentHostChange } from '@engine/comment-review';
import { formRoutingQuestion } from '@engine/form-routing';
import { applyOperations } from '@pipeline/apply';
import { pageAlternates } from '@generator/route-languages';
import type { ProjectState } from '@shared/types';
import { introducedDiagnostics, type Diagnostic } from '@pipeline/validate';
import { describeOps, pagesTouched } from '@agent/report';
import { labelForOps } from '@agent/operation-tools';
import { newMacroMemory } from '@agent/macros';
import { serializeResult } from '@agent/result';
import type { ToolImage } from '@agent/types';
import type { ProjectSession } from '../project/session';
import { stateToDocs } from '../project/documents';
import { documentName } from '../project/session-proposals';
import { AREAS, Catalogue, type Area, type Entry } from './catalogue';
import { Discovery } from './discovery';
import { agentToolEntries, selectionOf, toolInput, TOOLS_LEFT_OUT, type ToolEntry } from './agent-tools';
import { operationEntries, OPERATIONS_LEFT_OUT, toOperation, type OperationEntry } from './edit-operations';
import { REQUESTS, type RequestEntry } from './studio-requests';
import { GATEWAY_ENTRIES, type GatewayEntry } from './own-operations';
import { pagePicture } from './picture';
import { Answers, Declined, NeedsLive, type Question } from './signals';
import type { Studio } from './studio';
import { SURFACE, type SurfaceTool } from './surface';
import { onProposalPage, Proposal, proposalHost, refusedNow, runLive, runStep, type CallContext, type Step, type StepResult } from './work';

export interface Reply {
  body: Record<string, unknown>;
  images?: Array<{ label: string; image: ToolImage }>;
  isError?: boolean;
}

/** How many revisions back an edit may say it read. */
const REMEMBERED = 40;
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

export const DECLINED = 'The user chose not to go ahead, so nothing was done.';
const text = (e: unknown) => (e instanceof Error ? e.message : String(e));
const refused = (message: string, more: Record<string, unknown> = {}): Reply => ({
  body: { status: 'refused', message, ...more },
  isError: true
});

export const makeCatalogue = () => new Catalogue([...GATEWAY_ENTRIES, ...agentToolEntries(), ...operationEntries(), ...REQUESTS]);

/** studio_look is a tool of its own, and still what someone after a screenshot is looking for. */
const LOOK: Entry = {
  id: 'studio_look',
  title: 'See a page',
  summary: 'Pictures of a page at the widths you choose, saved or as proposed. A tool of its own: call studio_look.',
  effect: 'read',
  area: 'check',
  kind: 'gateway',
  keywords: ['screenshot', 'picture', 'render', 'visual', 'preview', 'look', 'phone'],
  schema: SURFACE.studio_look.schema
};

interface Job {
  id: string;
  what: string;
  reply?: Reply;
  done: Promise<Reply>;
  signal: AbortSignal;
}

export class Gateway {
  readonly catalogue = makeCatalogue();
  private readonly discovery = new Discovery([...this.catalogue.all(), LOOK]);
  private readonly proposals = new Map<string, Proposal>();
  private readonly seen = new Map<number, ProjectState>();
  private seenIn: string | null = null;
  private macros = newMacroMemory();
  private readonly keyed = new Map<string, { fingerprint: string; reply: Promise<Reply> }>();
  private readonly jobs = new Map<string, Job>();
  /** What each package change worked out would do, by its token, for the question asked before it is made. */
  private readonly packageReviews = new Map<string, string>();
  /** The calls waiting for the author to answer in Studio's window. */
  private readonly waiting = new Set<AbortSignal>();
  /** Told when a call begins to wait for the author, so the agent can say so at once. */
  private readonly bells = new Map<AbortSignal, () => void>();
  private changes: Promise<unknown> = Promise.resolve();
  private readonly studio: Studio;
  private readonly patience: number;
  private readonly askFor: number;
  /** Aborted once the agent may no longer connect, or won't come back: nothing it asked for goes on. */
  private readonly ended: AbortSignal;

  constructor(
    studio: Studio,
    {
      patience = PATIENCE_MS,
      askFor = ASK_MS,
      ended = new AbortController().signal
    }: { patience?: number; askFor?: number; ended?: AbortSignal } = {}
  ) {
    this.studio = studio;
    this.patience = patience;
    this.askFor = askFor;
    this.ended = ended;
  }

  /** Answer one call. Never throws: what went wrong is the answer. */
  async call(name: string, args: unknown, signal: AbortSignal): Promise<Reply> {
    if (!Object.hasOwn(SURFACE, name)) return refused(`There is no tool called ${name}. The tools are ${Object.keys(SURFACE).join(', ')}.`);
    const tool = name as SurfaceTool;
    const read = SURFACE[tool].schema.safeParse(args ?? {});
    if (!read.success) return refused(`The arguments don’t fit ${tool}: ${issues(read.error)}`);
    const key = (read.data as { key?: string }).key;
    if (key === undefined) return this.patient(tool, read.data, signal);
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
    const reply = this.patient(tool, read.data, signal);
    this.keyed.set(key, { fingerprint, reply });
    const settled = await reply;
    // What was done, or may have been, is kept: a call that changed nothing may be made again under the same name.
    const redo = (r: Reply) => r.isError && r.body.changed !== 'unknown';
    if (redo(settled)) this.keyed.delete(key);
    // Still at work: once it ends, the key gives what it came to, or may be used again.
    const job = settled.body.status === 'running' ? this.jobs.get(settled.body.job as string) : undefined;
    void job?.done.then((r) => {
      if (this.keyed.get(key)?.reply !== reply) return;
      if (redo(r)) this.keyed.delete(key);
      else this.keyed.set(key, { fingerprint, reply: job.done });
    });
    if (this.keyed.size > 200) this.keyed.delete(this.keyed.keys().next().value!);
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
    const done = this.run(tool, args, own.signal)
      .catch((e: unknown) => refused(text(e)))
      .finally(() => this.ended.removeEventListener('abort', stop));
    let timer: NodeJS.Timeout | undefined;
    const late = new Promise<null>((r) => {
      timer = setTimeout(() => r(null), this.patience);
      this.bells.set(own.signal, () => r(null));
    });
    const first = await Promise.race([done, late]);
    clearTimeout(timer);
    this.bells.delete(own.signal);
    if (first) {
      signal.removeEventListener('abort', stop);
      return first;
    }
    // Its caller has been answered, so the caller's going away no longer calls it off.
    signal.removeEventListener('abort', stop);
    const what = (args as { operation?: string }).operation ?? tool;
    const job: Job = { id: `j_${randomUUID().slice(0, 8)}`, what, done, signal: own.signal };
    void done.then((r) => (job.reply = r));
    this.jobs.set(job.id, job);
    for (const [id, j] of this.jobs) if (this.jobs.size > JOBS_KEPT && j.reply) this.jobs.delete(id);
    return this.running(job);
  }

  private running(job: Job): Reply {
    const ask = `Ask with studio_read, operation "check_job", input {"job": "${job.id}"}. Don’t send the call again.`;
    return {
      body: this.waiting.has(job.signal)
        ? {
            status: 'running',
            job: job.id,
            waitingFor: 'the user',
            message: `Studio is asking the user about ${job.what} in its own window. Tell them to answer there. ${ask}`
          }
        : { status: 'running', job: job.id, message: `${job.what} is still running. ${ask}` }
    };
  }

  /** The job's answer, waited for a while. */
  async job(id: string): Promise<Reply> {
    const job = this.jobs.get(id);
    if (!job) return refused(`There is no job ${id}.`);
    let timer: NodeJS.Timeout | undefined;
    const late = new Promise<null>((r) => (timer = setTimeout(() => r(null), this.patience)));
    const reply = await Promise.race([job.done, late]);
    clearTimeout(timer);
    return reply ?? this.running(job);
  }

  private async run(tool: SurfaceTool, args: unknown, signal: AbortSignal): Promise<Reply> {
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
      case 'studio_edit':
        return this.inTurn(signal, meant, () => this.edit(args as z.infer<typeof SURFACE.studio_edit.schema>, signal));
      case 'studio_finish':
        return this.inTurn(signal, meant, () => this.finish(args as z.infer<typeof SURFACE.studio_finish.schema>, signal));
      case 'studio_act':
        return this.inTurn(signal, meant, () => this.act(args as z.infer<typeof SURFACE.studio_act.schema>, signal));
    }
  }

  /** The opening a call is for: undefined for one that works whatever project is open, or none. */
  private meantFor(tool: SurfaceTool, args: unknown): string | null | undefined {
    const { operation } = args as { operation?: string };
    return tool === 'studio_act' && operation && this.catalogue.get(operation)?.anywhere ? undefined : this.studio.opening();
  }

  /** Changes one after another, each only while it is still wanted and the project it was sent for is still open. */
  private inTurn(signal: AbortSignal, meant: string | null | undefined, work: () => Promise<Reply>): Promise<Reply> {
    const due = async () => {
      if (signal.aborted) return refused('The call was canceled before anything was changed.', { changed: false });
      if (meant !== undefined && meant !== this.studio.opening()) return refused(MOVED, { changed: false });
      return work();
    };
    const turn = this.changes.then(due, due);
    this.changes = turn.catch(() => undefined);
    return turn;
  }

  /** Keep the project as it is now, for an edit made from it later. Another project forgets the one before. */
  private remember(): void {
    const session = this.studio.session();
    const opening = this.studio.opening();
    if (opening !== this.seenIn) {
      this.seen.clear();
      this.proposals.clear();
      this.macros = newMacroMemory();
      this.seenIn = opening;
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

  private proposal(id: string): Proposal {
    const p = this.proposals.get(id);
    if (!p || p.opening !== this.studio.opening())
      throw new Error(`There is no open proposal ${id}: it was applied or discarded, or its project was closed.`);
    return p;
  }

  private async ctx(signal: AbortSignal): Promise<CallContext> {
    const opening = this.studio.opening();
    return {
      studio: this.studio,
      signal,
      answers: new Answers((q) => this.askAuthor(q, signal, opening)),
      opening,
      code: await this.studio.developerMode()
    };
  }

  /** Ask the author in Studio's window. Only their own yes or no, given while the call is still wanted, is an answer. */
  private async askAuthor(q: Question, signal: AbortSignal, opening: string | null): Promise<string> {
    const late = AbortSignal.timeout(this.askFor);
    this.waiting.add(signal);
    const bell = setTimeout(() => this.bells.get(signal)?.(), Math.min(this.patience, BELL_MS));
    let answer: string | null;
    try {
      answer = signal.aborted ? null : await this.studio.askAuthor(q, AbortSignal.any([signal, late]));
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
    const session = this.studio.session();
    const developerMode = await this.studio.developerMode();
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
    const { state } = session;
    const editor = await this.studio.editor({ report: true });
    const pages = Object.values(state.pages);
    const counted = (severity: string) => diagnostics.filter((d) => d.severity === severity).length;
    const diagnostics = session.documentDiagnostics(state);
    return {
      body: {
        studio: this.studio.version,
        project: { name: state.manifest.workingCopyName ?? state.manifest.name, siteName: state.site.name, folder: session.dir },
        revision: session.revision,
        editor: 'error' in editor ? { unavailable: editor.error } : editorNow(editor.now),
        can: {
          edit: !session.readOnly && !session.activeRun,
          ...(session.readOnly ? { readOnly: session.readOnly.reason } : {}),
          ...(session.activeRun ? { busy: 'Studio’s own assistant is changing the project now.' } : {}),
          contentModeOnly: contentModeOn(state),
          developerMode
        },
        pages: pages.slice(0, 60).map((p) => ({ id: p.id, title: p.title, route: p.route, ...(p.draft ? { draft: true } : {}) })),
        ...(pages.length > 60 ? { morePages: pages.length - 60 } : {}),
        collections: Object.values(state.collections).map((c) => ({
          id: c.settings.id,
          name: c.settings.name,
          entries: Object.keys(c.entries).length
        })),
        problems: { errors: counted('error'), warnings: counted('warning') },
        ...(session.conflicts.length ? { fileConflicts: session.conflicts.map(({ path, reason }) => ({ path, reason })) } : {}),
        preview: this.studio.runtime().state,
        proposals: [...this.proposals.values()].map((p) => ({ id: p.id, label: p.label, fromRevision: p.baseRevision }))
      }
    };
  }

  private find({ query, effect, area, limit }: z.infer<typeof SURFACE.studio_find.schema>): Reply {
    if (area !== undefined && !(AREAS as readonly string[]).includes(area))
      return refused(`There is no area "${area}". The areas are ${AREAS.join(', ')}.`);
    if (!query.trim() && !area) {
      const all = this.catalogue.all();
      return {
        body: { areas: AREAS.map((a) => ({ area: a, operations: all.filter((e) => e.area === a).length })).filter((a) => a.operations) }
      };
    }
    const found = this.discovery.search(query, { effect, area: area as Area | undefined, limit });
    return {
      body: {
        found,
        ...(found.length
          ? { next: 'studio_describe gives an operation’s input.' }
          : {
              message:
                'Nothing Studio offers matches that. Try other words, or "" with an area. If it still isn’t here, tell the user Studio can’t do it from here.'
            })
      }
    };
  }

  private describe({ operations }: z.infer<typeof SURFACE.studio_describe.schema>): Reply {
    const missing = operations.filter((id) => !this.catalogue.get(id));
    const contracts = operations.flatMap((id) => this.catalogue.describe(id) ?? []);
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

  private async read({ operation, input = {}, proposal }: z.infer<typeof SURFACE.studio_read.schema>, signal: AbortSignal): Promise<Reply> {
    const ctx = await this.ctx(signal);
    const e = this.entry(operation, 'read', ctx.code);
    if (e.kind === 'gateway' || e.kind === 'request') {
      if (proposal) return refused(`${operation} reads the project itself, not a proposal.`);
      return this.request(e as GatewayEntry | RequestEntry, input, ctx);
    }
    const { session, opening } = this.open(ctx);
    const p = proposal ? this.proposal(proposal) : new Proposal(session, opening, session.state, session.revision, this.macros);
    const r = await this.stopping(ctx, () => runStep(proposalHost(ctx, p), { kind: 'tool', id: e.id, tool: (e as ToolEntry).tool, input }));
    if ('reply' in r) return r.reply;
    const where = proposal ? { proposal } : { revision: p.revision };
    return {
      body: this.fit({ ...where, ...r.step.content }, r.step.ok, p.revision),
      ...(r.step.image ? { images: [{ label: operation, image: r.step.image }] } : {}),
      ...(r.step.ok ? {} : { isError: true })
    };
  }

  /** The result whole, or, when it is too long to send, its start and how to ask for less. */
  private fit(body: Record<string, unknown>, ok = true, revision = 0): Record<string, unknown> {
    if (!ok) return { status: 'refused', ...body };
    const { ok: _ok, ...cut } = JSON.parse(
      serializeResult({ ok: true, ...body, revision: (body.revision as number | undefined) ?? revision })
    ) as Record<string, unknown>;
    return cut;
  }

  private async act({ operation, input = {} }: z.infer<typeof SURFACE.studio_act.schema>, signal: AbortSignal): Promise<Reply> {
    const ctx = await this.ctx(signal);
    const e = this.entry(operation, 'act', ctx.code);
    if (e.kind === 'tool') {
      const { session, opening } = this.open(ctx);
      const p = new Proposal(session, opening, session.state, session.revision, this.macros);
      const r = await this.stopping(ctx, () =>
        runStep(proposalHost(ctx, p), { kind: 'tool', id: e.id, tool: (e as ToolEntry).tool, input })
      );
      if ('reply' in r) return r.reply;
      return {
        body: { status: r.step.ok ? 'done' : 'refused', ...this.fit(r.step.content, r.step.ok, p.revision) },
        ...(r.step.ok ? {} : { isError: true })
      };
    }
    const reply = await this.request(e as GatewayEntry | RequestEntry, input, ctx);
    this.remember();
    const session = this.studio.session();
    if (reply.isError) return reply;
    return { ...reply, body: { status: 'done', ...reply.body, ...(session ? { revision: session.revision } : {}) } };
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
            readTool: (id, toolArgs) => this.read({ operation: id, input: toolArgs }, ctx.signal)
          },
          args.data
        );
      const answer = await e.run(
        {
          request: (channel, ...sent) => {
            due();
            return studio.request(channel, ...sent);
          },
          signal: ctx.signal,
          answers: ctx.answers,
          code: ctx.code,
          opening: ctx.opening ?? '',
          state: () => this.open(ctx).session.state,
          history: () => this.open(ctx).session.historyInfo().entries,
          versions: () => this.open(ctx).session.versionsInfo().list,
          packageReviews: this.packageReviews,
          files: studio.files,
          // Never refused for the call being over: that is when it is asked.
          cancel: (id) => studio.request('project:hostingCancel', id)
        },
        args.data
      );
      const failed = !!answer && typeof answer === 'object' && (answer as { ok?: unknown }).ok === false;
      if (failed) return { body: { status: 'refused', ...without(answer, 'ok'), message: said(answer) }, isError: true };
      return { body: this.fit(plain(answer)) };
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

  private async edit(a: z.infer<typeof SURFACE.studio_edit.schema>, signal: AbortSignal): Promise<Reply> {
    const ctx = await this.ctx(signal);
    const { session, opening } = this.open(ctx);
    const entries = a.changes.map((c) => this.entry(c.operation, 'edit', ctx.code) as ToolEntry | OperationEntry);
    const mode = a.mode ?? (a.proposal ? 'preview' : 'apply');
    if (session.readOnly) return refused(session.readOnly.reason);

    const at = a.revision ?? session.revision;
    const from = a.proposal ? null : at === session.revision ? session.state : this.seen.get(at);
    if (from === undefined)
      return refused(
        `Revision ${at} isn’t one this connection has read lately. The project is at ${session.revision}: read what you are changing again.`,
        {
          revision: session.revision
        }
      );

    if (entries.some((e) => e.kind === 'operation' && e.author)) return this.editorEdit(a, entries, mode, session, opening, ctx);

    if (!a.proposal && mode === 'preview' && this.proposals.size >= MAX_PROPOSALS)
      return refused(`${MAX_PROPOSALS} proposals are open. Apply or discard some first: ${[...this.proposals.keys()].join(', ')}.`);

    const steps = this.steps(a.changes, entries, 0);
    if (typeof steps === 'string') return refused(steps);

    // Something that can only be done on the project itself: made there, held until all of it is in.
    const only = entries.find((e) => e.liveOnly);
    if (only && (mode === 'preview' || a.proposal)) return this.noPreview(only.id);
    if (only) return this.live(a, entries, session, ctx, at);

    const p = a.proposal ? this.proposal(a.proposal) : new Proposal(session, opening, from!, at, this.macros);
    const back = p.mark();
    const outcomes: Array<Record<string, unknown>> = [];
    for (const [i, step] of steps.entries()) {
      // A checked tool is given the revision as the steps before it left it.
      const now = step.kind === 'tool' ? this.toolStep(entries, step, p.revision) : step;
      const r = await this.stopping(ctx, () => runStep(proposalHost(ctx, p, now), now));
      if ('reply' in r) {
        back();
        if (!r.live) return r.reply;
        if (mode === 'preview' || a.proposal) return this.noPreview(step.id, r.live.message);
        ctx.answers.stopped = null;
        return this.live(a, entries, session, ctx, at);
      }
      if (!r.step.ok) {
        back();
        return this.failed(r.step, step.id, i, steps.length, session, a.proposal);
      }
      outcomes.push({ operation: step.id, ...r.step.content });
    }
    if (!p.changed && !p.operations.length)
      return {
        body: { status: 'unchanged', message: 'The project already is as this asks.', revision: session.revision, results: outcomes }
      };
    p.label = a.label ?? (p.label || labelForOps(p.operations, p.state));

    const beyond = this.beyond(a.onlyPages, p.base, p.state, p.operations);
    if (beyond) {
      back();
      return refused(beyond);
    }
    const report = this.report(session, p.base, p.state, p.operations, p.results);
    if (mode === 'preview') {
      if (opening !== this.studio.opening()) return refused(MOVED, { changed: false });
      this.proposals.set(p.id, p);
      return {
        body: this.fit(
          {
            status: 'proposed',
            proposal: p.id,
            label: p.label,
            fromRevision: p.baseRevision,
            saved: false,
            ...report,
            results: outcomes,
            next: 'Nothing is saved. studio_look with this proposal shows it; studio_finish applies or discards it.'
          },
          true,
          session.revision
        )
      };
    }
    const landed = await this.land(p, signal);
    // A proposal that could not land stays open for another look.
    if (a.proposal && !landed.isError) this.proposals.delete(p.id);
    return landed.isError ? landed : { body: this.fit({ ...landed.body, ...report, results: outcomes }, true, session.revision) };
  }

  /** The changes as steps: raw operations that follow each other are sent together, as they may only make sense whole. */
  private steps(
    changes: Array<{ operation: string; input: Record<string, unknown> }>,
    entries: Array<ToolEntry | OperationEntry>,
    revision: number
  ): Step[] | string {
    const steps: Step[] = [];
    for (const [i, e] of entries.entries()) {
      const { input } = changes[i];
      if (e.kind === 'operation') {
        const last = steps.at(-1);
        if (last?.kind === 'operations') {
          last.operations.push(toOperation(e, input));
          if (!last.id.split(', ').includes(e.id)) last.id += `, ${e.id}`;
        } else steps.push({ kind: 'operations', id: e.id, operations: [toOperation(e, input)] });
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
  private async land(p: Proposal, signal: AbortSignal): Promise<Reply> {
    if (p.opening !== this.studio.opening()) return refused('The project this proposal was made in is no longer open.');
    const r = await p.session.landProposal(p.base, p.state, p.label, {
      stillWanted: () => !signal.aborted && this.studio.opening() === p.opening,
      refusal: async (live) => refusedNow(p, live, await this.studio.developerMode())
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
    if (r.unchanged) return { body: { status: 'unchanged', message: 'The project already is as this asks.', revision: r.revision } };
    return {
      body: {
        status: 'applied',
        label: p.label,
        saved: true,
        revision: r.revision,
        fromRevision: p.baseRevision,
        ...(r.merged ? { merged: 'Other work saved since then was kept.' } : {}),
        undo: { steps: 1, ...(r.entryId ? { historyEntry: r.entryId } : {}) }
      }
    };
  }

  /** Changes that can only be made on the project itself, as one held run. */
  private async live(
    a: z.infer<typeof SURFACE.studio_edit.schema>,
    entries: Array<ToolEntry | OperationEntry>,
    session: ProjectSession,
    ctx: CallContext,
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
    return {
      body: this.fit(
        {
          status: 'applied',
          label,
          saved: true,
          revision: outcome.revision,
          fromRevision: at,
          undo: { steps: outcome.entryId ? 1 : 0, ...(outcome.entryId ? { historyEntry: outcome.entryId } : {}) },
          ...this.report(session, outcome.base, outcome.state, outcome.operations, outcome.results),
          results: outcome.steps.map((s, i) => ({ operation: steps[i].id, ...s.content }))
        },
        true,
        outcome.revision
      )
    };
  }

  /** The editor's own operations on collections and entries, sent as the editor sends them. */
  private async editorEdit(
    a: z.infer<typeof SURFACE.studio_edit.schema>,
    entries: Array<ToolEntry | OperationEntry>,
    mode: 'apply' | 'preview',
    session: ProjectSession,
    opening: string,
    ctx: CallContext
  ): Promise<Reply> {
    const mixed = entries.find((e) => !(e.kind === 'operation' && e.author));
    if (mixed) return refused(`${mixed.id} can’t go in the same call as collection and entry operations. Send them as two changes.`);
    if (a.proposal || mode === 'preview')
      return this.noPreview(entries[0].id, 'collections and entries are saved as the editor saves them');
    if (a.onlyPages) return refused('onlyPages doesn’t apply to collection and entry operations, whose lists can be on any page.');
    const base = session.state;
    const from = a.revision ?? session.revision;
    if (from !== session.revision)
      return refused(`The project moved from revision ${from} to ${session.revision}. Read what you are changing again.`, {
        revision: session.revision
      });
    const operations = entries.map((e, i) => toOperation(e as OperationEntry, a.changes[i].input));
    const label = a.label ?? labelForOps(operations, base);
    if (ctx.signal.aborted) return refused('The call was canceled.');
    // The editor's own batches aren't asked about, the author being the one who sends them. An agent isn't the author.
    const comments = commentHostsAfter(base, operations);
    if (comments) {
      const { text: question, choices, allow } = formRoutingQuestion([], { comments });
      const answer = await ctx.answers.ask(question, [...choices]);
      if (answer !== allow) return refused('The user kept it as it is, so nothing was changed.', { changed: false });
    }
    const r = await this.studio.request('project:apply', { operations, expectedRevision: from }, { label, opening });
    if (!r.ok)
      return refused(r.error?.message ?? 'The change was refused.', { code: r.error?.code, changed: false, revision: session.revision });
    this.remember();
    return {
      body: this.fit(
        {
          status: 'applied',
          label,
          saved: true,
          revision: r.revision,
          fromRevision: from,
          undo: { steps: 1 },
          ...this.report(session, base, session.state, operations, r.results ?? []),
          results: r.results ?? []
        },
        true,
        r.revision
      )
    };
  }

  private async finish({ proposal, action, label }: z.infer<typeof SURFACE.studio_finish.schema>, signal: AbortSignal): Promise<Reply> {
    const p = this.proposal(proposal);
    if (action === 'discard') {
      this.proposals.delete(p.id);
      return { body: { status: 'discarded', proposal, saved: false, revision: p.session.revision } };
    }
    if (label) p.label = label;
    const landed = await this.land(p, signal);
    if (landed.isError) return { ...landed, body: { ...landed.body, proposal } };
    this.proposals.delete(p.id);
    return {
      body: this.fit({ ...landed.body, ...this.report(p.session, p.base, p.state, p.operations, p.results) }, true, p.session.revision)
    };
  }

  // -- What a change did ----------------------------------------------------------------------------------------------

  /** Why a change that must stay on `only` doesn't, or null. */
  private beyond(only: string[] | undefined, before: ProjectState, after: ProjectState, operations: Proposal['operations']): string | null {
    if (!only) return null;
    const unknown = only.filter((id) => !Object.hasOwn(before.pages, id) && !Object.hasOwn(after.pages, id));
    if (unknown.length) return `onlyPages names no page of this site: ${unknown.join(', ')}.`;
    const touched = affectedPages(operations, before, after);
    const shared = changedDocuments(before, after).filter((path) => !PAGE_DOC.test(path));
    if (touched === 'all' || shared.length)
      return `Nothing was changed: this reaches beyond the pages in onlyPages, through ${shared.map((path) => documentName(path, after)).join(', ') || 'something every page shares'}. Change the page’s own placement instead, or tell the user what else would change.`;
    const others = [...touched].filter((id) => !only.includes(id));
    return others.length
      ? `Nothing was changed: this would also change ${others.map((id) => pageName(id, before, after)).join(', ')}.`
      : null;
  }

  private report(
    session: ProjectSession,
    before: ProjectState,
    after: ProjectState,
    operations: Proposal['operations'],
    results: unknown[]
  ): Record<string, unknown> {
    const touched = affectedPages(operations, before, after);
    const introduced = introducedDiagnostics(session.documentDiagnostics(before), session.documentDiagnostics(after));
    return {
      changes: describeOps(operations, before, after, results).map((c) => c.label),
      affected: {
        pages: touched === 'all' ? `All ${Object.keys(after.pages).length} pages` : [...touched].map((id) => pageName(id, before, after)),
        documents: changedDocuments(before, after).map((path) =>
          documentName(path, Object.hasOwn(stateIndex(after), path) ? after : before)
        )
      },
      checked: { structure: 'passed', newProblems: introduced.map(problem) },
      notChecked: ['how it looks (studio_look)', 'the whole site before launch (check_launch)']
    };
  }

  // -- studio_look ----------------------------------------------------------------------------------------------------

  private async look(a: z.infer<typeof SURFACE.studio_look.schema>, signal: AbortSignal): Promise<Reply> {
    const ctx = await this.ctx(signal);
    const { session, opening } = this.open(ctx);
    const p = a.proposal ? this.proposal(a.proposal) : new Proposal(session, opening, session.state, session.revision, this.macros);
    if (a.compare && !a.proposal) return refused('compare shows a proposal beside the page as it was. Give the proposal.');
    let pageId = a.pageId;
    if (!pageId) {
      const editor = await this.studio.editor({ report: true });
      pageId = 'now' in editor ? editor.now.page?.id : undefined;
      if (!pageId) return refused('The editor shows no page now. Give a pageId from studio_context.');
    }
    const page = Object.hasOwn(p.state.pages, pageId) ? p.state.pages[pageId] : undefined;
    if (!page) return refused(`There is no page ${pageId}. studio_context lists the pages.`);
    const widths = [...new Set(a.widths ?? [1280, 390])];
    const images: NonNullable<Reply['images']> = [];
    const views: Array<Record<string, unknown>> = [];
    for (const width of widths) {
      const view: Record<string, unknown> = { width };
      const shot = await this.shoot(p.state, opening, pageId, width, signal);
      if ('error' in shot) view.picture = { unavailable: shot.error };
      else {
        const shown = await pagePicture(shot.png, shot.height, a.from ?? 0, a.height ?? 1800);
        view.picture = { pageHeight: shot.height, from: shown.from, to: shown.to };
        images.push({ label: `${a.proposal ? 'Proposed' : 'Saved'}, ${page.title}, ${width} px wide`, image: shown.image });
        if (a.compare) {
          const was = Object.hasOwn(p.base.pages, pageId)
            ? await this.shoot(p.base, opening, pageId, width, signal)
            : { error: 'The page is new.' };
          if ('error' in was) view.compared = { unavailable: was.error };
          else if (was.png.equals(shot.png)) view.compared = 'identical';
          else {
            view.compared = { changed: true, heightBefore: was.height, heightNow: shot.height };
            const old = await pagePicture(was.png, was.height, a.from ?? 0, a.height ?? 1800);
            images.push({ label: `Before, ${page.title}, ${width} px wide`, image: old.image });
          }
        }
      }
      if (a.measure !== false && !signal.aborted) {
        const viewport = width < 600 ? 'phone' : width < 1024 ? 'tablet' : width < 1600 ? 'desktop' : 'wide';
        const host = proposalHost(ctx, p);
        // At the very width pictured, not the one the tool keeps for that kind of screen.
        const inspectLayout: typeof host.inspectLayout = (id, _preset, opts) => host.inspectLayout(id, width, opts);
        const r = await runStep(
          { ...host, inspectLayout },
          {
            kind: 'tool',
            id: 'inspect_layout',
            tool: 'inspect_layout',
            input: { pageId, viewport }
          }
        );
        view.measured = 'width' in r.content ? { ...r.content, width } : r.content;
      }
      views.push(view);
    }
    return {
      body: this.fit(
        {
          ...(a.proposal
            ? { proposal: a.proposal, saved: false, ...(a.compare ? { comparedWithRevision: p.baseRevision } : {}) }
            : { saved: true, revision: p.revision }),
          page: { id: page.id, title: page.title, route: page.route },
          views,
          notChecked: ['other pages', 'hover, menus and motion', 'other browsers']
        },
        true,
        p.revision
      ),
      images,
      ...(images.length ? {} : { isError: true })
    };
  }

  private async shoot(
    state: ProjectState,
    opening: string,
    pageId: string,
    width: number,
    signal: AbortSignal
  ): Promise<{ png: Buffer; height: number } | { error: string }> {
    const runtime = this.studio.runtime();
    if (!this.studio.previewUrl())
      return {
        error:
          runtime.state === 'error' || runtime.state === 'unavailable'
            ? `The preview isn’t running: ${runtime.message}`
            : 'The preview is still starting. Try again in a moment.'
      };
    return onProposalPage({ studio: this.studio }, state, opening, pageId, async (path) => {
      const r = await this.studio.shoot(`${this.studio.previewUrl()}${path}`, width, signal);
      return r.ok ? { png: r.png, height: r.height } : { error: r.detail };
    });
  }
}

const PAGE_DOC = /^siteorigin\/pages\/([^/]+)\.json$/;

/** Comments that would come to load from an address of the author's own, or null: they run in every visitor's browser. */
function commentHostsAfter(base: ProjectState, operations: Proposal['operations']) {
  let after: ProjectState;
  try {
    after = applyOperations(base, operations).state;
  } catch {
    // One that can't be made is refused by the project itself, which says why.
    return null;
  }
  return commentHostChange(base, after);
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

const problem = (d: Diagnostic) => ({
  severity: d.severity,
  message: d.message,
  ...(d.owner ? { owner: d.owner } : {}),
  ...(d.nodeId ? { nodeId: d.nodeId } : {})
});

const stateIndex = (state: ProjectState) => Object.fromEntries(stateToDocs(state));

function changedDocuments(before: ProjectState, after: ProjectState): string[] {
  const [was, now] = [stateToDocs(before), stateToDocs(after)];
  return [...new Set([...was.keys(), ...now.keys()])].filter((path) => was.get(path) !== now.get(path));
}

function affectedPages(operations: Proposal['operations'], before: ProjectState, after: ProjectState): Set<string> | 'all' {
  const [was, now] = [pagesTouched(operations, before), pagesTouched(operations, after)];
  if (was === 'all' || now === 'all') return 'all';
  // And any page changed along with them (a page's other language, linked to it).
  // The mark that its translation has something to check again is the author's note, not a change to the page.
  const shown = (state: ProjectState, id: string) =>
    Object.hasOwn(state.pages, id) ? JSON.stringify({ ...state.pages[id], translationReview: undefined }) : '';
  const along = changedDocuments(before, after)
    .flatMap((path) => PAGE_DOC.exec(path)?.[1] ?? [])
    .filter((id) => shown(before, id) !== shown(after, id));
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

/** The canvas as an agent reads it, with the selection in the form `target` takes. */
function editorNow(now: Extract<Awaited<ReturnType<Studio['editor']>>, { now: unknown }>['now']): Record<string, unknown> {
  const { selection, page, width, mode, scheme } = now;
  const { owner, nodeId, partId, itemPath, instancePath } = selection ?? {};
  return {
    page: page ?? null,
    selected: selection
      ? {
          target: {
            ...(owner!.kind === 'page' ? { pageId: owner!.id } : { owner }),
            // Inside a placed component, the placement is what a page edit names, with the part of it.
            nodeId: instancePath?.[0] ?? nodeId,
            ...(partId ? { partId } : {}),
            ...(itemPath?.length ? { itemId: itemPath.at(-1) } : {})
          }
        }
      : null,
    width,
    mode,
    scheme
  };
}
