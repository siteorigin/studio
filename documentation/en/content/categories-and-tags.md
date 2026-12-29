---
id: content.categories-and-tags
title: Organize entries with categories and tags
summary: File entries under categories, tags or groupings of your own, manage the terms and give each one a page.
aliases:
  - taxonomy
  - topics
  - labels for posts
  - tag archive
  - category page
  - custom taxonomy
---

A grouping is a way of sorting the entries of one collection, such as **Categories** or **Tags**. Each word in it, such as News or Recipes, is a term. Terms belong to their collection, so the blog's categories are separate from those of your projects.

## File a post under a category or tag {#file-entry}

Categories and tags sort your posts into topics.

1. Open **Content**, choose the collection and open the entry.
2. For an article, expand [its details](help:content.writing#details) in the **Inspector** on the right, such as **Post details**. They start closed. For an entry made of fields, the groupings have a section of their own.
3. Beside the grouping, such as **Categories**, choose **Choose**. If it has no terms yet, the button is **Add a category** or the grouping's own word.
4. Tick the terms, or type in the box to find one. If nothing matches, press Enter to add the name and file the entry under it. If the name is part of an existing term, Enter moves to that term, so choose **Add** to create a new one.
5. To take the entry out of a term, clear its tick or choose **Remove** on it.

An entry can have several terms in each grouping, up to 50. The order in which you pick them has no effect on which page lists it.

If you can choose terms but not add them, design editing is locked or you are a guest in someone's live session. Unlock design editing, or ask the host.

If a change is not saved, choose **Try again** beside the message, or **Leave it** to drop the change.

To file many entries at once, [select them in the list](help:content.manage-entries#bulk).

## Rename a category and keep its links {#rename-term}

Open **Content**, open the collection's options and choose **Categories and tags…**. In a collection with other groupings the item has their name. Choose **Rename** beside the term, type the new name and choose **Save**. The item is missing while design editing is locked, in a project open read-only and for guests in a live session.

If the new name changes the term's address, the window shows the old and new address before you save. Its entries, the links in your text and the lists that filter by it follow the change in one step, and you can undo it.

If the term's page is already on your website, its old address keeps working and sends visitors to the new one.

Two terms in one grouping cannot share a name. A name can have up to 80 characters and no comma. A term that synced entries are filed under, or that synced text links to, cannot be renamed or deleted here. Change it at the source.

## Delete a category or tag {#delete-term}

In **Categories and tags…**, choose **Delete** beside the term. Studio says how many entries are filed under it. They stay on the site without that term, and the term's page is removed. Links in your text to that page go to the collection's index instead. You can undo it.

A term cannot be deleted while something on your site depends on it. Change that part first and then delete the term:

- **A Posts or Featured post section that names the term**: a note under the term says where it is.
- **A list with filters that needs the term**: the message appears after you choose **Delete**. A filter that accepts any of several terms does not stop you while one of the others is left.

To merge two terms, select the entries filed under the first, file them under the second, and then delete the first. See [work on several entries at once](help:content.manage-entries#bulk).

## Create a grouping of your own {#own-grouping}

Categories and tags suit a blog. Other collections often need another word, such as Region, Genre or Difficulty.

1. Open the collection's options in **Content** and choose **Collection settings…**.
2. Under **Groupings**, choose **Add a grouping**, type its name and choose **Save**.
3. Open the collection's options again and choose the item with the groupings' names to add the terms. You can also add them as you fill in an entry.

A collection can have up to 10 groupings with up to 200 terms each. Terms are a flat list, so a term cannot sit under another.

Removing a grouping also removes its terms from every entry. Studio asks first, and you can undo it. If an entry layout you have changed shows the grouping, or a list with filters uses it, the removal is refused until you change that part. Studio does not stop you for a **Posts** or **Featured post** section that names one of its categories or tags. That section is left empty, so clear its **Category** or **Tag** first.

In a collection synced from an external source, you can add terms before any entry uses them, with the names the source gives them. The next sync files entries under them.

Use a grouping when an entry can have several answers or each answer deserves a page. Use a [Choice field](help:content.fields#choice) when there is one answer and no page is needed.

## Give each category or tag its own page {#term-pages}

A collection with an index page also makes a page for each term that has at least one entry the index lists. You find it at the collection's address, such as `/blog/category/news/` or `/blog/tag/travel/`. A grouping of your own uses the name you first saved it with, such as `/trips/region/alps/`. Renaming the grouping later does not change the address. Long lists continue on further pages.

To turn these pages on or off, open **Pages**, open **Index settings** for the collection and use **Term pages**. Term pages take the same layout, order and number per page as the index. A term with only drafts has no page yet.

Category names on the cards of a ready-made index link to these pages. In a Foundation **Posts** section they are plain text. To link to one from a menu or button, open its **Link**, choose the collection's index and then pick the term under **Archive**.

## Describe a category page for search engines {#term-description}

Open **Categories and tags…** from the collection's options in **Content**. Under a category, choose **Description**, which says **Default wording** while it is empty, and write a sentence or two about what readers find there. Search engines and link previews of that category's page use it. It is not shown on the page. The line is there while **Term pages** is on for the collection.

Leave it empty to use the wording shown. The default follows the site's language, and you can change it for all categories in the site's [visitor text](help:site.visitor-text).

This window has the line for categories only. To describe a tag's page or a page of your own grouping, or to change the search title of any of them, open **SEO**, choose **Term archives** under **Show** and pick the page. See [search titles of blog and category pages](help:seo.pages-and-entries#archives).
