/** The catalogue's own operations: what neither the assistant's tools nor the editor's requests answer whole. */
import { z } from 'zod';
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
    summary: 'Turn the user’s editor to a page, width, color scheme or mode, so they see what you mean. Changes nothing on the site.',
    effect: 'act',
    area: 'app',
    keywords: ['open', 'page', 'navigate', 'preview', 'viewport', 'phone'],
    related: ['studio_look'],
    schema: z
      .object({
        pageId: z.string().optional(),
        width: z.number().int().min(240).max(2560).optional(),
        scheme: z.enum(['system', 'light', 'dark']).optional(),
        mode: z.enum(['edit', 'preview']).optional()
      })
      .strict(),
    run: async (c, i) => {
      c.open();
      const r = await c.studio.editor({ ...i, report: true });
      return 'error' in r
        ? { body: { status: 'refused', message: r.error }, isError: true }
        : { body: { shows: r.now, changed: r.changed, refused: r.refused } };
    }
  }),
  own({
    id: 'check_launch',
    title: 'Check the site before launch',
    summary:
      'Run every check a launch needs on the saved site: problems, code, SEO, speed, and pages measured at phone and desktop widths. Publishes nothing. Its revision is what publish_website takes.',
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
      const published = Object.values(state.pages).filter((p) => !p.draft);
      const chosen = i.pages ?? published.slice(0, 6).map((p) => p.id);
      const part = async (id: string, input: Record<string, unknown> = {}) => (await c.readTool(id, input)).body;
      const [project, seo, speed] = [await part('validate_project'), await part('audit_seo'), await part('audit_performance')];
      const layout: Array<Record<string, unknown>> = [];
      for (const pageId of chosen)
        for (const viewport of ['phone', 'desktop']) {
          if (c.ctx.signal.aborted) break;
          const { revision: _r, ...found } = await part('inspect_layout', { pageId, viewport });
          layout.push({ pageId, viewport, ...found });
        }
      const unmeasured = published.filter((p) => !chosen.includes(p.id)).map((p) => p.title);
      const drafts = Object.values(state.pages).filter((p) => p.draft);
      const moved = session.revision !== revision;
      return {
        body: {
          revision,
          published: false,
          ...(moved
            ? { stale: `The project changed to revision ${session.revision} while this ran. Run it again before publishing.` }
            : {}),
          pages: { published: published.length, drafts: drafts.map((p) => p.title) },
          project,
          seo,
          speed,
          layout,
          notChecked: [
            ...(unmeasured.length ? [`the layout of ${unmeasured.join(', ')}`] : []),
            'whether what the words say is true',
            'real devices and other browsers',
            'the live website'
          ]
        }
      };
    }
  })
];
