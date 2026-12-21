import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowRight, Check, ChevronRight, CircleAlert, Cloud, Cpu, Eye, EyeOff, KeyRound, Pause, Play, Sparkles } from 'lucide-react';
import type { EditorModelInfo, EditorModelStatus, EditorPrecision } from '@shared/editor-models';
import { localStudentName, localStudentSize, type LocalStudent } from '@shared/ai-students';
import { keyDoubt } from '@shared/local';
import { api, saveSettings, setProviders, setState, useStore } from '../store';
import { recommendedSize, roomFor, spaceShort, useEditorModels } from '../lib/editor-models';
import { useOffline } from '../lib/connection';
import { downloadAmount, downloadPercent, downloadSize, spaceSize, timeLeft, useReadyTime, useSecondsLeft } from '../lib/download-progress';
import { Disclosure } from './Disclosure';
import { Modal, Spinner } from './ui';
import './AiOnboarding.css';

type Step = 'choose' | 'offline' | 'key';
type KeyProvider = 'openai' | 'anthropic';
/** Where Studio One stands, as this setup shows it: before the download, then each phase of it. */
type View = 'confirm' | 'downloading' | 'paused' | 'verifying' | 'downloaded' | 'starting' | 'ready' | 'stopped' | 'failed';

/** What each size is for, beside its plain name. */
const PURPOSE: Record<LocalStudent, string> = {
  'local-0.8b': 'Quickest, for older or smaller computers',
  'local-2b': 'Balanced for everyday editing',
  'local-4b': 'Most capable, needs more memory'
};
const ORDER: LocalStudent[] = ['local-0.8b', 'local-2b', 'local-4b'];
const PROVIDER_NAME: Record<KeyProvider, string> = { openai: 'OpenAI', anthropic: 'Anthropic' };
const KEY_URL: Record<KeyProvider, string> = {
  openai: 'https://platform.openai.com/api-keys',
  anthropic: 'https://console.anthropic.com/settings/keys'
};

/** Memory as a computer's own settings count it. */
const memory = (bytes: number) => (bytes / 1024 ** 3).toLocaleString(undefined, { maximumFractionDigits: 1 }) + ' GB';

/** One size's download at one precision, or the size's first when that precision isn't offered. */
function rowOf(status: EditorModelStatus, target: LocalStudent, precision: EditorPrecision): EditorModelInfo | undefined {
  return status.models.find((m) => m.target === target && m.precision === precision) ?? status.models.find((m) => m.target === target);
}

/**
 * Whether a size suits this computer, by the main process's own recommendation: the recommended size and anything
 * smaller fit its memory. Free space is judged only when the computer said how much there is.
 */
function fit(status: EditorModelStatus, info: EditorModelInfo) {
  const recommended = status.recommended ? rowOf(status, status.recommended, info.precision) : undefined;
  const memoryFits = !!recommended && info.memoryBytes <= recommended.memoryBytes;
  return { memoryFits, spaceKnown: status.diskAvailable !== undefined, spaceFits: roomFor(status, info) };
}

/** A size's row, preferring a copy already on disk (whole or part) at any precision, then the one asked for. */
function resolved(status: EditorModelStatus, target: LocalStudent, precision: EditorPrecision): EditorModelInfo | undefined {
  const ours = status.models.filter((m) => m.target === target);
  return (
    ours.find((m) => m.phase === 'installed' || m.phase === 'ready') ??
    ours.find((m) => m.received > 0 && m.phase !== 'error') ??
    rowOf(status, target, precision)
  );
}

/**
 * The size to offer first: the largest at or below the main process's recommendation that also fits the free space
 * the computer reported. Null when none fits, so nothing is recommended that can't be downloaded.
 */
function suggestion(status: EditorModelStatus): EditorModelInfo | null {
  const at = status.recommendedPrecision ?? 'q6';
  const size = recommendedSize(status);
  if (size) return rowOf(status, size, at) ?? null;
  // Nothing earns the badge (memory allows none comfortably, or the size it allows couldn't start): still offer the
  // largest that fits the space, at or below what memory allows, with no Recommended badge and the warning that goes
  // with it. Null only when no size fits the free space.
  const ceiling = status.recommended ? ORDER.indexOf(status.recommended) : 0;
  for (let i = ceiling; i >= 0; i--) {
    const row = rowOf(status, ORDER[i], at);
    if (row && roomFor(status, row)) return row;
  }
  return null;
}

/** The badge a size earns, or none: never more than what is known. */
function FitBadge({ status, info }: { status: EditorModelStatus; info: EditorModelInfo }) {
  const f = fit(status, info);
  if (!f.memoryFits || !f.spaceFits) return null;
  return (
    <span className="badge green">
      <Check aria-hidden="true" />
      {f.spaceKnown ? 'Fits this computer' : 'Fits this computer’s memory'}
    </span>
  );
}

