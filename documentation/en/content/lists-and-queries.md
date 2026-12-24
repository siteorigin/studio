---
id: content.lists-and-queries
title: Choose which entries a list shows
summary: Filter, sort and limit lists of entries, show upcoming events or related posts, and find out why a list is empty.
aliases:
  - query loop
  - filter posts
  - latest posts
  - recent posts
  - related posts
  - upcoming events
  - dynamic list
  - post grid
---

A list of entries updates itself. You choose the collection and the rules, and the website shows the entries that match. To add a list to a page, see [show collection entries in a list](help:editing.collections#list).

## Which kind of list to use {#which-list}

- **A ready-made posts section**: in Foundation, **Posts** shows several entries and **Featured post** shows one. They are the quickest choice for articles, with a collection, a category, a tag and a number to show.
- **A section connected to a collection**: a team grid, a set of testimonials or another section with repeating items. It has filters, sorting and a match for each part of an item. A required text in an item, such as the words of a testimonial, can take the entry's title or slug, or a field with [**Required**](help:content.fields#add-field) ticked in the collection's settings.
- **A list you design**: from **Insert**, such as **Projects list**. You design one entry and it repeats. It has the same filters and sorting.
- **The collection's index page**: Studio makes it for you. Change it in [Index settings](help:content.archives-and-feeds).

All of them leave out drafts and scheduled entries. In a posts section, only entries with their own pages appear.

## Set up a section of recent posts {#recent-posts}

Use this to show your newest blog posts on the home page, or on any other page. Insert Foundation's **Posts** section and look in the **Inspector** under **Entries shown**.

- **Collection**: **The blog**, or another collection. In an entry layout, the empty choice means the collection of that entry.
- **Category** and **Tag**: narrows the list to one of each. **Every category** and **Every tag** leave it open.
- **Number of entries**: from 1 to 24.
- **Keep section when empty**: shows the heading and your **Empty message** until there is a post. While it is off, a section with no posts is left out.

**Layout** offers most of the [layouts of an index](help:content.archives-and-feeds#ready-made), such as **Grid** and **Featured first**, but not **Full post**. It also has **Dated index**, a list with small pictures. Turn off **Thumbnails** under **Layout options** to show that list without pictures.

**Layout options** also sets the columns and the shape of the images. **Each entry shows** turns the excerpt, date, author, categories and **Read more** on or off.

The words and pictures belong to the entries. Select a part of a card, and the **Inspector** lists the entries shown. Choose one to open and change it.

The section follows the collection's order, which is newest first unless you [set your own](help:content.manage-entries#order). Once you do, a new post joins it by date, below any older post you moved to first. **Reset to date order** puts the newest first again.

## Filter a list by field, category or date {#filters}

Select the list and open its settings in the **Inspector**. Choose **Add a filter**. Each filter has a **Field**, a **Test** and a **Value**. An entry must pass every filter.

- Text: **is**, **is not**, **contains**, **is one of**, **is set**, **is empty**. Separate the values of **is one of** with commas.
- Number: **is**, **is not**, **is more than**, **is at least**, **is less than**, **is at most**, **is one of**, **is set**, **is empty**.
- Date: **is**, **is not**, **is after**, **is on or after**, **is before**, **is on or before**, **is set**, **is empty**.
- Yes or no: **is**, **is not**, **is set**.
- Choices and entries of another collection: **is**, **is not**, **is one of**, **is set**, **is empty**.
- Categories, tags and other groupings: **include**, **don't include**, **include any of**, **are set**, **are empty**.
- Images, links, galleries and recordings: **is set** and **is empty**.

A **List** field cannot be used in a filter.

There is no "or" between two filters. Use **is one of** or **include any of** for several values of one field, or make two lists.

A line above the filters says how many entries the list shows and names the first few. It also counts matching drafts and scheduled entries that are left out.

## Show only upcoming events in a list {#dates}

1. Give the collection a **Date** field, such as **Starts**. The publication date is the day of the post, not of the event.
2. Select the list and choose **Add a filter**. Choose the date field and the test **is on or after**.
3. Set the value to **Today**.
4. Under **Sort entries by**, choose the same field and **Earliest first**.

**Today** is the day each visitor sees the list, so past events drop off without a new publish. For a list of past events, use **is before** and **Latest first**.

The collection's own index works differently. Its **Show** setting is worked out on the day you publish. See [show only upcoming entries on the index](help:content.archives-and-feeds#index-dates).

## Sort a list and limit how many it shows {#sort}

**Sort entries by** starts at **Collection order**, which is newest first unless you arranged the entries yourself. Choose a text, number, date or yes or no field to sort by it. Entries without a value go last.

**Sort direction** changes its words to suit the field, such as **A to Z**, **Smallest first** or **Latest first**. For **Collection order**, choose **As listed** or **Reversed**.

**Show at most** limits the number of entries. Leave it empty to show all that match, or as many as the section can hold. The limit applies after the filters and the sorting, so "3 newest" is a date sort with a limit of 3.

## Show related posts under an article {#related}

1. Open the [entry layout](help:content.layouts#edit-layout) and insert a posts section or a list of the same collection below the text.
2. Leave **Collection** on the entry's own collection, and set a small number of entries.
3. In a list with filters, tick **Leave out the entry whose page it is on**. Foundation's **Posts** and **Featured post** sections leave it out by themselves.

The section shows the latest other posts on every page. Foundation's **Article** layout already ends with one, called **More to read**.

To show posts from the same category instead, select a Foundation **Posts** or **Featured post** section in the layout. Under the title that names the entry, such as **From each post**, set **Category** to the post's categories, or **Tag** to its tags. The section then lists other posts that share at least one of them. On a post without a category it shows the latest posts.

A list with filters cannot do this. Its filters are the same for every entry.

To choose the related posts by hand, add a field of the kind **Entries of a collection** that points to the same collection, turn on **Can name several entries**, and show that field in the layout as links.

## Say something when a list has no entries {#no-match}

For a connected or designed list, fill in **When nothing matches, show**. The words appear in place of the list, such as "No events are planned yet." They can be up to 300 characters. Leave it empty to show nothing.

The heading of a connected section still shows above an empty list. Foundation's **Posts** and **Featured post** work differently: with no entries, the whole section is left out. To keep it, turn on **Keep section when empty** under **Entries shown** and write an **Empty message**. If a list you designed sits alone in a container on a page, you can hide the empty box. Select the container, find **List visibility** in the **Inspector** and turn on **Hide when everything inside is hidden**. Its spacing and background go too. This works only while **When nothing matches, show** is empty. A container that also holds a heading or other content stays.

This is the text for a list your rules leave empty. The message for a visitor whose own search finds nothing is part of the site's [visitor text](help:site.visitor-text).

## Why does my list show no entries? {#empty}

Select the list and read the line at the top of its settings. It gives the reason:

- The matching entries are drafts or scheduled: choose **Review them in Content** to see them.
- No published entry matches the filters: change or remove a filter. A filter with an error names what is missing.
- **Shows nothing: Show at most is 0**: raise the limit.
- Its only match is the entry whose page it is on: untick **Leave out the entry whose page it is on**.
- A field it filters or sorts by is gone: choose another field.
- A required part of each item has no match: choose **Title** for a required text under the title that names the item, such as **Each person shows**. A field you added is offered there once you tick [**Required**](help:content.fields#add-field) for it, because an entry can leave any other field empty.

In a **Featured post** section, check **Pinned entry**. The section stays empty if the pinned entry is a draft, is scheduled, was deleted or belongs to another collection. It is also empty on the pinned entry's own page. Both posts sections also need **A page for each entry** in the collection's settings.

If the list shows entries in Studio but not on the website, look for **Require a password** in the collection's settings. While the site is public, lists on public pages leave those entries out, although the **Inspector** still counts them.

## Edit an entry from a section that lists it {#jump}

Select a card in the list. The **Inspector** says which entry and collection it comes from. The button below has the entry's title, such as **Edit Summer opening hours**, and opens it in **Content**. With a picture or another single part selected, it opens at that field. In a **Posts** section, the **Inspector** lists every entry shown, so choose the one to open. When you are done, **Back to** and the name of the page returns you to the section. From a layout, it says **Back to the layout**.

For a collection synced from an external source, the button says **View** instead, because the entry is changed at the source.

With a connected or designed list selected, you can open its collection or add an entry to it. You cannot add one to a synced collection. If you edit the text of someone else's site in a live session, the **Inspector** has a **Shows** section with these links in place of the list's settings. While the host has paused editing, you cannot add an entry.

You cannot type on a card, because its words belong to the entry. Double-click them and Studio offers to open the entry. A change there appears in every list that shows it.
