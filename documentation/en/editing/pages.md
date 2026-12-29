---
id: editing.pages
title: Add a new page and link to it
summary: Create a page, change its address, update the header menu or keep a draft hidden from visitors.
aliases:
  - new page
  - page URL
  - page route
  - nested pages
  - site navigation
---

Open **Pages** on the left and choose **Add page**. For a page that belongs under another, choose its parent under **Inside**. Check the address and menu links before you add it. To give every post or product the same page layout, [use a collection](help:editing.collections#create). To move, copy or delete pages, see [Organize pages](help:site.pages-panel).

## Create a new page from the Pages list {#new}

1. Open the **Pages** list and choose **Add page**. If you're in **Content** mode, leave it first.
2. Enter a **Page title** and check **Address**, the route visitors use to reach it. Leave **Inside** at **Top level** or choose a parent page when available.
3. Under **Starts with**, choose **Blank** or a layout. Studio may pick your theme’s introduction to start with. Layouts from your other installed themes are listed too.
4. Look under **Links to it**. Add to header menu by checking “Header menu”. Add to footer links by checking “Footer links”. A top-level page gets both by default when the lists are available and have room. A nested page starts without links and only offers a header link where supported. If its parent has a language of its own, the new page takes that language and its link joins that language’s menu.
5. To work on the page in private, turn on **Start as draft**. It gets no menu links until you [publish it](help:editing.pages#draft) and add them.
6. Choose **Add page**.

If the header menu is full, Studio says so and **Edit menu** opens it. If a menu has no links yet, Studio adds a link to Home before the new page’s. When the footer has several columns of links, **Footer group** chooses the column.

For an address that is taken or kept for the website’s own files, Studio uses a similar one and shows it before you add the page.

## Change a page address {#address}

In **Pages**, open **Page options** for that page. Choose **Page settings**, then **Page** in the **Inspector**. Change **Address** and press Enter or leave the field. A name alone keeps the page in its current folder. A full path can move it elsewhere. Changing a parent's address also moves the pages inside it. Home stays at `/`.

## Change header menu links and navigation order {#menu}

The header menu is the list of links at the top of your pages. You can add a page to it or take one out. For a published page, open **Pages**, then its **Page options**. Choose **Add to header menu** or **Remove from header menu** where available. This changes the header in that language. The page address and footer links stay the same.

To edit the whole header menu, choose **Pages options** at the top of **Pages**, then **Edit header menu…**. Under **Order**, choose **Own order** to drag links or move them with the buttons. **Follow page order** keeps eligible links in page order within their groups. Other links keep their places.

## Keep a draft page hidden from visitors {#draft}

In **Pages**, open **Page options** beside a page other than Home and choose **Make draft**. The next website export leaves the page out. If published pages link to it, Studio asks whether to send those links to another page or leave them as they are. Sending them also takes the page’s menu items out, unless you turn that off. Publishing the page later doesn’t put those links back. Links left as they are block the export.

When the page is ready, choose **Publish page** in **Page options** and add any menu links you need. Both hiding and restoring a page on the live website require [publishing the site again](help:editing.publishing#publish).

## Protect a page with a password {#password}

To limit access to one page of a public website, open **Page options**, then **Page settings**. In **Page** turn on **Require a password**. Open **Site settings**, choose **Visibility** and open **Site visibility**. For a public site with only this page protected, leave **Who can see the site** set to **Public**. Under **Password protected pages**, enter the **Password** and choose **Set password**. If you see **Change**, check with the site owner first. All protected pages and collections share that password. For a whole collection, use **Require a password** under **Pages** in **Collection settings**.

Check where you will publish before adding private information. The password is checked only by:

- a **Node.js server** that you export and run yourself
- a static website on **Cloudflare Pages**, published from Studio or exported with the password check and uploaded there

Anywhere else the page is open to anyone with the address. A site with a server that you publish from Studio, to any host, leaves the page open too. Compare [what each host does](help:site.visibility-and-passwords#hosts).

The password covers the page’s words. Pictures, PDFs and other files on it still open for anyone who has their address, and pages inside it need their own switch. Home can’t have a password. A protected page is left out of search engines, the sitemap and your site’s own search. Test the published page in a private window before sharing it.

## Change a search title and description or hide a page from search engines {#search}

Choose **SEO** on the left and open the page's row. Under **Search result**, change **Search title** and **Description** to describe that page. Search engines choose what to display and can use different words.

Under **Search visibility**, **Hide from search engines** asks search engines to leave the page out. **Hide from site search** applies to searches on your own site. A public page stays accessible by its address. For private work, [make it a draft](help:editing.pages#draft) or [check the password options](help:editing.pages#password).