/** Where a followed download stands. */
function viewOf(status: EditorModelStatus, info: EditorModelInfo | undefined): View {
  if (!info) return 'confirm';
  if (status.active === info.target && status.activePrecision === info.precision) return 'ready';
  switch (info.phase) {
    case 'available':
    case 'update':
      return 'confirm';
    case 'downloading':
      return 'downloading';
    case 'paused':
      return 'paused';
    case 'verifying':
      return 'verifying';
    case 'installed':
      return 'downloaded';
    case 'loading':
      return 'starting';
    case 'ready':
      return 'ready';
    case 'error':
      return info.canReload ? 'failed' : 'stopped';
  }
}

const TITLE: Record<View, string> = {
  confirm: 'Download Studio One',
  downloading: 'Downloading Studio One',
  paused: 'Download paused',
  verifying: 'Checking the download',
  downloaded: 'Studio One is downloaded',
  starting: 'Starting Studio One',
  ready: 'Studio One is ready',
  stopped: 'The download stopped',
  failed: 'Studio One couldn’t start'
};

/**
 * Setting AI up, for someone who has just installed Studio (and from Welcome's rail or a chat's setup later). One
 * recommended way, Studio One downloaded to this computer, then the person's own API key, with SiteOrigin AI shown
 * as coming soon. The download is owned by the main process: closing this leaves it running, and opening it again
 * picks it up where it stands.
 */
