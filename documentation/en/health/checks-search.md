---
id: health.checks-search
title: Health checks for search, AI and speed
summary: What each finding in Search & AI and Performance means, and how to fix it.
aliases:
  - SEO warnings
  - SEO score
  - search readiness
---

**Search & AI** in Project health lists what makes the site harder to find or share. **Why it matters** explains a finding. Suggestions are folded below the warnings as notes.

Once there are 10 or more findings, two filters appear. **Area** shows one subject: **Address & indexing**, **Who publishes the site**, **AI agents**, **Content & links** or **Sharing & site icon**. **Severity** shows only problems, warnings or notes. **Clear filters** brings the full list back when nothing matches.

## Search warnings about the web address {#address}

- **No public URL** and **Public URL that can’t be used**: enter the real address visitors use. An example address such as `example.com`, or only a folder such as `/handbook`, is reported too. See [the public URL](help:seo.overview#public-url).
- **Site hidden from search engines**: this is right while you build. Before launch, change it in **Site settings**, **Visibility**, under **Site visibility**.
- **Home page hidden from search engines**: turn off **Hide from search engines** for Home.
- **Canonical addresses that can’t be used**, **Canonical addresses not on https**, **Canonical addresses to hidden pages**, **Canonical addresses to drafts** and **Canonical addresses to missing pages**: the page names an address search engines can't list. Correct or clear [the canonical URL](help:seo.pages-and-entries#canonical).

## Search title and description warnings {#text}

- **Pages with no search title** or **Pages with no search description**: write one. See [titles and descriptions](help:seo.pages-and-entries#titles).
- **Pages with the same search title** or **Pages with the same search description**: write what only that page covers.
- **Pages using the site’s search description**: the page has none of its own, so it shares the site's words with other pages.
- **Search titles too short or long** and **Search descriptions too short or long**: notes. Results may cut long text, and short text leaves room unused.

## Pages people and search engines can’t find {#unlinked}

- **Pages nothing links to**: only the sitemap leads there. Link to it from the menu or a related page.
- **Archive pages nothing links to**: link to the collection's index, or to its entries.
- **Empty archive pages**: the index is on the website with nothing in it, or it lists only entries with a date in one field and none has one. Publish an entry, fill in the date, or turn the index page off.

A page made for an advertisement or an email may be unlinked on purpose. Hide it from search engines if it shouldn't be found.

## Sharing picture and site icon findings {#sharing}

- **No social sharing image**: a warning. Shared links have no picture, or the file is missing from the library. Set one [for the site or the page](help:seo.social-sharing#set-image).
- **No site icon**: a note. Browser tabs and search results show a letter. Add a square picture in [site details](help:site.details).

## Who publishes the site {#publisher}

- **No business or person named**: choose an organization, local business or person, and give its name, under **Published by** in [site details](help:site.details).
- **No profiles linked to the business**: a note. Add the addresses of your social or directory profiles.
- **Local business details missing**: add an address or service area, and a phone number or opening hours.
- **The publisher’s web address or a profile is an example**: replace it with your own.

## Structured data warnings {#structured-data}

- **Page structured data that can’t be used** or **Page structured data missing details**: the page has a type such as Event, but a needed fact is absent or wrong. See [page types](help:seo.structured-data#page-type).
- **Entry structured data that can’t be used** or **Entry structured data missing details**: the same for an entry, from its collection's fields. See [entry types](help:seo.structured-data#entry-type).

## Crawler and AI warnings {#crawlers}

- **Search engines blocked** and **AI search blocked**: your **Custom** crawler policy keeps them out of the whole site. Allow them again if you want to be found there. See [the crawler policy](help:seo.crawlers-and-ai#crawler-policy).
- **Empty llms.txt**: the index for AI tools has no page to list, because every page is a draft, hidden, under a closed path or a copy of another address. Publish a page or open its path, or turn the file off.

## Speed warnings from the last export {#speed}

These come from the last website export. [Performance](help:health.performance#warnings) explains how to fix each one:

- **Pages over their download budget**
- **Main pictures not preloaded** and **Preloaded files the page doesn’t use**
- **Pictures sized differently from their space**
- **Pictures larger than shown** and **Pictures smaller than shown**
- **Files the host doesn’t cache**, **Files the host caches briefly** and **Caching that couldn’t be checked**

A warning about a picture below the first screen that loads eagerly has no **Check options** menu, so it can't be turned off.
