---
id: content.authors
title: Credit authors on posts
summary: Keep a directory of authors, credit one or several people on a post and give each author a page.
aliases:
  - byline
  - co-author
  - guest writer
  - author bio
  - contributor profile
  - written by
---

Authors are the names visitors see on your posts. They are not user accounts and need no password. To let someone else write drafts, see [contributors](help:together.contributors).

## Add an author to the site {#add-author}

1. Open **Content** and choose **Authors** in the list of collections. It appears once the site has a collection of articles, such as a blog, or has an author. A guest in a live session does not see it, and in a project open read-only you can look but not change anything.
2. Choose **New author** and enter a **Name**. It is the only required detail.
3. Choose **Add author**. You return to the list.
4. To add a **Portrait**, choose the author in the list and pick a photo.

The other details are optional:

- **Role**: a short title, such as Editor.
- **Bio**: a few plain sentences about the person.
- **Address**: the last part of their author page's address. Two authors cannot share one.
- **Website**: the full address of their own site, with `https://`.
- **Profiles elsewhere**: addresses of their social or other profiles, one per line, up to 20. Type each in full, with `https://`.

Authors belong to the whole site, so one person can be credited in several collections. A change to their name or bio appears on all their posts after the next [publish](help:editing.publishing#publish).

When you edit an author, a new portrait is saved as soon as you choose it. The other details wait for **Save**.

If two authors have the same name, the list and the byline show the last part of each one's address so you can tell them apart. A line such as "Written out on 2 posts, not linked" means that posts carry this name as plain words. See [set the byline](help:content.authors#byline) to link them.

## Set the byline of a post {#byline}

Open the post and expand [its details](help:content.writing#details) in the **Inspector** on the right, such as **Post details**. For an entry made of fields, expand **Publishing**. Under **Byline**, type a name and choose one of these:

- An author from the list: credits the person from the site's authors, and lists the post on their page.
- **Credit “name” on this post only**: writes the name out. It suits a guest who will not write again. It has no page, bio or portrait.
- **Add “name” to the site's authors**: makes a new author and credits them.

**A name you only type is not a credit yet.** Until you choose from the list or clear the box, the entry cannot be saved in full or added to the next publish, and the site cannot be exported. The message starts with the name and "is not in the byline yet".

In someone else's live session you can only write names out.

To correct a name that was written out, choose **Rename** beside it. It changes on this post only. To correct the name of one of the site's authors, edit them under **Authors**.

A name that was written out can be changed to a real author later with **Link to author page**. It is offered when exactly one author has the same name and is not retired.

Choose **Clear byline** for a post without a named author. A credit shown as **Missing author** points to someone who is no longer in the project's files, usually after a change made outside Studio. The website leaves it out.

## Credit several co-authors {#co-authors}

In **Byline**, type in **Add a co-author** after the first name. A post can credit up to 16 people. Use **Move earlier** and **Move later** to set the order in which visitors read the names.

You can mix authors of the site and written-out names. The post is listed on the page of every credited author of the site.

The names appear together on cards and in the ready-made layouts. To show a portrait and bio for each person under the post, add [an author box to the entry layout](help:content.layouts#author-box).

## Credit the same person on new posts {#default-author}

Open a post by that person and turn on **Use for new posts in this collection** under **Byline**. Each new entry in the collection then starts with that credit. Existing entries stay as they are. Entries that are imported, synced or added by a guest in a live session do not get it.

The switch appears when the post credits an author from the site's list who is not retired. If it credits several, choose which one in the menu below the switch. A name written out on the post cannot be the default.

The setting belongs to the collection, so a blog and a news section can have different authors. Turn it off to start with an empty byline. On a post by somebody else, a line names the current default, with **Credit them to no one** beside it. Retiring the default author ends the setting. If you remove them, you choose who takes over, or no one.

## Retire or remove an author {#remove-author}

When someone stops writing but their posts stay, open them in **Authors** and turn on **Retired**. They keep their credits and their page, and are no longer offered for new posts.

To remove someone completely, choose **Remove author…**. If posts credit them, or they are credited on new posts, choose who takes their place:

- **Credit another author**: replaces them on those posts, and on new posts if they were the default. It is offered when the site has another author who is not retired.
- **Write “name” out on those posts**: keeps the name as plain words, without a page. New posts are then credited to no one.

Their author page is removed. Links on your site to that page go to the collection's index instead. An author credited on posts synced from an external source cannot be removed here. Retire them instead.

You can undo a removal.

## Give each author a page with their posts {#author-pages}

An author page shows the person's portrait, role, bio and profile links, and then their published posts in that collection. Its address is the collection's address, then `author/`, then the last part you set for them, such as `/blog/author/ana/`.

Author pages are on for articles and off for sets of fields. To change it, open **Pages**, open **Index settings** for the collection and use **Author pages**. The collection needs an index page.

An author without a published post in the collection has no page there. Names written out on one post never get one. If you change the author's **Address**, the old address of a published author page sends visitors to the new one.
