---
id: site.search
title: Add a search box for visitors
summary: Let visitors search your pages, keep pages out of results, and connect Upstash search.
aliases:
  - site search
  - internal search
  - search bar
  - search page
  - search not working
---

This is the search visitors use on your website. For how your pages appear in Google, see [Search settings](help:seo.overview).

## Put a search page on your site {#add}

1. Add a page, such as Search, and choose **Insert**.
2. Find **Site search** and add it to the page.
3. Select the header and turn on **Show search** to add a search icon to every page that shows the header.

Results show page titles with a passage from each page. Search works on any static host and needs no account. It needs JavaScript in the visitor’s browser.

## Change the words around the search box {#words}

Select the **Site search** section. Under **Content** you can set the **Heading**, **Supporting text**, **Search box label** and **Button label**, and:

- The setting under **Search box label**: example text shown inside the empty box.
- **Clear button name**: what screen readers call the button that empties the box.
- **Message for an empty search**: shown when someone searches for nothing.
- **Advice when nothing matches**: suggest another way to find things, such as a phone number.

Leave a label or message empty to use the site’s [visitor text](help:site.visitor-text) in the page’s language.

## Keep a page out of the site’s own search {#hide}

Choose **SEO** on the left, open the page’s row and turn on **Hide from site search**. The page stays on the website. This is separate from [hiding it from search engines](help:editing.pages#search). Drafts are never in the results. On a public site, neither are pages and collections that [require a password](help:editing.pages#password).

If a page is missing, check that switch, then check that the page is published and the live site is up to date.

## Use Upstash search to match by meaning {#upstash}

Open **Site settings**, **Site search**, and look at **Search with**. **This site’s own index** needs no setup and suits most sites. **Upstash search** also finds pages by what they mean. It is an advanced option for someone who can set up and run a server, and Upstash or your host may charge for it. After you choose it, two links help with the first steps:

1. Choose **Create an Upstash Vector index**. In Upstash, make a Hybrid index with the `openai/text-embedding-3-small` model and BM25.
2. Choose **Set up and deploy SearchSocket** and follow its guide. Deploy it with `UPSTASH_VECTOR_REST_URL` and `UPSTASH_VECTOR_REST_TOKEN` set on its server.
3. Paste that server’s public address in **Search address**. It usually ends in `/api/search` and must allow requests from your website.

The keys stay on that server. Until the address is saved, the site keeps its own index. Two more settings apply:

- **Only pages under**: limit results to addresses that start with a path, such as `/docs/`.
- **Open results at the words found**: scroll to the matching part, in browsers that can.

The editor’s preview always uses the site’s own index. A source export includes `searchsocket.config.ts` for indexing the site.
