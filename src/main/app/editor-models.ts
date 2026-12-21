import { app, net } from 'electron';
import { statfsSync } from 'node:fs';
import { join } from 'node:path';
import type { AppSettings } from '@shared/api';
import { editorLongContext, editorPlatform, MODEL_ORIGIN } from '../editor-models/catalogue';
import { EditorFiles } from '../editor-models/files';
import { editorMemory } from '../editor-models/memory';
import { EditorRuntime } from '../editor-models/runtime';
import { EditorModelService } from '../editor-models/service';
import { editorDevice } from '../on-device';
import { createThreadPool } from '../thread-pool';
import { spawnTaskThread } from '../thread-client';
import { controller } from './services';
import { projectAssistant } from './assistant';
import { automated } from './launch';

let service: Promise<EditorModelService> | undefined;

async function create() {
  const glibc =
    process.platform === 'linux'
      ? (process.report.getReport() as { header?: { glibcVersionRuntime?: string } }).header?.glibcVersionRuntime
      : undefined;
  const platform = editorPlatform(process.platform, process.arch, process.getSystemVersion(), glibc);
  const root = app.getPath('userData');
  const files = new EditorFiles(join(root, 'editor-models'), (sha, offset, signal) => {
    // The files are public: Studio needs no account or key to download its own model.
    const headers: Record<string, string> = {};
    if (offset) headers.Range = 'bytes=' + offset + '-';
    return net.fetch(MODEL_ORIGIN + '/v1/blobs/' + sha, { headers, signal, redirect: 'error', credentials: 'omit', cache: 'no-store' });
  });
  return new EditorModelService({
    platform,
    longContext: !!platform && editorLongContext(platform),
    memory: editorMemory,
    disk: () => {
      try {
        const fs = statfsSync(root);
        return fs.bavail * fs.bsize;
      } catch {
        return undefined;
      }
    },
    // A test never downloads gigabytes by accident: automated launches download only when a test asks to.
    downloads: !automated || process.env.SITEORIGIN_TEST_MODEL_DOWNLOADS === '1',
    busy: () => projectAssistant.current?.busy ?? false,
    files,
    device: editorDevice,
    create: (plan, report, unavailable) =>
      new EditorRuntime(plan, files, createThreadPool(spawnTaskThread, { size: 1, idleMs: 180000 }), report, unavailable),
    emit: (status) => controller.send('app:editorModels', status)
  });
}

export async function editorModels(ai: AppSettings['ai']) {
  // A status read or a Cancel must not queue the previous preference while a new size starts.
  if (!service) {
    const starting = create().then(async (device) => {
      await device.sync(
        ai.enabled,
        ai.editorModel ?? null,
        'restore',
        ai.editorPrecision,
        ai.editorPerformance,
        ai.editorMemoryTarget,
        ai.editorContext
      );
      return device;
    });
    service = starting;
    // A start that fails is forgotten, so the next read (Set up AI opened again) tries again rather than failing the same way.
    starting.catch(() => {
      if (service === starting) service = undefined;
    });
  }
  return service;
}

export async function followEditorModel(ai: AppSettings['ai']) {
  if (!service && !ai.editorModel) return;
  const device = await editorModels(ai);
  await device.sync(
    ai.enabled,
    ai.editorModel ?? null,
    'activate',
    ai.editorPrecision,
    ai.editorPerformance,
    ai.editorMemoryTarget,
    ai.editorContext
  );
}

export function stopEditorModels() {
  if (service) void service.then((s) => s.dispose()).catch(() => {});
}
