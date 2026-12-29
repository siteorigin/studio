---
id: ai.chat
title: Use the AI chat
summary: Open the chat, send, queue and steer messages, find and copy conversations, and manage a long chat.
aliases:
  - assistant panel
  - chatbot
  - chat history
  - old chats
  - context window
  - compact conversation
---

The chat is where you ask the assistant questions and tell it what to change. Each project keeps its own conversations.

## Open the AI chat {#open}

Press **Cmd+J** (Ctrl+J on Windows and Linux), choose **AI Assistant** in the **View** menu, or choose **AI** in the editor's side rail. Pressing the same shortcut inside the chat hides it. You can change the shortcut in **App settings**, under **Keyboard shortcuts**.

To start from something on the page, select it and choose **Edit with AI…** in its menu. The chat opens with that element as the target. Pages, posts and layers have the same command in their menus, and so do your own components, as **Edit with AI**.

The top of the panel has:

- **Chat guide**: a short tour of what the assistant can change, how to give it context and when to branch.
- **Working notes**: [instructions the assistant reads with every request](help:ai.context-and-attachments#working-notes).
- **AI settings**: providers, keys and the default model.

An empty chat suggests up to three requests that fit the page or element you have open. Choose one to put it in the message box, where you can edit it before sending.

## Ask or Edit: which mode do I want? {#modes}

To ask the assistant something without it touching your site, choose **Ask**. The button at the top of the message box, beside the target, switches between two modes:

- **Edit**: makes the changes you describe.
- **Ask**: answers without changing anything. Use it to find a setting, get advice or check wording first.

Studio remembers the mode you used last.

If the project is read-only because another copy of Studio has it open, the chat shows **Ask only** and new messages aren't saved when you close the project. If it's read-only for another reason, such as a missing theme, the chat says **AI requests unavailable**. You can still read earlier conversations.

If you ask for a change in **Ask** mode, the assistant tells you to switch. You can write the same request again in **Edit**, in the same chat, and it remembers what you discussed.

## Send a message or start a new line {#send}

Press **Enter** to send and **Shift+Enter** for a new line. If you'd rather have **Enter** start a new line, open **App settings**, choose **Keyboard shortcuts** and set **Enter in an AI message** to **New line**. Then **Cmd+Enter** (Ctrl+Enter on Windows and Linux) sends.

With the message box empty, press the up arrow to bring back the last message you sent.

## Keep a draft, or write one before AI is set up {#drafts}

Each conversation keeps its own unsent message, so you can switch away and come back. The conversation menu lists them under **Not sent yet**.

If this chat's model isn't ready but another is connected, or Studio One is still downloading, an empty chat offers **Write a draft first**. The draft waits until a model is ready. When no AI is set up at all, the chat shows the setup choices instead, with **Edit unsent draft** if you already have a draft there.

Studio asks you to confirm when a draft might no longer mean what it did:

- **You wrote it in Ask and switched to Edit**: choose **Keep in Ask**, or **Use for edit** to let it make changes.
- **You selected something else**: choose **Restore original target** to go back to what the draft was about, or **Use current target**.
- **The canvas now shows another design**: choose **Open original chat**, if that chat still exists, to return to the design the draft started on, or **Use current design**.

You can't send until you've chosen.

## Send another message while the assistant is working {#queue}

You don't have to wait for a request to finish.

- **Steer** adds your message to the request that is running. The assistant reads it at its next step. Use it to correct the course: "keep the photo on the left".
- **Queue** holds the message and sends it after the current request succeeds. Use it for the next job.

**Enter** steers and **Cmd+Enter** (Ctrl+Enter) queues. If you [set **Enter** to start a new line](help:ai.chat#send), **Cmd+Enter** (Ctrl+Enter) still queues, and you choose the **Steer** button to steer. A message with attachments, another mode or another target can't steer, so it's queued instead. You also can't steer a request that is stopping or hasn't started.

Queued messages wait above the message box. Each has **Send now**, **Edit** and **Remove**. While a request is running, **Send now** adds the message to it. The queue pauses, and says why, when:

- you stop the request, edit a queued message, switch conversations or change the model
- the request fails, asks you a question, or ends as **Partly done** or **Needs your review**
- a check needs a look, or the request needs Developer mode
- the page or element a queued message is about has been deleted

Choose **Send now** to carry on with one message, or **Resume** when two or more are waiting.

To stop a request, see [stop an AI request or undo changes](help:history.versions#undo).

## Can two chats work at the same time? {#two-chats}

Yes. While one chat works, open another and send as usual:

- **A question in Ask** to OpenAI, Anthropic or a server on another machine starts at once.
- **An edit** waits for the edit that is changing the project. If the chat already has its own design, the edit may instead work on that design away from the canvas. You see the result when you open the chat again, which [puts its design on the canvas](help:ai.chat#chat-design).
- **Any request to a model on this computer** waits until that model is free.

A waiting chat shows **Queued, next** or its place in line, and its request starts by itself. **Cancel** takes it back.

While another chat works, a notice above the message box says **Working in another conversation**. Choose **Go to conversation** to see it. **Stop and undo** and **Stop and keep** there stop that chat's request, not this one's, and take you to it. A number and **paused** beside the chat's title means messages you queued in other chats are waiting for you.

## Open, save or copy what a reply gives you {#reply-extras}

A reply can come with more than text:

- **Where to change it**: links to the fields the reply is about. Each says where it goes, such as **Open in Inspector**, **Open in Site settings**, **Open in Site styles** or **Open in Content**. Choose one to open the place and go to the field.
- **Files to save**: ask for a checklist, a table or a copy of your text as a file, and the assistant can make a Markdown, CSV, JSON or plain text file. Choose **Save…** and pick a folder. The file isn't part of your site.
- **Draft for review**: text the assistant wrote for an edit that wasn't made. It hasn't been saved to the site. Copy it and paste it where you want it, or ask again.
- **From Studio Help**: the manual pages an answer came from.

If a reply says that something needs custom code, it may offer to turn on Developer mode and ask again.

## Find, rename or delete a conversation {#conversations}

Choose the conversation's title at the top of the chat to see the project's chats, branches and unsent drafts. From there you can open one (which can [change the design on the canvas](help:ai.chat#chat-design)), choose **New conversation** or **New branch**, or choose **Find, rename or delete…** to open **AI conversations**.

In **AI conversations** you can:

- search by name, request, reply or change
- filter to unread or pinned chats, and turn on **Show archived**
- **Pin**, **Archive**, **Rename** or **Delete** a chat
- choose **New section** to group chats, then drag them into it. **Option+Up** and **Option+Down** (Alt on Windows and Linux) move one with the keyboard. Clear the search and the **Unread** and **Pinned** filters first. If you remove a section, its chats move to **Other conversations**. A project can have up to 100 sections. A branch always stays listed under the chat it came from, so move that chat and its branches go with it.

A chat's name can have up to 80 characters, and a section's up to 60.

To rename the open chat, choose **Rename conversation** beside its title. For a chat with branches, **Compare** in **AI conversations** shows their designs side by side.

**Ctrl+Tab** and **Ctrl+Shift+Tab** move between conversations, in the chat and in **AI conversations**.

## Why did my site change when I opened another chat? {#chat-design}

A chat that has changed the site keeps its own copy of the design, even if you never made a branch. **Opening an earlier chat puts its design back on the canvas**, as it was when that chat was last the one being edited. Pages, text and styles changed since in another chat, by the assistant or by hand, leave the canvas. **Publish** and **Export** then use the older design.

The list of conversations says so before you open one. When it happens, a message says that the canvas shows the design this chat left, and the status bar says **Design from** and the chat's title until you switch back or publish. **History** gets a step named **Switch to** and the chat's title.

**Publish changes** doesn't send that design straight away. The **Publish** dialog opens first and says whose design it is. Once you've published it, Studio treats it as the design you're working on.

To get back to the newer design:

1. Choose **Undo** straight away. The chat you came from opens again too.
2. If you've already made other changes, choose **Design from** in the status bar, then **Switch to** and the name of the chat where you did the newer work.

If you've already published the older design, bring the newer one back and publish again.

The canvas doesn't change if the chat never changed the site, or its design is the same. It also stays as it is in a read-only project, and while the assistant is working or the design is locked.

## What is lost when I delete a chat or clear the history? {#delete}

Deleting a chat removes its messages and any message you haven't sent in it. Changes it made to the design on the canvas stay, and you can still undo them.

**A design can go with its chat.** This applies to any chat that has changed the site, not only a branch. If the chat has a design of its own and that design isn't the one on the canvas, both are deleted and can't be reopened. The question Studio asks says so. Before you agree, [apply the design](help:ai.branches-and-variations#use) or switch to it. Branches made from the deleted chat keep their own messages and designs.

**Clear history…**, under **More actions** in the conversation menu, deletes every AI conversation in the project, with unsent messages and every design that isn't on the canvas. The design on the canvas stays. Cleared conversations can't be brought back.

You can't rename, delete or clear while the assistant is working. In a read-only project you can't pin, archive or group chats either. To tidy the list without losing anything, use **Archive**.

## Search inside a chat or copy it {#find-and-copy}

Press **Cmd+F** (Ctrl+F on Windows and Linux) in the chat, or type `/find`, to search the conversation. It also looks in folded steps and reports, and opens them when they match. **Enter** goes to the next match, **Shift+Enter** to the previous one and **Escape** closes the search.

To copy a whole conversation, open the conversation menu, choose **More actions**, then **Copy chat as Markdown**. You can also type `/export`. A very long chat is copied from the start as far as it fits, and Studio tells you when it had to stop.

To copy a single reply, use the copy button under it.

## What is the ring showing how full the chat is? {#context-meter}

A model can only take in so much at once. This is its context window, measured in tokens, which are pieces of words. The ring beside the model name shows how much of it this chat uses. It turns amber at 70% and red at 90%. Choose it to see the figures, which are estimates.

As a chat fills up, requests cost more and the assistant may lose early details. You can:

- choose **New** at the top of the chat to start a fresh one from the design on the canvas. This is the best choice when you move on to a different job.
- choose the ring, then **Compact conversation**, to replace older messages with a summary the assistant works from. It's unavailable while the assistant is working, in a read-only project, or when there's nothing older to compact.
- in the same place, set **Compact automatically at** to 70%, 80%, 90% or **Off**. It starts **Off** for models with a large context window. For a small one it starts at 80%: up to 24,576 tokens for Studio One, and up to 16,384 for other models. What you choose applies to every model.

A marker in the chat shows where it was compacted. Your site isn't affected.
