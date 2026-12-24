---
id: together.contributors
title: Manage contributor links and writer permissions
summary: Turn on links, choose Contributor, Author or Editor, allow photos, apply work automatically, and replace or revoke a link.
aliases:
  - guest author
  - writer account
  - editorial workflow
  - auto-accept
  - revoke access
---

A contributor link lets a writer work on posts and page text in a browser, without SiteOrigin Studio or an account. To give someone one page or article, start with [how to limit access](help:editing.sharing#contributors). This article covers every option on a link.

## Turn on contributor links the first time {#turn-on}

1. Open **Share**, choose **Contributors**, then **Contributor links…**.
2. Choose **Turn on contributor links**.

You do this once for a project. It sets up a mailbox at a relay, an internet service that passes writers’ work to you. What writers send is encrypted in their browser before it leaves.

You can also open **Contributor links…** from a collection’s menu in **Content**. The form then starts with that collection chosen.

## Fill in a new link {#new-link}

Choose **New link** and work down the form:

- **Who it is for**: the writer’s name. They see it too.
- **Role**: **Contributor**, **Author** or **Editor**.
- **What they can write**: new entries in a collection, an existing entry to revise, a new page, or an existing page. **The text of** a page opens its longer text as a document to revise. **The copy of** a page opens each heading, button and other piece of wording as a field of its own. One link can hold up to 32. A collection is offered only if **A page for each entry** and **Entries have text of their own** are both on in its **Collection settings**. A synced collection isn’t offered, because its entries are written at their source.
- **Note for the writer**: instructions shown with each thing they write, up to 20,000 characters.
- **Credit their posts to**: a site author from **Content**. It starts with no author, and needs at least one author on the site.
- **Link works for**: 1 day, 7 days or 30 days. It starts at 7 days.
- **Let them attach photos**: off until you turn it on. Turn it on if the collection has a required picture.

Choose **Make link and copy it**, then send the link privately. A project can have up to 32 working links.

## Choose between Contributor, Author and Editor {#roles}

- **Contributor**: sends drafts for you to review. Nothing they write is applied until you accept it.
- **Author**: the same work, but you can let it apply without reviewing it.
- **Editor**: writes with the same trust as an Author, and can review another writer’s work when you ask them to.

These roles belong to the link. They are separate from [live session roles](help:together.live-roles) and from the author names shown on posts.

## Ask an Editor to check a writer’s work first {#editor-review}

When you make a link for a Contributor or Author, fill in **Ask an Editor to review** with the Editor’s name. Studio makes a second link for them. It waits in the list with its own **Copy link**, and counts toward the 32.

The Editor reads what the writer sends, then recommends approving it, rejecting it or asking for changes. You still decide, unless you have set the Editor’s decisions to apply automatically.

- An Editor’s own writing can’t be given to another Editor to review. It comes to you.
- If the writer’s own link has **Auto-accept** on, their work can be applied before the Editor reads it. Leave it off if you want every piece checked first.
- An Editor’s link made only for reviewing has no **Fresh link** button. To replace it, make the writer a new link and name the Editor on it again.

## Apply a trusted writer’s work automatically {#auto-accept}

For an Author or Editor, set **Their work** to **Auto-accept** instead of **Review before applying**. Studio applies what they send when it receives it, as long as nothing else changed the same place. Anything else waits for your review.

If the project publishes to a host, you can also turn on **Auto-deploy**. It publishes only when the site has no other changes and what is live is exactly what Studio last published. Otherwise the work waits for your next publish.

Both need the project open in Studio on your computer. To change them later, find the link in the list and choose **Change review**, or **Change review and publishing** if the project publishes to a host.

## “Not deployed” after you change or remove your host {#host-changed}

**Auto-deploy** belongs to the host you turned it on for. If the project publishes somewhere else now, the link says **Not deployed**. Turn on **Auto-deploy** again for the new host, or choose **Leave Auto-deploy off**. With no host at all, choose **Turn Auto-deploy off** to stop the notice. Accepted work still goes into your project.

## How long a link lasts, and when it can be copied {#expiry}

The writer must open the link within a day of you making it. Once opened, it works for the time you chose, in the browser that opened it.

You can use **Copy link** again only while the project stays open from when you made the link, and only before the writer opens it. After that, make a fresh one.

Working links are under **Current links**, and the rest under **Ended links**. The list shows where each link stands: **Not opened yet**, **Opened in a browser**, **Ended** or **Revoked**. **Waiting for the relay** means the link isn’t ready yet, so check your internet connection and choose **Refresh**.

## Give a writer a fresh link {#fresh-link}

Use this when a link has expired, was opened in the wrong browser or was lost. Find the writer in **Contributor links…**, choose **Fresh link**, then **Make a fresh link** and send them the new one.

The new link offers the same things to write, as they are in your project now. The old link stops working once the relay has the new one. Work they sent before then still reaches you. Anything they hadn’t sent stays in the old browser, so ask them to send it or copy it first. **Auto-accept** is off on the new link until you turn it on, and an Editor chosen to review them must be named again on a new link.

## Stop a writer’s access {#revoke}

Find the link and choose **Revoke**, then **Revoke link**. Studio stops taking work from it at once, and tells the relay as soon as it can reach it. Work already in your project stays. Work they sent that you haven’t reviewed is never applied on its own.

## Work sent while Studio is closed, and moved or copied projects {#storage}

While Studio is closed, what writers send waits at the relay, encrypted, for up to 30 days. Nothing is accepted or published until you open the project again. The relay holds up to 100 waiting submissions for a project, so open the project regularly when several people are writing.

If you moved the project folder on the same computer, a notice says so. Choose **Contributor links…** on it, and Studio asks where the work should go. Choose **Receive contributions here** if this is the project you use now. Choose **Keep paused** if it is a duplicate and the original is still in use. A copy made with **Duplicate project…** has no part in the original’s links.

If you copied the folder yourself, **Contributor links…** may say that this folder is a copy, and there is nothing to choose. The links and the writers’ work stay with the original project, at the address shown, so open that one to manage them.

## Move contributor links to a new computer {#new-computer}

Contributor links belong to the computer you made them on, and can’t be moved to another one. Before you move to a new computer, open the project on the old one, review the work that is waiting and tell your writers that their links will change. Work sent to the old links can only be read on the old computer, and is deleted after 30 days. Then turn on contributor links on the new computer and make new ones.
