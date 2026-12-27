/** The catalogue's own operations: what neither the assistant's tools nor the editor's requests answer whole. */
import { z } from 'zod';
import { TARGET } from './surface';
import { feedbackRequest } from './preparation/feedback';
import { checkGuide, reviewFeedback } from './preparation/local';
import { guideRequest } from './preparation/args';
import { proposalReview } from './review-args';
import { libraryImage } from '@agent/asset-tools';
import { TOOL_ARGS } from '@agent/tool-args';
import { selectionOf } from './agent-tools';
import { auditSummary, launchTargets, layoutSummary } from './reports';
import { selectedNow } from './targets';
import type { Entry } from './catalogue';
import type { Gateway, Reply } from './gateway';
import type { Studio } from './studio';
import type { CallContext } from './work';
import type { ProjectSession } from '../project/session';

export interface OwnContext {
  gateway: Gateway;
  studio: Studio;
  open(): { session: ProjectSession; opening: string };
  ctx: CallContext;
  readTool(id: string, input: Record<string, unknown>): Promise<Reply>;
}

export interface GatewayEntry extends Entry {
  kind: 'gateway';
  run(c: OwnContext, input: unknown): Promise<Reply>;
}

const own = <S extends z.ZodType>(
  e: Omit<GatewayEntry, 'kind' | 'schema' | 'run'> & { schema: S; run(c: OwnContext, input: z.infer<S>): Promise<Reply> }
): GatewayEntry => ({
  ...e,
  kind: 'gateway',
  run: (c, input) => e.run(c, input as z.infer<S>)
});

