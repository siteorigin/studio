---
id: history.recovery
title: Recover work after a crash, conflict or damaged file
summary: Unfinished saves, lost typing, files changed in two places, read-only projects and projects that won’t open.
aliases:
  - project won’t open
  - corrupted project
  - save failed
  - unsaved work
  - file conflict
  - read-only project
---

Studio saves each change to the project folder as you make it, so there is no save step to remember. This article is for the times when something gets in the way. If you can’t fix a problem here, [restore a backup](help:history.backups#restore).

## Check that your work is saved {#saved}

You won’t lose saved work when you quit. It is there when you open the project again. The toolbar shows when everything is saved. Press Cmd+S (Ctrl+S on Windows and Linux) to finish what you are typing and save it. A message confirms **All changes are saved on this computer.**

If you close a project while a field holds something that can’t be saved, such as an incomplete address, Studio asks first. **Keep editing** takes you back to the field. **Leave without it** closes the project and drops only that text.

Saving keeps the project on your computer. It doesn’t change the website until you publish.

## “Save failed” or “Save not finished” {#save-failed}

First check that your disk has free space and that you can write to the project folder. Then open **Project health** from the message:

- **Save failed**: your last change wasn’t saved. Everything before it is safe. If a card shows the text you typed, choose **Try again** on it. Otherwise make the change again.
- **Save not finished**: nothing more is saved until this one finishes. Choose **Retry**. Changes you make meanwhile are not saved, so do this before you carry on.
- **Save incomplete**: a save was interrupted, and some pages may not match each other. Check the pages you were working on, fix what is wrong, then choose **Mark as checked**. Backups wait until you do.

## “Not saved yet”: you typed in a field while the AI was working {#edit-during-ai}

Only one of you can change the project at a time. If you type in a field while the AI is working, Studio keeps your edit on a card at the edge of the window and changes nothing until you choose:

- **Wait.** When the AI finishes, choose **Apply my edit**. Studio checks that the AI didn’t change the same field, then saves your edit. The AI’s changes stay.
- **Undo the AI’s changes and apply my edit**: stops the request, takes back everything it has changed so far, then applies your edit. If you only want your text in, wait instead.
- **Save now**: saves your edit straight away without stopping the AI. It is there only while the AI is waiting for your answer to a question. If the AI has already changed that field, the edit waits until the request ends.
- **Discard**: drops your text for good. The AI’s changes aren’t affected.

After that, the card may say **Not applied**:

- **This changed while the AI was working**: the AI changed the same field. **Replace with my edit** puts your text in place of what is there now. **Discard** keeps what is there.
- **It no longer exists**: the page or element your edit was for is gone. Choose **Copy text** to use it elsewhere, then **Discard**.
- **Another reason**: fix what it says, then choose **Try again**.

Answer the card before you close the project, because the text on it isn’t saved. Changes that aren’t typed are refused while the AI works, so make those again afterwards.

## “Not saved”: a field changed elsewhere, or its save failed {#edit-not-saved}

Studio keeps what you typed on a card and leaves the project as it is. What you can choose depends on the reason:

- **This changed somewhere else while you were typing**, for example because the file was edited outside Studio. The card shows what the field holds now. **Replace with my edit** overwrites that with your text. **Discard** keeps the other version and drops yours.
- **The save failed**: free some disk space or fix what the card says, then choose **Try again**.
- **The save didn’t finish**: open **Project health** and choose **Retry**, which finishes saving this edit. **Dismiss** only hides the card. It doesn’t cancel the save.
- **An earlier save has to finish first**: this edit hasn’t been saved. Choose **Retry** in **Project health**. If the card is still there afterwards, choose **Try again** on it. **Discard** drops the edit.

**Copy text** is there whenever the card holds text. Use it before you discard anything you may want again.

If you lost the connection to someone else’s live session, see [what happens to edits you typed offline](help:together.join-a-session#offline).

## “The editor stopped working” {#crash}

Studio usually reloads the editor and brings your project back by itself. If it keeps stopping, you see **The editor stopped working**. Choose **Reload** or **Reload Editor**. Saved work isn’t affected.

Text you were typing on the page is offered back on a card that says **Kept from before the editor stopped**. It isn’t saved until you put it back. See [get back text you typed on the page](help:design.preview#unsaved-text).

Text you were still typing in a settings field or code editor comes back when the editor reloads. If the project has changed since, Studio doesn’t put unsaved code back by itself. It shows what was kept, and you choose **Use my changes**, **Copy** or **Discard**.

If it keeps happening, choose **Help > Report a Problem**.

## Settle a file conflict after an edit outside Studio {#conflicts}

This happens when a project file is edited outside Studio, for example in a code editor or by a sync, while Studio has its own version. Studio never overwrites the other edit. It shows a file conflict and asks you to choose before you carry on.

1. Open **Project health** and find **A file changed in two places**.
2. Choose **Compare versions**. The differences are marked, and **Next** goes through them.
3. Choose **Use SiteOrigin Studio’s version** or **Keep the file on disk**. To combine them, choose a side for each difference, then **Use the merged version**.

If the combined file wouldn’t work, **Use the merged version** is unavailable. A note says which difference to choose again.

The version you didn’t use is kept under **Saved copies** in **Project health**, so you can look at it again. If you merged them, both are kept. If an AI request was changing the file, you can also open the version it tried to save. You can only compare that one, and it goes to **Saved copies** too.

If the file was deleted outside Studio, the second choice is **Keep the file deleted**. **Use SiteOrigin Studio’s version** puts the file back.

Files that Studio makes from your pages can only be restored, because your edit would be lost the next time the page changes. Make the change in the page. If you edited a design’s own file, **Convert to code component** keeps your edit, but it needs [Developer mode](help:code.developer-mode).

If a code component’s file was deleted, choose **Put the file back**, or remove the component from the project.

## A cloud drive made a second copy of a file {#cloud-copies}

If you edit the same project on two computers before Dropbox, OneDrive, Google Drive or iCloud has synced, the drive keeps two copies of a file. **Project health** lists this under **Warnings**.

Choose **Compare versions**, then **Keep the original** or **Keep the copy**. The one you don’t keep isn’t deleted. It goes to the project’s recovery folder. If you keep the copy, **Undo** takes that back.

If the original has since been removed from the project, the choices are **Leave it out**, which keeps the project as it is, and **Put the copy back**, which adds the copy to the project.

To avoid this, close the project on one computer and let the drive finish syncing before you open it on another.

## The project is read-only {#read-only}

The status bar says **Read-only**. Choose it to see the reason in **Project health**:

- **It is open in another copy of Studio**, perhaps on another computer. Close it there, then open it again here. If that copy crashed and is no longer running, choose **Unlock…**, then **Unlock and edit**. Don’t unlock it while the other copy is open, because each could overwrite the other’s changes.
- **Another copy of Studio took over while you were working**, or the project’s lock was removed. Close the project in the other copy, then choose **Unlock…**.
- **The undo history file came back** after it had gone missing, for example when a drive finished syncing. Close the project and open it again to edit.
- **The undo history can’t be read, or is older than the one last saved**, for example while a cloud drive is still syncing. Let the sync finish, then open the project again. If that doesn’t help, move `.siteorigin/history/history.json` out of the project folder. The project then opens for editing, without the undo steps in that file.
- **Its theme isn’t installed.** Download the theme from the message in **Project health**, if it is offered there.
- **The project folder is gone, or holds a different project.** Close the project and open it from where it is now.

You can look around a read-only project, but you can’t edit or export it. To carry on in a separate project, choose **Duplicate project…** in the project menu and pick another folder. The copy starts without the undo steps, saved versions and AI chats, and changes you make in it don’t reach the original. If the theme is missing, the copy needs it too.

## “Couldn’t open project” because a file is damaged {#damaged}

Studio names the file and leaves the project as it is. If it can read any saved versions, it lists them:

1. Choose the version you want under **Restore a saved version**.
2. Choose **Restore and open**.

The project’s files as they were are kept in its `.siteorigin/recovery` folder, so you can still get at them. In the project itself, you lose the changes made after that version, and **Undo** can’t go back to anything from before the restore.

If no version can be read, restore the damaged file from your own backup of the folder, or open a [project backup](help:history.backups#restore). **Show in folder** takes you to the files. **Remove from Recent projects** only takes it off the list.

If the message says the project is from a newer version of Studio, update the app and open it again. Nothing in the project was changed.

If a message says your disk is full, that Studio lacks permission or that the drive reported an error, fix that first. The project may be fine.

## Earlier steps are missing from Undo {#history-damaged}

If the undo history file is damaged, Studio sets it aside and starts a new one. Your site is as you left it, but you can’t undo the earlier steps. Use [a saved version](help:history.versions#saved-versions) to go further back.
