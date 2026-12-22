import type { LocalStudent } from './ai-students';

/** Short requests retain full precision even with a larger ceiling. Zero
 * chooses a ceiling at activation. The reply fits inside the same window. */
export const EDITOR_CONTEXT = 24_576;
export const EDITOR_MAX_CONTEXT = 262_144;
export const EDITOR_CONTEXTS = [0, EDITOR_CONTEXT, 65_536, 131_072, EDITOR_MAX_CONTEXT] as const;
export type EditorContext = (typeof EDITOR_CONTEXTS)[number];
export type EditorWindow = Exclude<EditorContext, 0>;
export function isEditorContext(value: unknown): value is EditorContext {
  return EDITOR_CONTEXTS.some((size) => size === value);
}

/** Approximate budget for one attention history and one recurrent checkpoint.
 * The size of the downloaded weights is independent of the KV precision. */
export function editorCacheBytes(
  target: LocalStudent,
  window: EditorWindow,
  platform?: EditorModelPlatform,
  backend?: EditorBackend
): number {
  const large = target === 'local-4b';
  // Each attention layer stores keys and values with 256 values per head.
  // Quantized blocks include the scales and offsets as well as the data.
  const heads = large ? 8 * 4 : 6 * 2;
  const bytes = window <= EDITOR_CONTEXT ? 2 : window <= 131_072 ? 17 / 16 : 9 / 16;
  let attention = window * heads * 2 * 256 * bytes;
  // Windows verifies the backend on first use. Until then allow for CPU.
  // Its Q8 keys and half-precision values at 128K use more than the fully
  // compressed 256K window. Either allocation can occur under a 256K limit.
  if (platform === 'win32-x64' && backend !== 'vulkan' && window > EDITOR_CONTEXT) {
    const mixed = Math.min(window, 131_072) * heads * 256 * (17 / 16 + 2);
    attention = Math.max(attention, mixed);
  }
  // Recurrent state is independent of sequence length. Keep an allowance
  // for the working state and a saved position, with no second KV history.
  const recurrent = (large ? 50 : 19) * 1024 ** 2;
  return attention + 2 * recurrent;
}

export const EDITOR_OUTPUT = 1_024;

/** Editor downloads are independent of the Welcome assistant, dictation and compatible servers. */
export type EditorModelPlatform = 'darwin-arm64' | 'win32-x64' | 'linux-x64';
/** Only shipped variants can be installed. A different working buffer uses the same files. */
export const EDITOR_PRECISIONS = ['q6', 'q4', 'q5', 'q8'] as const;
export type EditorPrecision = (typeof EDITOR_PRECISIONS)[number];
export const EDITOR_PERFORMANCE = ['auto', 'compact', 'balanced', 'fast'] as const;
export type EditorPerformance = (typeof EDITOR_PERFORMANCE)[number];
export type EditorBuffers = Exclude<EditorPerformance, 'auto'>;

/** A planning target in GiB. Zero leaves the recommendation to Studio. */
export const EDITOR_MEMORY_TARGETS = [0, 2, 3, 4, 5, 6, 8] as const;
export type EditorMemoryTarget = (typeof EDITOR_MEMORY_TARGETS)[number];
export function isEditorMemoryTarget(v: unknown): v is EditorMemoryTarget {
  return EDITOR_MEMORY_TARGETS.some((size) => size === v);
}

export function isEditorPrecision(v: unknown): v is EditorPrecision {
  return EDITOR_PRECISIONS.some((p) => p === v);
}
export function isEditorPerformance(v: unknown): v is EditorPerformance {
  return EDITOR_PERFORMANCE.some((p) => p === v);
}

export type EditorBackend = 'mlx' | 'vulkan' | 'cpu';
export type EditorModelPhase =
  'available' | 'update' | 'downloading' | 'paused' | 'verifying' | 'installed' | 'loading' | 'ready' | 'error';

export interface EditorModelInfo {
  target: LocalStudent;
  precision: EditorPrecision;
  /** Estimated working memory for this helper and its weights, excluding Studio. */
  memoryBytes: number;
  version: string;
  bytes: number;
  received: number;
  /** Measured by the installer so opening a new view keeps the same estimate and stall time. */
  transfer?: { lastByteAt: number; secondsLeft?: number };
  /** Projected attachment time for a download that will also start the model. */
  estimatedReadyAt?: number;
  phase: EditorModelPhase;
  /** Last successfully tested engine for this installation in the current app session. */
  backend?: EditorBackend;
  /** A ready chat can be on standby, with no model in memory. */
  inMemory?: boolean;
  /** A startup failure can be retried without a network request. */
  canReload?: boolean;
  error?: string;
}

export const DOWNLOAD_STALL_MS = 15_000;

export interface EditorMemory {
  /** Physical or process limit, and currently available memory, in bytes. */
  total: number;
  available: number;
}

export interface EditorModelStatus {
  sequence: number;
  platform: EditorModelPlatform | null;
  /** Whether Studio One can be downloaded in this launch: always, on a supported computer, except in an automated
   * launch that has not asked for real downloads. Available even when offline. */
  downloads: boolean;
  memory: EditorMemory;
  /** Free space where the models are saved, in bytes, when the computer says. */
  diskAvailable?: number;
  recommended: LocalStudent | null;
  recommendedPrecision: EditorPrecision;
  performance: EditorPerformance;
  memoryTarget: EditorMemoryTarget;
  resolvedPerformance: EditorBuffers;
  /** Effective ceiling when the pinned platform engine supports adjustable windows. */
  contextWindow?: EditorWindow;
  activePrecision: EditorPrecision | null;
  models: EditorModelInfo[];
  active: LocalStudent | null;
  unavailable?: string;
}

export type EditorModelAction = 'download' | 'pause' | 'reload' | 'unload' | 'remove';
