---
id: ai.questions-and-approvals
title: Answer the assistant's questions
summary: What to do when a request waits for you, asks to change more of the site, or needs your permission.
aliases:
  - assistant is waiting
  - AI permission
  - approve AI
  - Needs your answer
  - Waiting for you
---

Some requests pause until you decide something. Nothing more happens in that request until you answer or stop it.

## Why has the assistant stopped to ask me something? {#answer}

It asks when a wrong guess would matter, when you told it to ask, or when a step needs your permission. The chat shows **Waiting for you**, and the question sits above the message box.

- Choose one of the answers, if it offers them.
- Or type your own under **Type your answer…** and send it.
- If it asks for a picture, choose **Answer with an image**. Pick one from **Assets** or, when it's offered, choose **Add an image from your computer…**.

You can also drop or paste one image into the message box to answer with it. Questions about how much may change, or where a form sends, take words only. A question from a guest's request or a variation can take a picture from **Assets**, but not a new one from your computer.

You can't attach other files while a question waits. Answer first and add them to your next message.

To drop the request instead, choose **Stop and undo**, or **Stop and keep** to keep the changes so far. A question you sent in **Ask** has only **Stop**. If the question is in another conversation, choose **Answer** in the notice to go to it. With the chat closed, choose **Answer in chat** above the canvas.

To be asked fewer questions, put the facts in your request, or say "Choose for me and tell me what you picked".

## Should I let the assistant change the whole site? {#wider-scope}

A request can only change its target. If it needs more, it asks before it goes further, and you choose:

- **No, only change the selection**: the original limit stays. The assistant does what it can within it. If the target is a page, a post or a component, the answer names it.
- **Just** and a page's name: allows that one page, for this request only. The target beside **Edit** stays as it was. You see this choice when the job needs one page beyond the target, such as the page your selection is on or another page you named.
- **Yes, allow changes across the whole site**: the assistant can edit pages, menus, shared styles and collections. Later requests in the conversation start from **Whole site** too. To take it back, choose a smaller target beside **Edit**. While you edit a component, the answer says it allows changes beyond that component.

Typing "yes" or "OK" also allows the whole site. In a live session, a yes to a guest's request covers that request only.

Say yes when the job needs it. Changing a shared component, the site's palette or the header affects every page that uses it. If you're unsure, say no and send a new request that names what may change.

## Actions that need your permission {#permissions}

Studio shows its own question, in its own words, before the assistant does any of these:

- **Delete pages.** Names the pages. If you agree with **Save a version and delete**, Studio saves a version in **History** first, and the pages stay if that fails. When this request has already saved one, the answer is **Delete the page** or **Delete the pages**.
- **Delete a picture or document that's in use.** Lists where it's used. Keep it, swap in another file first, or delete it and remove its uses. If the request has already removed some uses, you can't swap, and keeping the file undoes everything the request changed. Several files are kept or deleted together.
- **Restore a saved version.** Shows what restoring would change. Choose **Restore** to go ahead.
- **Download an image into Assets.** Names the website it comes from. You're asked only about addresses you didn't write yourself. If you refuse, the request goes on without it.
- **Clear layout settings you've made.** Appears when a component's control is changed or removed and copies on your pages have set it.

If the assistant decides by itself that a request calls for saving a version, capturing a client review, saving to your library or stepping through History, Studio checks with you first. When your message asks for it in so many words, it goes ahead.

## Allow the assistant to connect services or change code {#permissions-services}

Studio also asks before anything that sends data somewhere new or runs code:

- **Send a design question to OpenAI.** Appears only if you turned on [design advice for Studio One](help:editing.offline-editor#advice).
- **Send your question to SiteOrigin Help.** Shows the whole message. Choose **Keep local** to use the manual on this computer instead.
- **Connect an outside content source or a demo store.** Names where the content comes from and any saved secret it signs in with. Studio also asks before a sync that found no records takes your entries offline.
- **Change where forms, site search or comments send or load data, your head code, visitor consent or embedded widgets.** Choose **Review changes** to see each one before you allow it.
- **Save, test or delete an API endpoint, or insert a saved component that has code.** Shows the code or the request first. These need Developer mode.

Nothing is connected, sent or saved until you agree. If you refuse, things stay as they are.

## Check wording or removals before you agree {#review}

Some questions have details to read first.

**Review changes** opens the changes to a contact form, head code or another setting that sends or loads data, before and after. For a form, check the address: a wrong one means you miss messages from visitors.

[Studio One](help:editing.offline-editor) also checks with you before it replaces text across the site, removes content, moves or reorders sections, or changes where a link goes. If you choose to keep things as they are, it makes no more changes in that request.

- **Check the proposed wording** shows new text before it replaces yours. "This text will be cleared" means the field would be left empty.
- **Review layers to remove** lists what a removal would take away, including anything nested inside.

If the details aren't what you meant, choose the answer that keeps things as they are, or type a correction. The assistant reads what you write.

If the project changes while a question waits, your answer may no longer apply. Studio then applies nothing and the assistant reads the project again.
