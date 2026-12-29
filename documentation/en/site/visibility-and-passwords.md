---
id: site.visibility-and-passwords
title: Coming soon, maintenance and password protected sites
summary: Show a holding page, lock the whole site with a password, and check which hosts can enforce it.
aliases:
  - under construction
  - coming soon page
  - maintenance mode
  - private website
  - lock website
  - hide my site
  - take site offline
---

These settings control who can see the published website. To hold back a single page, [make it a draft](help:editing.pages#draft) or [give it a password](help:editing.pages#password).

## Choose who can see the whole site {#who}

Open **Site settings**, choose **Visibility** and open **Site visibility**. Under **Who can see the site** pick:

- **Public**: visitors see the whole website.
- **Coming soon**: visitors see one holding page at every address until you launch.
- **Maintenance**: visitors see one holding page while you work on the site.
- **Password protected**: visitors see a lock page until they enter the password, then the whole site.

Then [publish the site](help:editing.publishing#publish). The setting changes nothing for visitors until you do. Your project keeps every page, and going back to **Public** and publishing brings them all back.

Some ways of publishing can’t deliver the setting, and the site that is already online then stays open:

- **Git**: Studio doesn’t send the site to a repository while any choice other than **Public** is on.
- **A web server over SFTP or FTPS**: Studio doesn’t publish a **Password protected** site there.
- **Files you upload yourself**: an exported holding page doesn’t remove pages you uploaded before. Delete those at your host.

In these cases, take the old site down at the host if it must not be seen.

## Write the holding or lock page {#holding}

Choose **Coming soon**, **Maintenance** or **Password protected**, then fill in:

- **Title**: up to 120 characters.
- **Message**: up to 600 characters. A blank line starts a new paragraph.

Leave them empty to use the built-in wording, such as “We’re getting the site ready. Please check back soon.” Say when you expect to open and how people can reach you.

During maintenance, a site on a Node.js server or a Cloudflare Worker tells search engines the break is temporary. A static site, and a site on Vercel or Netlify, can’t send that signal, so keep maintenance short there.

## Set or change the site password {#password}

1. Under **Who can see the site**, choose **Password protected**.
2. Enter a **Password** of 8 to 200 characters and choose **Set password**. To replace it, choose **Change**.
3. Publish the site.
4. Open the site in a private window to check that it asks.

There is one password for the whole site, and everyone who visits shares it. Pages and collections with **Require a password** use the same one. Studio stops an export or publish that needs a password until you set it.

A visitor who enters it isn’t asked again in that browser for 7 days, or until you publish again.

If you forget it, set a new one and publish again, then tell your visitors. The old password works until the new version is live. For a Node.js server, that means after you replace its files and restart it. On Cloudflare Pages, earlier deployments keep their own addresses, and can open without a password or with the old one. [Delete them at Cloudflare](help:publishing.cloudflare#old-deployments).

## Which hosts can check a password {#hosts}

The host has to check the password before it sends a page. A password for the whole site and **Require a password** on single pages don’t work on the same hosts.

- **A Node.js server you export and run**: checks both.
- **Cloudflare, static site**: checks both when you publish from Studio. If you upload exported files yourself, [turn on the password switch in the export and set Fail closed](help:publishing.export#cloudflare-files).
- **Cloudflare, site with a server**: checks the password for the whole site only. Single pages stay open.
- **Netlify and Vercel**: never check Studio’s password. For the whole site, turn on [Netlify’s](help:publishing.netlify#password) or [Vercel’s](help:publishing.vercel#password) own protection, then confirm it in **Publish to web** each time. Without it, single pages stay open.
- **A web server over SFTP or FTPS**: Studio doesn’t publish a **Password protected** site there. A public site does publish, and its single pages stay open.
- **A host that builds from Git**: Studio doesn’t send the site while the whole site or any page needs a password.
- **Any other static host**: checks nothing.

“Stay open” means anyone with the address can read the page. A site with a server published from Studio leaves single pages open at every host. To protect them, export it as a Node.js server.

On Cloudflare, each visit to a page or file that runs the check counts toward the free plan’s 100,000 requests a day. See [Password protection on Cloudflare Pages](help:publishing.cloudflare#password-forms).

## What a password on a single page leaves open {#page-limits}

**Require a password** protects the words of a page or a collection’s pages. These stay open unless you act:

- **Files on the page**: anyone with the address of a picture, PDF or video can open it, even if no other page uses it.
- **Pages inside it**: each one needs its own switch.
- **Versions in other languages**: each one needs its own switch. Studio warns when one is open.
- **The page’s name**: it still shows in menus that link to the page.
- **Earlier deployments on Cloudflare Pages**: they keep their own addresses. [Delete the old ones](help:publishing.cloudflare#old-deployments).

To protect files too, choose **Password protected** for the whole site and publish to a [host that checks it](help:site.visibility-and-passwords#hosts).

Studio leaves protected pages and entries out of search engines, the sitemap, feeds, the files for AI tools and your site’s own search. That happens at every host, even one where the page itself is open. It hides the page but doesn’t lock it.

After you publish, open each protected page in a private window to check that it asks. Do the same on a test site.

## Hide the whole site from Google and other search engines {#noindex}

In **Site visibility**, turn on **Hide from search engines**. It asks search engines not to list any page, and leaves out the sitemap and the copies made for AI agents. It is on by default while visitors see a holding page or lock page.

The switch you see while a holding page or lock page is on is separate from the one for **Public**. When you go back to **Public**, the site returns to the choice you made there, so check it again.

It covers uploaded files, such as PDFs, only on hosts that read the rules Studio puts beside the site. Cloudflare Pages, Netlify and Vercel do. So do most Apache web servers, such as cPanel hosting, as long as the `.htaccess` file is uploaded with the site. A Node.js server you run needs the header `X-Robots-Tag: noindex` set at the server or its proxy. Ask whoever runs it.

This keeps nobody out. Anyone with the address can still open the site, so use **Password protected** for privacy.

If your live site doesn’t appear in search, check that this is off, then publish again. It can take search engines days or weeks to return.
