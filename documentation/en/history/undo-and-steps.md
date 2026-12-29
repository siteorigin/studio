---
id: history.undo-and-steps
title: Undo and redo edits, one at a time or several
summary: Take back or bring back edits, use the Changes list, undo typing in a field, and see what Undo can’t reach.
aliases:
  - ctrl z
  - revert
  - change log
  - reverse an edit
  - step back
---

## Undo or redo your last edit {#undo-redo}

- **Undo**: Cmd+Z, or Ctrl+Z on Windows and Linux.
- **Redo**: Shift+Cmd+Z (Ctrl+Shift+Z or Ctrl+Y on Windows and Linux)

You can also use the **Undo** and **Redo** buttons in the toolbar, or the **Edit** menu.

Undo takes back the newest change wherever you made it, even if you are now looking at a different page. When that happens, a notice names the change and offers to show its page.

Undo works on the project, not on the published website. If you undo something that is already live, publish again to change what visitors see.

## Undo typing without undoing the site {#typing}

While your cursor is in a text field, or in text you’re editing on the page, Undo works on that typing only. It doesn’t touch the rest of the project.

The text of a post in the writer is different. What you type there is saved as changes to the project, so if you keep pressing Undo, you go on to earlier changes elsewhere on the site.

To undo project changes again, click outside the field first, for example by selecting a layer. If the shortcut seems to do nothing, this is usually why. In **Preview**, once you have clicked in the site, the shortcut belongs to it, such as to a form you’re filling in. Use the **Undo** button in the toolbar, or go back to **Edit** first.

## Go back several changes at once {#changes-list}

1. Open the command menu and choose **Change history…**. You can also open **Version history…** from the project menu and choose the **Changes** tab.
2. Find the point you want. Each line says what changed, where and when, and whether you, the AI or a guest made it. The same change made several times in a row is grouped. Open the group to see each one.
3. Choose a change. Choosing one that is applied undoes it and everything after it. Choosing one that is undone brings it back with everything before it.

A line shows where the site is now, and another marks your last publish when Studio knows it. Opening another chat can add a line too, **Switch to** and the chat’s name, because [each chat keeps its own design](help:history.versions#new-chat). Undo it to bring back the design you had before.

With the keyboard, the up and down arrows move through the list without changing anything, the right arrow opens a group and the left arrow closes it. Enter goes to the change. If you’ve scrolled away from where the site is now, choose **Show current position**.

Changes you have undone stay in the list until you make a new edit, which clears them.

## Take back one AI change and keep later edits {#ai-turn}

The Changes list always goes back in order. To take out one AI request and keep what you did afterward, open the request’s result in chat or choose its line in History to review it. **Undo this turn only** is offered when nothing later depends on it. If something does, the review says what. If the request changed a component’s design, the review also shows it **Before** and **After**, for recent requests. See [how to stop or undo an AI request](help:history.versions#undo).

## How far back Undo goes {#limits}

Each project keeps its last 100 changes, and they are still there after you close and reopen it. When a new change is made after that, the oldest is dropped. For a point you want to keep, [save a version](help:history.versions#saved-versions).

Studio keeps this history in the project folder and never sends it anywhere, though a cloud drive that syncs the folder copies it. It isn’t part of an export, a backup or a copy made for someone else.

**Freeing up space can remove far more steps than you expect.** In the **Assets** panel, the **Free** button beside **Storage** deletes for good the files you’ve already removed from Assets, and the history that needs them. History can only be cut from its ends:

- Every Undo step goes, from the oldest up to the newest one that needs a deleted file.
- Every Redo step goes, from the first one that needs a deleted file onward.

That includes edits that have nothing to do with the files, and it can be all your steps. You may also lose the option to branch from some recent AI replies. None of it can be undone.

Your site and saved versions don’t change, so [save a version](help:history.versions#saved-versions) first. Then read what **Free up space** lists before you confirm: the steps, and how many AI replies you can no longer branch from.

## What Undo can’t bring back {#not-undoable}

- **Pinned notes** you deleted or cleared.
- **Files and steps removed by [freeing up space](help:history.undo-and-steps#limits).**
- **A sync of a connected collection.** Change the entries at the source and [sync again](help:content.sources#sync).
- **Any change made before the design was locked**, even to wording, until you unlock it.
- **A deleted AI chat**, and [its design](help:history.versions#new-chat) if that wasn’t on the canvas.
- **A saved version, review round or backup** you deleted.
- **A media file replaced by restoring a version.** Restore that file from the version Studio saved first.
- **Anything already published, sent or uploaded.** Publish again to replace it.
- **The design lock, the name in Recent projects and Publish the site with each post.** Change them back in **Site settings**, under **Project**.
- **Other code files you changed outside Studio**, in a code editor for example.

An outside edit to a page, a post, the site’s settings or a code component is different. When Studio loads one into the open project, it adds it to the list as **External change**, and **Undo** takes it back like any other step. Check the list before you undo if you also work in a code editor.

If **Undo** is unavailable, point at the button to see why. The project may be read-only, or the AI may be making changes. In [**View as**](help:together.content-mode#view-as), Undo reaches only the edits you made in that view. During a live session, undoing a guest’s change asks you first.
