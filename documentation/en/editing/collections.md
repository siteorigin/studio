---
id: editing.collections
title: Add a collection and its entries
summary: Keep posts, projects or other records together, give them pages and set up the listing visitors see.
aliases:
  - content library
  - collection archive
  - collection index
  - entry pages
  - blog posts
  - visitor filters
  - repeated items
---

Open **Content** on the left to add a collection or write an entry. A collection can fill a list on another page, have pages of its own or do both. In **Pages**, look under **Collections** to change the [shared layout and listing](help:editing.collections#index).

## Add a collection and create entries {#create}

1. To start a new collection, open **Content** on the left. If another collection is open, choose **Browse collections**. Choose **Add collection** if the choices aren't already visible.
2. Pick a starter or **Custom collection…**. For a custom collection, give it a **Name**. Under **Each entry is**, choose **A set of fields** for records such as team members, or **An article** for posts.
3. For a set of fields, select **Give each entry a page of its own, and one listing them all** if you need both. Articles get both automatically. Check any menu link offered and choose **Create collection**.

To collect another detail for each entry, open **Collection settings**, then **Fields**. Choose **Add a field**, give it a **Label** and a **Kind**, then **Save**.

## Repeat rows inside one entry {#rows}

For a course with several downloads or an event with several sessions, add a **List** field to the collection. Each entry holds its own ordered rows. You can do this without code or an extra collection.

Define the cells in a row and the limits on how many rows an entry can have. Each cell holds one value such as text, a number, a yes or no answer, a choice, a picture, a link, rich text or a recording. Lists cannot be nested inside other lists. Show the rows in a repeating list in the entry layout or connect a section’s list to the field.

## Write a blog post or news item {#blog}

Blog posts, news items and announcements are entries in a collection. Write them in **Content**. Keep **Pages** for pages such as About or Contact.

1. If there’s no blog yet, open **Content**, choose **Add collection** and start with **Blog posts**.
2. For an existing blog, choose **Posts**, then **New post**. The names follow the collection. For example, if the owner chose **Journal** and called each record an entry, choose **Journal**, then **New entry**.
3. If the blog is synced from an external source, write the post at the source. The next sync brings it into Studio. [Publish the website](help:editing.publishing#publish) to show the change to visitors.

## Write and publish a collection entry {#entry}

In **Content**, open the collection. Choose **New entry**, **New post** or the button named for that kind of entry. Enter a title, choose **Create draft** and fill in the fields or write the article. Drafts save as you work. To update an entry, open it from the list. For entries with their own pages, use **Preview in site** to check the result.

Choose **Add to next publish**, then [publish the site](help:editing.publishing#publish). With a future **Publish at** date, choose **Schedule**. The entry appears on the first publish after that time.

If **Publish the site with each post** is on in **Site settings** under **Project** and a host is connected, publishing an entry or moving it back to drafts can also put every other saved site change online.

## Set up the collection archive page and index layout {#index}

The built-in index is the page where readers see a list of the collection's published entries. In **Pages**, look under **Collections**. Open **Collection settings…** beside the collection. Under **Pages**, turn on **A page for each entry**, check **Address**, enable **A page listing them all** and choose **Save**. Turning off just the listing keeps the individual pages. With both off, entries can still fill lists elsewhere on the site.

Back in **Pages**, **Entry layout** changes individual pages. **Index settings** changes the listing. Pick a ready-made **Layout**, or choose **Design index** to work on the canvas. Use **Edit design** to return to your own design. Choose **View page** to check the index.

## Set posts per page, filters and visitor browsing on a collection index {#browsing}

In **Pages**, open **Index settings** for the collection. Under **Entries**, use **Sort entries by** for the initial order. Set **Per page** to show between 1 and 100 posts or other entries on each page. A longer list gets another page automatically. For example, the next page after `/blog/` is `/blog/page/2/`. Use **Term pages** to give each category or tag with at least one listed entry its own archive. To set up categories or tags, open **Collection settings**, then **Groupings**. Choose **Add a grouping** and **Save**.

Visitor browsing is built in. You can use it with Developer mode off and without custom code. Once the collection has an index, find it in **Pages** under **Collections** and open **Index settings**. Under **Visitor browsing**, turn on **Search** and choose **Filters** and **Sorting**. You can also switch the chat to **Edit** and ask the assistant to set this up.

- **Search** checks this collection’s published entries across all index pages. Entries marked **Hide from site search** still appear in lists, filters and sorting. Text search skips them. It checks titles, excerpts, category names, fact values on ready-made record cards only, and the labels of enabled Choice filters. It skips entry body text. Whole-site search indexes visible body text. Combining full-body search with collection filters requires custom code.
- Visitors can combine filters on groupings such as categories and tags, **Choice**, **Entries of a collection** references, **Yes or no** and **Number** ranges. **Text** and **Date** fields cannot be visitor filters.
- Visitors can sort by **Title**, **Publication date**, **Text**, **Number** or **Date**. Each collection can offer up to 12 filter fields and 12 sort fields.

For a custom index design, include a list of the page’s entries to show the controls. Connected lists and collection loops can offer browsing for the entries they select, after the list limit. Turn on **Let visitors browse this list** in the **Inspector**, then choose **What visitors can use**. Copy the page address to share the filtered view.

## Show collection entries in a list on a page section {#list}

You can keep a list up to date from posts or another collection with Developer mode off and without code. If the site has no collection, [create one](help:editing.collections#create) first.

- To connect an existing list such as a team grid, open its list in the **Inspector** under **Content**. Under **Show** followed by the list name and **from**, choose **A collection**. Select the **Collection** and match each item field to an entry field. Match all required fields. Choose **Its own items** to return to editing the list by hand.
- To design a repeating entry, open **Insert** and choose the list named after the collection, such as **Posts list**. Design one entry. With the list selected, open **Entries** in the **Inspector**. To select it again later, look in **Layers** for **Repeated items** unless you renamed it.

Choose **Add a filter** for a tag, category, date or other entry field. For an issue in reading order, filter on the issue tag, set **Sort entries by** to **Publication date** and choose **Earliest first** under **Sort direction**. Choose **Latest first** to reverse the order. **Show at most** limits the number of entries.

Drafts are always left out. The list follows its filters, order and limit as entries are published. Changes reach visitors the next time you publish the website. Ready-made post lists and grids offer a collection, optional category and tag, and a count, in the collection’s order or newest first. For more control use a connected list or a repeating entry. Use [Index settings](help:editing.collections#index) to change the collection’s own listing page.

## Pin a post to the top of a blog or feature an entry in a list {#feature}

For a specific article on a page, use **Insert** to add Foundation’s **Featured post** section. Open **Entries shown** in the **Inspector**, select **Collection** and set **Pinned entry**. A pin takes precedence over **Category** and **Tag**. Choose **Automatic** to return to the latest matching post. An unavailable pin can leave the section empty.

In a Foundation **Posts** section, **Featured first** highlights whichever entry is first. It has no sticky post setting.

To put an entry first on the collection index, open **Content**, choose the collection and use **Move to first** on that entry. In **Pages**, open the collection’s **Index settings**, then **Entries**. Choose **Collection order** under **Sort entries by**. This changes the order across the whole index. Other lists that use collection order will reflect the move too.

## Change the featured image of a post {#picture}

Open **Content**, choose the collection and open the article. Under **Featured image**, choose the picture for this post. Check **Alt text** too. This sets the article’s picture. The section or layout showing the post determines whether it appears and how it is cropped.

Check the article and any lists where the picture should appear, then [publish the change](help:editing.publishing#publish).

## Add events to a calendar or update event dates {#events}

If you update listings often, create a collection under **Content** and use one entry per event. For a change of date, open the event and edit the date in the entry. Keep the title, showtimes and ticket link with the entry. A [list connected to that collection](help:editing.collections#list) can show new events without a separate page edit each time. Check the filters and sort order to make sure the next event appears where you expect it.

[Publish the site](help:editing.publishing#publish) after updating the listings. To let a writer submit event details without publishing, [send a contributor link](help:editing.sharing#contributors).
