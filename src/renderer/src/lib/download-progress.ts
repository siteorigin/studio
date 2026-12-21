import { useEffect, useRef, useState } from 'react';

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
export function timeLeft(seconds: number): string {
  if (seconds < 50) return 'Less than a minute left';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return minutes === 1 ? 'About a minute left' : `About ${minutes} minutes left`;
  // Rounded to five minutes past the hour, carried into the next hour rather than reading "1 hour 60 minutes".
  const fives = Math.round(minutes / 5) * 5;
  const hours = Math.floor(fives / 60);
  const rest = fives - hours * 60;
  const h = hours === 1 ? '1 hour' : `${hours} hours`;
  return rest ? `About ${h} ${rest} minutes left` : `About ${h} left`;
}

/** How long a running download may go without a byte before it reads as waiting on the connection. */
const STALLED_MS = 15_000;

/**
 * The seconds left on a download that is running, from the bytes received over the last half minute or so. Null while
 * there is too little to go on (the first few seconds, or a resume), so nothing is guessed; `stalled` once nothing has
 * arrived for a while, so an old estimate never stands in for a dropped connection.
 */
export function useSecondsLeft(received: number, bytes: number, running: boolean): number | null | 'stalled' {
  const samples = useRef<Array<{ at: number; received: number }>>([]);
  const [left, setLeft] = useState<number | null>(null);
  const [stalled, setStalled] = useState(false);
  // Checked on a clock, since a stall is the absence of the events that would otherwise say so.
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => {
      const last = samples.current[samples.current.length - 1];
      setStalled(!!last && performance.now() - last.at > STALLED_MS);
    }, 2_000);
    return () => clearInterval(timer);
  }, [running]);
  useEffect(() => {
    setStalled(false);
    if (!running) {
      samples.current = [];
      setLeft(null);
      return;
    }
    const now = performance.now();
    const list = samples.current;
    // A download that starts over, or a different one, is measured afresh.
    if (list.length && received < list[list.length - 1].received) list.length = 0;
    list.push({ at: now, received });
    while (list.length > 2 && now - list[0].at > 30_000) list.shift();
    const first = list[0];
    const span = (now - first.at) / 1000;
    const got = received - first.received;
    if (span < 3 || got <= 0) return;
    const rate = got / span;
    setLeft(Math.max(0, (bytes - received) / rate));
  }, [received, bytes, running]);
  return !running ? null : stalled ? 'stalled' : left;
}
