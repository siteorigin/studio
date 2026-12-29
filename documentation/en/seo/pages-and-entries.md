---
id: seo.pages-and-entries
title: Search settings for pages, posts and archives
summary: Write search titles and descriptions, hide a page from search, set a canonical URL and change what archive pages say.
aliases:
  - meta title
  - meta description
  - page title in Google
  - noindex
  - canonical tag
  - duplicate content
---

Each page and entry has its own search settings. Edit them in the **SEO** view, or where you edit the page or entry itself. Both places change the same fields.

## Write search titles and descriptions {#titles}

The search title is the linked line in search results and the name on the browser tab. The description is the text under it. Open **SEO** and choose the page, then fill in **Search title** and **Description**.

The same fields are under **Search & sharing** in a page's **Page settings**, and in the details of a post or entry. **Open in SEO view** there shows them with the previews beside them.

- Name what the page offers, for whom or where, such as "Emergency plumber in Leeds" for a page about call-outs.
- Give every page a title and description of its own.
- A custom title is used as you wrote it. Studio doesn't add the site's name to it, so include the name if you want it shown.

The meter under each field shows how much of the space you have used. Titles of about 15 to 60 characters and descriptions of about 50 to 160 fit most results. Longer text is allowed, up to 120 characters for a title and 320 for a description, but results may cut it off. The ranges are different for languages such as Chinese and Japanese.

**Write with AI** opens the chat with a request to draft an empty field from the page's content. Once the field has your words, the button says **Improve with AI**. It is there while AI features are on and you can change the field. If you joined a live session as a collaborator and the host lets you use AI, it suggests the text for a post or entry in the chat, and you paste it in.

## What shows when a search field is empty {#defaults}

An empty field is not a blank result. Studio uses a default and shows it in the field in gray:

- **Page title**: the page's name and the site's name. Home uses the site's name alone.
- **Entry title**: the entry's title and the site's name.
- **Page description**: the site's description, from [site details](help:site.details).
- **Entry description**: the entry's excerpt, then the site's description.

Default titles often work well. The site's description on every page does not, because search engines see the same words again and again. Project health lists those pages under **Pages using the site’s search description**, and the field says **Using the site’s description**.

To go back to a default, delete the text in the field.

## Keep a page out of Google {#hide}

Open the page in **SEO** and turn on **Hide from search engines** under **Search visibility**. The page asks search engines not to list it, and the sitemap leaves it out. Publish to put the change on the live site. A page that is already listed can take a while to disappear, because the search engine has to visit it again.

This is a request, not a lock. Anyone who has the address can still open the page. To keep people out, [require a password](help:editing.pages#password).

- **Ask search engines not to follow links**: asks them to ignore the links on this page.
- **Hide from site search**: keeps the page out of the search box on your own website. It does not affect Google.

Password protected pages, and entries of a password protected collection, always ask not to be listed, whatever the switch says. To hide the whole website, use [site visibility](help:site.visibility-and-passwords).

Don't also close a hidden page in `robots.txt`. A search engine that can't open the page can't read the request, and may still list the bare address.

## Use one address for copied content {#canonical}

If the same content is also at another address, search engines have to choose one. A canonical URL tells them which to list.

Open the page in **SEO** and enter the address in **Canonical URL**, in full, starting `https://`. Leave it empty for a page that is the original, so it names its own address. **Not saved** means the text can't be used: leave out spaces, anything after a `#`, and any user name or password. It can be up to 2,000 characters.

A page that names another address is left out of the sitemap and out of the files for AI agents. Don't use the field to move a page. [Redirect the old address](help:editing.links#redirects) instead.

Project health warns you when the address can't be used, is not on `https`, or leads to a page that is hidden, a draft or missing.

## Say when a page was last revised {#revised}

Set **Last revised** in a page's search settings when you have made a real change to its content. The sitemap gives that date to search engines, which helps them decide when to visit again.

Leave it empty if you don't keep it up to date. To remove a date you set, choose **Clear** beside it. Erasing the date in the field changes nothing. The sitemap then lists the page with no date. A post has **Last updated** in its details instead. Without it, the sitemap gives the date the post was published.

## Set the search title of a blog or category page {#archives}

Collection index pages, and the pages for each category or tag, are made from your entries. They have search settings too. An author's page has none, and shows only in the **Sitemap** tab.

1. Open **SEO**.
2. Under **Show**, choose **Collection indexes** or **Term archives**, then choose the page.
3. Fill in **Search title** and **Description**. Leave them empty for the default wording.

If the list runs over several pages, each of them says the same. These pages always use the site's own sharing image, so choose **Set a site image** or **Change site image** to change it. While the [design is locked](help:together.content-mode), you can read these settings but not change them.

A category or tag page can use **Hide from search engines**. A collection's index has no such switch. To take it off the website, turn off the collection's index page in its settings.

## Fix pages with the same title or description {#duplicates}

When two pages say the same thing, the **SEO** view and Project health say so, and name the others while they are few. Open one of them and write a title or description about what only that page covers.

**Fix with AI** hands the assistant the pages involved and asks it to write different ones. Read the result before you publish.

If the pages are meant to be copies, keep one and point the other's **Canonical URL** at it, or hide one from search engines.
