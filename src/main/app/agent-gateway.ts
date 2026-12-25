/**
 * The agent gateway (src/main/agent-gateway) in the running app: the open project, its preview and the editor's own
 * requests given to agents on this computer that the user has let connect in Settings.
 */
import { existsSync, promises as fs } from 'node:fs';
import { join } from 'node:path';
import { app } from 'electron';
import type { AgentAccess } from '@shared/api';
import { compileProject } from '../compile';
import { errorText } from '../main-errors';
import { loadSettings } from '../settings';
import { createWebPageHost } from '../web-page/host';
import { GatewayServer } from '../agent-gateway/server';
import type { Studio } from '../agent-gateway/studio';
import { compileCacheFor, compileWorkers, liveRunHost, webPageParser } from './assistant';
import { inspectionScheme, layoutInspector, reviewShooter, websiteInspector } from './inspection';
import { handle } from './ipc/handle';
import { here } from './launch';
import { controlPreview } from './preview-requests';
import { controller } from './services';

/** The run an agent's change holds the project with, while it is made on the project itself. */
let held: string | null = null;
let stopHeld: (() => void) | undefined;
const assistantBusy = controller.aiBusy;
const assistantRun = controller.aiRunId;
controller.aiBusy = () => held !== null || assistantBusy();
controller.aiRunId = () => held ?? assistantRun();

/** The editor's Stop, for an agent's change: whether `runId` was one. */
export function stopAgentRun(runId: string): boolean {
  if (held === null || held !== runId) return false;
  stopHeld?.();
  return true;
}

const nothingThere = (path: string) => {
  if (existsSync(path)) throw new Error(`There is already something at ${path}. Choose a path that isn’t used yet.`);
};

const studio: Studio = {
  version: app.getVersion(),
  session: () => (controller.isClosing ? null : controller.session),
  opening: () => (controller.session && !controller.isClosing ? controller.openingKey : null),
  developerMode: async () => (await loadSettings()).settings.developerMode,
  runHost: liveRunHost,
  compile: (session, state) =>
    compileProject(state, undefined, { cache: compileCacheFor(session), offload: (files) => compileWorkers.compile(files) }),
  preparePage: (state, pageId, opening) => controller.prepareDraftPage(state, pageId, opening),
  releasePage: (key) => controller.releaseComponentPreview(key).catch(() => undefined),
  previewUrl: () => controller.previewServerUrl(),
  inspectPage: (request, signal, target) =>
    layoutInspector.inspect({ ...request, scheme: request.scheme ?? inspectionScheme(undefined) }, signal, undefined, target),
  shoot: (url, width, signal) => reviewShooter.shoot(url, width, signal, { mounts: true }),
  webPages: (signal) => createWebPageHost(signal, { parser: webPageParser }),
  inspectWebsite: (url, signal) => websiteInspector.inspect(url, { signal, picture: true }),
  editor: (settings) => controlPreview(settings, controller.openingKey ?? ''),
  runtime: () => controller.runtimeStatus(),
  hold(id, stop) {
    held = id;
    stopHeld = stop;
    controller.broadcast();
    if (id === null) controller.aiEnded();
  },
  request: handle.invoke,
  files: {
    // A folder this project exported before is updated in place; the controller refuses any other that is there.
    async exportWebsite(path, format) {
      if (format === 'zip') nothingThere(path);
      return controller.buildStaticTo(path, format, undefined, undefined, { fresh: true });
    },
    async exportProject(path, format, { publishedOnly }) {
      nothingThere(path);
      return controller.exportSourceTo(path, format, undefined, { publishedOnly, fresh: true });
    },
    async exportComponent(definitionId, path) {
      nothingThere(path);
      return controller.exportComponent(definitionId, path, true);
    },
    importComponent: (path, trust) => controller.importComponent(path, false, trust)
  }
};

const server = new GatewayServer({
  studio,
  userData: app.getPath('userData'),
  changed: () => controller.send('agents:changed', server.connections()),
  log: (message) => console.info(`Agent gateway: ${message}`)
});

let failed: string | null = null;

/** Let agents connect, or stop and disconnect them. A failure is Settings' to say, never the app's to stop for. */
export async function allowAgents(on: boolean): Promise<void> {
  try {
    await server.allow(on);
    failed = null;
  } catch (e) {
    failed = errorText(e);
    console.warn('The agent gateway could not start:', failed);
  }
}

/** The app is quitting: agents are disconnected, and nothing is left listening. */
export const closeAgentGateway = (): Promise<void> => server.close().catch(() => undefined);
export const agentGatewayOpen = (): boolean => server.open;

/**
 * The script an agent's program runs. An AppImage's files are at a new path each time it starts, so there the script is
 * copied to the app's data folder and run by the AppImage itself.
 */
async function bridgeScript(): Promise<string> {
  const shipped = join(here, 'siteorigin.mjs').replace(/app\.asar(?=[\\/])/, 'app.asar.unpacked');
  if (!process.env.APPIMAGE) return shipped;
  const copy = join(app.getPath('userData'), 'siteorigin.mjs');
  // Put in place whole: an agent's program may be starting it now.
  const next = `${copy}.${process.pid}.tmp`;
  await fs.copyFile(shipped, next);
  await fs.rename(next, copy);
  return copy;
}

/** What Settings shows: the configuration most agents take, and who is connected. */
export async function agentAccess(): Promise<AgentAccess> {
  const userData = app.getPath('userData');
  const config = {
    mcpServers: {
      'siteorigin-studio': {
        command: process.env.APPIMAGE ?? process.execPath,
        args: [await bridgeScript(), 'mcp', '--studio'],
        env: {
          ELECTRON_RUN_AS_NODE: '1',
          // Always said: the agent's program may have an environment that points elsewhere.
          SITEORIGIN_USER_DATA: userData
        }
      }
    }
  };
  return { config: JSON.stringify(config, null, 2), connected: server.connections(), failed };
}
