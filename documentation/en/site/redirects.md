---
id: site.redirects
title: Import, test and fix redirects
summary: Bring in many old addresses at once, test where each leads, and fix loops, drafts and missing targets.
aliases:
  - bulk redirects
  - redirect list
  - redirect CSV
  - redirect loop
  - import redirections
---

A redirect sends visitors from an old address to a new one. To add a single redirect, follow [Redirect an old URL](help:editing.links#redirects). This page covers lists, testing and problems.

## Which redirects Studio adds by itself {#automatic}

When a page or post that is already on your website moves, Studio keeps its old address in **Site settings**, **Redirects**. Each row says where it came from:

- **Recorded when it moved**: added by Studio.
- **Added by you**: made with **Add redirect**.
- **Imported**: brought in from another website.

A redirect to a page, entry or document follows it when it moves again. A redirect to a collection’s index doesn’t: choosing one under **Collection indexes** saves its current address. If a published page later takes the old address, visitors see that page. The redirect stays saved but isn’t used. If a draft page takes it, the redirect works until you publish the draft. A draft or scheduled entry at that address stops the redirect at once, and visitors see the not-found page.

## Paste many redirects at once from a spreadsheet {#import}

1. In **Redirects**, choose **Import redirects**.
2. Paste one redirect per line: the old address, then the new one, then `301` or `302`. Without a number, it is permanent.
3. Check the lines with something to know. Studio says which can’t be added and why.
4. Choose the button that adds them.

Separate the parts with spaces, tabs or commas. Cells copied from a spreadsheet work as they are. Lines that start with `#` are ignored. Full addresses of the old site are shortened to their path. An old address can be up to 2,000 characters.

`/old-services/, /services/, 301`

For a site moving from WordPress, see [how old addresses are kept](help:importing.wordpress-checks#old-addresses).

## Test where an old address leads {#test-address}

Choose **Test an address** and enter a path, such as `/old-services/?ref=mail`, or a full address of the old site. Studio shows each step and where visitors end up. If a page is already there, or nothing is, it says so.

The visitor’s own query and section go along, unless a redirect on the way names its own. They are dropped when the redirect leads to another website.

If the redirect names a section that its page doesn’t have, the test says so and offers to change that redirect. The test reads your project, so publish before you try the address on the live site.

## Fix redirects that need attention {#problems}

With many redirects, use the find box, or set **Show** to **Needs attention**. Studio leaves a redirect out of the website when:

- It sends visitors back to itself or round a loop. Send one of them to a page.
- Its page, entry or document no longer exists. Choose **Edit** and pick another.
- It leads to a draft or a scheduled entry. It starts to work once that is published.
- The site has nothing at the address it leads to. Correct the address.
- It leads to the RSS feed, and the site has no public URL or no published post yet.
- It leads to a category or tag page with no published posts yet.
- Its old address is in use on the website. The row starts with **Not in use**.
- It was imported and the website can’t use its old address. The row starts with **Not exported** and says why.

A redirect to a section, such as `/services/#prices`, stops the whole export if that page has no section with that ID. Edit the redirect, or give the section that ID.

If one redirect leads to another, **Send it there directly** removes the step between them. If an old address already has a redirect, choose **Change that one**. To correct an old address, remove the redirect and add a new one.

## Why a redirect doesn’t work on the live site {#host-rules}

First publish the site again. Then compare the address with the one in the list. It is matched exactly, with its accents and capitals.

A site on a Node.js server answers every redirect itself. On any other site, most old addresses get a small page that sends visitors on, which works on every host. An old file, such as `/brochure.pdf`, or an address with capitals needs a host that reads redirect rules. GitHub Pages reads none, so those two kinds don’t work there.

Cloudflare Pages has two limits. It reads up to 2,000 rules, and an old page address takes three of them, so a site with more than about 650 redirects can pass it. It also skips a rule longer than 1,000 characters. Old page addresses past the limits still send visitors on through their small page, but old files don’t. Project health and the export warn you.

Browsers remember permanent redirects. Test in a private window after a change.
