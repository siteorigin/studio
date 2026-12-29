---
id: importing.wordpress-content
title: What comes across from WordPress
summary: How an import treats Page Builder and Elementor layouts, blocks, shortcodes, menus, custom fields, languages, comments, forms and shop pages.
aliases:
  - Elementor layouts
  - SiteOrigin Page Builder layouts
  - Gutenberg blocks
  - ACF fields
  - Polylang
  - WordPress shortcodes
  - WordPress plugins
---

This is what an import does with each part of a WordPress site. The import review names what it found and what it leaves out for your file, so read it before you confirm. The steps for choosing a file are in [Import a WordPress site](help:importing.wordpress).

## Page Builder, Elementor and block editor layouts {#layouts}

Studio rebuilds a page's layout from sections of its own. The pages take your project's design, so they do not look the same as on the old site.

- **SiteOrigin Page Builder**: editor and text widgets, custom HTML, headlines, buttons, calls to action, heroes, sliders, features, accordions, tabs, testimonials, price tables, images, image grids and videos.
- **Elementor**: headings, text, HTML, shortcodes, images, galleries, buttons, icon boxes, image boxes, accordions, toggles, tabs, testimonials, videos, dividers, calls to action and icon lists.
- **Block editor**: covers, columns of cards, media and text, groups, buttons, galleries, post lists and the ordinary text blocks. Synced patterns are brought in where they were used.

Any other widget is left out and named in the review. In an Elementor page, content hidden at every screen size is left out. Content shown only at some sizes is brought in for all of them.

On a page with a very large layout, up to 400 widgets are read, with up to 60 items in each. A new page holds up to 8 text sections, 8 galleries and 24 sections made from widgets. The review says when something did not fit.

## WordPress shortcodes, embeds and forms {#shortcodes}

A shortcode is a short tag in square brackets that a WordPress plugin replaces with something, such as a form or a slider. Plugins do not run in Studio, so a shortcode it does not know is removed from the text and named in the review.

- **Contact forms** from form plugins do not come across. [Add a contact form](help:editing.contact-form) in Studio instead.
- **Scripts** are never brought in.
- **Embeds** from other websites are kept as a link where possible, or left out.
- **Audio and video players** in the text become links to the file.

