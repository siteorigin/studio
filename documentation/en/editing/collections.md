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

Use a collection for a list of similar things, such as projects, or staff with a photo and a job title.

1. To start a new collection, open **Content** on the left. If another collection is open, choose **Browse collections**. Choose **Add collection** if the choices aren't already visible.
2. Pick a starter or **Custom collection…**. For a custom collection, give it a **Name**. Under **Each entry is**, choose **A set of fields** for records such as team members, or **An article** for posts.
3. For a set of fields, select **Give each entry a page of its own, and one listing them all** if you need both. Articles get both automatically. Check any menu link offered and choose **Create collection**. A starter has no such step: it is added as soon as you choose it, so check the menu link on **Blog posts** first if it offers one.

These are the starters:

- **Blog posts**: articles, each with a page, and an index. It is offered only while the site has no blog.
- **Projects**: records with client, completion date, image and website. They have pages and an index too.
- **Team members**: records with role, department and photo, without pages of their own.
- **Testimonials**: records with quote, person, company and photo, without pages of their own.

To collect another detail for each entry, open **Collection settings**, then **Fields**. Choose **Add a field**, pick its kind, give it a **Label** and choose **Save**.

## Change what a collection's entries are called or hold {#settings}

Open **Collection settings** and look under **Collection**:

- **Name**: the collection's name in Studio.
- **One entry is called**: the word on buttons and labels. Type Event and the button says **New event**.
- **Each entry is**: **A set of fields** opens a form to fill in. **An article** opens the writing area and shows a date and byline.
- **Entries have text of their own**: gives each entry a text area besides its fields. To turn it off, first clear the text of every entry, and take the text and reading time out of the entry layout. Otherwise the change is refused. For a set of fields whose layout you never changed, skip the layout: Studio updates it.

