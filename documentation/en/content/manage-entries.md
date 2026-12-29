---
id: content.manage-entries
title: Find, sort and edit many entries
summary: Search and filter the Content list, edit in a table, reorder entries, change several at once and delete safely.
aliases:
  - bulk edit
  - post list
  - spreadsheet view
  - batch change
  - duplicate post
  - trash
  - reorder posts
---

Open **Content** and choose a collection to see its entries. The list on the left is for moving between entries. With no entry open, the middle of the window shows a larger list with a table view, and the list on the left changes to filters.

## Find an entry in a long collection {#find}

Type in the find box above the list. It looks in the title, address, author, excerpt, text, categories and tags, and the fields. The box in the left list appears once the collection has 6 entries.

Narrow the list further with a status, such as **Drafts** or **Scheduled**, or with a category or tag. While an entry is open, these are in the left list, once the collection has a few entries. With no entry open, **Status** and **Filed under** fill the left side, with the number of entries for each choice. In **Table** view, they are above the table.

To drop a filter in the larger list, choose **Any status** or remove it above the list. With two or more, **Clear filters** drops them together. With an entry open, or in **Table** view, choose **All** for the status and, for example, **All categories**. Clearing filters keeps what you typed in the find box, so clear that yourself. Enter in the find box opens the first match.

While an entry is open, focus the left list and type the start of a title to jump to it. Rest the pointer on an entry there to see a short preview.

To open an entry from anywhere in Studio, use the [command menu](help:start.command-menu) and type its title. To search and replace words across the whole site, use **Find and replace**.

## Change the order of the Content list {#list-order}

Open the collection's options in **Content** for the sorts: **Newest first**, **Oldest first**, **Title** and **Collection order**. The larger list has the same choice above it. When you filter by **Scheduled**, **Next release first** takes the place of the two date sorts. Studio remembers that choice apart from the others. In **Table** view, sort with the column headings.

