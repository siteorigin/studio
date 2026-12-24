---
id: history.versions
title: New chat, Branch and Saved versions
summary: Start a chat, branch and compare design variations, undo edits or restore a saved version.
aliases:
  - undo
  - restore
  - checkpoint
  - copy of my site
---

Three controls sound alike and do different things. The difference is in what each one copies. **New** starts a conversation, **Branch** makes a copy of the design, and **Saved versions** keeps a named point of the project itself.

## New chat {#new-chat}

**New** (or `/new`) starts an empty chat on the same design you see on the canvas. It makes no copy when it starts, but once the site changes in the new chat, each chat keeps its own design.

Opening an earlier chat that changed the site puts its design back on the canvas, as it was when you left that chat. Changes made since in other chats, or by hand, leave the canvas. They aren’t lost: choose **Undo**, or open the other chat again. A message tells you when the design has changed, and the status bar says **Design from** and the chat’s name until you go back or publish.

The canvas stays as it is if the chat you open never changed the site, while the AI is working, in a read-only project or when the design is locked.

**Publish** and **Export** use the design on the canvas. While it’s one that opening an earlier chat brought back, **Publish changes** opens the **Publish** dialog, which says so, instead of publishing at once. To keep all your work on one design, carry on in the same chat.

Deleting a chat that changed the site also deletes its design, unless that design is the one on the canvas. It can’t be reopened, so switch to it first if you want to keep it. **Clear history…** does the same for every chat. See [why the site changes when you open another chat](help:ai.chat#chat-design).

## Branch {#branch}

**Branch**, under a finished AI reply, makes a separate copy of the chat and the design up to that reply, so you can try something without touching the original. Branch from the latest reply to include recent manual edits. The branch opens in the chat with its design on the canvas, and what you edit from then on goes into the branch. Click the parent's name after **From** to go back.

Type `/branch` followed by a name to branch from the latest reply. Open the chat title or type `/chats` to switch or find an unsent **Draft**. With design editing locked, in a read-only project or while the AI is working, switching shows just the messages. To review an edit on a copied reply, choose **Open original chat**.

**Hand off** puts a mention in the parent chat’s draft. If you deleted the parent it starts a new chat. You can edit the draft before sending it. The designs stay separate.

## Try and compare design variations {#variations}

**Try variations**, beside **Send** in **Edit**, makes two or three branches, each with its own AI request.

To review existing branches without sending new requests, choose **Design Variations** at the top of the chat, or type `/compare`. The button is there once the chat has a branch. The **Design Variations** link in the chat, where a branch starts, opens the same view.

- **Use this design**, then **Choose changes…**, brings specific changes into the design on the canvas. **Apply whole design…** there replaces all of its styles, pages and components.
- **Promote to “…”…**, in **More actions**, applies the whole design to the original chat.

Press Escape to leave the comparison and return without applying changes. In a branch, clicking the parent’s name after **From** switches the chat and the canvas to the parent’s design, and the comparison stays open. See [how to work with branches and variations](help:ai.branches-and-variations).

## Stop an AI request or undo changes {#undo}

While the assistant is editing, chat and the notice above the canvas offer two ways to stop it:

- **Stop and keep** stops the request and keeps the changes it has finished. Studio checks them first. If they have errors or break the preview, they are undone and the result says why. Otherwise the result lists what was kept, **Undo all** takes it back in one step, and **Continue** carries on with the request.
- **Stop and undo** stops the request and takes back its edits. You can still choose it while Studio checks the changes you asked to keep.

Check the result for anything that stayed, such as a restored version or a file changed outside Studio. A read-only question has **Stop**. **Stop capture** ends a client review recording and keeps the edits.

After a request finishes, choose **Undo all** on its result card to take back the whole edit. To undo just one change, choose **Undo** beside it. If later changes depend on that one, History explains what would be affected. On an earlier result, **Review in history** opens its changes. The **Undo** button in the toolbar takes back the latest change.

In a live session, a guest with editing access can undo their own edits. Ask the host to recover the host’s changes or restore a saved version.

## Saved versions {#saved-versions}

<!-- destination: history.versions -->

A saved version is a named point of the project that you can restore later. It lets you undo a big mistake by going back to an earlier version of the site. Restoring puts the design on the canvas back to that point, in place, and keeps your current conversation open. It is not a copy you can open beside the original.

1. Open the project menu and choose **Save version…**.
2. Give it a name and save. Do this before a large edit.
3. To return, choose **Version history…**, review a saved version, then restore it.

A saved version holds your pages, content, settings, media and custom code components. It leaves out other code you wrote by hand, such as endpoints and helper files, so keep those in [a backup](help:history.backups) or [Git](help:history.git-snapshots#what-it-adds).

The project summary and AI working notes stay as they are now when you restore. The to-do list goes back to the one in that version.

Saved versions live in the project folder. [Keep a separate backup](help:history.backups) as well.

Before a restore, Studio shows what would change and saves your current work as a version of its own. A notice then offers **Undo**. If the design is locked, you can’t restore a whole version or a single page until you unlock it.

If the canvas shows a design you branched from a chat, saving keeps that design and restoring changes it, not the original. A note says which design it is, so check it first.

## Restore one page, entry or file from a saved version {#one-item}

Open the project menu and choose **Version history…**. Find the saved version and choose **View** to inspect it. Choose a page from the list and a screen size beside it, such as **Phone**, to check how the saved page looks there. This changes nothing in the editor. Open the comparison with **Restore…** or **Review…**. Under **Restore one at a time**, choose **Restore** beside the page, entry or media file if it is available. **Restore this version** applies to the whole design.

If an entry lacks a field that has since been marked **Required**, it comes back as a draft, and a notice names the field. Fill it in, then publish the entry again.

Choosing a page restores the entire page, including its sections and lists. To recover one deleted list item and
keep later changes on that page, look up the missing text in the saved version. Go back to the current page and
[add the item again](help:editing.first-edits#items). If the item has its own entry in a collection, check whether
you can restore that entry separately.

To look before you restore, choose **View pages** in the review, or **View** beside a page or entry. The screen sizes are **Wide desktop**, **Desktop**, **Tablet** and **Phone**. **Canvas width** is there too when your canvas is at some other width. **Back to review** returns to the comparison.

When a file would be replaced, check its name before choosing **Replace file**. Studio saves the current version first. **Undo** cannot bring back a replaced file.

## Find, rename, pin or delete a saved version {#manage}

Open **Version history…** from the project menu. When there is more than one version, you can search by name or show only **Named**, **Pinned** or **Automatic** ones. Beside each version you can choose:

- **View**: look at its pages as they were saved. Nothing changes.
- **Rename**: give it a clearer name, up to 80 characters.
- **Pin**: protect it from being deleted. Choose **Unpin** first if you want to delete it.
- **Delete**: remove it for good. Your site and undo history stay as they are.

**Matches your site** marks a version that is the same as the site now. **Live on** and a name marks the one visitors see, and **Last published to Git** marks the one you last sent to a Git repository. Versions share the pictures and fonts they have in common, so several of them take less space than separate copies. The total is shown at the bottom.

## A saved version won’t open, or versions can’t be saved {#version-problems}

Your site isn’t affected by any of these:

- **Part of this saved version is missing or damaged, so it can’t be restored.**: choose another version, or [restore a backup](help:history.backups#restore). If a cloud drive holds the project, let it finish syncing and try again first.
- **The list of saved versions could not be read**: you can’t save or delete versions until this is fixed. Let any cloud drive finish syncing, then close the project and open it again. If that doesn’t help, look for another copy of the project folder and copy `.siteorigin/versions/versions.json` from it. Studio’s own backups don’t hold saved versions. If you have no good copy, close the project and move that file out of the folder. Studio then starts a new list, so keep the file you moved in case it can be repaired.
- **The saved versions were made by a newer version of SiteOrigin Studio.**: [update Studio](help:start.install#updates) to use them.

## Versions Studio saves for you {#automatic}

Some versions appear without you saving them:

- **Starting version**: the project as it was when Studio first opened it.
- **Before restoring** and a version’s name: your work as it was before that restore.
- **Before changing theme**: the site before you switched themes.
- **Published to** and the host’s name, **Exported website** and **Exported source project**: what you published or exported.
- **Original handover** and **Recovered copy**: a project someone handed to you, or one opened from a backup. Both are pinned.

Studio doesn’t save versions on a timer. A mark on the project’s name in the toolbar reminds you when your edits aren’t in one yet. It becomes stronger after an hour, or after 40 changes.

## See exactly what differs from a saved version {#compare}

Choose **Restore…** or **Review…** beside a version. The review lists what restoring would remove, change and bring back, such as pages, entries, styles and settings. To read the files that differ line by line, open **Technical details** below that. With [Developer mode](help:code.developer-mode) on, the files are listed there already.

If files were missing from the project when the version was saved, the review says so, because restoring can’t bring those back. If you edit the site while the review is open, it updates before you can restore.
