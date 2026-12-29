---
id: publishing.netlify
title: Publish to Netlify
summary: Connect Netlify, choose a team and site, and fix allowance, form and access problems.
aliases:
  - netlify.app
  - netlify token
  - netlify paused
  - netlify forms not working
  - netlify credits
  - netlify team
---

Netlify can host a static site or a site with a server. Its free plan has a monthly allowance, and each publish uses part of it.

## Sign in to Netlify from Studio {#connect}

1. Open **Publish**, choose **Publish to web** and pick **Netlify**.
2. Choose **Sign in with Netlify** and approve the access in your browser. You can create a free account there.
3. Go back to Studio. If you belong to several teams, choose one under **Team**.

The sign-in gives Studio access to your whole Netlify account until you remove it from the authorized applications in your Netlify settings.

If you choose Deny at Netlify, the browser does not report back. Choose **Cancel** in Studio.

To use a token instead:

1. Choose **Paste a token instead**, then **Create a token in Netlify**.
2. At Netlify, choose New access token. Give it a description and an expiration, then generate and copy it.
3. Paste it under **Personal access token** and choose **Test and connect**.

When the token expires, choose **Replace token** in Studio.

## Name a new Netlify site or use an existing one {#site}

Type a name under **Your website’s address** and choose **Create site**. The address ends in `.netlify.app`. You can leave the name empty to let Netlify choose one. If the name is taken, try another.

To use a site you already have, open **Use a site already on Netlify**, find it and choose **Replace this site…**. Publishing replaces what is live there. If your site isn’t listed, check that you chose the right team, or ask to be invited to the team that owns it.

## Netlify Forms aren’t detecting my form {#forms}

If Netlify Forms are not working, check form detection. Netlify receives messages only while it’s on for the site. Studio turns it on when you publish a page with such a form to the live site. If it couldn’t confirm that, the publish result says so. Then turn it on yourself:

1. Open your site at Netlify and find **Forms**.
2. Turn form detection on.
3. In Studio, publish again. If Studio says the live site is already up to date, choose **Publish anyway** so Netlify reads the pages again. After a publish from the toolbar, it’s behind **View details**.
4. Send a test message from the live page and check that it reaches you.

The preview on your computer can’t send Netlify forms. Test them on the published site. See [contact forms](help:editing.contact-form#test).

## Visitors are asked to sign in to Netlify {#private}

Studio warns when only members of your Netlify team can see the site.

1. Choose **Open its visibility settings at Netlify**.
2. Under Who can see it, set Project visibility to public.
3. In Studio, choose **Check again**. The warning goes once visitors can open the live website.

If only your team should see the website, leave Project visibility as it is. To let in clients from outside the team, [protect the public site](help:publishing.netlify#password) instead.

## Use a password on a Netlify site {#password}

Netlify can’t check the password you set in Studio, whether the site is static or has a server. Use Netlify’s own password protection, which needs a paid plan.

1. At Netlify, open the project’s configuration. Under General, open Visitor access.
2. Turn on password protection for production as well as previews. Protecting previews alone leaves the live site open.
3. In Studio, keep **Password protected** on and open **Publish**.
4. Tick the box that says Netlify’s protection is turned on, then publish.

Visitors use the password you set at Netlify. After publishing, Studio opens the live site without a password. If it says the site may be open to anyone, fix the protection at Netlify, then publish again. Studio asks you to confirm each time you publish.

If only some pages have **Require a password**, Studio doesn’t show the tick box. Those pages are [open to anyone](help:publishing.choose-a-host#features) unless you protect the whole site at Netlify.

## Netlify limits, paused sites and locked publishing {#limits}

- **Your site is paused or publishing is stopped**: the team has used its allowance. Add credits or change plan at Netlify, or wait for the next billing month.
- **Publishing is locked**: someone locked the site to one deployment. Unlock auto publishing at Netlify, then publish again.
- **Too many deployments**: Netlify takes a few each minute, and up to 100 a day. Wait, then try again.
- **A file name is refused**: names can’t contain `#` or `?`. Rename the file.
- **The server code is too large**: one function can be 50 MB zipped or 250 MB unzipped. Remove packages the site doesn’t need.
- **A variable is refused**: your plan may not allow it to be set from Studio. Set it in Netlify’s dashboard. See [variables](help:publishing.variables).

## What Netlify’s other error messages ask you to do {#errors}

- **Netlify no longer has this site**: it was deleted, or the account can’t reach it. Choose the site again, or create one.
- **The token cannot reach that team**: choose another team, or connect a token or account that can.
- **Netlify did not let this connection do that**: sign in with someone who can manage the site.
- **Netlify may or may not have made the site**: look for it in your list of sites before you create it again.
- **The server code imports a package its function doesn’t hold**: a developer needs to change the project’s `vite.config.js` so that the server code is bundled.
- **Netlify refused the website’s server code**: read the site’s deploy log at Netlify.
- **A variable is kept for other uses, or for every deploy context**: change or remove it in the site’s settings at Netlify.
- **The deployment took too long, or an answer could not be read**: wait a few minutes and publish again.
