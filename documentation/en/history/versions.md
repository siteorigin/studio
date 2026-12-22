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

Three controls sound alike and do different things. **New** starts a conversation, **Branch** makes a copy of the design, and **Saved versions** keeps a named point of the project itself.

## New chat {#new-chat}

**New** (or `/new`) starts an empty chat on the same design. It makes no copy: edits from either chat change the one design.

## Branch {#branch}

**Branch**, under a finished AI reply, makes a separate copy of the chat and the design up to that reply, so you can try something without touching the original. Branch from the latest reply to include recent manual edits. Click the parent's name after **From** to go back.

Type `/branch` followed by a name to branch from the latest reply. Open the chat title or type `/chats` to switch or find an unsent **Draft**. With design editing locked, switching can show just the messages. To review an edit on a copied reply, choose **Open original chat**.

**Hand off** puts a mention in the parent chat’s draft. If you deleted the parent it starts a new chat. You can edit the draft before sending it. The designs stay separate.

## Try and compare design variations {#variations}

In **Edit**, choose **Try variations** beside **Send** to make two or three branches. Each sends its own AI request. **Compare all directions** sends one request per untried card on separate copies of the whole site.

Open **Compare designs** or type `/compare` to review existing branches without sending new requests. **Compare these variations** reopens a set. To bring specific changes into the design on the canvas, choose **Use this design** and then **Choose changes**. To apply the whole design to the original, choose **Promote** in **More actions**.

Press Escape to leave comparison. If you’re previewing the site, the first press may leave preview. Click the parent name after **From** to return without applying changes.

## Stop an AI request or undo changes {#undo}

While the assistant is editing, chat and the notice above the canvas offer two ways to stop it:

- **Stop and keep** stops the request and keeps the changes it has finished. Studio checks them first. If they have errors or break the preview, they are undone and the result says why. Otherwise the result lists what was kept, **Undo all** takes it back in one step, and **Continue** carries on with the request.
- **Stop and undo** stops the request and takes back its edits. You can still choose it while Studio checks the changes you asked to keep.

Check the result for anything that stayed, such as a restored version or a file changed outside Studio. A read-only question has **Stop**. **Stop capture** ends a client review recording and keeps the edits.

After a request finishes, choose **Undo all** on its result card to take back the whole edit. To undo just one change, choose **Undo** beside it. If later changes depend on that one, History explains what would be affected. On an earlier result, **Review in history** opens its changes. The **Undo** button in the toolbar takes back the latest change.

In a live session, a guest with editing access can undo their own edits. Ask the host to recover the host’s changes or restore a saved version.

## Saved versions {#saved-versions}

<!-- destination: history.versions -->

A saved version is a named point of the project that you can restore later. Restoring puts the design on the canvas back to that point, in place, and keeps your current conversation open. It is not a copy you can open beside the original.

1. Open the project menu and choose **Save version…**.
2. Give it a name and save. Do this before a large edit.
3. To return, choose **Version history…**, review a saved version, then restore it.

Saved versions live in the project folder. Keep a separate backup as well.

## Restore one page, entry or file from a saved version {#one-item}

Open the project menu and choose **Version history…**. Find the saved version and choose **View** to inspect it. Choose a page from the list and a screen size beside it, such as **Phone**, to check how the saved page looks there. This changes nothing in the editor. Open the comparison with **Restore…** or **Review…**. Under **Restore one at a time**, choose **Restore** beside the page, entry or media file if it is available. **Restore this version** applies to the whole design.

Choosing a page restores the entire page, including its sections and lists. To recover one deleted list item and
keep later changes on that page, look up the missing text in the saved version. Go back to the current page and
[add the item again](help:editing.first-edits#items). If the item has its own entry in a collection, check whether
you can restore that entry separately.

When a file would be replaced, check its name before choosing **Replace file**. Studio saves the current version first. **Undo** cannot bring back a replaced file.
