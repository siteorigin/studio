/**
 * The design branch on the canvas, in the status bar (#5406): while the site holds a forked conversation's design, it
 * says so whether the chat is open or not, with a way back to the main design, to the branch's conversation, and to
 * Design Variations. A design that opening another conversation put there is said the same way, with a way back to the
 * one the author was working on. Publish and Export name either too (lib/canvas-branch).
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { ChevronRight, GitBranch, MessagesSquare } from 'lucide-react';
import type { RunState } from '@shared/api';
import { afterEditsOpen, errorText, getState, openThread, setState, toast, useStore, api } from '../store';
import { Tooltip } from '../components/Tooltip';
import { useMenu, type MenuItem } from '../components/ui';
import {
  branchName,
  branchReadNote,
  canvasBranch,
  canvasOpened,
  openedInstead,
  openedName,
  type CanvasBranch,
  type CanvasOpened
} from '../lib/canvas-branch';
import { openDesignVariations } from '../lib/actions';
import { isRemoteShell } from '../lib/remote-session';
import { aiFeaturesOn } from '../lib/ai-features';

const NO_RUNS: Record<string, RunState> = {};
/** How many times a failed read of the conversations is tried again, and the wait before the first (then longer). */
const LIST_RETRIES = 3;
const LIST_RETRY_MS = 2000;
/** Every request's thread and status: one ending may have given its conversation a title. */
const runsKey = (runs: Record<string, RunState>) =>
  Object.values(runs)
    .map((r) => `${r.conversationId}:${r.status}`)
    .sort()
    .join(',');

/**
 * Keep the project's conversations listed for naming the branch on the canvas: read again as whose design the site
 * holds, the list (a rename, a delete), or the requests going change, in the opening that asked.
 */
