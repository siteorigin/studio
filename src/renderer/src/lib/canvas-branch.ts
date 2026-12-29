/**
 * The design branch on the canvas (#5406): the forked conversation whose design the site holds now, as main says it
 * (ProjectSnapshot.designOwner), named wherever the site is edited, published or exported, so a branch is never
 * published or exported as if it were the main design. The conversation open in the chat is usually that one, but not
 * always: an Undo of a switch gives the site back to the branch before it, and a branch's design the project opened
 * with stays on the site while another conversation is read.
 */
import type { Conversation, ConversationSummary, OpenedDesign, ProjectSnapshot } from '@shared/api';
import { contentModeOn } from '@shared/content-mode';

/** When clicking a different design can open its messages but cannot put that design on the canvas. */
export function branchReadNote(snapshot: Pick<ProjectSnapshot, 'readOnly' | 'aiBusy' | 'state'> | null): string | null {
  if (snapshot?.readOnly) return 'This project is read-only. Opening another chat shows its messages and leaves the canvas unchanged.';
  if (contentModeOn(snapshot?.state))
    return 'You can read other chats while the design is locked. Unlock design editing to load a different design.';
  if (snapshot?.aiBusy) return 'While the AI is working, you can read other chats without switching designs.';
  return null;
}

/** What the editor knows of the project's conversations to name the branch: each one's title and lineage. */
export type CanvasConversation = Pick<ConversationSummary, 'id' | 'title' | 'lineage'>;

export interface CanvasBranch {
  /** The forked conversation whose design the site holds. */
  id: string;
  title: string;
  /**
   * The design to go back to: the family's first conversation (`main`) while it is still there, else the nearest of the
   * branch's ancestors that is. Null once none of them is. `title` is null when it isn't known yet.
   */
  back: { id: string; title: string | null; main: boolean } | null;
}

/**
 * The branch on the canvas, from whose design the site holds (`owner`), the conversation open in the chat, and the
 * project's conversations as last listed in this opening (null until they are). Null when the site holds the design of
 * a conversation that was never forked, or of none.
 */
export function canvasBranchOf(
  owner: string | null | undefined,
  open: Pick<Conversation, 'id' | 'title' | 'lineage'> | null,
  list: readonly CanvasConversation[] | null
): CanvasBranch | null {
  if (!owner) return null;
  const listed = list?.find((c) => c.id === owner);
  const here = open?.id === owner ? open : null;
  const lineage = here?.lineage ?? listed?.lineage;
  // Without a lineage it was never forked: the main design. One neither open nor listed yet is said once it is listed.
  if (!lineage) return null;
  const title = here?.title ?? listed?.title ?? '';
  if (!list) {
    // Before the list is read: its first conversation, named when it is the branch's own parent.
    const root = lineage.rootId;
    return { id: owner, title, back: { id: root, title: root === lineage.parentId ? lineage.parentTitle : null, main: true } };
  }
  const chain = [lineage.rootId, lineage.parentId, ...(lineage.ancestorIds ?? [])];
  const first = chain.map((id) => list.find((c) => c.id === id)).find((c) => !!c);
  return { id: owner, title, back: first ? { id: first.id, title: first.title, main: first.id === lineage.rootId } : null };
}

/** The branch on the canvas in the editor's state now: what Publish changes and the Publish dialog name. */
export function canvasBranch(s: {
  snapshot: { designOwner?: string; designUnknown?: true; workspaceKey: string } | null;
  conversation: Pick<Conversation, 'id' | 'title' | 'lineage'> | null;
  canvasConversations: { opening: string; list: CanvasConversation[] } | null;
}): CanvasBranch | null {
  const snap = s.snapshot;
  if (!snap?.designOwner) return null;
  const listing = s.canvasConversations?.opening === snap.workspaceKey ? s.canvasConversations.list : null;
  return canvasBranchOf(snap.designOwner, s.conversation, listing);
}

/**
 * Whether the design on the canvas may be a branch's: one is (canvasBranch), or main names a conversation whose
 * lineage isn't known here (not the one open in the chat, nor listed in this opening: the list still on its way, its
 * read failed, or it was read before the fork was made). What publishes in one click waits for the dialog either way, never taking an unknown design for
 * the main one.
 */
export function canvasMayBeBranch(s: Parameters<typeof canvasBranch>[0]): boolean {
  // A design no conversation is known to have (a switch that couldn't read its design kept the one there): maybe.
  if (s.snapshot?.designUnknown) return true;
  const owner = s.snapshot?.designOwner;
  if (!owner) return false;
  if (canvasBranch(s)) return true;
  if (s.conversation?.id === owner) return false;
  const known = s.canvasConversations;
  const listing = known && known.opening === s.snapshot?.workspaceKey ? known.list : null;
  // Listed without it, it may be a fork made since the list was read, or one whose chat can't be read: never taken
  // for the main design. (Main names no conversation History no longer keeps a branch for.)
  return !listing?.some((c) => c.id === owner);
}

