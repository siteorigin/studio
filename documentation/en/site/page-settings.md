---
id: site.page-settings
title: Page settings
summary: Change a page’s title, address, parent, draft state, password, language, header, footer and script loading.
aliases:
  - page options
  - page properties
  - page slug
  - hide header on landing page
  - remove footer from one page
---

Page settings apply to one page. Settings for the whole website are in [Site settings](help:site.settings).

## Open the settings of one page {#open}

In **Pages**, open **Page options** beside the page and choose **Page settings**. You can also right-click the page. The settings open in the **Inspector** in these sections:

- **Page**: title, address, parent, draft and password.
- **Translation review**: shown when a linked version in another language changed.
- **Language**: the page’s language and its translations.
- **Header & footer**: whether the shared header and footer show.
- **Performance**: how the page loads its scripts.
- **Search & sharing** and **Structured data**: what search engines and shared links show. See [Search settings for pages and entries](help:seo.pages-and-entries).
- **Advanced**: the page’s generated source and its ID. This needs Developer mode.

You can change these settings while previewing. **Back to Edit** returns to the canvas.

While the design is locked, **Inside**, **Keep as draft**, **Require a password**, **Language** and **Header & footer** are hidden and the address is locked. **Performance** still shows, but **Page scripts** can’t be changed. You can change the title, the search and sharing settings and **Structured data**, and mark a translation up to date.

## Change the title, address or parent {#address}

- **Title**: the page’s name in Pages, up to 80 characters. A page needs a title.
- **Address**: where visitors find the page. Type a name alone to stay in the current folder, or a full path to move the page. Links on your site follow. If the page was published, the old address keeps working while nothing else uses it.
- **Inside**: the page this one belongs under, or **Top level**. Its address changes to match.

When you change a parent’s address, the pages inside it move too, and Studio says how many. Home is always at `/`: its **Address** can’t be changed and **Inside** isn’t shown.

If an address is taken or can’t be used, it isn’t saved and Studio says why. Type another one, or choose **Put it back** to return to the saved address. Some addresses are kept for the website’s own files. For addresses from a previous website, add [a redirect](help:site.redirects).

## Keep a page as a draft or ask for a password {#access}

- **Keep as draft**: leaves the page out of the exported and published website.
- **Require a password**: asks visitors for the site’s one shared password, on hosts that can check it. Set that password in **Site settings**, **Visibility**, under **Site visibility**.

The password on a page works in two cases only: a static site on Cloudflare Pages, or a site you export as a Node.js server and run yourself. Anywhere else the page stays open to anyone with its address. That includes a site with a server published from Studio to any host. Read [which hosts can check a password](help:site.visibility-and-passwords#hosts) before you put private information on the page.

The password doesn’t cover pictures and documents on the page, or pages inside it. See [what stays open](help:site.visibility-and-passwords#page-limits).

While a page needs a password, search engines are asked not to list it, and it is left out of the sitemap, feeds and your site’s own search. On Cloudflare Pages, you also can’t publish a preview or roll back while any page needs one.

Neither setting is available for Home. To hold back the whole site, use [Site visibility](help:site.visibility-and-passwords).

## Hide the header or footer on one page {#header-footer}

Open **Page settings**, then **Header & footer**. Turn off **Show shared header** or **Show shared footer**. The page stays in the website and other pages keep their header and footer.

This suits a landing page with one job, such as signing up for an event. Without a header, visitors have no menu, so put a link back to the rest of your site on the page.

To change what the header or footer contains, see [Header and footer](help:site.header-and-footer).

## Choose how a page loads its scripts {#scripts}

Open **Page settings**, then **Performance**. **Page scripts** has three choices:

- **Automatic**: Studio sends plain HTML when nothing on the page needs scripts, and loads them when something does. The site’s entrance animations keep working. Leave it here for most pages.
- **Prefer plain HTML**: also skips the entrance animations set for the whole site when that lets the page go without scripts.
- **Always load scripts**: load them on every visit.

Your own head code and integrations load whichever you choose. The editor’s preview always runs scripts, so check the published page.

The line beside the setting says what the page does now, such as **Plain HTML** or **Loads scripts**. See [Performance](help:health.performance) for other ways to make a page faster.
