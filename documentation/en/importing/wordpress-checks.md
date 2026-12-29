---
id: importing.wordpress-checks
title: Migration checks after a WordPress move
summary: Keep old WordPress addresses working, bring over redirects, fill gaps in search settings and replace missing shortcodes and media.
aliases:
  - WordPress migration scorecard
  - old URLs after migration
  - 404 after moving from WordPress
  - Redirection plugin
  - migration checklist
---

After a WordPress import, **Project health** has a **WordPress migration** section. It compares the project as it is now with what the import brought, and it stays up to date as you work. How to open it is in [Project health](help:health.overview).

That section does not know every address the old site had. Before you switch the old site off, read [what Studio leaves out](help:importing.wordpress-checks#not-covered) and [check those addresses by hand](help:importing.wordpress-checks#check-by-hand).

## Keep links to the old WordPress site working {#old-addresses}

The import reads the address each post and page had, when the file gives it. Where something has moved, it adds a redirect, which sends visitors from the old address to the new one. It does the same for the category, tag and author pages of the posts it brings, and for the site's main feed. The review counts the addresses that can't keep working and says why.

Once an import has made 1,000 redirects, it adds no more for custom taxonomies, numbered pages such as `/page/2/`, or [Redirection rules](help:importing.wordpress-checks#redirection-plugin). The review names the ones left out. A redirect to a draft starts working once that draft is published. A large import can go over [Cloudflare's limit on redirects](help:health.checks-links#host-redirects), where each old page address takes three of 2,000 rules.

Two kinds of address may need your help:

- **Category and tag pages**: an export file does not always say which folder they were in. Studio then keeps them at WordPress's usual one and marks them unverified in the review. If the old site used another folder, add a [redirect](help:site.redirects) for each address you know.
- **Pages of a custom taxonomy**, such as property types: when the file does not say where they were, the review shows **Old archive folders**. Open one of them on the old site, tick its box and type the folder its address was in. Until you do, those addresses do not work.

Later pages of an old archive, such as `/category/news/page/2/`, go to the page with the same number on the new site. If the old site is known to have shown another number of posts on a page, they go to the page that now lists the first post they listed. The review says how many are kept.

## Old addresses Studio does not check or redirect {#not-covered}

Project health counts only the addresses the import recorded, so some old addresses can fail while every counted one works. These stop working when the old site goes, unless you add a redirect or the new site has something at the same address:

- **Date archives**, such as `/2024/05/`. One is kept only when an imported post or page links to it.
- **Category and tag pages marked unverified in the review**. Redirects were added for WordPress's usual folder, which may be the wrong one.
- **Custom taxonomy pages** whose folder you did not give in the review.
- **Custom post types** whose old address the review marked unverified.
- **Pictures and files**, such as `/wp-content/uploads/2024/05/menu.pdf`. They get new addresses in Assets, and the old ones are not redirected.
- **Anything you did not import**, including categories, tags and authors with no imported posts, or whose posts all went into a collection of records.
- **Earlier addresses of a post** that WordPress itself sent on after you renamed it.
- **Feeds of comments or of one category**.
- **Pages a plugin made**, and redirects from anywhere but the Redirection plugin.
- **Translations on their own domain or subdomain**.

An address that works only by what follows a question mark, such as `/?p=12`, cannot be redirected at all. Visitors to that one see the Home page.

## Check old addresses before you switch off WordPress {#check-by-hand}

Do this while the old site is still online. Once it is gone, you cannot look up what an address showed.

1. List the old addresses. Open the old site's sitemap, often at `/wp-sitemap.xml` or `/sitemap_index.xml`, and add the most visited pages from your analytics or search reports. A sitemap often leaves out date archives and files.
2. In **Site settings**, **Redirects**, choose **Test an address** and enter each one. Start with the kinds [Studio does not check](help:importing.wordpress-checks#not-covered).
3. Where nothing is there, open the address on the old site to see what it showed. Then add a [redirect](help:editing.links#redirects) to the closest page. For a PDF, choose **A document**. To add many at once, [paste a list](help:site.redirects#import).
4. For a category or tag marked unverified, open one on the old site to see which folder it uses.
5. Publish, then try some of the old paths on the new site's address.

Before you close the old hosting, also [download the pictures](help:importing.review#pictures) the import file did not hold. Follow the links that still lead to the old site, such as documents or a shop, because they stop working with it. Keep a full backup of the old site.

## Bring over rules from the Redirection plugin {#redirection-plugin}

If the old site used the Redirection plugin, a database dump or backup holds its rules. The review lists them under **Redirects from the old site**, ticked. Untick any you do not want. With five rules or more, a button changes them all at once: **Untick all**, or **Tick all** when none are ticked.

Some rules cannot be copied, such as those that match a pattern, depend on who is visiting or act on a different website. They are listed to check by hand, each with the reason. Add a [redirect](help:site.redirects) yourself for the ones you still need.

None of the rules are brought when:

- the old site had more than 5,000 rules turned on, because one left out could change what another does
- some of them could not be read from the database
- the plugin was turned off on the old site, so it followed none of them

In the first two cases, export the rules from the plugin and add the ones you need as redirects.

## Read the list of old URLs in Project health {#urls}

The addresses the import was sure of are in three lists:

- **Unmapped**: nothing answers at this address. Visitors would not find what was there.
- **Redirected**: a redirect leads somewhere that works. A badge says whether it is permanent (301) or temporary (302).
- **Matched 1:1**: the page or post is at the same address as before.

For an unmapped address whose page is now somewhere else, choose **Add 301 redirect**. When there are several, **Add … redirects** adds them all in one step. For any other, choose **Resolve in Redirects**. Some need something different: a draft must be published, and a redirect to the site's feed needs a **Public URL**, which **Set Public URL** opens.

Some rows have more to say:

- **Chain**: the redirect passes through other old addresses first. It works, but sending it straight to its end is safer.
- **Different page** or **Different post**: the address opens something other than what was imported for it. The row says where the original is now. **Show affected URLs** lists these together. Leave them if you meant to replace the page.
- **Different capital letters**: many hosts treat that as another address, so add a redirect.
- **A loop**: the redirect goes round old addresses and never arrives. Fix it in Redirects.

A note above the lists counts imported items whose old address was never known, because the database did not say where their post type was. They are not in the lists or the totals. Add a redirect for each address you know.

Another note names the groupings whose old pages are not counted, such as categories and tags that the review marked unverified. The other [addresses Studio does not check](help:importing.wordpress-checks#not-covered) have no note.

## Fill in missing search and sharing settings {#seo}

**Search and sharing settings** covers every imported page and post:

- **Needs attention**: a search title is missing or used twice, a description is missing or only the site's own, or a sharing picture is missing.
- **Preserved**: the setting is as the WordPress SEO plugin had it. The plugin is named.
- **Generated**: Studio writes it from the page or post.

**Open in SEO view** goes to the setting. Canonical addresses are generated once the site has a Public URL. See [Search settings for pages and entries](help:seo.pages-and-entries).

## Replace lost shortcodes and missing pictures {#cleanup}

**Shortcodes and media to replace** lists each page and entry that lost a shortcode, a picture or a file, and why. A file may not have been in the import, may have failed to download, or may not be a kind that Assets takes.

1. Choose **Open page** or **Open entry**.
2. Put a section, form or embed where the shortcode was, or add the picture again.
3. Back in Project health, choose **Mark resolved**.

Resolved items move to **Resolved**, where **Reopen** puts one back. Marking an item changes nothing on the website. If you import the page again, the list follows the latest import.

## Dismiss the WordPress migration section {#dismiss}

Choose **Dismiss** beside the **WordPress migration** heading when the move is finished. Your content and redirects do not change, and you can undo it. The section returns after a later WordPress import.

Collaborators in a live session never see this section. In a project open read-only, you can read it but not change anything.

While the [design is locked](help:together.content-mode), you can still mark items resolved and dismiss the section. The buttons that add a redirect, open Redirects or set the Public URL are hidden until design editing is unlocked.
