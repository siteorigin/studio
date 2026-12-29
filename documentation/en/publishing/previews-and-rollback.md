---
id: publishing.previews-and-rollback
title: Preview, test and roll back a published site
summary: Put a trial copy online, keep a staging site, or return the live site to an earlier deployment.
aliases:
  - staging site
  - rollback
  - undo publish
  - preview link
  - revert live site
  - deploy preview
---

A deployment is one complete copy of your website that a host received. These tools let you look at one before visitors do, or go back to an older one. See [what each host supports](help:publishing.choose-a-host#features).

## Put a preview online without changing the live site {#preview}

You can make a preview of a static site once you have chosen its site on Cloudflare, Netlify or Vercel.

1. Save your changes and open **Publish**.
2. Choose **Publish preview**.
3. When it’s ready, choose **Open preview**, **Copy address** or **Show QR code**.

The preview has its own address, and the live site stays as it is. Anyone with the address may be able to open it, so don’t use it for secrets. Vercel previews can [ask people to sign in](help:publishing.vercel#preview-login).

- **Publish preview live**: puts this version live.
- **New preview**: builds another from your current saved changes.
- **Discard preview**: removes it.

If the website has changed since the preview was built, Studio says so. Make a new preview before you publish it live. Do the same if a day has passed and a collection’s index shows only upcoming or past entries, because the preview keeps the list from the day it was built. A password protected website can’t have a preview, and neither can one with protected pages on Cloudflare Pages. At Netlify and Vercel, Studio doesn’t put a password on a preview, so pages that need one are open there unless the host’s own protection is on. While a holding page is on, a preview shows only that page. To collect a client’s comments, use a [client review](help:together.client-review).

## Keep a staging site for testing {#staging}

A test site keeps the same address between publishes.

1. In **Publish**, open **Set up a test site**. It’s called **Destinations** once you have one.
2. Choose **Add destination** and give it a **Name**, such as Staging.
3. Under **Where it publishes**, choose where it goes. If your static site is on Netlify or Cloudflare, an alias gives you a second address on the same site, such as `staging--yoursite.netlify.app` or `staging.yoursite.pages.dev`. Or choose another site in a connected account, which publishing replaces.
4. Choose the button that starts with **Add** and names the destination, such as **Add Staging**.
5. Choose its publish button, such as **Publish to Staging**.

If no other site is listed, create an empty one at the host, then choose **Check again**.

For a site with a server, Studio sets [variables](help:publishing.variables) only on your main site. Set the test site’s own in the host’s dashboard. Studio doesn’t warn you if one is missing there.

While the whole site is **Password protected**, Studio won’t publish to a destination. If only some pages or collections ask for a password, an alias at Cloudflare won’t publish either. Use another Cloudflare Pages site instead, where those pages ask for the password. At Netlify or Vercel, or for a site with a server, [they go online open to anyone](help:publishing.choose-a-host#features). Studio names those pages and asks before it publishes them. Turn on the host’s own protection for the test site before you publish it.

## Names, limits and removal of test sites {#test-site-limits}

You can keep up to 10 [test sites](help:publishing.previews-and-rollback#staging), which Studio calls destinations. **Publish changes** in the toolbar still updates only your main site, which Studio calls Production. Open the site status in the toolbar to see each one under **Destinations**, with its own state and publish button.

An alias can have up to 28 characters at Cloudflare and 37 at Netlify. Use lowercase letters, numbers and single hyphens. It can’t be the branch your live site uses, or `siteorigin-preview`. **Rename** changes a destination’s name but not where it publishes. To change that, remove it and add it again. Destinations need an account at Cloudflare, Netlify or Vercel. A web server can’t be one.

**Remove** takes the destination out of Studio. What you published there can stay online, so delete it at the host if you no longer want it.

## Roll back the live site to an earlier version {#rollback}

You can do this for static sites on Cloudflare and for sites on Netlify.

1. Open **Publish** and open **Earlier deployments**. It lists up to 20.
2. Choose **Open** to check one.
3. Choose **Roll back**, then **Roll back** again to confirm.

Visitors see that version again, and Studio checks the home page. Your project doesn’t change, so the problem is still in it. Fix it before you publish again, because the next publish replaces the version you rolled back to.

Studio doesn’t offer this while the site is password protected, or if it was at the last publish. An older deployment might not ask for the password. On Cloudflare, protected pages have the same effect. Earlier deployments there also [keep their own addresses](help:publishing.cloudflare#old-deployments).

## Correct a live site at a host without rollback {#undo-publish}

For Vercel, a web server or a site with a server on Cloudflare:

1. Open [saved versions](help:history.versions#saved-versions) and restore the version you want online. To bring back only one page, [restore that page](help:history.versions#one-item).
2. Check the site with **Preview**.
3. Choose **Publish changes**.

This works at any host. For Vercel, you can also go back to an earlier deployment in its dashboard.

The live site stays as it is until you publish, even after you restore a version in Studio.

## A preview, test site or rollback fails {#errors}

- **The live site has changed since the list was read**: open **Earlier deployments** again and choose once more.
- **The host no longer offers that deployment**: choose another.
- **The last publish may have gone live**: choose **Check what’s live** first, then roll back.
- **Studio can’t say whether the rollback finished**: open the live site before you do anything else.
- **The project couldn’t keep the preview**: copy its address if you want it, then publish a new one.
- **The preview was replaced or discarded**: publish a new preview.
- **The website builds differently now**: a preview goes live only as you checked it. Publish a new one.
- **A destination was added for another site type**: remove it and add it again.
- **Something else was published at the destination**: remove the destination and add it again if you want to replace what’s there.
- **Git publishing uses the same branch or address**: choose another alias, or push Git to another branch.
- **An old preview is still at the host**: delete it from the site’s deployments there.