/** A design that opening a conversation never forked put on the canvas (ProjectSnapshot.openedDesign). */
export interface CanvasOpened {
  /** The conversation holding the site, null when none does, and its title, null when it isn't known. */
  id: string | null;
  title: string | null;
  /** The conversation the author was working in, to go back to: null once it is gone. */
  back: { id: string; title: string | null } | null;
}

type DesignSeen = Parameters<typeof canvasBranch>[0] & { snapshot: { openedDesign?: OpenedDesign } | null };

/** The design opening a conversation put on the canvas in place of the one the author was working on, if one is there. */
export function canvasOpened(s: DesignSeen): CanvasOpened | null {
  const snap = s.snapshot;
  if (!snap?.openedDesign || canvasBranch(s)) return null;
  const list = s.canvasConversations?.opening === snap.workspaceKey ? s.canvasConversations.list : null;
  const titleOf = (id: string) =>
    (s.conversation?.id === id ? s.conversation.title : list?.find((c) => c.id === id)?.title)?.trim() || null;
  const id = snap.designOwner ?? null;
  const instead = snap.openedDesign.insteadOf;
  // Listed without it, it was deleted: there is nothing to go back to.
  const back = instead !== null && (!list || list.some((c) => c.id === instead)) ? { id: instead, title: titleOf(instead) } : null;
  return { id, title: id && titleOf(id), back };
}

/**
 * Whether publishing the design on the canvas is asked about first: it may be a branch's (canvasMayBeBranch), or one that
 * opening a conversation put there. What publishes in one click waits for the dialog, which says which.
 */
export const publishAsks = (s: DesignSeen): boolean => canvasMayBeBranch(s) || !!s.snapshot?.openedDesign;

/** The opened design as a sentence names it: “the design from the chat “Homepage””, or “an earlier design” while untitled. */
export const openedName = (o: Pick<CanvasOpened, 'title'>): string =>
  o.title ? `the design from the chat “${o.title}”` : 'an earlier design';

/** What it is not, in the same sentence: the design the author was working on, and where. */
export const openedInstead = (o: Pick<CanvasOpened, 'back'>): string =>
  o.back?.title ? `not the one you were working on in “${o.back.title}”` : 'not the one you were working on';

/** “Coastal”, as the branch is named in a sentence: its title in quotes, or what it is while it has none. */
export const branchName = (b: Pick<CanvasBranch, 'title'>): string => (b.title.trim() ? `“${b.title.trim()}”` : 'an untitled branch');

/**
 * What the delete question says of the conversation whose branch is on the canvas (#5406): deleting it ends the branch,
 * and its design stays as the site's, which is then published and exported with no branch named. Null for any other.
 */
export function deletedBranchNote(
  owner: string | null | undefined,
  deleting: Pick<Conversation, 'id' | 'title' | 'lineage'>,
  list: readonly CanvasConversation[]
): string | null {
  const branch = owner === deleting.id ? canvasBranchOf(owner, deleting, list) : null;
  if (!branch) return null;
  const stays = 'Its design is on the canvas and stays there as your site’s design, so Publish and Export will send it.';
  const back = branch.back?.main ? ' To go back to the main design, cancel and switch from the branch in the status bar first.' : '';
  return stays + back;
}

/** What a publish says when another design was put on the canvas after it was pressed (#5406). */
export const DESIGN_CHANGED =
  'The design on the canvas changed before publishing started, so nothing was published. Check it, then publish again.';

/** The branch as a note names it: “the design branch “Coastal””, or “an untitled design branch” while it has no title. */
const theBranch = (b: Pick<CanvasBranch, 'title'>): string =>
  b.title.trim() ? `the design branch ${branchName(b)}` : 'an untitled design branch';

/**
 * What Saved versions says above its form of the design a version saved now holds (#5438): the branch on the canvas,
 * or that the design there may be one's (canvasMayBeBranch). Null for the main design, which needs no word.
 */
export function savingBranchNote(branch: Pick<CanvasBranch, 'title'> | null, maybe: boolean): string | null {
  if (branch) return `A version saved now holds ${theBranch(branch)}, which the canvas shows.`;
  return maybe ? 'A version saved now holds the design on the canvas, which may be a design branch’s.' : null;
}

/**
 * What a saved version's review says of the design restoring it changes (#5438): the branch on the canvas, in place,
 * with the chat left on the conversation it has open. Null for the main design.
 */
export function restoringBranchNote(branch: Pick<CanvasBranch, 'title'> | null, maybe: boolean): string | null {
  if (branch) return `Restoring it changes ${theBranch(branch)}, which the canvas shows, without switching conversations.`;
  return maybe ? 'Restoring it changes the design on the canvas, which may be a design branch’s, without switching conversations.' : null;
}
