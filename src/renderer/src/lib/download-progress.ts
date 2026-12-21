import { useEffect, useState } from 'react';
import { DOWNLOAD_STALL_MS, type EditorModelInfo } from '@shared/editor-models';

/**
 * How a large download reads wherever it shows (the first-run AI setup, Settings' offline models): one size format for
 * the whole and the part, the percent, and the time left measured from how fast it is actually going.
 */

/** A download size, in the units a person reads on a file: one decimal for GB, whole MB below that. */
export function downloadSize(bytes: number): string {
  if (bytes <= 0) return '0 MB';
  if (bytes >= 100e9) return Math.round(bytes / 1e9).toLocaleString() + ' GB';
  if (bytes >= 1e9) return (bytes / 1e9).toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' GB';
  if (bytes >= 1e6) return Math.round(bytes / 1e6).toLocaleString() + ' MB';
  return Math.max(1, Math.round(bytes / 1e3)).toLocaleString() + ' KB';
}

/** Space still to free, rounded up in the unit it is shown in, so freeing what it says is always enough. */
export function spaceSize(bytes: number): string {
  if (bytes <= 0) return '0 MB';
  if (bytes >= 100e9) return Math.ceil(bytes / 1e9).toLocaleString() + ' GB';
  if (bytes >= 1e9)
    return (Math.ceil(bytes / 1e8) / 10).toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' GB';
  return Math.max(1, Math.ceil(bytes / 1e6)).toLocaleString() + ' MB';
}

/** Whole percent done, never 100 until the last byte is in. */
export function downloadPercent(received: number, bytes: number): number {
  if (bytes <= 0) return 0;
  const percent = Math.floor((100 * received) / bytes);
  return received >= bytes ? 100 : Math.min(99, percent);
}

/** "520 MB of 1.5 GB", the part in the whole's unit when that reads better (0.5 GB of 1.5 GB is clearer as MB). */
export function downloadAmount(received: number, bytes: number): string {
  const whole = downloadSize(bytes);
  const part = downloadSize(received);
  // Rounding never says it is all in before it is: the last stretch counts both in MB, so they still read as a pair.
  if (received < bytes && part === whole) {
    const mb = (n: number) => Math.floor(n / 1e6).toLocaleString() + ' MB';
    return `${mb(received)} of ${Math.round(bytes / 1e6).toLocaleString()} MB`;
  }
  return `${part} of ${whole}`;
}

/** The time left, in words: "About 3 minutes left". Rounded, so it doesn't flicker as the speed wobbles. */
function duration(seconds: number): string {
  if (seconds < 50) return 'Less than a minute';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return minutes === 1 ? 'About a minute' : `About ${minutes} minutes`;
  // Rounded to five minutes past the hour, carried into the next hour rather than reading "1 hour 60 minutes".
  const fives = Math.round(minutes / 5) * 5;
  const hours = Math.floor(fives / 60);
  const rest = fives - hours * 60;
  const h = hours === 1 ? '1 hour' : `${hours} hours`;
  return rest ? `About ${h} ${rest} minutes` : `About ${h}`;
}

export function timeLeft(seconds: number): string {
  return duration(seconds) + ' left';
}

/** Only the selected model starts automatically. If a check or startup takes
 * longer than expected, leave the phase in view until Studio confirms readiness. */
export function useReadyTime(at?: number): string | undefined {
  const [, tick] = useState(0);
  const remaining = at === undefined ? 0 : at - Date.now();
  useEffect(() => {
    if (remaining <= 0) return;
    const timer = window.setTimeout(() => tick((v) => v + 1), Math.min(remaining, 5000));
    return () => window.clearTimeout(timer);
  }, [remaining]);
  return remaining > 0 ? duration(remaining / 1000) + ' until you can chat' : undefined;
}

// The installer measures speed even while no panel is open. Only a stalled connection
// needs a timer here, since no further byte event will tell the reader it has stalled.
export function useSecondsLeft(transfer: EditorModelInfo['transfer']): number | null | 'stalled' {
  const [expired, setExpired] = useState<number>();
  const at = transfer?.lastByteAt;
  useEffect(() => {
    if (at === undefined) return;
    const timeout = window.setTimeout(() => setExpired(at), Math.max(0, at + DOWNLOAD_STALL_MS - Date.now()));
    return () => window.clearTimeout(timeout);
  }, [at]);
  if (!transfer) return null;
  if (expired === at) return 'stalled';
  return transfer.secondsLeft ?? null;
}
