---
id: ai.edit-with-ai
title: Change your site with the assistant
summary: Choose what a request may change, write a good request, read the result, and see what the assistant can and can't do.
aliases:
  - Edit with AI
  - AI edit
  - prompt
  - what can the AI do
  - generate a page
  - write copy with AI
---

In **Edit** mode the assistant changes your project the way you would by hand. Its changes appear on the canvas, go into **History** and can be undone. Your live website changes only when you publish.

## Choose how much of the site a request can change {#scope}

The chip beside **Edit** shows what the request may change. Choose it to pick another target:

- **The selected element**: only that heading, picture, section or other element. You can also select several layers. Inside a component, the target is that copy on this page, or the part of it you selected. Other copies don't change.
- **All of** a component: every place it's used. You see this when you [open the component to edit it everywhere](help:components.create#edit-everywhere). Select an element inside it to change only that element, still everywhere the component is used.
- **This page**: its sections and settings. Collection entries have their own, such as **This post**.
- **This layout**: when you edit a collection's layout, every entry shown through it. For the layout of a collection's index, only that listing page.
- **Whole site**: pages, menus, shared styles and collections.

While the design is locked, these cover only text, pictures, links and entries.

On a new site you haven't changed yet, the target starts as **Whole site** when nothing is selected. With Studio One it starts as **This page**.

In **Ask** the chip shows what your question is about, and nothing changes. You can't pick a target there. Select something else, or switch to **Edit**.

Use the smallest target that covers the job. Adding a page, changing a menu or changing site colors needs **Whole site**. The site header and footer are shared, so a change to one shows on every page that uses it.

The assistant can't go beyond the target without asking you first. See [when the assistant asks for more access](help:ai.questions-and-approvals#wider-scope).

## Write a request that gets the result you want {#good-requests}

- **Say what the business does, for whom and where.** "We repair bicycles for commuters in Leeds, and most people book by phone" gives the assistant something true to write from.
- **Ask for one job at a time.** Several small requests are easier to check and undo than one large one.
- **Give exact wording in quotes** when it has to be used as written.
- **Name the place.** Select the element, or type `@` to mention a page, section or picture.
- **Say what to leave alone**: "Keep the prices and the photo".
- **Supply the facts.** Ask it to leave a gap or ask you when it doesn't know a price, date or name. Check anything factual before you publish.

For a large change, start in **Ask**: "What would you change on this page, and why?" Then switch to **Edit** and choose the parts you like.

## What can the assistant change for me? {#can-do}

With a hosted model and **Whole site** as the target, you can ask it to:

- write, shorten, translate or correct text, and replace wording across the site
- add, rearrange, restyle and remove sections
- create, copy, reorder and delete pages, choose the home page, and manage menus and redirects
- change the site's name, contact details, colors, fonts and type sizes
- create a blog or another collection, write entries, and manage categories, authors and entry layouts
- write search titles and descriptions, and check the site for search, layout and speed problems
- place pictures from **Assets**, or download one from a web address you allow
- build components from the ones your site has, and save them to your library
- connect an outside content source or a Mock.shop demo store
- work through your to-do list and update the project brief
- save or restore a version, undo and redo, open a page or panel, and make a file for you to save

Small models, including Studio One, can do less. They work best on one element or section at a time.

## What the assistant can't do {#cannot-do}

- **Publish your site.** You review the changes and choose **Publish** yourself.
- **See your picture files.** It chooses pictures by name, description and alt text. It can see [screenshots you capture](help:ai.context-and-attachments#screenshots), and it can have a library picture described for alt text.
- **Create images.** It works with pictures you have or ones it can download from an address you allow.
- **Change locked content.** Unlock the section or element first.
- **Change a locked design.** It can still edit text, pictures, links, search details and entries.
- **Write custom code with Developer mode off.** It builds with ready-made components instead, and says when a request needs code.
- **Edit a theme's own code.** It works on a copy in your project.
- **Read private web pages** or any address you didn't give it.

It can also make mistakes. Check facts, links and the phone layout before publishing.

## Read the result of an AI edit {#result}

When a request ends, a card under the reply says what happened:

- **Completed**: the work is done.
- **Partly done**: some of it was kept. The card lists what is **Not finished**.
- **Not finished**, as the heading: the request ended early and nothing on the site changed.
- **No changes made**: nothing on the site changed. After a question, it reads **Answered, site unchanged**.
- **Needs your review**: something needs a decision or a closer look.
- **Stopped** or **Failed**: the card says why and what was kept.
- **Changes undone**: the edit has been taken back. **Before the undo** shows the original report.

The card lists each change and the checks Studio ran, such as whether the page still builds and fits phone and desktop widths. Anything a check found is under **Needs a look**. If a component's design changed, recent results show it **Before** and **After**. **Undo** beside a change takes back that one and **Undo all** takes back the request. Choose a change with an arrow beside it to see its details, and **Open** to go to it. For older results, or a change that later ones depend on, use **Review in history**. See [undo one AI request and keep later edits](help:history.undo-and-steps#ai-turn).

If the changes were made to another chat's design, choose **Open original chat** first. You can't undo in a read-only project.

A new theme section you had rebuilt also has **Compare with the original**.

**Continue** picks up unfinished work. **Edit and try again** puts your original request back in the message box so you can change it first.

If you typed in a field meanwhile, a card holds your edit. One of its buttons takes back all the assistant's work, so read [what each button does](help:history.recovery#edit-during-ai) first.

## Approve AI changes one at a time {#keep}

By default the assistant's changes are applied and each one has **Undo** beside it. To be asked about each:

1. Open **App settings** and choose **AI assistant**.
2. Under **AI changes**, turn on **Ask me to keep AI changes**.

The changes still appear on the canvas as the assistant makes them. The result card then asks you to **Keep** or **Undo** each one, or to choose **Keep all** or **Undo all**.

## Use AI from other parts of the editor {#elsewhere}

- **Write with AI** on an empty page opens the chat, ready for you to paste copy or describe the page.
- **Fix with AI**, beside problems in the project's health checks and export, starts a request about that problem. In a code editor it suggests a fix that you review before saving.
- **Build with AI**, when you create a component, builds one from its name and description. See [Create a component](help:components.create).
- **Up next for AI**, in **Notes & tasks**, holds the tasks you've lined up. The button beside it hands them to the assistant, up to 10 at a time. See [Notes and tasks](help:together.brief-tasks-notes).
- **Write with AI** beside a picture's alt text field describes the picture. See [Write alt text](help:media.alt-text).

Most of these fill in the message box and wait for you to send.

## Have the AI rebuild a theme section as your own {#make-my-own}

Some theme sections are built with code, so you can't restyle every part. Select the section and choose **Make it my own…**. Describe a change, such as "a dark background", or leave the box empty to match the original, and choose **Make it my own**. The assistant builds a component you can edit like any other, without Developer mode.

Nothing on your pages changes until you switch to the new design. [Make it my own](help:components.theme-sections#make-it-my-own) has the full steps and the kinds of section that can't be rebuilt.
