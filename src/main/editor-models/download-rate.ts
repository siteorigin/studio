import { DOWNLOAD_STALL_MS, type EditorModelInfo } from '@shared/editor-models';

/** Estimate a complete file check from the checks the installer already
 * performs. Very small files mostly measure opening the stream. */
export function verificationRate(totalBytes: number) {
  let checked = 0;
  let elapsed = 0;
  return (bytes: number, ms: number) => {
    if (bytes < 1024 * 1024 || ms <= 0 || !Number.isFinite(ms)) return;
    checked += bytes;
    elapsed += ms;
    return (totalBytes / checked) * elapsed;
  };
}

/** One rolling estimate per transfer. A resume starts at the byte the server actually accepted. */
export function downloadRate(bytes: number) {
  const samples: Array<{ at: number; received: number }> = [];
  return (received: number, at: number): NonNullable<EditorModelInfo['transfer']> => {
    const last = samples.at(-1);
    if (last && (received < last.received || at < last.at || (received > last.received && at - last.at >= DOWNLOAD_STALL_MS)))
      samples.length = 0;
    if (received !== samples.at(-1)?.received) samples.push({ at, received });
    const lastByteAt = samples.at(-1)!.at;
    while (samples.length > 2 && lastByteAt - samples[1].at >= 30_000) samples.shift();
    const first = samples[0];
    const span = (lastByteAt - first.at) / 1000;
    const got = received - first.received;
    return span < 3 || got <= 0 ? { lastByteAt } : { lastByteAt, secondsLeft: Math.max(0, ((bytes - received) / got) * span) };
  };
}
