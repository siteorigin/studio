/** The catalogue's own operations: what neither the assistant's tools nor the editor's requests answer whole. */
import { z } from 'zod';
import { TARGET } from './surface';
import { libraryImage } from '@agent/asset-tools';
import { TOOL_ARGS } from '@agent/tool-args';
import { selectionOf } from './agent-tools';
import { auditSummary, layoutSummary } from './reports';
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
    id: 'check_job',
    title: 'Ask about a long call',
    summary: 'The result of a call that answered "running", waited for up to 40 seconds.',
    effect: 'read',
    area: 'app',
    anywhere: true,
    schema: z.object({ job: z.string() }).strict(),
    run: (c, i) => c.gateway.job(i.job)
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
    title: 'List History',
    summary: 'The project’s Undo steps, newest first: what each did, who made it, and what Undo would take back next.',
    effect: 'read',
    area: 'version',
    keywords: ['undo', 'changes', 'recent'],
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
      const { list, problem } = c.open().session.versionsInfo();
      return {
        body: {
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
      'Show the author a saved page or select a target in its Inspector. Set a viewport, color scheme, mode or Component Studio preview. Changes nothing on the site.',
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
      'handoff'
    ],
    related: ['studio_look'],
    schema: TOOL_ARGS.set_preview
      .pick({ viewport: true, width: true, scheme: true, mode: true })
      .extend({
        pageId: z.string().min(1).optional().describe('A saved page. With a shared target, choose a page showing it.'),
        target: TARGET.optional().describe(
          'An element on a page or in its header or footer. Selects it and opens the Inspector in Edit mode.'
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
      if (i.studio && (target || i.pageId)) return no('Choose either Component Studio or a page target.');
      const reveal = target ? selectionOf(target) : undefined;
      if (typeof reveal === 'string') return no(reveal);
      const r = await c.studio.editor({ ...i, ...(reveal ? { reveal } : {}), report: true }, c.ctx.signal);
      if ('error' in r) return no(r.error);
      const { selection, ...shown } = r.now;
      const selected = await selectedNow(session.state, selection);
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
      'Check the saved project and code, audit SEO, report the last export’s speed measurements and inspect pages at phone and desktop widths. Publishes nothing. Pass the revision as checked to publish_website or push_to_git.',
    effect: 'read',
    area: 'check',
    keywords: ['launch', 'ready', 'publish', 'prepare', 'go', 'live', 'audit'],
    related: ['publish_website', 'validate_project', 'export_website'],
    schema: z
      .object({ pages: z.array(z.string()).max(12).optional().describe('Pages to measure. Left out: the first 6 published ones.') })
      .strict(),
    run: async (c, i) => {
      const { session } = c.open();
      const { revision, state } = session;
      const published = state.site.pageOrder.map((id) => state.pages[id]).filter((p) => !p.draft);
      const chosen = [...new Set(i.pages ?? published.slice(0, 6).map((p) => p.id))];
      const missing = chosen.filter((id) => !Object.hasOwn(state.pages, id));
      if (missing.length)
        return {
          isError: true,
          body: {
            status: 'refused',
            message: `Unknown page IDs: ${missing.join(', ')}. Read studio_context for the page IDs.`,
            published: false
          }
        };
      const part = async (operation: string, input: Record<string, unknown> = {}) =>
        auditSummary(operation, input, (await c.readTool(operation, input)).body);
      const [project, seo, speed] = [
        await part('validate_project', { profile: 'project' }),
        await part('audit_seo'),
        await part('audit_performance')
      ];
      const layout: Array<Record<string, unknown>> = [];
      for (const pageId of chosen)
        for (const viewport of ['phone', 'desktop']) {
          c.ctx.signal.throwIfAborted();
          const { revision: _r, projectId: _project, ...found } = (await c.readTool('inspect_layout', { pageId, viewport })).body;
          layout.push(layoutSummary({ pageId, viewport, ...found }, Math.floor(11000 / (chosen.length * 2))));
        }
      const unmeasured = published.filter((p) => !chosen.includes(p.id)).map((p) => p.title);
      const drafts = Object.values(state.pages).filter((p) => p.draft);
      const moved = session.revision !== revision;
      const someNames = (names: string[]) => names.slice(0, 6).map((name) => name.slice(0, 80));
      const rest = Math.max(0, unmeasured.length - 6);
      return {
        body: {
          revision,
          published: false,
          ...(moved
            ? { stale: `The project changed to revision ${session.revision} while this ran. Run it again before publishing.` }
            : {}),
          pages: {
            published: published.length,
            drafts: someNames(drafts.map((p) => p.title)),
            ...(drafts.length > 6 ? { moreDrafts: drafts.length - 6 } : {})
          },
          project,
          seo,
          speed,
          layout,
          notChecked: [
            ...(speed.status === 'not_measured' || speed.stale || speed.error ? ['current speed (export_website measures it)'] : []),
            ...(project.error ? ['project validation'] : []),
            ...(seo.error ? ['SEO'] : []),
            ...layout.filter((v) => v.error || v.status === 'refused' || !v.report).map((v) => `the ${v.viewport} layout of ${v.pageId}`),
            ...(unmeasured.length
              ? [`the layout of ${someNames(unmeasured).join(', ')}${rest ? ' and ' + rest + ' more pages' : ''}`]
              : []),
            'whether what the words say is true',
            'real devices and other browsers',
            'the live website'
          ]
        }
      };
    }
  })
];