After the import, Project health lists every page and post that lost a shortcode, so you can [replace each one](help:importing.wordpress-checks#cleanup).

## Which posts arrive as drafts {#drafts}

These arrive as drafts, off the website until you publish them:

- drafts, scheduled posts and posts pending review, and any with a status Studio does not know
- private and password-protected posts and pages
- posts without a date
- posts without a value for a field the collection marks **Required**
- posts and pages whose text could not be read, or is longer than an entry or page holds
- posts and pages whose text and builder layout differ, when the file cannot say which one visitors saw
- posts and pages whose Elementor layout hides content that the text brought in its place may show
- products the shop kept out of its catalog or search results
- the shop's own cart, checkout and account pages
- job listings whose position was filled

The review gives the reason beside each one. Items in WordPress's trash and old revisions are not imported.

## Bring menus across from WordPress {#menus}

The review lists the site's menus under **The WordPress menus**. For each one choose the header menu, the footer links or **Leave it out**. A chosen menu replaces the links your project has there. A choice that cannot be used, such as a header menu that is locked, is dimmed with the reason.

The header holds one level under each link, so links nested deeper move up a level. Footer links become one list. Labels that are too long are shortened. Links to pages that are not imported, or arrive as drafts, are left out. The review says when it will do any of this.

If the project has several languages, **Shown in** sets which language's pages show the menu, and the other languages keep theirs. If a menu links to the old shop, tick **Keep its … links to the shop going to the old site** to keep them. They work only while that shop stays online.

An import reads up to 50 menus, with up to 500 items in each. To change the menu later, see [Header and footer](help:site.header-and-footer).

## WordPress custom fields and Advanced Custom Fields {#custom-fields}

Custom fields are extra details saved with a post, such as a price or an event date. **Custom fields** in the review lists those the file holds, with examples of their values and how many posts have each. None is imported until you tick it, then choose **Update review**.

Studio decides what kind of field each becomes, from Advanced Custom Fields when the file has its settings, otherwise from the values: text, number, yes or no, date or link. A field becomes a choice only when Advanced Custom Fields lists its choices. A field that posts hold several times becomes a list, such as **List of text**.

With 10 fields or more, the list is grouped by the first words their names share. **Find a field** searches names and example values, and **Chosen** shows the ticked ones alone. After an update, a table shows the chosen fields in a few of your posts, and **Preview** jumps to it.

An import offers up to 200 fields, and up to 100 on one post. A value over 4,096 characters is left out. Fields plugins keep for themselves are not listed. Neither are fields whose names suggest a password, token or key, so that a secret is never imported.

## Show imported custom fields, link them or change their kind {#field-choices}

After you tick a field and update the review, it may ask more about it:

- **Show …**: importing a field does not put it on the website. For a collection of records, tick those visitors may see on each record's page and card. If that collection's layout has been edited, new fields stay off its pages and cards until you place them in [the entry layout](help:content.layouts).
- **Keep … as numbers** or **Link … to the posts it names**: for a field that holds the IDs of other posts. A link is left out when the post it names is not in the import or the project.
- **Keep … as** or **Change … to**: an earlier import made this field, and the new file says it is another kind. Keeping it imports only the values that fit. Changing it converts the values entries already have, and everything that shows the field changes with it. When it cannot be changed, the review says why.
- **Only each post's first value comes in**: the project's field holds one value, but some posts have several.

## Custom post types, categories and tags from WordPress {#post-types}

When the file holds more than ordinary posts, **Post types** lets you tick which types to bring. Choose **Update review** after a change, so the review counts the ticked types.

**Where they go** can put one custom type, such as properties or team members, into a new collection of records with fields of its own. That type then comes in alone. Import the file again for the site's pages, menus, settings and other types. Once such a collection exists, you can also [import into it directly](help:importing.wordpress#existing-project).

Categories, tags and custom taxonomies become groupings of the collection. One import brings up to 10 groupings with 200 terms each, and up to 50 terms on a post. Authors become author profiles.

If a database does not say where a type was on the old site, a box such as "Events were at" appears under **Post types**. Open one of those posts on the old site, tick the box and type the first part of its path alone, such as `event`. Its old addresses then keep working.

## Keep Polylang translations linked {#languages}

Studio reads languages set with the Polylang plugin. Each new page comes in with its own language, and the review offers two choices under **Languages**:

- Link the pages that are versions of each other as translations.
- **Give each language's posts a collection of its own**, linked as the language versions of the main one. Without this, every post takes the language of the one collection they all go into.

Languages set by other plugins are not read. Translations that had their own domain or subdomain on the old site cannot keep those addresses. [Languages and translations](help:site.languages) covers how a site shows them.

## WordPress comments, plugins and theme settings {#not-imported}

These stay behind:

- **Comments**: approved comments are counted, and the list can be copied, but none are imported. A [comment service](help:content.comments) added to a collection takes new comments.
- **Plugins** and what they produce.
- **Theme design**: templates, template parts, global styles and Additional CSS.
- **Elementor templates**, including headers and footers.
- **Reader accounts** and passwords.

SEO titles, descriptions, sharing pictures and canonical addresses do come across from Yoast SEO, Rank Math, SEOPress, All in One SEO and The SEO Framework, along with whether a page was hidden from search engines. For All in One SEO, sharing pictures, canonical addresses and hidden pages come only from a database dump or backup.

## WooCommerce products, orders and shop pages {#woocommerce}

An import does not move a working shop. Orders, coupons and product variations are not imported. The shop, cart, checkout and account pages arrive as drafts that say what they were, for you to replace or delete.

To sell from the new site, [connect a Shopify store](help:editing.shop#connect).

## Events, job listings and recipes from plugins {#events}

Some plugins keep details apart from a post's text. An import writes them into the text, so check them before the site goes live.

**Events** from The Events Calendar open with their date, cost and venue. An event that was canceled, postponed or moved online opens with that notice, and the reason if the old site gave one. Check any booking links in it.

**Job listings** from WP Job Manager open with the employer, the location and whether the job is remote, the salary, and a link to apply when it leads to another website. Two things need you:

- An email address for applications is left out of the text, because the old site may have kept it private. The review names it, so you can add it. An application page on the old site is named too, for you to replace.
- A filled position stays a draft and opens with a notice that it was filled. Publish it only if its page should stay.

**Recipes** from WP Recipe Maker bring their servings and times, written into the recipe's text.