export function AiOnboarding() {
  const modal = useStore((s) => s.modal);
  const settings = useStore((s) => s.settings);
  const inProject = useStore((s) => !!s.snapshot);
  // Memory and free space are read again while this is open, so freeing either shows at once.
  const [unread, setUnread] = useState(false);
  const status = useEditorModels(true, true, () => setUnread(true));
  const offline = useOffline();
  const asked = modal?.kind === 'ai-setup' ? modal.step : undefined;
  const followed = settings?.ai.editorModel ?? null;
  const precision: EditorPrecision = settings?.ai.editorPrecision ?? status?.recommendedPrecision ?? 'q6';
  const [step, setStep] = useState<Step>(asked ?? (followed ? 'offline' : 'choose'));
  const [connected, setConnected] = useState<{ provider: KeyProvider; keptStudioOne: boolean } | null>(null);
  // Choosing a size again over a download that stands (a smaller one after a failed start): the confirm step.
  const [resizing, setResizing] = useState<LocalStudent | null>(null);
  // A key being checked: the dialog stays until the check answers, so closing never leaves a key half saved.
  const [checking, setChecking] = useState(false);
  const body = useRef<HTMLDivElement>(null);

  const platform = !!status?.platform;
  // Whether a key connected now leaves Studio One for project chats: only while it works or is on its way. Read when the
  // check answers, not when Connect was pressed, since the download can stop in between.
  const keeping = useRef(false);
  const info = status && followed ? rowOf(status, followed, precision) : undefined;
  const view: View = status ? viewOf(status, info) : 'confirm';
  keeping.current = !!followed && ['ready', 'downloading', 'verifying', 'starting', 'downloaded'].includes(view);
  const keepsNow = () => keeping.current;

  // Each step's title takes focus as it opens, and again as the download moves to another phase (paused, stopped,
  // starting, ready), so a keyboard or screen reader user starts at the top of what changed. Never on a byte count.
  const where = `${step}:${connected?.provider ?? ''}:${step === 'offline' ? (resizing ? 'resizing' : view) : ''}`;
  const shown = useRef<string | null>(null);
  useLayoutEffect(() => {
    const before = shown.current;
    shown.current = where;
    if (before === null || before === where) return;
    const title = body.current?.closest('.modal')?.querySelector<HTMLElement>('.modal-head h2');
    if (!title) return;
    title.tabIndex = -1;
    title.focus({ preventScroll: true });
  }, [where]);

  // Put off, closed or finished: not offered again on its own. What was chosen stays chosen.
  const acknowledge = () => {
    if (settings && !settings.ai.setupAcknowledged) void saveSettings({ ai: { setupAcknowledged: true } }).catch(() => undefined);
  };
  const close = () => {
    acknowledge();
    setState({ modal: null });
  };
  // Settings opens at the size this setup follows, when there is one, as Welcome's row does.
  const openSettings = () => {
    acknowledge();
    setState({ modal: { kind: 'settings', tab: 'ai', ...(followed ? { editorModel: followed } : {}) } });
  };

  const siteorigin = useStore((s) => s.providers.find((p) => p.id === 'siteorigin'));

  // Opened once it is known what this computer can do, so focus starts on the way it recommends. A read that fails still
  // opens it, with the other ways to start.
  if (!status && !unread) return null;
  const known: EditorModelStatus = status ?? {
    sequence: 0,
    platform: null,
    downloads: false,
    memory: { total: 0, available: 0 },
    recommended: null,
    recommendedPrecision: 'q6',
    performance: 'auto',
    memoryTarget: 0,
    resolvedPerformance: 'balanced',
    activePrecision: null,
    active: null,
    models: [],
    unavailable: 'Studio couldn’t check this computer for Studio One. Close this and open it again to retry, or use your own API key.'
  };

  let title = 'Set up AI';
  let content: ReactNode;
  if (step === 'offline' && platform) {
    title = resizing ? `Try ${localStudentName(resizing)}` : TITLE[view];
    content = (
      <OfflineStep
        status={known}
        followed={info}
        view={view}
        resizing={resizing}
        onResize={setResizing}
        precision={precision}
        offline={offline}
        inProject={inProject}
        onBack={() => setStep('choose')}
        onClose={close}
        onSettings={openSettings}
      />
    );
  } else if (step === 'key') {
    title = connected ? `Connected to ${PROVIDER_NAME[connected.provider]}` : 'Use your own API key';
    content = (
      <KeyStep
        connected={connected}
        keepsStudioOne={keepsNow}
        hasStudioOne={!!followed && ((info?.received ?? 0) > 0 || view !== 'confirm')}
        onChecking={setChecking}
        onConnected={setConnected}
        onBack={() => setStep('choose')}
        onClose={close}
      />
    );
  } else {
    const recommended = platform ? suggestion(known) : null;
    const pending = followed && view !== 'confirm' && view !== 'ready';
    content = (
      <div className="ai-onboarding-choose">
        <p className="ai-onboarding-lede">
          The AI assistant writes and edits your website with you. Choose how it runs. You can change this any time in App settings.
        </p>
        {platform && (recommended || pending || view === 'ready') ? (
          <section className="ai-option featured" aria-labelledby="ai-option-offline-title" aria-describedby="ai-option-offline-detail">
            <div className="ai-option-head">
              <span className="ai-option-icon" aria-hidden="true">
                <Cpu />
              </span>
              <h3 id="ai-option-offline-title">Studio One, on this computer</h3>
              {recommendedSize(known) && !pending && view !== 'ready' && <span className="badge accent">Recommended</span>}
            </div>
            <p id="ai-option-offline-detail">
              SiteOrigin&rsquo;s own AI for editing your projects, downloaded once. It&rsquo;s free, works offline, and what you write stays
              on your computer. No account or key needed.
            </p>
            <div className="ai-option-foot">
              <p className="ai-option-facts">
                {view === 'ready' ? (
                  <span className="badge green">
                    <Check aria-hidden="true" />
                    Ready
                  </span>
                ) : pending && info ? (
                  <span className={`badge ${view === 'failed' || view === 'stopped' ? 'red' : view === 'paused' ? 'amber' : 'accent'}`}>
                    {TITLE[view]}
                  </span>
                ) : recommended ? (
                  <>
                    <span>{downloadSize(recommended.bytes)} download</span>
                    <FitBadge status={known} info={recommended} />
                  </>
                ) : null}
              </p>
              <button type="button" className="btn btn-primary" data-option="offline" data-autofocus onClick={() => setStep('offline')}>
                {view === 'ready' || view === 'failed' || view === 'downloaded' || view === 'starting'
                  ? 'View Studio One'
                  : pending
                    ? 'View download'
                    : 'Download local AI'}
                <ArrowRight aria-hidden="true" />
              </button>
            </div>
          </section>
        ) : (
          <section className="ai-option unavailable" aria-labelledby="ai-option-offline-title">
            <div className="ai-option-head">
              <span className="ai-option-icon" aria-hidden="true">
                <Cpu />
              </span>
              <h3 id="ai-option-offline-title">Studio One, on this computer</h3>
              <span className="badge">{platform ? 'Needs more space' : 'Not available'}</span>
            </div>
            <p>
              {!platform
                ? (known.unavailable ?? 'Studio One can’t run on this computer.')
                : (() => {
                    const small = rowOf(known, 'local-0.8b', known.recommendedPrecision ?? 'q6');
                    return `There isn’t enough free space for Studio One. Even the Small size needs ${spaceSize(
                      small ? spaceShort(known, small) : 0
                    )} more. Free up some space and open this again, or use your own API key.`;
                  })()}
            </p>
          </section>
        )}
        <div className="ai-option-list" role="list">
          <div role="listitem">
            <button
              type="button"
              className="ai-option row"
              data-option="key"
              onClick={() => setStep('key')}
              aria-labelledby="ai-option-key-title"
              aria-describedby="ai-option-key-detail"
            >
              <span className="ai-option-icon" aria-hidden="true">
                <KeyRound />
              </span>
              <span className="ai-option-text">
                <strong id="ai-option-key-title">Use your own API key</strong>
                <span id="ai-option-key-detail">Connect your OpenAI or Anthropic account. They bill you for what the assistant uses.</span>
              </span>
              <ChevronRight className="ai-option-go" aria-hidden="true" />
            </button>
          </div>
          {siteorigin?.comingSoon !== false && (
            <div role="listitem">
              <button
                type="button"
                className="ai-option row"
                data-option="siteorigin"
                aria-disabled="true"
                aria-labelledby="ai-option-siteorigin-title"
                aria-describedby="ai-option-siteorigin-detail"
                onClick={(e) => e.preventDefault()}
              >
                <span className="ai-option-icon" aria-hidden="true">
                  <Cloud />
                </span>
                <span className="ai-option-text">
                  <strong id="ai-option-siteorigin-title">
                    Connect to SiteOrigin AI <span className="badge">Coming soon</span>
                  </strong>
                  <span id="ai-option-siteorigin-detail">
                    Hosted by SiteOrigin, with nothing to download. It isn&rsquo;t available yet.
                  </span>
                </span>
              </button>
            </div>
          )}
        </div>
        <div className="ai-onboarding-actions">
          <button type="button" className="btn btn-ghost ai-onboarding-more" onClick={openSettings}>
            More options
          </button>
          <span className="grow" />
          <button type="button" className="btn" data-action="later" onClick={close}>
            {followed && view !== 'confirm' ? 'Close' : 'Set up later'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <Modal title={title} icon={<Sparkles />} onClose={close} busy={checking}>
      <div ref={body} className="ai-onboarding">
        {content}
      </div>
    </Modal>
  );
}

/** What each phase of the download means for the person, said once under the progress. */
const NOTE: Partial<Record<View, string>> = {
  downloading:
    'You can keep using Studio while this downloads, and Studio One starts on its own when it’s ready. If you quit Studio, the download pauses and carries on from where it stopped when you resume it.',
  paused: 'Your progress is saved. Choose Resume download when you’re ready to carry on.',
  verifying: 'Studio is checking the downloaded files. You can keep using Studio.',
  starting: 'The download is complete. Studio One is getting ready for your first edit.',
  downloaded: 'The download is complete. Start Studio One to use it for new chats.'
};

/** Download Studio One: what it is and what it takes, then its progress, then ready. */
function OfflineStep({
  status,
  followed,
  view,
  resizing,
  onResize,
  precision,
  offline,
  inProject,
  onBack,
  onClose,
  onSettings
}: {
  status: EditorModelStatus;
  /** The download chosen for new chats, once there is one. */
  followed: EditorModelInfo | undefined;
  view: View;
  /** The size being chosen over a download that stands, or null. */
  resizing: LocalStudent | null;
  onResize: (size: LocalStudent | null) => void;
  precision: EditorPrecision;
  offline: boolean;
  inProject: boolean;
  onBack: () => void;
  onClose: () => void;
  onSettings: () => void;
}) {
  const [chosenPick, setPick] = useState<LocalStudent>(followed?.target ?? suggestion(status)?.target ?? 'local-0.8b');
  const pick = resizing ?? chosenPick;
  const choosing = !!resizing;
  const smaller = followed ? ORDER.slice(0, ORDER.indexOf(followed.target)).reverse()[0] : undefined;
  const smallerRow = smaller ? resolved(status, smaller, followed?.precision ?? precision) : undefined;
  const smallerHave = smallerRow?.phase === 'installed' || smallerRow?.phase === 'ready';
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [said, setSaid] = useState('');
  const offlineId = useId();
  const running = view === 'downloading';
  const secondsLeft = useSecondsLeft(running ? followed?.transfer : undefined);
  const readyTime = useReadyTime(running ? followed?.estimatedReadyAt : undefined);
  const percent = followed ? downloadPercent(followed.received, followed.bytes) : 0;

  // Progress milestones, said once each in the status region, a quarter at a time. A change of phase moves focus to the
  // heading, which says it, so the region doesn't say it again.
  const lastSaid = useRef('');
  useEffect(() => {
    if (view !== 'downloading') return;
    const quarter = Math.floor(percent / 25) * 25;
    if (quarter === 0) return;
    const next = `${quarter} percent downloaded`;
    if (next !== lastSaid.current) {
      lastSaid.current = next;
      setSaid(next);
    }
  }, [view, percent]);

  /** Runs one action, says what went wrong if it fails, and answers whether it worked. */
  const run = async (work: () => Promise<unknown>, failure: string) => {
    setBusy(true);
    setProblem(null);
    try {
      await work();
      return true;
    } catch {
      setProblem(failure);
      return false;
    } finally {
      setBusy(false);
    }
  };
  // Downloading here is choosing it: new chats use it, and it starts as soon as it is in.
  const download = (target: LocalStudent, at: EditorPrecision) =>
    run(async () => {
      const before = followed ? { editorModel: followed.target, editorPrecision: followed.precision } : { editorModel: null };
      await saveSettings({ ai: { editorModel: target, editorPrecision: at, routing: 'fixed', setupAcknowledged: true } });
      try {
        await api.app.changeEditorModel(target, 'download', at);
      } catch (e) {
        // The size chosen before stays chosen, so Back still finds it where it was.
        await saveSettings({ ai: before }).catch(() => undefined);
        throw e;
      }
    }, 'Studio couldn’t start the download. Check your connection and try again.');
  // A size already downloaded is chosen and started, with nothing to download.
  const use = (target: LocalStudent, at: EditorPrecision) =>
    run(
      () => saveSettings({ ai: { editorModel: target, editorPrecision: at, routing: 'fixed', setupAcknowledged: true } }),
      'Studio couldn’t switch to that size. Try again.'
    );
  const change = (action: 'download' | 'pause' | 'reload') =>
    followed &&
    run(
      () => api.app.changeEditorModel(followed.target, action, followed.precision),
      action === 'reload' ? 'Studio One couldn’t start. Try again.' : 'Studio couldn’t do that. Try again.'
    );

  const status_ = (
    <p className="sr-only" role="status" aria-live="polite">
      {said}
    </p>
  );
  const problemLine = problem && (
    <p className="ai-onboarding-error" role="alert">
      {problem}
    </p>
  );

  // Ready: say what it does now, and where to try it.
  if (followed && view === 'ready' && !choosing) {
    return (
      <div className="ai-onboarding-step" data-step="ready">
        {status_}
        <div className="ai-onboarding-done">
          <span className="ai-onboarding-done-mark" aria-hidden="true">
            <Check />
          </span>
          <p>New chats in your projects now use Studio One. It runs on this computer, even when you&rsquo;re offline.</p>
        </div>
        <div className="ai-onboarding-tip">
          <strong>Try your first edit</strong>
          <p>
            {inProject ? (
              <>
                In the <strong>AI</strong> panel, type:{' '}
              </>
            ) : (
              <>
                Open a project, choose <strong>AI</strong> in the right sidebar and type:{' '}
              </>
            )}
            <q>Make the main heading larger.</q>
          </p>
        </div>
        {!inProject && <p className="ai-onboarding-note">Finding designs on Welcome uses your own API key.</p>}
        <div className="ai-onboarding-actions">
          <button type="button" className="btn btn-ghost ai-onboarding-more" onClick={onSettings}>
            Studio One settings
          </button>
          <span className="grow" />
          <button type="button" className="btn btn-primary" data-action="done" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    );
  }

  // Downloading, paused, checking, downloaded, starting or stopped.
  if (followed && view !== 'confirm' && !choosing) {
    const stopped = view === 'stopped' || view === 'failed';
    const done = view === 'starting' || view === 'downloaded' || view === 'failed';
    const shownBytes = done ? followed.bytes : followed.received;
    const shownPercent = done ? 100 : percent;
    const needsNetwork = (view === 'paused' || view === 'stopped') && offline;
    // Resuming needs room for what is left, as a first download does.
    const lacks = view === 'paused' || view === 'stopped' ? spaceShort(status, followed) : 0;
    // A smaller size that fits is the way on when this one can't finish.
    const smallerFits = lacks > 0 && smallerRow && roomFor(status, smallerRow);
    const roomId = `${offlineId}-room`;
    return (
      <div className="ai-onboarding-step" data-step="progress">
        {status_}
        <div className="ai-download">
          <div className="ai-download-numbers">
            <strong className="ai-download-percent">{shownPercent}%</strong>
            <span>{downloadAmount(shownBytes, followed.bytes)}</span>
          </div>
          <progress
            className={`meter${view === 'stopped' ? ' stopped' : view === 'paused' ? ' paused' : ''}`}
            max={followed.bytes}
            value={shownBytes}
            aria-label="Studio One download"
            aria-valuetext={`${shownPercent} percent, ${downloadAmount(shownBytes, followed.bytes)}`}
          />
          {view !== 'stopped' && (
            <p className="ai-download-time">
              {view === 'downloading' ? (
                secondsLeft === 'stalled' ? (
                  'Waiting for the connection…'
                ) : readyTime ? (
                  readyTime
                ) : secondsLeft === null ? (
                  'Working out the time left…'
                ) : (
                  timeLeft(secondsLeft)
                )
              ) : view === 'paused' ? (
                'Paused'
              ) : view === 'verifying' || view === 'starting' ? (
                <>
                  <Spinner decorative /> {view === 'verifying' ? 'Checking the downloaded files…' : 'Starting Studio One…'}
                </>
              ) : (
                'Downloaded'
              )}
            </p>
          )}
        </div>
        {stopped ? (
          <div className="scope-note danger ai-onboarding-problem" role="alert">
            <CircleAlert aria-hidden="true" />
            <p>
              {view === 'failed'
                ? `Close other apps to free up memory, then try again. Studio uses the files you already downloaded.${
                    smaller && !smallerHave ? ' A smaller size is a separate download.' : ''
                  }`
                : `${followed.error ?? 'The download stopped.'} Try again, and Studio reuses what it can of the download and fetches the rest.`}
            </p>
          </div>
        ) : lacks > 0 || needsNetwork ? null : (
          <p className="ai-onboarding-note">{NOTE[view]}</p>
        )}
        {needsNetwork && (
          <p id={offlineId} className="ai-onboarding-note warn">
            Connect to the internet to carry on with the download.
          </p>
        )}
        {lacks > 0 && (
          <p id={roomId} className="ai-onboarding-note warn">
            Free up {spaceSize(lacks)} to carry on{smallerFits ? ', or try a smaller size' : ''}. What&rsquo;s downloaded so far is kept.
          </p>
        )}
        {problemLine}
        <div className="ai-onboarding-actions">
          {view === 'downloading' ? (
            <button type="button" className="btn" data-action="pause" disabled={busy} onClick={() => void change('pause')}>
              <Pause aria-hidden="true" />
              Pause
            </button>
          ) : view === 'paused' || stopped || view === 'downloaded' ? (
            <button type="button" className="btn btn-ghost" data-action="another" onClick={onBack}>
              Choose another way
            </button>
          ) : null}
          <span className="grow" />
          {view === 'paused' || view === 'stopped' ? (
            <>
              {smallerFits && smaller && (
                <button type="button" className="btn" data-action="smaller" onClick={() => onResize(smaller)}>
                  Try a smaller size
                </button>
              )}
              <button
                type="button"
                className="btn btn-primary"
                data-action="resume"
                disabled={busy || offline || lacks > 0 || !status.downloads}
                aria-describedby={[needsNetwork && offlineId, lacks > 0 && roomId].filter(Boolean).join(' ') || undefined}
                onClick={() => void change('download')}
              >
                <Play aria-hidden="true" />
                {view === 'stopped' ? 'Try again' : 'Resume download'}
              </button>
            </>
          ) : view === 'failed' || view === 'downloaded' ? (
            <>
              {view === 'failed' && smaller && (
                <button type="button" className="btn" data-action="smaller" onClick={() => onResize(smaller)}>
                  Try a smaller size
                </button>
              )}
              <button type="button" className="btn btn-primary" data-action="start" disabled={busy} onClick={() => void change('reload')}>
                {view === 'failed' ? 'Try again' : 'Start Studio One'}
              </button>
            </>
          ) : (
            <button type="button" className="btn btn-primary" data-action="background" onClick={onClose}>
              Keep using Studio
            </button>
          )}
        </div>
      </div>
    );
  }

  // Before the download: what it is, what it takes, and the size.
  const at = status.recommendedPrecision ?? precision;
  // Recovering to a smaller size uses the copy already on disk, whatever its precision, before a fresh one.
  const info = choosing ? resolved(status, pick, followed?.precision ?? at) : rowOf(status, pick, at);
  if (!info) return null;
  const suits = fit(status, info);
  const sizes = ORDER.filter((t) => rowOf(status, t, at) && (!choosing || !followed || ORDER.indexOf(t) < ORDER.indexOf(followed.target)));
  const left = Math.max(0, info.bytes - info.received);
  const have = info.phase === 'installed' || info.phase === 'ready';
  const short = spaceShort(status, info);
  const spaceId = `${offlineId}-space`;
  return (
    <div className="ai-onboarding-step" data-step="confirm">
      {choosing && followed ? (
        <p className="ai-onboarding-lede">
          {localStudentSize(pick)} uses less memory than {localStudentSize(followed.target)}, so it&rsquo;s more likely to start on this
          computer.{' '}
          {have
            ? 'It’s already downloaded.'
            : `It’s a separate download; ${localStudentSize(followed.target)} stays downloaded until you remove it in Settings.`}
        </p>
      ) : (
        <p className="ai-onboarding-lede">
          Studio One is SiteOrigin&rsquo;s own AI model for editing your projects. It runs on this computer, so it works without an internet
          connection and what you write stays here. It&rsquo;s free, with no account or key.
        </p>
      )}
      <dl className="ai-facts">
        <div>
          <dt>Download</dt>
          <dd>
            {have
              ? 'Already downloaded'
              : info.received > 0
                ? `${downloadSize(left)} left of ${downloadSize(info.bytes)}`
                : downloadSize(info.bytes)}
            <span className="ai-facts-quiet">, {localStudentSize(pick)} size</span>
          </dd>
        </div>
        {status.diskAvailable !== undefined && (
          <div>
            <dt>Free space</dt>
            <dd>{downloadSize(status.diskAvailable)}</dd>
          </div>
        )}
        <div>
          <dt>Memory</dt>
          <dd>
            About {memory(info.memoryBytes)} while it works
            <span className="ai-facts-quiet">, of {memory(status.memory.total)} on this computer</span>
          </dd>
        </div>
      </dl>
      {!suits.spaceFits ? (
        <div id={spaceId} className="scope-note danger ai-onboarding-problem" role="alert">
          <CircleAlert aria-hidden="true" />
          <p>
            There isn&rsquo;t enough free space. Free up {spaceSize(short)}
            {pick === ORDER[0] ? '.' : ', or choose a smaller size.'}
          </p>
        </div>
      ) : !status.recommended ? (
        <p className="ai-onboarding-note warn">
          This computer is short on memory right now. Small is the best choice; close other apps before Studio One starts.
        </p>
      ) : !suits.memoryFits ? (
        <p className="ai-onboarding-note warn">
          This size may be slow on this computer. {localStudentSize(status.recommended)} suits it better.
        </p>
      ) : (
        <p className="ai-onboarding-fit">
          <FitBadge status={status} info={info} />
          <span>New chats in your projects will use it once it&rsquo;s ready.</span>
        </p>
      )}
      {sizes.length > 1 && (
        <Disclosure className="ai-sizes" summary={choosing ? 'Choose another smaller size' : 'Choose a different size'}>
          <fieldset>
            <legend className="sr-only">Studio One size</legend>
            {sizes.map((t) => {
              const m = rowOf(status, t, at)!;
              return (
                <label key={t} className="ai-size">
                  <input
                    type="radio"
                    name="studio-one-size"
                    value={t}
                    checked={pick === t}
                    onChange={() => (choosing ? onResize(t) : setPick(t))}
                  />
                  <span className="ai-size-text">
                    <strong>
                      {localStudentSize(t)}
                      {t === recommendedSize(status) && !(choosing && followed && t === followed.target) && (
                        <span className="badge accent">Recommended</span>
                      )}
                    </strong>
                    <span>{PURPOSE[t]}</span>
                  </span>
                  <span className="ai-size-bytes">{downloadSize(m.bytes)}</span>
                </label>
              );
            })}
          </fieldset>
        </Disclosure>
      )}
      {problemLine}
      {offline && !have && (
        <p id={offlineId} className="ai-onboarding-note warn">
          Connect to the internet to download Studio One.
        </p>
      )}
      <div className="ai-onboarding-actions">
        <button type="button" className="btn" onClick={() => (choosing ? onResize(null) : onBack())}>
          Back
        </button>
        <span className="grow" />
        <button
          type="button"
          className="btn btn-primary"
          data-action="download"
          data-autofocus
          disabled={busy || (!have && (offline || !suits.spaceFits || !status.downloads))}
          aria-describedby={have ? undefined : [offline && offlineId, !suits.spaceFits && spaceId].filter(Boolean).join(' ') || undefined}
          onClick={() => void (have ? use(pick, info.precision) : download(pick, info.precision)).then((ok) => ok && onResize(null))}
        >
          {have ? `Use ${localStudentSize(pick)}` : info.received > 0 ? 'Resume download' : `Download ${downloadSize(info.bytes)}`}
        </button>
      </div>
    </div>
  );
}

/** Your own key: the provider, the key, checked with the provider before it is saved, as Settings does. */
function KeyStep({
  connected,
  keepsStudioOne,
  hasStudioOne,
  onChecking,
  onConnected,
  onBack,
  onClose
}: {
  connected: { provider: KeyProvider; keptStudioOne: boolean } | null;
  /** Whether Studio One works, or is on its way, right now: a key then adds a provider beside it and changes neither. */
  keepsStudioOne: () => boolean;
  /** Whether a Studio One size is chosen, so the step can say beforehand what connecting does to it. */
  hasStudioOne: boolean;
  /** Whether a key is being checked, so the dialog waits for the answer before it can close. */
  onChecking: (checking: boolean) => void;
  onConnected: (done: { provider: KeyProvider; keptStudioOne: boolean }) => void;
  onBack: () => void;
  onClose: () => void;
}) {
  const [provider, setProvider] = useState<KeyProvider>('openai');
  // One draft per provider, so switching never carries one provider's key to the other.
  const [keys, setKeys] = useState<Record<KeyProvider, string>>({ openai: '', anthropic: '' });
  const key = keys[provider];
  const setKey = (value: string) => setKeys((all) => ({ ...all, [provider]: value }));
  // A check still out when the step goes is forgotten: its answer changes nothing.
  const live = useRef(true);
  useEffect(
    () => () => {
      live.current = false;
    },
    []
  );
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const keyId = useId();
  const field = useRef<HTMLInputElement>(null);
  const name = PROVIDER_NAME[provider];

  if (connected) {
    return (
      <div className="ai-onboarding-step" data-step="key-done">
        <div className="ai-onboarding-done">
          <span className="ai-onboarding-done-mark" aria-hidden="true">
            <Check />
          </span>
          <p>
            {connected.keptStudioOne
              ? `${PROVIDER_NAME[connected.provider]} is connected, and finding designs on Welcome uses it. Project chats keep using Studio One. You can switch in any chat, or in App settings.`
              : `New chats use ${PROVIDER_NAME[connected.provider]}. You can change the model in any chat, or in App settings.`}
          </p>
        </div>
        <div className="ai-onboarding-actions">
          <span className="grow" />
          <button type="button" className="btn btn-primary" data-action="done" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    );
  }

  const connect = async () => {
    const submitted = key.trim();
    if (!submitted) {
      setProblem(`Paste your ${name} API key first.`);
      field.current?.focus();
      return;
    }
    const doubt = keyDoubt(provider, submitted);
    if (doubt) {
      setProblem(doubt);
      field.current?.focus();
      return;
    }
    setBusy(true);
    onChecking(true);
    setProblem(null);
    try {
      const outcome = await api.ai.connect(provider, submitted);
      if (!live.current) return;
      if (!outcome.providers) {
        setProblem(outcome.result.ok ? `${name} didn’t accept the key.` : outcome.result.message);
        field.current?.focus();
        return;
      }
      setProviders(outcome.providers);
      // A Studio One that works, or is on its way, stays for project chats beside the key, which finding designs uses. One
      // that was paused or failed gives way: the key is what the person chose instead, and the download is kept.
      const keptStudioOne = keepsStudioOne();
      await saveSettings({ ai: { provider, setupAcknowledged: true, ...(keptStudioOne ? {} : { editorModel: null }) } });
      if (!live.current) return;
      setKeys({ openai: '', anthropic: '' });
      onConnected({ provider, keptStudioOne });
    } catch (e) {
      if (live.current) setProblem(e instanceof Error ? e.message : `Studio couldn’t check the key with ${name}.`);
    } finally {
      onChecking(false);
      if (live.current) setBusy(false);
    }
  };

  return (
    <form
      className="ai-onboarding-step"
      data-step="key"
      onSubmit={(e) => {
        e.preventDefault();
        void connect();
      }}
    >
      <p className="ai-onboarding-lede">
        Use your account with OpenAI or Anthropic. The assistant sends your messages and the site content it reads to them, and they bill
        you for what it uses. Your key is saved on this computer only.
      </p>
      <div className="ai-key-providers" role="radiogroup" aria-label="Provider">
        {(['openai', 'anthropic'] as const).map((p) => (
          <label key={p} className="ai-key-provider">
            <input
              type="radio"
              name="ai-key-provider"
              value={p}
              disabled={busy}
              checked={provider === p}
              onChange={() => {
                setProvider(p);
                setProblem(null);
              }}
            />
            <span>{PROVIDER_NAME[p]}</span>
          </label>
        ))}
      </div>
      <div className="ai-key-field">
        <label htmlFor={keyId}>{name} API key</label>
        <div className="ai-key-input">
          <input
            ref={field}
            id={keyId}
            className="input grow mono"
            type={show ? 'text' : 'password'}
            autoComplete="off"
            spellCheck={false}
            placeholder={provider === 'anthropic' ? 'sk-ant-…' : 'sk-…'}
            value={key}
            readOnly={busy}
            aria-invalid={problem ? true : undefined}
            aria-describedby={problem ? `${keyId}-problem` : undefined}
            onChange={(e) => {
              setKey(e.currentTarget.value);
              if (problem) setProblem(null);
            }}
          />
          <button type="button" className="icon-btn" aria-pressed={show} aria-label="Show key" onClick={() => setShow((v) => !v)}>
            {show ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
          </button>
        </div>
        {problem && (
          <p id={`${keyId}-problem`} className="ai-onboarding-error" role="alert">
            {problem}
          </p>
        )}
        <button
          type="button"
          className="link-btn ai-key-get"
          data-external-link
          onClick={() => void api.app.openExternal(KEY_URL[provider])}
        >
          Get an API key from {name}
        </button>
        <p className="ai-onboarding-note">
          Connect checks the key by sending {name} one short message.
          {hasStudioOne &&
            (keepsStudioOne()
              ? ' Project chats keep using Studio One.'
              : ` New project chats will use ${name}; your Studio One download is kept.`)}
        </p>
      </div>
      <div className="ai-onboarding-actions">
        <button type="button" className="btn" disabled={busy} onClick={onBack}>
          Back
        </button>
        <span className="grow" />
        <button type="submit" className="btn btn-primary" data-action="connect" disabled={busy}>
          {busy ? (
            <>
              <Spinner decorative /> Checking the key…
            </>
          ) : (
            'Connect'
          )}
        </button>
      </div>
    </form>
  );
}