To ask visitors for the site's password, turn on **Require a password** under **Pages** in the same settings. It covers the collection's entry pages, index and archives, and lists on public pages leave its entries out. First check [which hosts ask for the password](help:site.visibility-and-passwords#hosts), because on others the pages stay open.

Your entries stay when you change the settings under **Collection**. After changing **Each entry is**, check the entry layout, the index and [the RSS feed](help:content.archives-and-feeds#rss), because each kind starts with different choices there. For the details each entry holds, see [fields](help:content.fields).

## Keep a blog or its posts in two languages {#languages}

Each language has a collection of its own. Create a second collection for the other language, then connect the two.

1. Open **Collection settings** for the second one and go to **Language and translation**. The section is there while **A page for each entry** is on.
2. Under **Language**, type a code such as `fr` or `en-AU`. Leave it empty to use the language shown under the box. That is the site's language, or the language of the translated Home its address is under.
3. Under **Translation of**, choose the first collection and **Save**.

If both have a page listing them, the site's [language switcher](help:site.languages#switcher) leads between the two indexes. To separate them, turn off the switch that starts with **Linked with** and save.

Then connect the entries. Open one, expand **Language** on the right and choose its match under **Translation of**. For a third language, use **Link another translation**. **Unlink** separates them, and both stay. The section appears when a collection in another language has entries with pages. One entry per language can be linked, and entries of a synced collection cannot be picked.

Studio does not translate the words. Write them or [ask the assistant](help:ai.edit-with-ai).

## Repeat rows inside one entry {#rows}

For a course with several downloads or an event with several sessions, add a **List** field to the collection. Each entry holds its own ordered rows. You can do this without code or an extra collection.

Define the cells in a row, up to 20. An entry can have up to 50 rows. Each cell holds one value such as text, a number, a yes or no answer, a choice, a picture, a link, rich text or a recording. Lists cannot be nested inside other lists. Show the rows in a repeating list in the entry layout or connect a section’s list to the field.

## Write a blog post or news item {#blog}

Blog posts, news items and announcements are entries in a collection. Write them in **Content**. Keep **Pages** for pages such as About or Contact.

1. If there’s no blog yet, open **Content**, choose **Add collection** and start with **Blog posts**.
2. For an existing blog, choose **Posts**, then **New post**. The names follow the collection. For example, if the owner chose **Journal** and called each record an entry, choose **Journal**, then **New entry**.
3. If the blog is synced from an external source, write the post at the source. The next sync brings it into Studio. [Publish the website](help:editing.publishing#publish) to show the change to visitors.

## Write and publish a collection entry {#entry}

In **Content**, open the collection. Choose **New entry**, **New post** or the button named for that kind of entry. In an empty collection, look for **Write the first post** or **Add the first** and the entry's name. Enter a title, choose **Create draft** and fill in the fields or write the article. Drafts save as you work. To update an entry, open it from the list. For entries with their own pages, use **Preview in site** to check the result.

Choose **Add to next publish**, then [publish the site](help:editing.publishing#publish). With a future **Publish at** date, choose **Schedule**. The entry appears on the first publish after that time.

If **Publish the site with each post** is on in **Site settings** under **Project** and a host is connected, publishing an entry or moving it back to drafts can also put every other saved site change online.

## Set up the collection archive page and index layout {#index}

The built-in index is the page where readers see a list of the collection's published entries. In **Pages**, look under **Collections**. Open **Collection settings…** beside the collection. Under **Pages**, turn on **A page for each entry**, check **Address**, enable **A page listing them all** and choose **Save**. If you turn off the listing alone, the individual pages stay. With both off, entries can still fill lists elsewhere on the site.

Back in **Pages**, **Entry layout** changes individual pages. **Index settings** changes the listing. Pick a ready-made **Layout**, or choose **Design index** to work on the canvas. Use **Edit design** to return to your own design. Choose **View page** to check the index. These settings are missing while design editing is locked, in a project open read-only and for guests in a live session.

## Set the entry order and posts per page on a collection index {#per-page}

In **Pages**, open **Index settings** for the collection. Under **Entries**, use **Sort entries by** for the initial order. Set **Per page** to show between 1 and 100 posts or other entries on each page. A longer list continues at addresses such as `/blog/page/2/`. Use **Term pages** to give each category or tag with at least one listed entry its own archive. To set up categories or tags, open **Collection settings**, then **Groupings**. Choose **Add a grouping** and **Save**.

## Let visitors search, filter and sort a collection index {#browsing}

Visitor browsing is built in. You can use it with Developer mode off and without custom code. Once the collection has an index, find it in **Pages** under **Collections** and open **Index settings**. Under **Visitor browsing**, turn on **Search** and choose **Filters** and **Sorting**. You can also switch the chat to **Edit** and ask the assistant to set this up.

- **Search** checks this collection’s published entries across all index pages. Entries marked **Hide from site search** still appear in lists, filters and sorting. Text search skips them. It checks titles, excerpts, category names, fact values on ready-made record cards only, and the labels of the enabled filters that offer choices, such as tags, **Choice** fields and **Entries of a collection** references. It skips entry body text. Whole-site search indexes visible body text. Combining full-body search with collection filters requires custom code.
- Visitors can combine filters on groupings such as categories and tags, **Choice**, **Entries of a collection** references, **Yes or no** and **Number** ranges. **Text** and **Date** fields cannot be visitor filters.
- Visitors can sort by **Title**, **Publication date**, **Text**, **Number** or **Date**. Each collection can offer up to 12 filter fields and 12 sort fields.

For a custom index design, include a list of the page’s entries to show the controls. Connected lists and collection loops can offer browsing for the entries they select, after the list limit. Turn on **Let visitors browse this list** in the **Inspector**, then choose **What visitors can use**. Visitors see no controls until you choose at least one. These choices belong to the collection, so a change also applies to its index and to every other list of it with browsing on. Copy the page address to share the filtered view.

## Show collection entries in a list on a page section {#list}

You can keep a list up to date from posts or another collection with Developer mode off and without code. If the site has no collection, [create one](help:editing.collections#create) first.

- To connect an existing list such as a team grid, open its list in the **Inspector** under **Content**. Under **Show** followed by the list name and **from**, choose **A collection**. Select the **Collection** and match each item field to an entry field. Match all required fields. A required text takes the entry's title or slug, or a field with [**Required**](help:content.fields#add-field) ticked. The **Quote** of a ready-made **Testimonials** collection is one. Choose **Its own items** to return to editing the list by hand.
- To design a repeating entry, open **Insert** and choose the list named after the collection, such as **Posts list**. Design one entry. With the list selected, open **Entries** in the **Inspector**. To select it again later, look in **Layers** for **Repeated items** unless you renamed it.

Choose **Add a filter** for a tag, category, date or other entry field. For an issue in reading order, filter on the issue tag, set **Sort entries by** to **Publication date** and choose **Earliest first** under **Sort direction**. Choose **Latest first** to reverse the order. **Show at most** limits the number of entries.

Drafts are always left out. The list follows its filters, order and limit as entries are published. Changes reach visitors the next time you publish the website. Ready-made post lists and grids offer a collection, optional category and tag, and a count, in the collection’s order or newest first. For more control use a connected list or a repeating entry. Use [Index settings](help:editing.collections#index) to change the collection’s own listing page.

## Pin a post to the top of a blog or feature an entry in a list {#feature}

For a specific article on a page, use **Insert** to add Foundation’s **Featured post** section. Open **Entries shown** in the **Inspector**, select **Collection** and set **Pinned entry**. A pin takes precedence over **Category** and **Tag**. Choose **Automatic** to return to the latest matching post. An unavailable pin can leave the section empty.

In a Foundation **Posts** section, **Featured first** highlights whichever entry is first. It has no sticky post setting.

To put an entry first on the collection index, open **Content**, choose the collection and use **Move to first** on that entry. In **Pages**, open the collection’s **Index settings**, then **Entries**. Choose **Collection order** under **Sort entries by**. This changes the order across the whole index. Other lists that use collection order will reflect the move too. A new post then joins the order by its date, so it goes second, below the entry you moved to first and above the rest. To return to newest first, choose **Reset to date order** in the collection's options.

## Change the featured image of a post {#picture}

Open **Content**, choose the collection and open the article. Expand [its details](help:content.writing#details) in the **Inspector** on the right, such as **Post details**. Under **Featured image**, choose the picture for this post. This sets the article’s picture. For an entry made of fields, it is under **Cards and lists**. The section or layout showing the post determines whether it appears and how it is cropped.

Check **Alt text** too:

- Left empty, it uses the description the picture has in **Assets**, which shows in the box in gray. Type here to describe it differently for this post.
- **Write with AI** drafts a description, if [AI can read pictures](help:media.alt-text#write-with-ai) in your setup.
- **Decorative featured image** makes screen readers skip it. Use it when the picture adds no information.

Check the article and any lists where the picture should appear, then [publish the change](help:editing.publishing#publish).

## Add events to a calendar or update event dates {#events}

If you update listings often, create a collection under **Content** and use one entry per event. For a change of date, open the event and edit the date in the entry. Keep the title, showtimes and ticket link with the entry. A [list connected to that collection](help:editing.collections#list) can show new events without a separate page edit each time. Check the filters and sort order to make sure the next event appears where you expect it.

[Publish the site](help:editing.publishing#publish) after updating the listings. To let a writer submit event details without publishing, [send a contributor link](help:editing.sharing#contributors).
