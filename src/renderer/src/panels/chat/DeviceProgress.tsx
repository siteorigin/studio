import { useEffect, useState } from 'react';
import { CheckCircle2, Download, LoaderCircle } from 'lucide-react';
import { localStudentName } from '@shared/ai-students';
import type { EditorModelInfo } from '@shared/editor-models';
import { downloadAmount, downloadPercent, timeLeft, useReadyTime, useSecondsLeft } from '../../lib/download-progress';
import { inProgress } from '../../lib/editor-profile';
import type { ChatModelState } from './useChatModel';

/** Installation belongs to the computer, so switching conversations or scrolling the log keeps it in view. */
export function DeviceProgress({ model }: { model: ChatModelState }) {
  const { editorModels: status, recovery } = model;
  const progress = status?.models.find(inProgress);
  const waiting = recovery?.busy ? recovery : null;
  const current = progress ?? (waiting && status?.models.find((m) => m.target === waiting.target && m.phase === 'ready'));
  // Only announce a transition we watched, and only after this exact model has attached.
  const [watched, setWatched] = useState<Pick<EditorModelInfo, 'target' | 'precision'>>();
  const target = current?.target;
  const precision = current?.precision;
  const ready = watched && status?.active === watched.target && status.activePrecision === watched.precision;
  useEffect(() => {
    if (target && precision) {
      setWatched({ target, precision });
      return;
    }
    if (!ready) {
      setWatched(undefined);
      return;
    }
    const timer = window.setTimeout(() => setWatched(undefined), 8000);
    return () => window.clearTimeout(timer);
  }, [target, precision, ready]);

  const readyTime = useReadyTime(current?.estimatedReadyAt);
  if (!current)
    return ready && watched ? (
      <div className="chat-device-progress ready" role="status">
        <CheckCircle2 aria-hidden="true" /> {localStudentName(watched.target)} is ready.
      </div>
    ) : null;
  const name = localStudentName(current.target);
  const downloading = current.phase === 'downloading';
  const verifying = current.phase === 'verifying';
  const label =
    waiting?.target === current.target
      ? waiting.text
      : downloading
        ? `Downloading ${name}…`
        : verifying
          ? `Checking the download of ${name}…`
          : `Starting ${name}…`;
  const Icon = downloading ? Download : LoaderCircle;
  return (
    <div className="chat-device-progress" data-phase={current.phase}>
      <div className="chat-device-phase" role="status">
        <Icon aria-hidden="true" className={downloading ? undefined : 'spin'} />
        <strong>{label}</strong>
      </div>
      {downloading ? (
        <DownloadProgress info={current} readyTime={readyTime} />
      ) : verifying ? (
        <span>100% downloaded. Studio checks the files before the model can start.</span>
      ) : null}
      {!downloading && readyTime && <span>{readyTime}.</span>}
    </div>
  );
}

function DownloadProgress({ info, readyTime }: { info: EditorModelInfo; readyTime?: string }) {
  const { received, bytes } = info;
  const percent = downloadPercent(received, bytes);
  const amount = downloadAmount(received, bytes);
  const left = useSecondsLeft(info.transfer);
  const quarter = Math.floor(percent / 25) * 25;
  return (
    <>
      <progress
        className="meter"
        max={bytes}
        value={received}
        aria-label={'Download progress for ' + localStudentName(info.target)}
        aria-valuetext={`${percent} percent, ${amount}`}
      />
      <div className="chat-device-amount">
        <span>{amount}</span>
        <strong>{percent}%</strong>
      </div>
      <span>
        {percent === 100
          ? 'Studio still needs to check the files and start the model.'
          : left === 'stalled'
            ? 'Waiting for the connection…'
            : readyTime
              ? readyTime + '.'
              : left === null
                ? 'Estimating download time…'
                : `${timeLeft(left)} to download.`}
      </span>
      {percent === 100 && readyTime && <span>{readyTime}.</span>}
      <span className="sr-only" role="status">
        {quarter > 0 ? `${quarter} percent downloaded` : ''}
      </span>
    </>
  );
}
