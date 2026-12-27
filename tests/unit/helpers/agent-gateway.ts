/** A real project session behind a stand-in for the app, for the agent gateway's tests. */
import { mkdtempSync, rmSync } from 'node:fs';
import type { LiveNotes } from '@shared/live/notes';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { createStarterState } from '@catalogue/starters';
import type { ProjectState } from '@shared/types';
import { Gateway, type Reply } from '../../../src/main/agent-gateway/gateway';
import type { Question } from '../../../src/main/agent-gateway/signals';
import type { Studio } from '../../../src/main/agent-gateway/studio';
import { ProjectSession } from '../../../src/main/project/session';

export interface Rig {
  session: ProjectSession;
  studio: Studio;
  gateway: Gateway;
  /** Every request the gateway made of the app. */
  requests: Array<{ channel: string; args: unknown[] }>;
  call(tool: string, args?: unknown, signal?: AbortSignal): Promise<Reply>;
  settings: { developerMode: boolean; opening: string | null };
  /** What Studio asked the author in its window. */
  asked: Question[];
  /** The author, who closes every question until a test has them answer. */
  author: { answer: (q: Question, signal: AbortSignal) => string | null | Promise<string | null> };
}

const rigs: Array<{ session: ProjectSession; dir: string }> = [];
export async function closeRigs(): Promise<void> {
  for (const { session, dir } of rigs.splice(0)) {
    await session.close().catch(() => undefined);
    rmSync(dir, { recursive: true, force: true });
  }
}

/** Answers for the requests a test expects; any other is refused by name. */
export type Answering = Partial<Record<string, (...args: never[]) => unknown>>;

