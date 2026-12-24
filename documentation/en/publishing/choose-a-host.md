---
id: publishing.choose-a-host
title: Choose where to host your website
summary: Compare Cloudflare, Netlify, Vercel, your own web server and Git, and manage the accounts you connect.
aliases:
  - compare hosts
  - cloudflare or netlify or vercel
  - which host
  - switch hosting company
  - hosting account
---

A host is the company or server that sends your website to visitors. Studio does not host it. Open **Publish**, stay on **Publish to web** and look under **Where to publish**. If this is your first site, follow the [first publish steps](help:editing.publishing#first-publish) and use this page to decide.

## Compare Cloudflare, Netlify, Vercel and a web server {#compare}

- **Cloudflare**: free for business sites, with unlimited visitors. It can check the password you set in Studio, and run [Studio’s built-in form service](help:site.forms-reference#built-in) for forms that offer it. Foundation’s forms need a form service.
- **Netlify**: free up to a monthly allowance. Each publish uses part of it. If it runs out, every site on the account pauses until the next billing month.
- **Vercel**: the free plan is for personal, non-commercial sites. A business site needs a paid plan.
- **Web server**: hosting you already pay for, reached over SFTP or FTPS. Studio uploads into one folder and only deletes files it put there.
- **Git repository**: for developers. Studio pushes the website’s source to a branch that a host builds from.

Read each host’s current terms through **See Cloudflare’s plans** or the same link for another host. Studio can mark Cloudflare **Recommended for this site.** when it fits what your site contains.

A site with a server can use up a free plan’s allowance of server requests. See [static site or site with server](help:publishing.static-or-server).

## What each host can do from Studio {#features}

For a static site:

- **Cloudflare**: your own domain, previews and earlier deployments.
- **Netlify**: your own domain, previews and earlier deployments.
- **Vercel**: your own domain and previews. Go back to an earlier deployment in Vercel’s dashboard.
- **Web server**: none of these. Set the domain up with your host.

For a site with a server:

- **Cloudflare**: your own domain and [variables](help:publishing.variables), which are API keys and other server settings. No previews or earlier deployments.
- **Netlify**: your own domain, variables and earlier deployments.
- **Vercel**: your own domain and variables.
- **Web server**: variables, in a Node.js app.

If the whole site is **Password protected**, Studio can publish it only to Cloudflare, Netlify or Vercel. At Netlify and Vercel, you turn on the host’s own protection first. Studio won’t publish such a site to a web server or a Git repository.

If the site is public and only [some pages ask for a password](help:editing.pages#password), Studio’s check works for a static site on Cloudflare, or in a [Node.js server you export](help:publishing.export#node-server). A site with a server published to any host, Cloudflare included, leaves those pages open to anyone with the address. So does a static site at Netlify, Vercel or a web server. Look for this warning in **Publish**, and turn on the host’s own protection before those pages go online. Studio refuses to push such a site to Git.

A password on a page doesn’t cover the pictures, documents and other files on it. See [passwords and hosts](help:site.visibility-and-passwords#hosts).

Forms matter too. Studio’s built-in forms run on a site with a server, or on a static site at Cloudflare. For a static site anywhere else, use a form service. Netlify Forms receive messages only when the site is on Netlify. See [forms](help:site.forms-reference).

## Connect more than one hosting account {#accounts}

Choose a host, then sign in or paste a token. Vercel takes a token only. An access token is a long password that lets one app use your account. Studio keeps the sign-in on this computer, outside your website’s files, and never shows a token again.

To connect another account at the same host, choose **Add another account**. Your browser uses the account it is already signed in to, so sign out of the host there first, or paste a token instead. Then pick the one to use under **Connected account**, or under **Cloudflare account** for Cloudflare.

If Studio says the host refused the sign-in or token, choose **Sign in again** or **Replace token**. Choose **Check again** if you fixed it at the host.

See every connected account in **App settings** under **Hosting**. **Sign out** or **Disconnect** there removes a connection from Studio. Projects that publish with it ask for an account the next time you publish them, unless you connect it again.

One Cloudflare sign-in or token can reach several accounts, and all of them are disconnected together. Check the names in the question before you confirm. If Cloudflare can’t say which accounts it reaches, the question tells you so.

## Disconnect a hosting account from this computer {#disconnect}

Choose **Sign out** for an account you signed in to through the browser, or **Disconnect** for one connected with a token. Both are in **App settings** under **Hosting**, and beside the account in **Publish**.

This makes Studio forget the account on this computer. Your live websites stay online. Projects that publish through that account can’t publish until you connect it again. The question names recent projects that use it.

To stop the access at the host too, remove SiteOrigin Studio from the connected or authorized applications in your Cloudflare or Netlify account. For a token, delete the token in the host’s own settings.

## Move your published website to a different host {#switch}

1. In **Publish**, open **Change where it publishes**.
2. Under **Publish somewhere else**, choose the other host, connect your account and create or choose a site there.
3. Choose **Publish** and check the new address.
4. If you use your own domain, remove it in the old host’s dashboard, because Studio now shows only the new site. Then [add it at the new one](help:publishing.domains) and change its DNS records. Visitors may not reach the site at that domain until the new records work.

If Studio replaced DNS records when you added the domain at Cloudflare, it can put them back only while the project still publishes there. To restore them, [remove the domain](help:publishing.domains#remove) in Studio before step 1.

The old site stays online until you delete it at the old host. Check the website’s **Public URL** in Site settings afterward, since search and sharing links use it. Variables do not move: [set them again](help:publishing.variables) at the new host.

If the site you choose already holds a website, Studio says what publishing will replace. Choose **Replace on next publish** only when the address shown is the right one. Nothing changes there until you publish.

## Publish a copied or moved project {#copied-project}

When you open a copy of a project that publishes somewhere, and the original is still on this computer, Studio asks where the copy should publish, so that two copies don’t overwrite each other’s site.

- **Use the same target** or **Use the same targets**: this copy publishes to the site the original uses. It replaces what is live there.
- **Choose a new target**: this copy starts with no site, and **Publish** opens so you can pick one. The original’s site is left alone.

If you moved the project instead of copying it, Studio asks whether to **Keep publishing there**. Nothing is published until you publish.

Whichever you have, a copy or a moved project, [test sites](help:publishing.previews-and-rollback#staging) don’t come with it, so add them again. For a web server, enter its password or private key again.

Studio also notices when a project folder has been linked to a site by another tool, such as a host’s command line. If the account is connected, choose **Use this site** to publish to that same site from Studio. If it isn’t, choose the button that starts with **Show** to connect it.

## Fix a hosting sign-in or token that fails {#signin-errors}

- **A sign-in is already waiting for the browser**: finish it, or choose **Cancel** and start again.
- **The browser could not be opened, or browser sign-in isn’t available**: choose **Paste a token instead**.
- **The sign-in took too long or was already used**: sign in again from Studio, not by reloading the browser page.
- **Too many sign-ins from this network**: wait a minute.
- **That is not an API token**: copy the token again. It is one line with no spaces.
- **The token or sign-in reaches no account**: at the host, give it access to your account or team, or create a new one.
- **The token is for a different account**: connect it with **Add another account**. **Replace token** is only for the same account.
- **The sign-in reaches other accounts than before**: sign in again with the account you used the first time.
- **The sign-in reaches too many Cloudflare accounts**: choose **Paste a token instead**, and use a token for only the accounts you publish to.
- **The host refused the token**: it has expired, been deleted or been mistyped. Create a new one and choose **Replace token**.
- **The account is no longer connected**: connect it again or choose another, then choose the site again.
- **The host could not be reached**: check your internet connection and try again.

If you sign out and Studio says the host still allows the access, remove SiteOrigin Studio from the authorized applications in your account at the host.
