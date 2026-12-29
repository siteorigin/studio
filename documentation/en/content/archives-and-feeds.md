---
id: content.archives-and-feeds
title: Blog index layouts and RSS feeds
summary: Choose how a collection's index looks, list upcoming entries only, and offer readers an RSS or podcast feed.
aliases:
  - rss
  - podcast feed
  - blog layout
  - masonry blog
  - news feed reader
  - subscribe to blog
  - atom feed
---

A collection with **A page listing them all** has an index, such as `/blog/`. Studio makes the index and its later pages each time you publish. It also makes a page for each term and author with a listed entry, while **Term pages** and **Author pages** are on in **Index settings**. **Author pages** starts off for a set of fields. To turn the index on, see [set up the collection's index](help:editing.collections#index).

## Pick a ready-made blog layout {#ready-made}

Open **Pages**, find the collection under **Collections** and open **Index settings**. Under **Look**, choose a **Layout**:

- **Standard**: one entry under another with a wide picture.
- **Image left**, **Image right** and **Alternating**: the picture beside the words.
- **Grid**: cards of equal shape.
- **Masonry**: cards with pictures in their own shapes.
- **Featured first**: the first entry is large on page 1, and the rest follow in a grid.
- **Full post**: the whole text of each entry. It needs entries with text.
- **Text only**: titles and words without pictures.

Depending on the layout, you can set **Columns** from 2 to 4, an **Image shape** and what **Each entry shows**: excerpt, date, author, categories and **Read more**. A set of fields shows its [card facts](help:content.fields#card-facts) in place of the date and author.

The fonts and colors come from the site's styles. The same layout is used for term and author pages. Choose **View page** to check it.

## Design your own index page {#custom-index}

In **Index settings**, choose **Design index**. Studio starts a design you can change on the canvas. It contains a list that repeats once for each entry on the page. Select an item to change how all of them look. The page's heading and its page links are added around your design.

One design is used for every page of the index and for its term and author pages. The canvas shows it with the first page. Choose **Done editing** when you finish, and **Edit design** to return.

The number per page, order and visitor controls still come from **Index settings**. If you remove the list of entries from the design, the page shows none, and it also loses the visitor controls.

To go back, pick a ready-made **Layout**. Studio asks first, because your design is removed. Undo brings it back.

## Set the order of the index {#index-order}

In **Index settings**, under **Entries**, use **Sort entries by**.

- **Collection order**: newest first by publication date, or the order you made with [Move to first and Move up](help:content.manage-entries#order). In an order you made, new entries go last, so on a blog use **Publication date** to keep new posts on top.
- **Title**, **Publication date**, or a field of the kind **Text**, **Number** or **Date**: new entries are placed by their value.

With a field chosen, set the **Direction**. Entries without a value go last.

This order also applies to term and author pages and to the list in a custom index design. Visitors can choose another order for themselves if you [allow sorting](help:editing.collections#browsing). Lists on other pages have their own order.

## Show only upcoming entries on the index {#index-dates}

If the collection has a **Date** field, **Index settings** has **Show** under **Entries**:

- **Every entry**: the normal choice.
- **Today or later**: for events still to come.
- **Before today**: for an archive of past events.

With **Today or later** or **Before today**, entries without that date are left out. If the collection has more than one date field, choose which one under **Date field**. The choice applies to term and author pages too.

Studio works this out on the day you publish. An event that has passed stays on the index until you publish again, so publish the site regularly. Its own page stays online either way. A preview keeps the day it was made on, even after you choose **Publish preview live**. If a day has passed since, make a new preview or [publish the site](help:editing.publishing#publish) instead. For a list that updates each day without a publish, use [a list filtered by Today](help:content.lists-and-queries#dates) on an ordinary page.

## Split a long index into numbered pages {#page-numbers}

**Per page** in **Index settings** sets how many entries each page of the index holds, from 1 to 100. It starts at 10. Longer lists continue at addresses such as `/blog/page/2/`, with links to the previous page, the next page and the page numbers.

Term and author pages use the same number. With **Featured first**, only page 1 of the index has the large entry. Term and author pages have none.

Studio reserves these addresses. A page or another collection cannot use an address inside `page/`, `category/`, `tag/` or `author/` under the collection, or inside the folder of a grouping you made, such as `region/`.

Lists on ordinary pages have no page numbers. Use **Show at most** there, and link to the index for the rest.

## Describe the index for search results {#index-description}

In **Index settings**, under **Search & sharing**, write a **Description** of up to 320 characters. Search results and link previews of the index can use it. It is not shown on the page.

If you leave it empty, Studio uses the default you can read under the information button. For a category's own description, see [describe a category page](help:content.categories-and-tags#term-description). For titles and sharing images, see [search settings](help:seo.pages-and-entries).

## Turn off an index that other links use {#turn-off-index}

Turn off **A page listing them all** in **Collection settings** to remove the index, its term pages and its author pages. The entries keep their own pages.

If menus, buttons or text link to the index, Studio lists them before you save:

- **Point the links at another page**: choose the page under **Page they open**.
- **Take the menu items out**: removes them from the header and footer menus.

Links to a term's or author's page must be changed by hand first. If other websites link to the old index, [add a redirect](help:editing.links#redirects).

## Give readers an RSS feed of your posts {#rss}

RSS lets people follow your site in a feed reader app. Studio makes the feed at `/rss.xml` when you publish. The site needs a public address first, which you set in [Site details](help:site.details).

Articles are in the feed and sets of fields are not. To change this for a collection, open **Collection settings** and use **In the feed**: **Automatic**, **Listed** or **Left out**. The collection's entries need their own pages.

Each collection in the feed also has a feed of its own at `/rss/` followed by its internal name, such as `/rss/posts.xml`. Feed readers find the site's feed from any of your pages. They find a collection's own feed from its index, its term and author pages and its entries' pages.

To show a link to visitors, select a button or menu item, open **Link** and choose **RSS feed**. It always leads to the site's feed at `/rss.xml`. For one collection's feed, link to its web address. The choice appears once a collection is in the feed. The link works once the site has a public address and a published entry in the feed. In Preview the link stays put, because the preview shows pages only.

Drafts, scheduled entries and collections with a password are left out. An entry hidden from search engines is still in the feed.

## Send the whole article to feed readers {#feed-content}

In **Collection settings**, under **RSS feed**, choose what **Feed items carry**:

- **A summary**: the excerpt. Without one, it is the search description or the start of the text. Readers open your site to read on.
- **The full article**: the whole text with its pictures and links, so people can read it in their app. For a set of fields it is called **The full text**.

Every item also has the title, date, authors, categories, tags and featured image. If the entry layout does not show the text, the feed leaves it out too. The choice is there while the collection is in the feed and **Entries have text of their own** is on.

Subscribers' apps check the feed on their own schedule, so a new post can take a while to arrive.

## Publish a podcast feed {#podcast}

1. Make a collection of articles for the show and add an **Audio** field for the recording.
2. In each episode, choose a recording from **Assets** or enter its web address. The address must start with `https://` and end in the name of an audio file, such as `episode-1.mp3`. Otherwise the recording plays on your page but podcast apps do not get it.
3. Set a public address for the site and publish it.

Each episode in the feed then includes its recording, so podcast apps can play it. If a collection has several audio fields, the first one that holds a recording is used. Give people the address of the collection's own feed.

The feed has no podcast artwork, seasons or iTunes categories. Some directories require them. Check their rules before you submit the show. For more on recordings, see [video and audio](help:media.video-and-audio).
