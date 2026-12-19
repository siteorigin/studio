import { app, net } from 'electron';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { AppSettings } from '@shared/api';
import type { EditorPreviewKeyResult, EditorPreviewKeySource } from '@shared/editor-models';
import { editorPlatform, MODEL_ORIGIN } from '../editor-models/catalogue';
import { EditorFiles } from '../editor-models/files';
import { editorMemory } from '../editor-models/memory';
import { EditorRuntime } from '../editor-models/runtime';
import { EditorModelService } from '../editor-models/service';
import { editorDevice } from '../on-device';
import { getStoredEditorPreviewKey, setStoredEditorPreviewKey } from '../settings';
import { createThreadPool } from '../thread-pool';
import { spawnTaskThread } from '../thread-client';
import { controller } from './services';
import { projectAssistant } from './assistant';
import { automated } from './launch';

let service: Promise<EditorModelService> | undefined;
let currentKey: string | null = null;
let keyUpdates: Promise<unknown> = Promise.resolve();

interface ResolvedPreviewKey {
  key: string | null;
  source: EditorPreviewKeySource;
  hint?: string;
}

const isHexKey = (v: string | undefined): v is string => !!v && /^[a-f0-9]{64}$/u.test(v);

/** Read-only access to the private preview. Never expose the token to the
 * renderer or the native helper. Ordinary installed use needs no credential. */
async function resolvePreviewKey(): Promise<ResolvedPreviewKey> {
  // Stored keys live in userData (an isolated temp folder in automated launches); `automated` below guards host env/file keys.
  const stored = await getStoredEditorPreviewKey();
  if (stored && isHexKey(stored)) return { key: stored, source: 'stored', hint: stored.slice(-4) };
  if (automated && process.env.SITEORIGIN_TEST_MODEL_DOWNLOADS !== '1') return { key: null, source: null };
  const env = process.env.SITEORIGIN_MODEL_DOWNLOAD_KEY?.trim().toLowerCase();
  if (isHexKey(env)) return { key: env, source: 'environment' };
  if (!app.isPackaged && !process.env.SITEORIGIN_MODEL_DOWNLOAD_KEY) {
    const file = (await readFile(join(app.getAppPath(), '.tmp', 'editor-preview-key'), 'utf8').catch(() => undefined))
      ?.trim()
      .toLowerCase();
    if (isHexKey(file)) return { key: file, source: 'file' };
  }
  return { key: null, source: null };
}

async function create() {
  const resolved = await resolvePreviewKey();
  currentKey = resolved.key;
  const glibc =
    process.platform === 'linux'
      ? (process.report.getReport() as { header?: { glibcVersionRuntime?: string } }).header?.glibcVersionRuntime
      : undefined;
  const platform = editorPlatform(process.platform, process.arch, process.getSystemVersion(), glibc);
  const files = new EditorFiles(join(app.getPath('userData'), 'editor-models'), (sha, offset, signal) => {
    const headers: Record<string, string> = {};
    if (currentKey) headers.Authorization = 'Bearer ' + currentKey;
    if (offset) headers.Range = 'bytes=' + offset + '-';
    return net.fetch(MODEL_ORIGIN + '/v1/blobs/' + sha, { headers, signal, redirect: 'error', credentials: 'omit', cache: 'no-store' });
  });
  return new EditorModelService({
    platform,
    memory: editorMemory,
    downloads: !!resolved.key,
    previewKeySource: resolved.source,
    previewKeyHint: resolved.hint,
    busy: () => projectAssistant.current?.busy ?? false,
    files,
    device: editorDevice,
    create: (plan, report, unavailable) =>
      new EditorRuntime(plan, files, createThreadPool(spawnTaskThread, { size: 1, idleMs: 180000 }), report, unavailable),
    emit: (status) => controller.send('app:editorModels', status)
  });
}

export async function setEditorPreviewKey(raw: string | null, ai: AppSettings['ai']): Promise<EditorPreviewKeyResult> {
  const trimmed = raw?.trim().toLowerCase() ?? '';
  if (raw !== null && !isHexKey(trimmed)) {
    return { ok: false, message: 'Enter a valid 64-character preview key (letters a to f and digits 0 to 9).' };
  }
  const run = keyUpdates.then(async (): Promise<EditorPreviewKeyResult> => {
    try {
      await setStoredEditorPreviewKey(raw === null ? null : trimmed);
    } catch (e) {
      return { ok: false, message: e instanceof Error ? e.message : 'Could not save the preview key.' };
    }
    const device = await editorModels(ai);
    const resolved = await resolvePreviewKey();
    currentKey = resolved.key;
    const status = await device.setPreviewAccess(!!resolved.key, resolved.source, resolved.hint);
    return { ok: true, status };
  });
  keyUpdates = run.catch(() => undefined);
  return run;
}

export async function editorModels(ai: AppSettings['ai']) {
  // A status read or a Cancel must not queue the previous preference while a new size starts.
  return (service ??= create().then(async (device) => {
    await device.sync(ai.enabled, ai.editorModel ?? null, 'restore', ai.editorPrecision, ai.editorPerformance, ai.editorMemoryTarget);
    return device;
  }));
}

export async function followEditorModel(ai: AppSettings['ai']) {
  if (!service && !ai.editorModel) return;
  const device = await editorModels(ai);
  await device.sync(ai.enabled, ai.editorModel ?? null, 'activate', ai.editorPrecision, ai.editorPerformance, ai.editorMemoryTarget);
}

export function stopEditorModels() {
  if (service) void service.then((s) => s.dispose()).catch(() => {});
}