This changes only what you see while you work. It does not change the website. For the order visitors see, [arrange the entries](help:content.manage-entries#order) or change the [order of the index](help:content.archives-and-feeds#index-order).

If long titles are cut off while an entry is open, turn on **Show full titles** in the collection's options.

## Put entries in your own order {#order}

For a team, a menu or a list of services, you may want an order that no field can give.

1. In the options of an entry, choose **Move to first**. The list changes to **Collection order**.
2. Use **Move up** and **Move down** on other entries. They are offered while the list is in **Collection order** with no filter or search.

Lists and indexes that use **Collection order** follow it on the website after the next publish. The first move fixes the place of every entry, and Studio says so. From then on, a new article joins the order by its date: on a blog, above the latest post that is not newer, so a post you moved to first stays first. In an order that runs oldest first, it goes after that post instead. A new entry made of fields goes last. Changing an entry's date later does not move it.

To go back, open the collection's options and choose **Reset to date order**. A synced collection keeps the order of its source, so it has none of these. To put only one post first on a page, [pin it](help:editing.collections#feature).

## Edit entries in a table {#table}

If an entry is open, close it first: choose the collection's name in the path above it, such as **Posts**, or press Escape. In the larger list, choose **Table**. The panel on the left closes to make room, and **Content** shows it again. Each entry is a row, with columns for the title, status, date, groupings and fields. Articles have **Publication date** and **Author** columns. Entries made of fields have **Updated**, the day of the last revision. Studio remembers the choice for each collection on this computer.

Double-click a cell to edit it, or [use the keyboard](help:content.manage-entries#table-keys). Choose a column's heading to sort, again to reverse, and a third time to stop.

Set **Status** to **Ready** to take a draft out of drafts. If the entry has a **Publish at** time ahead, the choice is **Schedule** instead.

You can edit titles, statuses, dates, text, numbers, choices and yes or no fields here. To change an entry's author, categories, pictures, galleries, links, lists, recordings, formatted text or **Entries of a collection** fields, open the entry. Double-click such a cell or use the arrow at the start of the row.

A title cannot be empty or longer than 200 characters. Type a date as year, month and day, such as 2026-12-31, or 2026-12-31 18:30 for a field with a time. If the value changed somewhere else while you typed, Studio shows the newer one. Press Enter again to replace it with yours, or Escape to keep it. A synced collection can be read here but not edited.

In someone else's live session, a Collaborator or Copy editor can change only drafts here, and never **Status**, **Publication date** or **Updated**. A Collaborator can still edit date fields you added. A Copy editor can change only titles and text.

## Use the keyboard in the entries table {#table-keys}

With a cell selected:

- Enter or F2: edits the cell. In a text, number or date cell you can also start typing, which replaces the value.
- Space: switches a yes or no cell.
- Arrow keys: move one cell. Home and End go to the start and end of the row. Cmd+Home and Cmd+End (Ctrl on Windows and Linux) go to the first and last entry.

While you edit a cell:

- Enter: saves and moves down.
- Shift+Enter: saves and stays on the cell. In a cell with several lines, it starts a new line instead.
- Tab: saves and moves right. Shift+Tab moves left.
- Escape: puts the old value back.

## Change several entries at once {#bulk}

Select entries in the list on the left, or in the larger list while it shows **List**. **Table** has no selection. The larger list needs **Content** open on the left for this. You cannot change several at once in a synced collection, in a project open read-only or as a guest in a live session.

- Shift+click: selects everything between two entries.
- Cmd+click (Ctrl+click on Windows and Linux): adds or removes one.
- Cmd+A (Ctrl+A on Windows and Linux): selects all that the list shows.
- Space: in the larger list, selects the entry you are on. You can also click the box at the start of its row.
- Escape: clears the selection.

In the larger list, right-click an entry or press Shift+F10 for its options. This also needs **Content** open on the left. On one of several selected entries, the menu starts with the actions for all of them.

With entries selected, choose **Actions**:

- **Add to next publish**: takes the selected drafts out of drafts. Studio warns you about dates in the future.
- **Move to drafts**: leaves the selected entries out of the next publish.
- **Categories and tags…**: files all of them under terms, or takes them out. A partly filled box means some have the term, and they stay that way unless you change it. Choose **Apply**. If that would give any entry more than 50 terms in one grouping, nothing changes.
- **Delete**: deletes them after asking. Entries that something links to or names in a field are skipped, and so are entries with old addresses that still work. Delete those one at a time.

Each action is one step that you can undo. Changing a filter lets go of the selected entries it hides.

## Ask the assistant to change one entry {#edit-with-ai}

In the entry's options in the list, choose **Edit with AI…**. The entry opens, and the chat opens in **Edit** with that entry as its subject. Say what to change, such as "Shorten the introduction" or "Fill in the excerpt".

The item appears while AI features are on. It is not offered for synced entries, in a project open read-only or to guests in a live session. For how to review and undo what it does, see [edit with AI](help:ai.edit-with-ai).

## Duplicate an entry as a starting point {#duplicate}

In the entry's options in the list, choose **Duplicate as draft**. The copy opens as a draft with "(copy)" after its title. It has the same text, fields, categories, tags, authors, excerpt and featured image. It gets its own address, today as its **Publication date** and no **Publish at** time. The choice is missing in a synced collection, in a project open read-only and for guests in a live session.

Change the title before you publish it, and check that the address follows. The original stays as it was. For a detail that is the same on every entry, put it in the [entry layout](help:content.layouts) instead of copying it.

## Change the title or address of an entry {#address}

Click the title above the text to change it. A new entry's **Address** follows its title until you first publish it or type an address of your own. After that the address stays the same, so links people have saved keep working. An imported entry keeps the address it came with.

To change it yourself, edit **Address** in the entry's details. It is the last part of the web address, such as `summer-menu`. If another entry has it already, Studio asks for a different one.

When the address of a published entry changes, Studio keeps the old one working and sends visitors to the new one. Links on your own site follow. See [redirects](help:site.redirects).

## Delete an entry and choose where its links go {#delete}

In the entry's options in the list, choose **Delete** and confirm. Its page comes off the website the next time you publish.

If something depends on the entry, Studio asks for a replacement first:

- **Send its links to**: menus, buttons and text that link to it will open the page or entry you choose.
- **Send visitors to**: people who use its old addresses are sent there.
- **Replace it with**: other entries name it in a field. Only an entry of the same collection can take its place. If links or old addresses lead to the entry too, and entries have their own pages, the replacement must be out of drafts. If there is none to choose, add one or clear those fields first.

An entry that a synced entry links to or names cannot be deleted until the source changes, or until you detach that collection from its source.

If you may need it again, [move it to drafts](help:content.publish-entries#unpublish) instead.

## Get a deleted entry back {#restore}

Choose **Undo** in the message that appears after you delete, or press Cmd+Z (Ctrl+Z on Windows and Linux). Its text, details and links return.

There is no trash folder. If you have made other changes since, look in the project's history for a point before the deletion. See [restore an earlier version](help:history.versions).

An entry removed at an external source is handled by that source's settings. See [content sources](help:content.sources).

## Export entries to a spreadsheet {#export}

For a collection of fields, open the collection's options in **Content** and choose **Export as a spreadsheet (.csv)…**. The file has every entry, including drafts, with its address, title, excerpt, status, dates, authors, groupings and most fields. Formatted text is written as Markdown. Spreadsheet apps can open it.

Some things have no column. Studio names those your entries use when you export:

- Fields that hold pictures, galleries, recordings or lists
- The featured image and the entry's own text
- Links between languages, search settings and **Publish at** times
- Settings of a link beyond its address, such as **Open in a new tab**

To keep everything, make a [backup of the project](help:history.backups).

You can edit the file and bring it back with **Import…**. See [importing spreadsheets](help:importing.spreadsheets).

The option is not offered for articles, or to guests in a live session. Copy those [as Markdown](help:content.writing#copy-markdown).

## Delete a whole collection {#delete-collection}

1. In **Content**, open the collection's options and choose **Delete collection…**.
2. Read what goes with it: its entries, the pages the website loses and any sections left with nothing to show.
3. Confirm.

Its entries, layouts and settings go in one step that you can undo. Pictures stay in **Assets**. To keep a copy of a collection of fields, [export it](help:content.manage-entries#export) first. Its pages leave the website the next time you publish, and their old addresses do not lead anywhere, so [add redirects](help:editing.links#redirects) if people have links to them.

You can also ask the assistant in **Edit**, for example: "Delete the whole Testimonials collection, with every entry in it."

**Delete collection…** is not offered while the design is locked, in a project open read-only or to guests in a live session. Studio refuses to delete a collection, and tells you why, while something else needs it:

- Links from other pages go to its index or entries. Change them first.
- A field of another collection names its entries. Remove that field.
- A list on a page or the choices of a form come from it. Change or remove those.
- It is synced from an external source. Choose **Detach to local collection** first.

If you only want to hide the collection from visitors, move its entries to drafts. Turning off its pages in **Collection settings** removes those pages, but connected lists and lists you designed still show the entries. A project can have up to 20 collections.
