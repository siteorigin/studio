---
id: design.find-and-replace
title: Search and change words across the whole site
summary: What Find and replace searches, how to choose matches, change links and phone numbers, and undo it.
aliases:
  - bulk edit text
  - change phone number everywhere
  - rename business across site
---

[Find and replace](help:editing.first-edits#replace-words) changes the same words in many places at once. Press Shift+Cmd+F (Ctrl+Shift+F on Windows and Linux) to open it.

## What Find and replace searches {#scope}

- The words on every page, in the shared header and footer, and in collection layouts. This includes the cells and column names of tables.
- Alt text of pictures.
- Each collection entry's title, excerpt, text, author and custom fields, drafts included.
- Link addresses.
- Search and sharing titles and descriptions, and the site's name and description.
- Each author's name, role and bio.
- Your business details under **Published by** in **Site details**: name, address, telephone and email, and for a local business its hours, service areas and price range.
- The holding or lock page's title and message, while that page is on.

Type under **Find**. Accents do not matter, so "zurich" finds "Zürich". **Match case** makes capitals and accents count, and **Whole word** leaves out longer words that hold yours. Matches are grouped by place, and **Open** beside one shows it in the page, the **Inspector** or the entry. Open **Find and replace** again to come back to the same search and choices, with that match marked **Last opened**.

## Choose which matches to change {#choose}

Choose **Replace…** and type under **Replace with**. Each match shows the words before and after.

- Clear a match's checkbox to leave it as it is. Use **Choose all** and **Choose none** for all of them.
- Choose **Replace** with the number of matches, or press Cmd+Enter (Ctrl+Enter).

**Also changes** lists other fields that will read differently because of your change, such as text that shows an entry's title. Check them before you replace.

A change to the header or footer reaches every page that shows it, and the dialog says so.

## Remove words everywhere instead of replacing them {#remove}

Leave **Replace with** empty and choose **remove these words**. Each match shows what is left, or **Leaves the field empty**.

A link cannot be left without an address. If your words are the whole address of a link, type a new address, or choose **Leave out the link** to remove the words everywhere else.

When you open the search from a warning about the starter's sample contact details, removing one takes away the whole contact detail, with its label, icon and link. The match says so.

## Change a phone number and the links that call it {#phone}

When you replace a phone number, Studio also looks for call links that still dial the old one, and for labels that still show it. They are listed as **Call links that still dial the old number** and **Labels that still show the old number**. Call links start unticked, so tick the ones that should dial the new number. Labels start ticked, so clear any that should stay as they are. Then replace. Test one on a phone after you publish.

## Take back a replacement {#undo}

A replacement is one change. Choose **Undo** in the dialog after it finishes, or press Cmd+Z (Ctrl+Z) later. If the site has changed since and it cannot be undone there, choose **Open History**. See [undo history](help:history.undo-and-steps).

## Matches that cannot be replaced {#blocked}

You can search a project you cannot change, but not replace. While the assistant is working, wait for it to finish. A guest in a live session can open and replace only what their role allows, and the rest says **Only the host can change these.**

Some matches have a lock and a reason. Choose **Open** to change them where they live.

- **Part of a component's design**: open the component to change it everywhere.
- **In a collection synced from another source**: change it at that source.
- **Part link, part plain text**: change it by hand.
- **A link to a page, entry or feed on this site**: choose another destination in the **Inspector**.
- **In a custom code component**: change it in the **Inspector**, since the component may use the words as a setting.

If nothing is found, check the spelling, try fewer words or turn off **Match case**.