export const GATEWAY_ENTRIES: GatewayEntry[] = [
  own({
    id: 'prepare_feedback',
    title: 'Review requested edits in pinned feedback',
    summary:
      'Check open comments for exact wording requests. Returns suggested changes and pending decisions. No model or runbook service needed.',
    effect: 'read',
    area: 'review',
    keywords: ['feedback', 'pinned', 'notes', 'pin', 'reviewer', 'replacements', 'decisions'],
    related: ['list_notes', 'revise_site_text', 'export_proposal_review'],
    schema: feedbackRequest,
    run: (c, i) => reviewFeedback(c.gateway.preparation(c.ctx), i)
  }),
  own({
    id: 'prepare_guide',
    title: 'Check a guide against the open project',
    summary:
      'Resolve a suggested template or a retained plan locally. Returns checks and a preview request. Does not open a proposal or contact a service.',
    effect: 'read',
    area: 'review',
    keywords: ['template', 'runbook', 'task', 'fields', 'reuse'],
    related: ['prepare_feedback', 'find_section'],
    schema: guideRequest,
    run: (c, i) => checkGuide(c.gateway.preparation(c.ctx), i)
  }),
  own({
    id: 'export_proposal_review',
    title: 'Compare a draft for client review',
    summary:
      'Save current and proposed changes side by side in a new offline HTML file. Only selected pages are compared. No edits are applied and nothing is sent.',
    effect: 'act',
    area: 'review',
    keywords: ['export', 'compare', 'proposal', 'before', 'after', 'draft', 'approval', 'offline', 'html', 'client', 'feedback', 'proof'],
    related: ['export_review_sheet', 'capture_review_edition'],
    schema: proposalReview,
    run: (c, i) => c.gateway.exportProposalReview(c.ctx, i)
  }),
  own({
    id: 'check_job',
    title: 'Check a running job',
    keywords: ['pending', 'progress', 'request', 'status', 'result', 'long', 'waiting', 'poll'],
    summary: 'The result of a call that answered "running", waited for up to 40 seconds.',
    effect: 'read',
    area: 'app',
    anywhere: true,
    schema: z.object({ job: z.string() }).strict(),
    related: ['cancel_job'],
    run: (c, i) => c.gateway.job(i.job, c.ctx.signal)
  }),
  own({
    id: 'cancel_job',
    title: 'Stop a long call',
    summary:
      'Request cancellation of a running or queued job on this connection. Work already completed is kept. Use check_job for the final outcome.',
    effect: 'act',
    area: 'app',
    anywhere: true,
    keywords: ['cancel', 'stop', 'running', 'waiting', 'pending', 'queued', 'abort'],
    related: ['check_job'],
    schema: z.strictObject({ job: z.string().min(1) }),
    run: async (c, i) => c.gateway.cancelJob(i.job)
  }),
  own({
    id: 'view_asset',
    title: 'See a library image',
    summary:
      'Look at a picture by assetId before placing it or writing alt text. Returns a small preview stripped of file metadata, with transparency preserved. Animated images show their first frame.',
    area: 'media',
    effect: 'read',
    keywords: ['image', 'picture', 'photo', 'thumbnail', 'logo', 'preview', 'alt', 'describe'],
    related: ['search_assets', 'set_content', 'asset.update'],
    schema: z.object({ assetId: z.string().min(1) }).strict(),
    run: async (c, { assetId }) => {
      const { session } = c.open();
      const { state, revision } = session;
      const asset = libraryImage(state, assetId);
      const no = (message: string) => ({ body: { status: 'refused', message }, isError: true });
      if (!asset) return no('No such image in this project. Use search_assets and give the assetId of an image.');
      const { signal } = c.ctx;
      const result = await c.studio.imageCopy(session.dir, asset, signal);
      signal.throwIfAborted();
      const current = libraryImage(c.open().session.state, assetId);
      if (!current || current.hash !== asset.hash || current.file !== asset.file || (!result.ok && result.changed))
        return no('The picture changed while Studio was reading it. Check Assets and read it again.');
      if (!result.ok) return no('Studio could not make a preview. Check the image file in Assets.');
      const { width, height, mime, data } = result.copy;
      return {
        body: { revision, assetId, name: asset.name, preview: { width, height, mime } },
        images: [
          {
            label: asset.name || 'Library image',
            image: { mediaType: mime, data: data.toString('base64'), bytes: data.length, width, height }
          }
        ]
      };
    }
  }),
  own({
    id: 'list_history',
    title: 'List recent edits in History',
    summary: 'The project’s Undo steps, newest first: what each did, who made it, and what Undo would take back next.',
    effect: 'read',
    area: 'version',
    keywords: ['undo', 'changes', 'recent', 'edits', 'changed'],
    related: ['undo', 'redo', 'list_versions'],
    schema: z.object({ limit: z.number().int().min(1).max(100).default(20) }).strict(),
    run: async (c, i) => {
      const { session } = c.open();
      const h = session.historyInfo();
      return {
        body: {
          revision: session.revision,
          canUndo: h.canUndo,
          nextUndo: h.canUndo ? h.undoLabel : null,
          canRedo: h.canRedo,
          nextRedo: h.canRedo ? h.redoLabel : null,
          steps: h.entries
            .toReversed()
            .slice(0, i.limit)
            .map(({ id, label, source, time, applied }) => ({ id, label, by: source, time, ...(applied ? {} : { undone: true }) }))
        }
      };
    }
  }),
  own({
    id: 'list_versions',
    title: 'List saved versions',
    summary: 'The versions of the whole site saved by name, newest first.',
    effect: 'read',
    area: 'version',
    keywords: ['snapshot', 'backup'],
    related: ['review_version', 'restore_version', 'save_version'],
    schema: z.object({}).strict(),
    run: async (c) => {
      const { session } = c.open();
      const { list, problem } = session.versionsInfo();
      return {
        body: {
          revision: session.revision,
          versions: list.map(({ id, name, time, auto, pinned, pages }) => ({
            id,
            name,
            time,
            pages,
            ...(auto ? { savedByStudio: true } : {}),
            ...(pinned ? { pinned } : {})
          })),
          ...(problem ? { problem } : {})
        }
      };
    }
  }),
  own({
    id: 'show_in_editor',
    title: 'Show something in the editor',
    summary:
      'Show a saved page, select a target in the Inspector or hand the selection to Studio’s assistant. Set a viewport, color scheme, mode or Component Studio preview. Changes nothing on the site.',
    effect: 'act',
    area: 'app',
    keywords: [
      'open',
      'page',
      'navigate',
      'preview',
      'viewport',
      'phone',
      'select',
      'reveal',
      'highlight',
      'scroll',
      'inspector',
      'assistant',
      'chat',
      'handoff',
      'myself',
      'canvas'
    ],
    related: ['studio_look'],
    schema: TOOL_ARGS.set_preview
      .pick({ viewport: true, width: true, scheme: true, mode: true })
      .extend({
        pageId: z.string().min(1).optional().describe('A saved page. With a shared target, choose a page showing it.'),
        target: TARGET.optional().describe('An element on a page or in its header or footer. Selects it in Edit mode.'),
        panel: z
          .enum(['inspector', 'assistant'])
          .optional()
          .describe(
            'With target. Defaults to inspector. The assistant opens chat for the author without sending anything or changing Ask or Edit.'
          ),
        studio: TOOL_ARGS.set_preview.shape.studio
          .unwrap()
          .extend({ definitionId: z.string().min(1).describe('The component currently open in Component Studio, from studio_context.') })
          .optional()
      })
      .strict(),
    run: async (c, { target, ...i }) => {
      const { session } = c.open();
      const no = (message: string) => ({ body: { status: 'refused', message }, isError: true });
      if (i.width !== undefined && i.viewport) return no('Give width or viewport, not both.');
      if (i.panel && !target) return no('Give a target to show in this panel.');
      if (i.studio && (target || i.pageId)) return no('Choose either Component Studio or a page target.');
      const reveal = target ? selectionOf(target) : undefined;
      if (typeof reveal === 'string') return no(reveal);
      const r = await c.studio.editor({ ...i, ...(reveal ? { reveal } : {}), report: true }, c.ctx.signal);
      if ('error' in r) return no(r.error);
      const { selection, selectionText, ...shown } = r.now;
      const selected = await selectedNow(session.state, selection, selectionText);
      if (c.ctx.opening !== c.studio.opening()) return no('The project changed while showing this page. Read studio_context again.');
      const details = { shows: { ...shown, selected }, changed: r.changed, refused: r.refused };
      if (!r.refused.length) return { body: details };
      const partial = r.changed.length > 0;
      return {
        body: { status: partial ? 'partial' : 'refused', message: r.refused.map((f) => f.reason).join(' '), ...details },
        isError: !partial
      };
    }
  }),
  own({
    id: 'check_launch',
    title: 'Check the site before launch',
    summary:
      'Check the saved project and code, audit SEO, report the last export’s speed measurements and inspect pages, entries and archives at phone and desktop widths. Publishes nothing. Pass the revision as checked to publish_website or push_to_git.',
    effect: 'read',
    area: 'check',
    keywords: ['launch', 'ready', 'publish', 'prepare', 'go', 'live', 'audit', 'preflight'],
    related: ['publish_website', 'validate_project', 'export_website'],
    schema: z
      .object({
        pages: z
          .array(z.string().min(1))
          .max(12)
          .optional()
          .describe(
            'Page IDs, entry IDs or public addresses, including archive pages. By default Studio samples up to 6 published pages, entries and archives in total.'
          )
      })
      .strict(),
    run: async (c, i) => {
      await c.studio.copiesMade();
      c.ctx.signal.throwIfAborted();
      const { session } = c.open();
      const { revision, state } = session;
      const targets = launchTargets(state, i.pages);
      if ('error' in targets) return { isError: true, body: { status: 'refused', message: targets.error, published: false } };
      const { chosen } = targets;
      // Never combine measurements from different revisions into one launch report.
      const read = async (operation: string, input: Record<string, unknown>) => {
        const result = await c.readTool(operation, input);
        if (session.revision !== revision) throw new Error('The project changed during the launch check.');
        return result.body;
      };
      try {
        const part = async (operation: string, input: Record<string, unknown> = {}) => {
          const { projectId: _project, ...result } = await read(operation, input);
          return auditSummary(operation, input, result);
        };
        const [project, seo, speed] = [
          await part('validate_project', { profile: 'project' }),
          await part('audit_seo'),
          await part('audit_performance')
        ];
        const layout: Array<Record<string, unknown>> = [];
        for (const pageId of chosen)
          for (const viewport of ['phone', 'desktop']) {
            c.ctx.signal.throwIfAborted();
            const { revision: _r, projectId: _project, ...found } = await read('inspect_layout', { pageId, viewport });
            layout.push(layoutSummary({ pageId, viewport, ...found }, Math.floor(11000 / (chosen.length * 2))));
          }
        return {
          body: {
            revision,
            published: false,
            ...targets.counts,
            project,
            seo,
            speed,
            layout,
            notChecked: [
              ...(speed.status === 'not_measured' || speed.stale || speed.error ? ['current speed (export_website measures it)'] : []),
              ...(project.error ? ['project validation'] : []),
              ...(seo.error ? ['SEO'] : []),
              ...layout.filter((v) => v.error || v.status === 'refused' || !v.report).map((v) => `the ${v.viewport} layout of ${v.pageId}`),
              ...targets.notChecked,
              'whether what the words say is true',
              'real devices and other browsers',
              'the live website'
            ]
          }
        };
      } catch (err) {
        if (c.ctx.signal.aborted || c.ctx.opening !== c.studio.opening() || session.revision === revision) throw err;
        return {
          isError: true,
          body: {
            status: 'refused',
            revision,
            currentRevision: session.revision,
            published: false,
            message: 'The project changed during the launch check. Run check_launch again before publishing.'
          }
        };
      }
    }
  })
];
