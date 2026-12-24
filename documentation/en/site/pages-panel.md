---
id: site.pages-panel
title: Organize, duplicate and delete pages
summary: Find, reorder, nest, rename, duplicate and delete pages in the Pages panel, and choose which page is Home.
aliases:
  - page order
  - rename page
  - copy a page
  - remove a page
  - bulk delete pages
  - change homepage
  - subpages
---

The **Pages** panel lists every page in your site. To make a page, see [Add a new page](help:editing.pages#new). For the settings of one page, see [Page settings](help:site.page-settings).

## Find a page in a long list {#find}

A site with two or more pages has a find box at the top of **Pages**. Press Cmd+F (Ctrl+F on Windows and Linux) while the panel is in use to go to it. Type part of a title, an address, a language or a status such as draft. Press Enter to open the first match and Escape to clear the box.

If nothing matches, Studio offers to add a page with the name you typed. You can’t reorder pages while the list is filtered. Clear the box first.

If translated pages are waiting for a check, choose **Needs review** above the list to show only those pages.

## Read the badges beside a page {#badges}

- **Draft**: the page is left out of the website.
- **Needs review**: another language version changed after this one.
- A language code, such as FR: the page’s language. Every page has one once the site has pages in more than one language.
- A menu icon: the page has a link in the header menu.
- A number of notes: open notes are pinned to the page.

A row with no page of its own is a folder in an address. It appears when pages live under an address that has no page. Collection index pages are listed too, with their own options: **View page**, **Manage entries** and **Index settings**. An index with a design of its own also has **Edit index design**.

## Rename a page or put pages in a different order {#order}

Double-click a page, or select it and press F2, to rename it. **Page options** has **Rename** too. The page’s address stays the same.

If a heading or menu link still says the old name, Studio asks whether to update it. Tick the labels to change and choose **Update label**, or **Keep as they are**.

To reorder, drag a row up or down. You can also choose **Move up** or **Move down** in **Page options**, or press Shift+Cmd+Up or Down (Ctrl+Shift+Up or Down on Windows and Linux). A page or folder moves within its own section and takes its subpages with it. To move it into a different section, change **Inside** in [Page settings](help:site.page-settings#address).

If the header menu keeps its own order, moving a page leaves the menu alone and a note offers:

- **Match header menu**: put the menu’s page links in the same order once.
- **Always follow page order**: keep the menu in step from now on.
- **Edit menu**: open the menu’s links.
- **Keep menu as is**: close the note.

Later, **Match Pages order** in the header’s menu settings does the same as **Match header menu**.

## Nest a page inside another page {#nest}

Put one page underneath another to keep related pages together. You can then hide the pages under it to make the list shorter. Open **Page options** for the parent and choose **Add page inside**. For an existing page, open its **Page settings** and pick the parent under **Inside**. The address follows, so a page named Team inside About becomes `/about/team/`.

Pages can be nested four levels deep. Home can’t hold other pages. Use the arrow beside a parent, or the Left and Right arrow keys, to fold its subpages. **Pages options** at the top of the panel has **Expand all**, **Collapse all** and [**Import…**](help:importing.other-sites), which copies pages from another site once. Studio remembers which sections you folded in each project.

## Duplicate a page {#duplicate}

Open **Page options** and choose:

- **Duplicate**: make a copy. A copy of a published page is published too, and a copy of a draft is a draft.
- **Duplicate as draft**: make a copy that stays out of the website until you publish it. A page that is already a draft offers only **Duplicate**.

To copy a page into another language and link the two, use **Add translation…** instead. See [Translate a page](help:site.languages#add).

## Delete a page and choose where its links go {#delete}

Open **Page options** and choose **Delete page…**. If other parts of the site link to the page, choose the page those links should open instead. Links that went to a section can go to a section of the new page or to **Top of page**.

The dialog also lists what else changes:

- Its links leave the header and footer menus.
- Its card leaves any page list.
- Pages inside it stay at their own addresses.
- Older addresses that led to it can be sent to another page or left to stop working.

If the page has been published or exported, you can keep its address working by sending visitors to the page you chose. Without that, bookmarks to it stop working after you publish again. You can undo the deletion.

## Delete several pages at once {#delete-many}

Use this to get rid of lots of pages in one go. It isn’t there while the design is locked.

1. Choose **Pages options**, then **Select pages…**. You can also Cmd+click a page (Ctrl+click on Windows and Linux).
2. Click each page to pick it. Space picks the focused page and Shift picks a range. Home can’t be picked.
3. Check the number above the list. Pages stay picked when you fold their section away or search with Find, and **Delete…** deletes them too. The bar then says how many are hidden, such as “5 selected, 2 not shown”. Open the section or clear Find to see them.
4. Choose **Delete…**. Read the list of pages that will go, and choose the published page their links should open.
5. Confirm with the last button, such as **Delete 3 pages**.

If you picked only one page, Studio opens the choices for [deleting a single page](help:site.pages-panel#delete) instead.

The addresses these pages have now stop working once you publish, for bookmarks and links from other sites too. To keep one working, delete that page on its own. Older addresses that already sent visitors to these pages open the page you chose.

The whole deletion is one step in Undo. Press Escape or choose **Cancel** to stop selecting. In a live session, a collaborator can delete a limited number of pages at a time.

## Make another page the home page {#home}

You can make a different page the front page of your site. Open **Page options** for the page and choose **Make home page…**. The dialog shows the new address of both pages before anything changes. The new Home moves to `/` and the old Home moves to an address of its own. Links inside your site follow both.

If the page was published before, you can keep its old address working. It then sends visitors to Home. The dialog lists header and footer links whose words you may want to check.

A draft can’t be Home, so publish it first. A page that asks for a password can’t be Home either. To delete the current Home, choose **Delete page…** on it. Then pick the page that takes its place, or **Leave a new blank Home**. The page that takes its place loses its old address when you publish. To keep that address working, use **Make home page…** first, then delete the old Home.

## Turn a published page back into a draft {#make-draft}

Choose **Make draft** in **Page options**. It isn’t there while the design is locked, or for a guest in a live session. If published parts of the site link to the page, Studio asks what to do:

- **Open another page instead**: send those links to a page you choose. Unless you turn that off, the page’s items also leave the header and footer menus. Publishing the page later doesn’t put any of these links back.
- **Leave them as they are**: for a page you will publish again soon. The site can’t be exported until the page is published or the links change.

A link to a section opens the top of the page you choose, unless that page has the same section. Before you confirm, read the lists in the dialog. They name links Studio can’t change, and links to other drafts that would start to show. Both stop an export until you change them or publish the draft they lead to.

[Keep a draft page hidden](help:editing.pages#draft) explains what visitors see.
