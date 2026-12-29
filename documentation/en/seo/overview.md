---
id: seo.overview
title: Review search and sharing for the whole site
summary: Use the SEO view to find pages with weak titles, missing descriptions or no sharing image, and check the sitemap.
aliases:
  - SEO
  - search engine optimization
  - meta tags
  - SEO plugin
  - Yoast
  - get found on Google
---

The **SEO** view shows what search engines and link previews are told about every page, post and collection page. Open it with **SEO** on the left rail, or search for SEO in the Command Menu. It takes the place of the canvas until you close it. Escape goes back from a page to the overview, and from the overview closes the view.

## Find which pages need search work {#find-problems}

Open **SEO** and stay on the **Overview** tab. The top line says how many pages are to fix, are worth a look or are kept out of search. Each row of the table is one page, post, collection index or category page, with these columns:

- **Search title**: the title sent to search engines, and whether it is a custom or default one.
- **Description**: the text sent with it, and where it comes from: your own words, the post's excerpt or the site's description.
- **Sharing image**: the picture link previews use, or **No sharing image** or **Sharing image file missing**.
- **Search engines**: **Can be listed**, **Hidden**, **Site hidden** when the whole site is kept out, **After publishing** for a draft, the date of a scheduled post, or **Off the website**.

To narrow the list, type a title or address in the search box, choose a kind of page or one collection under **Show**, or turn on **Problems only**. Choose a row to open that page's search fields and previews.

If a notice says the whole site is kept out of search, choose **Change in Visibility** when you are ready to be found. The button is there when you can change Site settings.

In the list on the left, **To fix** marks a page with a warning, **Worth a look** marks one with only a suggestion, and **Hidden** marks one kept out of search. Use the Up and Down arrow keys to move through it.

## Fix the search problems on one page {#fix-one}

Choose the page in the **SEO** view. Its findings are listed at the top, each with a button that leads to the field, such as **Edit the search title**, **Edit the description** or **Choose an image**. Below are four groups of settings:

- **Search result**: the search title and description, and the **Address** of a page or post. Changing an address moves the page. See [titles and descriptions](help:seo.pages-and-entries#titles).
- **Sharing**: the title, description and picture for shared links. See [link previews](help:seo.social-sharing#set-image).
- **Search visibility**: whether search engines and the site's own search may list the page.
- **Structured data**: facts about the page in a form search engines read. See [page types](help:seo.structured-data#page-type).

The previews follow what you type. **Overview** returns to the table, and two more buttons lead elsewhere:

- **Open in editor** shows the page itself. A category or tag page has **Open collection** instead, and so does a collection's index while the design is locked. Neither is there in a read-only project or for a guest in a live session.
- **Visibility settings** leads to the settings for the whole site: who can see it, crawlers, AI agents and search engine verification. It is hidden while the design is locked and for guests who can't change Site settings.

If a field can't be changed, see [who can change search settings](help:seo.overview#who-can-edit).

## What the SEO view flags on a page {#flags}

These need fixing on a page that search engines may list:

- **It has no search title** or **It has no description**: write one.
- **The same search title** or **the same description** as another page: say what only this page covers. The finding names the other pages when there are three or fewer.
- **It has no description of its own**: it shows the site's, as other pages do.
- **It has no sharing image** or **Its sharing image is missing from Assets**: choose a picture, or set one for the whole site.
- **It is a page of the website with no published entries to list**: publish an entry, or turn off the collection's index until it has one.
- **No link on the rest of the site leads to it**: for a collection page, choose **Edit header menu** or **Copy address** and link to it.
- **Home asks search engines to leave it out**: turn off **Hide from search engines** for Home.

The list also holds problems with the [canonical URL](help:seo.pages-and-entries#canonical), with the [page type](help:seo.structured-data#page-type), and other warnings about the page that [Project health](help:health.checks-search) explains.

A title or description that is short or long is only a suggestion. On a page kept out of search, missing or repeated words and having no sharing image are suggestions too, because the page isn't in results. The rest stay warnings there: its own sharing image missing from Assets, which shared links still use, and problems with the canonical URL, the page type or anything else Project health warns of.

## Who can change search settings {#who-can-edit}

In your own project you can change every field, with three exceptions:

- **The project is read-only**: the buttons say **Show** and not **Edit**.
- **The design is locked**: page addresses, and the settings of collection index and category pages, wait until you [unlock it](help:together.content-mode).
- **The collection is synced**: change the entry at its source, or detach the collection.

In a live session, it depends on the guest's role:

- **Copy editor**: search titles and descriptions, and sharing titles and descriptions.
- **Collaborator**: those, sharing images and page addresses.
- **The host only**: everything under **Search visibility** and **Structured data**, the address of a post, the settings of collection index and category pages, and any setting of a post that is out of drafts, including one that is scheduled or waiting for the next publish.

A Viewer doesn't have the **SEO** view.

## Preview a page in search results {#search-preview}

Choose a page in the **SEO** view and look at the **Search result** tab of its previews. Choose **Computer** or **Phone** for the size of the results screen, and turn on **Dark results** to see it against a dark page.

The preview is an estimate. Search engines may shorten your title and description, or show other words from the page instead. A page with no title shows its address. A page with no description leaves search engines to choose the words.

The preview also shows the site icon. Use a square picture of at least 48 by 48 pixels, or an SVG, in [site details](help:site.details). Without one, browsers and results show a letter.

New titles reach the live site when you publish, and search results change only after the search engine visits the page again. That can take days or weeks.

## Set the public URL before you publish {#public-url}

Search engines and shared links need full addresses, starting `https://`. Studio builds them from the **Public URL** in Site settings. While it is empty, the website has no sitemap, no sharing pictures and no structured data, and a page names no canonical address unless you typed one for it.

If the **SEO** view says there is no public URL, choose **Set the public URL**. Enter the address visitors use, including the folder if the site lives in one. If you publish from Studio to a hosting service and don't have a domain yet, you can leave the field empty until the first publish. See [site details](help:site.details).

A stand-in address such as `example.com`, or an address on your own computer, is reported in Project health because nobody else can open it.

## Check what is in sitemap.xml {#sitemap}

A sitemap lists the addresses search engines may visit. Studio writes `sitemap.xml` each time you publish or export. To see it first, open **SEO** and choose the **Sitemap** tab.

Filter the list by pages, collection entries, archives or the excluded addresses. Each row shows its path, when it was last modified, and **Listed** or the reason it is left out:

- **Draft** or **Scheduled**: it is not on the website yet.
- **Hidden from search**: **Hide from search engines** is on for it.
- **Closed by robots.txt**: a closed path covers it. See [closing paths](help:seo.crawlers-and-ai#closed-paths).
- **Password protected**: visitors need a password.
- **Canonical points elsewhere**: the page names another address as the one to list.
- **No public URL**: set one, or no sitemap is written at all.

From a row you can copy the page's canonical URL, and open the page unless the project is read-only or you are a guest in a live session. If a page, entry or category page is listed, or left out only by its own setting, you can also choose **Hide from search engines** or **Show to search engines**. For a list that runs over several pages, that covers all of them. The choice isn't there for entries of a synced collection, for category pages while the design is locked, in a read-only project, or for guests in a live session. **sitemap.xml as written** shows the file itself, with a button to copy it.

A site hidden from search engines, or with no public URL, has no sitemap, so the tab lists what is left out. While the site shows a coming soon or maintenance page, only that page is published, and the tab shows the sitemap for when the site is public again.

## Tell Google about the sitemap {#submit-sitemap}

Search engines find the sitemap through `robots.txt`, which names it. You can also submit it, which gives you reports on which pages were listed.

1. [Verify the site](help:seo.crawlers-and-ai#verification) with Google Search Console or Bing Webmaster Tools.
2. Publish the site.
3. In the service's own Sitemaps page, enter your address followed by `/sitemap.xml`.

Being in the sitemap does not promise a place in results. Search engines decide which pages to list, and in what order.
