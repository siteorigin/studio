/**
 * The agent gateway (src/main/agent-gateway) in the running app: the open project, its preview and the editor's own
 * requests given to agents on this computer that the user has let connect in Settings.
 */
import { existsSync, promises as fs } from 'node:fs';
import { join } from 'node:path';
import { app, dialog } from 'electron';
import type { AgentAccess } from '@shared/api';
import { compileProject } from '../compile';
import { modelCopyOfLibraryImage } from '../project/assets';
import { errorText } from '../main-errors';
import { loadSettings } from '../settings';
import { chatDevice } from '../on-device';
import { createWebPageHost } from '../web-page/host';
import { GatewayServer } from '../agent-gateway/server';
import type { Studio } from '../agent-gateway/studio';
import { writeReviewSheet } from '../review-sheet';
import { isInside } from '../controller/shared';
import { compileCacheFor, compileWorkers, liveRunHost, webPageParser } from './assistant';
import { inspectionScheme, layoutInspector, reviewShooter, websiteInspector } from './inspection';
import { handle } from './ipc/handle';
import { automated, here } from './launch';
import { controlPreview, inspectComponent } from './preview-requests';
import { controller } from './services';
import { aiFeaturesOn, quitAccepted, quitState, win } from './state';
import { teacherRecipient } from './recording';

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

/** A question's first line, which an agent's own words can't break into more. */
const oneLine = (s: string) => {
  const flat = s.replace(/\s+/g, ' ').trim();
  return flat.length > 300 ? `${flat.slice(0, 299)}…` : flat;
};
/** As much of the detail as a message box holds, saying how much is left out. */
const inBrief = (s: string) => {
  const lines = s.split('\n').flatMap((l) => l.match(/.{1,400}/g) ?? ['']);
  return lines.length > 24 ? `${lines.slice(0, 24).join('\n')}\n… and ${lines.length - 24} more lines, not shown here.` : lines.join('\n');
};

const nothingThere = (path: string) => {
  if (existsSync(path)) throw new Error(`There is already something at ${path}. Choose a path that isn’t used yet.`);
};

const studio: Studio = {
  version: app.getVersion(),
  session: () => (controller.isClosing ? null : controller.session),
  opening: () => (controller.session && !controller.isClosing ? controller.openingKey : null),
  developerMode: async () => (await loadSettings()).settings.developerMode,
  localAssistant() {
    if (!aiFeaturesOn) return { error: 'AI features are turned off in Studio.' };
    if (teacherRecipient()) return { error: 'The local assistant is unavailable during a teaching session.' };
    if (controller.aiBusy()) return { error: 'Studio’s assistant is busy. Try again when it finishes.' };
    return chatDevice();
  },
  runHost: liveRunHost,
  compile: (session, state) =>
    compileProject(state, undefined, { cache: compileCacheFor(session), offload: (files) => compileWorkers.compile(files) }),
  preparePage: (state, pageId, opening) => controller.prepareDraftPage(state, pageId, opening),
  releasePage: (key) => controller.releaseComponentPreview(key).catch(() => undefined),
  previewUrl: () => controller.previewServerUrl(),
  inspectComponent,
  inspectPage: (request, signal, target) =>
    layoutInspector.inspect({ ...request, scheme: request.scheme ?? inspectionScheme(undefined) }, signal, undefined, target),
  imageCopy: modelCopyOfLibraryImage,
  copiesMade: () => controller.copiesMade(),
  previewScheme: () => inspectionScheme(undefined),
  shoot: (url, width, signal, scheme, frame) => reviewShooter.shoot(url, width, signal, { mounts: true, scheme, frame }),
  outline: reviewShooter.outline,
  webPages: (signal) => createWebPageHost(signal, { parser: webPageParser }),
  inspectWebsite: (url, signal) => websiteInspector.inspect(url, { signal, picture: true }),
  editor: (settings, signal) => controlPreview(settings, controller.openingKey ?? '', signal),
  runtime: () => controller.runtimeStatus(),
  hold(id, stop) {
    held = id;
    stopHeld = stop;
    controller.broadcast();
    if (id === null) controller.aiEnded();
  },
  async askAuthor({ question, choices, detail }, signal) {
    if (!win || win.isDestroyed()) throw new Error('Studio has no window open to ask the user in. Ask them to open it.');
    const buttons = choices.includes('Cancel') ? choices : [...choices, 'Cancel'];
    const no = buttons.indexOf('Cancel');
    // The author is likely in the agent's own window: Studio asks for attention, and never takes focus.
    if (!automated && !win.isFocused()) {
      app.dock?.bounce('critical');
      if (process.platform !== 'darwin') win.flashFrame(true);
    }
    const { response } = await dialog.showMessageBox(win, {
      type: 'question',
      message: oneLine(question),
      detail: [detail && inBrief(detail), 'An AI agent connected to SiteOrigin Studio asked for this.'].filter(Boolean).join('\n\n'),
      buttons,
      cancelId: no,
      defaultId: no,
      noLink: true,
      signal
    });
    return response === no ? null : buttons[response];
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
    async saveProposalReview(path, chunks, active) {
      const session = controller.session;
      if (!session || !active()) return 'closed';
      if (isInside(session.dir, path)) throw new Error('Choose a location outside the project folder.');
      nothingThere(path);
      return writeReviewSheet(path, chunks, { fresh: true, stillOpen: active });
    },
    async exportReviewSheet(editionId, path, signal) {
      nothingThere(path);
      return controller.exportReviewSheet(editionId, path, { fresh: true, signal });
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
  // A Settings write or an installer recovery may finish after quit has begun draining the gateway.
  if (on && (quitAccepted || quitState === 'closing' || quitState === 'done')) return;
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
