/**
 * What the agent gateway needs of the app it runs in: the open project's session, its preview, and the editor's own
 * requests. The app gives it the real ones (src/main/app/agent-gateway.ts); a test gives it a session of its own.
 */
import type { Diagnostic } from '@pipeline/validate';
import type { RunHost } from '@agent/orchestrator-shared';
import type { WebPageHost } from '@agent/web-page-tool';
import type { WebsitePageResult } from '@shared/website-design';
import type { IpcArgs, IpcChannel, IpcResult } from '@shared/ipc-contract';
import type { PreviewControlResult, PreviewControlSettings } from '@shared/preview-control';
import type { RuntimeState } from '@shared/api/project';
import type { ComponentPackage } from '@shared/component-package';
import type { ComponentPreviewStep, ComponentPreviewResult } from '@shared/component-preview';
import type { ProjectState, AssetRecord } from '@shared/types';
import type { PaletteScheme } from '@shared/color-scheme';
import type { ModelCopyResult } from '../project/media-client';
import type { ProjectSession } from '../project/session';
import type { BundledModelRuntime } from '../bundled-model';
import type { ReviewShot, ShotOptions } from '../review-shot';
import type { ReviewShooter } from '../review-capture';
import type { InspectTarget, LayoutRequest } from '../layout-inspection';
import type { Question } from './signals';

/** One of the editor's own requests, made for an agent: checked and answered as the editor's is. */
export type Request = <C extends IpcChannel>(channel: C, ...args: IpcArgs<C>) => Promise<IpcResult<C>>;

export interface Studio {
  version: string;
  session(): ProjectSession | null;
  /** This opening of the open project: another opening of the same folder is another. */
  opening(): string | null;
  developerMode(): Promise<boolean>;
  /** The already loaded native model only. No provider routing, account, downloads or chat history. */
  localAssistant(): BundledModelRuntime | { error: string };
  /** The reach Studio's own assistant has into the open project, for the changes that are made on it directly. */
  runHost(session: ProjectSession): RunHost;
  compile(session: ProjectSession, state: ProjectState): Promise<Diagnostic[]>;
  preparePage(
    state: ProjectState,
    pageId: string,
    opening: string
  ): Promise<{ ok: true; key: string; path: string } | { ok: false; message: string }>;
  releasePage(key: string): Promise<unknown>;
  previewUrl(): string | null;
  /** Hold the preview while an agent reads it, even if the last window closes. */
  keepPreview(): () => void;
  inspectPage(request: LayoutRequest, signal: AbortSignal, target: InspectTarget): Promise<unknown>;
  /** Measure an isolated component, using the proposal's definitions and styles when supplied. */
  inspectComponent(
    steps: ComponentPreviewStep[],
    signal: AbortSignal,
    scheme?: PaletteScheme,
    draft?: ProjectState
  ): Promise<ComponentPreviewResult[]>;
  imageCopy(dir: string, record: AssetRecord, signal: AbortSignal): Promise<ModelCopyResult>;
  previewScheme(): PaletteScheme | undefined;
  shoot(url: string, width: number, signal: AbortSignal, scheme?: PaletteScheme, frame?: ShotOptions['frame']): Promise<ReviewShot>;
  outline: ReviewShooter['outline'];
  /** The smaller copies of imported images can land as another project revision. */
  copiesMade(): Promise<void>;
  webPages(signal: AbortSignal): WebPageHost;
  inspectWebsite(url: string, signal: AbortSignal): Promise<WebsitePageResult>;
  /** Change what the editor shows as `settings` ask, and say what it shows: its page, selection and canvas. */
  editor(settings: PreviewControlSettings, signal?: AbortSignal): Promise<PreviewControlResult>;
  runtime(): RuntimeState;
  /** An agent's change is being made on the project itself, by run `id`, which `stop` calls off; null once it has ended. */
  hold(id: string | null, stop?: () => void): void;
  /**
   * Put a question to the author in Studio's own window: their choice, or null when they closed it or `signal` did. Fails
   * when there is no window to ask in.
   */
  askAuthor(q: Question, signal: AbortSignal): Promise<string | null>;
  request: Request;
  files: ExportFiles;
}

/** The exports and imports that take a path, where the editor's own open a chooser. */
export interface ExportFiles {
  exportWebsite(path: string, format: 'folder' | 'zip', signal: AbortSignal): Promise<unknown>;
  exportProject(path: string, format: 'folder' | 'zip', opts: { publishedOnly: boolean }, signal: AbortSignal): Promise<unknown>;
  saveProposalReview(path: string, chunks: AsyncIterable<string>, active: () => boolean): Promise<'written' | 'closed' | 'taken'>;
  exportReviewSheet(editionId: string, path: string, signal: AbortSignal): Promise<unknown>;
  exportComponent(definitionId: string, path: string): Promise<unknown>;
  /** `trust` hears what the file holds before anything of it is used, and says why it is refused, or null. */
  importComponent(path: string, trust: (pkg: ComponentPackage) => Promise<string | null>): Promise<unknown>;
}