export async function rig(opts: { answers?: Answering; patience?: number; askFor?: number; state?: ProjectState } = {}): Promise<Rig> {
  const dir = mkdtempSync(join(tmpdir(), 'agent-gateway-'));
  const session = await ProjectSession.create(join(dir, 'site'), opts.state ?? createStarterState('business', 'Coast', false));
  rigs.push({ session, dir });
  const settings: Rig['settings'] = { developerMode: false, opening: 'opening-1' };
  const requests: Rig['requests'] = [];
  const asked: Question[] = [];
  const author: Rig['author'] = { answer: () => null };
  const prepared = new Map<string, ProjectState>();
  // Give each distinct set of pages a stable, well-separated colour in this
  // session. Random IDs in a hash could trigger the camera's faint-change
  // retries, or even make two different documents look identical.
  const colours = new Map<string, number>();
  let keys = 0;
  const studio: Studio = {
    version: '0.0.0-test',
    session: () => (settings.opening ? session : null),
    opening: () => settings.opening,
    developerMode: async () => settings.developerMode,
    localAssistant: () => ({ error: 'Studio One is not running.' }),
    runHost: () => ({
      session: session as never,
      compileAll: async () => [],
      inspectLayout: async () => ({ issues: [] }),
      controlPreview: async () => ({ error: 'none' })
    }),
    compile: async () => [],
    preparePage: async (state) => {
      const key = `k${++keys}`;
      prepared.set(key, state);
      return { ok: true, key, path: `/${key}` };
    },
    releasePage: async (key) => prepared.delete(key),
    keepPreview: () => () => {},
    previewUrl: () => 'http://preview',
    previewScheme: () => undefined,
    inspectPage: async () => ({ issues: [] }),
    inspectComponent: async () => [],
    outline: async () => ({ ok: false, reason: 'failed', detail: 'The test page has no outline.' }),
    copiesMade: async () => undefined,
    imageCopy: async () => ({ ok: false, unreadable: false }),
    // A page's picture stands for its documents: the same site gives the same picture.
    shoot: async (url, width) => {
      const state = prepared.get(url.split('/').at(-1)!)!;
      const pages = JSON.stringify(state.pages);
      const colour = colours.get(pages) ?? colours.size;
      colours.set(pages, colour);
      const background = { r: (colour & 15) * 17, g: ((colour >> 4) & 15) * 17, b: ((colour >> 8) & 15) * 17 };
      const png = await sharp({ create: { width, height: 1000, channels: 3, background } })
        .png()
        .toBuffer();
      return { ok: true, png, height: 1000, copy: null };
    },
    webPages: () => {
      throw new Error('no web in tests');
    },
    inspectWebsite: async () => ({ ok: false, reason: 'stopped', message: 'no web in tests' }) as never,
    editor: async () => {
      const page = Object.values(session.state.pages)[0];
      return {
        now: {
          width: 1280,
          preset: null,
          scheme: 'system',
          mode: 'edit',
          darkPalette: false,
          page: { id: page.id, title: page.title, route: page.route },
          selection: null
        },
        changed: [],
        refused: []
      };
    },
    runtime: () => ({ state: 'ready', url: 'http://preview' }),
    hold: () => undefined,
    askAuthor: async (q, signal) => {
      asked.push(q);
      return author.answer(q, signal);
    },
    files: {
      exportWebsite: async () => ({ ok: true }),
      exportProject: async () => ({ ok: true }),
      saveProposalReview: async () => {
        throw new Error('Unexpected review file in this test.');
      },
      exportReviewSheet: async () => ({ ok: true }),
      exportComponent: async () => ({ ok: true }),
      importComponent: async () => ({ ok: true })
    },
    request: (async (channel: string, ...args: unknown[]) => {
      requests.push({ channel, args });
      const answer = opts.answers?.[channel];
      if (channel === 'project:stepHistory' && !answer) return session.stepTo(...(args.slice(0, 3) as Parameters<typeof session.stepTo>));
      if (channel === 'project:restoreVersion' && !answer)
        return session.restoreVersion(...(args.slice(0, 3) as Parameters<typeof session.restoreVersion>));
      if (!answer) throw new Error(`Not answered in this test: ${channel}`);
      const result = await answer(...(args as never[]));
      // Match the controller's synchronous view of the notes it just read.
      if (channel === 'notes:list') session.notesKnown = () => (result as LiveNotes | null)?.notes ?? null;
      return result;
    }) as Studio['request']
  };
  const gateway = new Gateway(studio, {
    ...(opts.patience === undefined ? {} : { patience: opts.patience }),
    ...(opts.askFor === undefined ? {} : { askFor: opts.askFor })
  });
  // Ordinary test calls use the opening and revision an agent would read. Tests of missing fields call gateway.call directly.
  const { projectId } = (await gateway.call('studio_context', {}, new AbortController().signal)).body;
  return {
    session,
    studio,
    gateway,
    requests,
    settings,
    asked,
    author,
    call: (tool, args, signal = new AbortController().signal) => {
      const input = args as Record<string, unknown>;
      if (tool === 'studio_edit' && !input?.proposal)
        return gateway.call(tool, { projectId, revision: session.revision, ...input }, signal);
      if (tool === 'studio_act') return gateway.call(tool, { projectId, ...input }, signal);
      return gateway.call(tool, args, signal);
    }
  };
}

/** The first element of page `pageId` that `match` picks. */
export function findNode(
  state: ProjectState,
  pageId: string,
  match: (node: { id: string; kind: string } & Record<string, unknown>) => boolean
) {
  const page = state.pages[pageId] as unknown as { nodes: Record<string, { id: string; kind: string } & Record<string, unknown>> };
  return Object.values(page.nodes).find(match);
}

/** The gateway consults the host, even if the stored binding names the site already. */
export function hostingAnswers(name = 'coast') {
  const connectionId = 'hc_' + 'a'.repeat(24);
  const site = { id: 'coast', name, kind: 'site', accountId: 'team', url: 'https://coast.example' };
  return {
    'project:hostingBinding': () => ({
      ok: true,
      binding: {
        id: 'b1',
        provider: 'netlify',
        siteId: site.id,
        siteName: name,
        mode: 'static',
        kind: site.kind,
        accountId: site.accountId,
        connectionId
      }
    }),
    'project:hostingListSites': () => ({ ok: true, connectionId, accounts: [{ id: site.accountId, name: 'Team' }], sites: [site] })
  };
}