function useCanvasConversations() {
  const owner = useStore((s) => s.snapshot?.designOwner ?? null);
  const opening = useStore((s) => s.snapshot?.workspaceKey ?? null);
  const edited = useStore((s) => s.conversationsEdited);
  const runs = useStore((s) => runsKey(s.aiRuns ?? NO_RUNS));
  const guest = useStore(isRemoteShell);
  // A read that failed is tried again a few times, so the branch isn't left unknown until something else changes.
  const [retry, setRetry] = useState(0);
  useEffect(() => setRetry(0), [owner, opening, edited, runs]);
  useEffect(() => {
    if (!owner || !opening || guest) return;
    let live = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const again = () => {
      if (live && retry < LIST_RETRIES) timer = setTimeout(() => setRetry((n) => n + 1), LIST_RETRY_MS * (retry + 1));
    };
    void Promise.resolve()
      .then(() => api.ai.conversations())
      .then(
        (r) => {
          if (!live || getState().snapshot?.workspaceKey !== opening) return;
          if (!Array.isArray(r?.list)) return again();
          setState({ canvasConversations: { opening, list: r.list.map(({ id, title, lineage }) => ({ id, title, lineage })) } });
        },
        () => again()
      );
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [owner, opening, edited, runs, guest, retry]);
}

/** The branch on the canvas (lib/canvas-branch), worked out again only as what it is made from changes. */
export function useCanvasBranch(): CanvasBranch | null {
  const owner = useStore((s) => s.snapshot?.designOwner);
  const opening = useStore((s) => s.snapshot?.workspaceKey ?? '');
  // Only the open branch's name and ancestry matter here. A word added to its reply changes neither.
  const conversation = useStore(
    useShallow(({ conversation: c }) => (c && c.id === owner ? { id: c.id, title: c.title, lineage: c.lineage } : null))
  );
  const canvasConversations = useStore((s) => s.canvasConversations);
  const guest = useStore(isRemoteShell);
  return useMemo(
    () =>
      guest || !owner ? null : canvasBranch({ snapshot: { designOwner: owner, workspaceKey: opening }, conversation, canvasConversations }),
    [guest, owner, opening, conversation, canvasConversations]
  );
}

/** The design opening a conversation put on the canvas (lib/canvas-branch), worked out again only as what it is made from changes. */
export function useCanvasOpened(): CanvasOpened | null {
  const guest = useStore(isRemoteShell);
  const opened = useStore((s) => JSON.stringify(guest ? null : canvasOpened(s)));
  return useMemo(() => JSON.parse(opened) as CanvasOpened | null, [opened]);
}

/**
 * Open conversation `id` in the opening on screen, as the chat's own links do, once edits under way have landed
 * (#5403); true once it shows. Never while the
 * chat holds its conversation (a message on its way, its history being cleared): what it sends belongs to that one.
 */
async function openConversation(id: string): Promise<boolean> {
  const s = getState();
  const opening = s.snapshot?.workspaceKey;
  if (!opening) return false;
  if (s.chatSwitchBlocked && s.conversation?.id !== id) {
    toast(s.chatSwitchBlocked, 'info');
    return false;
  }
  return openThread(afterEditsOpen(id), opening).catch((e: Error) => {
    if (getState().snapshot?.workspaceKey === opening) toast(errorText(e) || 'Could not open that conversation.', 'error');
    return false;
  });
}

/** Design Variations on the branch's family: its conversation is opened first when the chat shows another. */
async function compareBranches(b: CanvasBranch) {
  if (getState().conversation?.id !== b.id && !(await openConversation(b.id))) return;
  await openDesignVariations();
}

/**
 * The rows of the branch's menu. `chatShowsIt`: the chat is open on the branch's conversation already. `ai`: AI
 * features are on, so the chat and Design Variations can be shown.
 */
export function canvasBranchRows(
  b: CanvasBranch,
  { chatShowsIt, ai, reading }: { chatShowsIt: boolean; ai: boolean; reading?: string | null }
): MenuItem[] {
  const back = b.back;
  const backName = back?.title?.trim() ? `“${back.title.trim()}”` : back?.main ? 'the main design' : 'its parent';
  const rows: MenuItem[] = [
    back
      ? {
          id: 'back',
          label: reading && ai ? `Read ${backName} in chat` : `Switch to ${backName}`,
          description: reading ?? (back.main ? 'Puts the main design back on the canvas' : 'Puts that branch’s design back on the canvas'),
          disabled: !!reading && !ai,
          onSelect: () =>
            void openConversation(back.id).then((shown) => {
              if (shown && reading && ai) setState({ aiOpen: true });
            })
        }
      : {
          id: 'back',
          label: 'Switch to the main design',
          description: 'The chats this branch came from were deleted',
          disabled: true
        }
  ];
  if (!ai) return rows;
  if (!chatShowsIt)
    rows.push({
      id: 'chat',
      label: `Open ${branchName(b)} in chat`,
      onSelect: () => void openConversation(b.id).then((shown) => shown && setState({ aiOpen: true }))
    });
  rows.push({
    id: 'variations',
    label: 'Design Variations',
    description: 'Compare this branch with the others',
    onSelect: () => void compareBranches(b)
  });
  return rows;
}

/** The rows of an opened design's menu: back to the one the author was working on, and the chat it came from. */
export function canvasOpenedRows(
  o: CanvasOpened,
  { chatShowsIt, ai, reading }: { chatShowsIt: boolean; ai: boolean; reading?: string | null }
): MenuItem[] {
  const { id, back } = o;
  const backName = back?.title ? `“${back.title}”` : 'the design you were working on';
  const rows: MenuItem[] = [
    back
      ? {
          id: 'back',
          label: reading && ai ? `Read ${backName} in chat` : `Switch to ${backName}`,
          description: reading ?? 'Puts the design you were working on back on the canvas',
          disabled: !!reading && !ai,
          onSelect: () =>
            void openConversation(back.id).then((shown) => {
              if (shown && reading && ai) setState({ aiOpen: true });
            })
        }
      : {
          id: 'back',
          label: 'Switch to the design you were working on',
          description: 'The chat it was in was deleted',
          disabled: true
        }
  ];
  if (ai && id && !chatShowsIt)
    rows.push({
      id: 'chat',
      label: o.title ? `Open “${o.title}” in chat` : 'Open its chat',
      onSelect: () => void openConversation(id).then((shown) => shown && setState({ aiOpen: true }))
    });
  return rows;
}

export function CanvasBranchStatus() {
  useCanvasConversations();
  const branch = useCanvasBranch();
  return branch ? <BranchStatus branch={branch} /> : <OpenedStatus />;
}

/** A design that opening a conversation put on the canvas, in the status bar until it is published or left. */
function OpenedStatus() {
  const opened = useCanvasOpened();
  const chatShowsIt = useStore((s) => s.aiOpen && !!opened && s.conversation?.id === opened.id);
  const ai = useStore(aiFeaturesOn);
  const reading = useStore((s) => branchReadNote(s.snapshot));
  const menu = useMenu();
  const rows = useRef<() => MenuItem[]>(() => []);
  if (opened) rows.current = () => canvasOpenedRows(opened, { chatShowsIt, ai, reading });
  if (!opened) return null;
  const said = `The canvas shows ${openedName(opened)}`;
  return (
    <>
      <span className="status-sep" aria-hidden="true" />
      <Tooltip side="top" label={said} state={reading ?? `It is ${openedInstead(opened)}. Publishing asks before sending it.`}>
        <button
          className="design-branch"
          data-opened-design={opened.id ?? ''}
          {...menu.triggerProps('opened')}
          onClick={(e) => menu.openAt(e.currentTarget, () => rows.current(), said, { above: true })}
        >
          <MessagesSquare aria-hidden="true" />
          <span className="design-branch-label">Design from</span>
          <span className="design-branch-name">{opened.title ?? 'an earlier chat'}</span>
          <ChevronRight className="go" aria-hidden="true" />
        </button>
      </Tooltip>
      {menu.node}
    </>
  );
}

function BranchStatus({ branch }: { branch: CanvasBranch }) {
  const chatShowsIt = useStore((s) => s.aiOpen && s.conversation?.id === branch.id);
  const ai = useStore(aiFeaturesOn);
  const reading = useStore((s) => branchReadNote(s.snapshot));
  const menu = useMenu();
  // Read as the menu renders, so an open menu follows the branch as it is now (its list read, its parent deleted).
  const rows = useRef<() => MenuItem[]>(() => []);
  rows.current = () => canvasBranchRows(branch, { chatShowsIt, ai, reading });
  const name = branchName(branch);
  return (
    <>
      <span className="status-sep" aria-hidden="true" />
      <Tooltip
        side="top"
        label={`Design branch ${name}`}
        state={reading ?? 'Your edits, Publish and Export use this branch’s design. Switch back or compare variations.'}
      >
        <button
          className="design-branch"
          data-design-branch={branch.id}
          {...menu.triggerProps('branch')}
          onClick={(e) => menu.openAt(e.currentTarget, () => rows.current(), `Design branch ${name}`, { above: true })}
        >
          <GitBranch aria-hidden="true" />
          {!/^Branch\b/i.test(branch.title.trim()) && <span className="design-branch-label">Branch</span>}
          <span className="design-branch-name">{branch.title.trim() || 'Untitled'}</span>
          <ChevronRight className="go" aria-hidden="true" />
        </button>
      </Tooltip>
      {menu.node}
    </>
  );
}
