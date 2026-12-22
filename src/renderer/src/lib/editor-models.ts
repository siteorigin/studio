import { useEffect, useState } from 'react';
import type { EditorModelInfo, EditorModelStatus } from '@shared/editor-models';
import { LOCAL_STUDENTS, type LocalStudent } from '@shared/ai-students';
import { api, useStore } from '../store';
import { aiFeaturesOn, aiUnconnected, editorSetupIssue } from './ai-features';
import { shellRole } from './remote-session';

/** Whether what is left of a download fits the free space the computer reported (always, when it didn't say). */
export function roomFor(status: EditorModelStatus, info: EditorModelInfo): boolean {
  return status.diskAvailable === undefined || status.diskAvailable >= Math.max(0, info.bytes - info.received) * 1.05;
}

/**
 * The size Studio recommends, wherever it is recommended (the first-run setup, its size picker, Settings, and where
 * either opens): the largest at or below the main process's memory recommendation whose download fits the free space.
 * Null when memory allows none, or no size fits: nothing is recommended that can't be downloaded and run.
 * Space is what is left to download, so a size already downloaded, or partly, needs only the rest.
 */
export function recommendedSize(status: EditorModelStatus): LocalStudent | null {
  if (!status.recommended) return null;
  const order = Object.keys(LOCAL_STUDENTS) as LocalStudent[];
  for (let i = order.indexOf(status.recommended); i >= 0; i--) {
    const row = status.models.find((m) => m.target === order[i] && m.precision === status.recommendedPrecision);
    // A size that couldn't start is never recommended again until it does.
    if (row && row.phase !== 'error' && roomFor(status, row)) return order[i];
  }
  return null;
}

/** No size is downloaded, partly downloaded or downloading, and none fits the free space: offer no download anywhere. */
export function nothingFits(status: EditorModelStatus): boolean {
  return status.models.every((m) => m.phase === 'available' && m.received === 0 && !roomFor(status, m));
}

/** How much more free space a size needs for what is left of its download, or 0 when it fits. */
export function spaceShort(status: EditorModelStatus, info: EditorModelInfo): number {
  if (status.diskAvailable === undefined) return 0;
  return Math.max(0, Math.max(0, info.bytes - info.received) * 1.05 - status.diskAvailable);
}

/** Follow only when a surface needs the editor models. A delayed status read
 * must not replace newer progress, including a switch to a different size. */
export function useEditorModels(follow: boolean, refreshMemory = false, onFailure?: () => void) {
  const [state, setState] = useState<EditorModelStatus | null>(null);
  useEffect(() => {
    if (!follow || !api.app?.editorModels) {
      setState(null);
      return;
    }
    let stopped = false;
    const show = (next: EditorModelStatus) => {
      if (!stopped && Array.isArray(next?.models)) setState((old) => (old && old.sequence > next.sequence ? old : next));
    };
    const off = api.on('app:editorModels', show);
    const read = () => void Promise.resolve(api.app.editorModels()).then(show, () => !stopped && onFailure?.());
    read();
    // The recommendation can change while Settings is open. Other surfaces
    // only need installation and activation events.
    const refresh = () => {
      if (!document.hidden) read();
    };
    const timer = refreshMemory ? window.setInterval(refresh, 15_000) : undefined;
    if (refreshMemory) window.addEventListener('focus', refresh);
    return () => {
      stopped = true;
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
      off?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [follow, refreshMemory]);
  return follow ? state : null;
}

/** A guest uses the host's assistant. Never inspect the guest's installations
 * to give setup advice about the host. */
export function useEditorSetupIssue() {
  const own = useStore((s) => aiFeaturesOn(s) && shellRole(s) === null);
  const fixed = useStore((s) => (s.settings?.ai?.routing === 'fixed' ? (s.settings.ai.editorModel ?? null) : null));
  const unconnected = useStore((s) => aiUnconnected(s.providers, s.settings?.ai?.provider));
  const status = useEditorModels(own && (!!fixed || unconnected));
  return own ? editorSetupIssue(unconnected, fixed, status?.active) : null;
}
