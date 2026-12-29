---
id: content.publish-entries
title: Publish, schedule and unpublish entries
summary: What each status means, how to put an entry online, set a release time, backdate it or take it off the site.
aliases:
  - post status
  - schedule post
  - backdate
  - unpublish
  - ready to publish
  - embargo
  - publish at
  - draft post
---

An entry reaches visitors in two steps. First you take it out of drafts, and then you publish the website. No publish includes a draft, whatever its date.

## What the status of an entry means {#statuses}

The badge beside an entry says where it stands. Rest the pointer on it for a fuller explanation.

- **Draft**: no publish includes it. If you publish through Git or export files, an entry you moved to drafts stays online until you publish or upload the site again.
- **In next publish**: ready, and waiting for you to publish the site.
- **Scheduled**: ready, and left out until its **Publish at** time has passed.
- **Publishing…**: the site is being published now.
- **Live**: on the website as it is here.
- **Live, changes waiting**: visitors see an earlier version. Publish the site to update it.
- **Draft, still live**: you moved it to drafts, but the site has not been published since.
- **Coming off site…**: a publish that removes it is running.
- **Draft, may be live**: a draft here, but the last publish does not tell whether the site still has it. The next publish takes it off.
- **Published**: on the website as you last published it through a Git repository.
- **Exported** and **Changed since export**: used when you export files instead of publishing to a host.
- **Not confirmed**: the last publish does not tell whether the website has this version. The next publish sends it.

In the list, the filters use shorter words: **Ready**, **Scheduled** and **Drafts**.

## Take a post out of drafts {#make-ready}

Open the entry and choose **Add to next publish**. Studio may show a review first. For an article it lists pictures without alt text, a missing excerpt and a missing featured image. For any entry it asks about a publication date in the future.

Choose **Keep as draft** to fix something first. The button to go ahead is **Add anyway** when a picture has no alt text or a date ahead comes with other points, **Add it now** when the date is the only question, and **Add to next publish** for smaller suggestions. The words differ a little when you schedule the entry or publish the site with it.

The entry then waits. Choose **Publish changes** in the toolbar, or [publish the site](help:editing.publishing#publish), to put it online with every other saved change.

After that, edits you make to the entry are saved in the project but do not appear online until the next publish. If entries have their own pages, choose **Preview in site** above the entry to check the page before visitors see it.

## Publish a post and the site with one button {#one-click}

If your site is connected to a host, open **Site settings**, go to **Project** and turn on **Publish the site with each post**. The button above an entry changes to **Publish post and site**, or the word your collection uses.

The button takes the entry out of drafts and publishes the whole site. Studio may show the review first. If something stops the site's publish, the publish window opens at it, and the entry is already out of drafts. **Every other saved change goes online too**, not only the post. Leave the setting off if you often have unfinished page changes.

The setting works only for the entry you have open. Changing several entries in the list, or a status in the table, publishes nothing. While a publish is running, the button says **Add to next publish** again.

With it on, **Move to drafts** also publishes the site, so the entry comes off right away. Studio asks before it does this, with **Move and publish**. An entry still marked **In next publish** goes back to drafts without a publish. For a **Scheduled** entry, Studio asks and publishes as well.

**Schedule** publishes nothing, with or without this setting.

## Schedule a post for later {#schedule}

1. Open the entry and expand [its details](help:content.writing#details) in the **Inspector** on the right, such as **Post details**, or **Publishing** for an entry made of fields. Set **Publish at** to a future date and time. It uses your computer's time zone.
2. Choose **Schedule**.

The website leaves the entry out until that time. **It does not appear by itself at that moment.** It appears with the first publish of the site after the time has passed. Studio reminds you that a scheduled entry's time has come when you open the project, and again in the publish window.

**A time on an entry that is already online takes it off the site.** The next publish leaves the entry out until that time, and its status says **Scheduled** even while visitors still see it. To time a change to a live entry, make the change later instead.

To make the time exact, publish the site yourself when it comes. If your site is published through a GitHub repository, you can turn on **Publish scheduled posts while the app is closed**, which checks every hour. See [publishing with Git](help:publishing.git).

To change the plan, set another time. Choose **Clear** beside **Publish at** to include the entry in the next publish. To see what is coming up, filter the list by **Scheduled**. Sorted by date, it starts with the next release.

## Backdate a post or change its publication date {#date}

**Publication date** is the day visitors see on the entry. It also sets the order of lists that show the newest first. Open the entry and change it in [its details](help:content.writing#details) on the right, or choose **Change date…** from the entry's options in the list.

A past date backdates the entry. It moves to its place among older entries after the next publish.

A future **Publication date** does not hold an entry back. If the entry is ready, it goes online with that date showing. Studio asks before you add it, with **Add it now**, and marks it **Future date** above its text. To hold it back, use [Publish at](help:content.publish-entries#schedule).

Changing the date never publishes a draft or moves a published entry to drafts.

## Show when an article was last updated {#updated}

After a real revision, expand [the entry's details](help:content.writing#details) on the right, such as **Post details**, or **Publishing** for an entry made of fields. Set **Last updated** there. Leave it empty until then. To remove a date you set, choose **Clear** beside it, because erasing it in the box changes nothing. Studio does not fill it in for you, so a small spelling fix does not make an old article look new.

Search engines are told the date. Visitors see it if the [entry layout](help:content.layouts#show-field) shows **Last updated**. It does not change the order of lists that show the newest first. A list you set to sort by **Last updated** does follow it.

## Unpublish an entry and keep its content {#unpublish}

Open the entry, open **More** actions at the end of the bar above the text and choose **Move to drafts**. The name of the button follows your collection, such as **More post actions**. In the list, you can do the same for [several selected entries](help:content.manage-entries#bulk).

The entry stays in your project. Its page, its cards and its line in the feed disappear from the website the next time you publish the site. On a site connected to a host, its status says **Draft, still live** until then. If you publish through Git or export files, it says only **Draft**, although the old page is still online.

**Change the links to it before you publish.** While a published page, the header, the footer or a published entry links to a draft, Studio stops the publish and lists those links. The same goes for a link to a scheduled entry. Links on drafts do not matter, and a site that shows its holding page can still be published to a host or exported.

To remove an entry for good, [delete it](help:content.manage-entries#delete). To keep it reachable by link but out of search results, see [search settings for entries](help:seo.pages-and-entries).

## Why is my post not on the website? {#not-showing}

Check these in order:

1. The status in **Content**. A **Draft** needs **Add to next publish**. A **Scheduled** entry waits for its time and then for a publish.
2. The site. If the status says **In next publish** or **Live, changes waiting**, publish the site.
3. The collection. If **A page for each entry** is off in **Collection settings**, entries have no page and appear only in lists.
4. The list. A filter, a limit or **Show at most** can leave the entry out. See [why a list is empty](help:content.lists-and-queries#empty).
5. The index. If the collection has a date field of its own, **Show** in **Index settings** may list only upcoming or past entries. Those leave out an entry without that date.
6. Your browser. Reload the page, because it may show an older copy.

A collection with a password leaves its entries out of lists on public pages.
