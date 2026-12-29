---
id: content.comments
title: Add comments to posts
summary: Show comments under entries with Hyvor Talk, Remark42, Giscus, Disqus or Cusdis, and set up each service.
aliases:
  - blog comments
  - discussion
  - reader replies
  - disqus
  - giscus
  - moderation
  - cusdis
  - remark42
  - hyvor
---

Studio does not store comments. You connect a comment service, and your published site shows its comments under each entry. You read, approve and delete comments in that service.

## Turn on comments under each entry {#turn-on}

1. Open **Content**, open the collection's options and choose **Collection settings…**.
2. Under **Comments**, turn on **Comments under each entry**. It is offered while **A page for each entry** is on.
3. Choose a **Provider** and fill in its settings. **Hyvor Talk** is chosen at first, because it needs no server and no developer. It is a paid service with a free trial, so change it if another suits you better. The sections below explain each one.
4. Choose **Save** and publish the site.

The editor and its preview show a note where the comments go. They load only on your published site, so test them there.

The setting applies to every entry in the collection. It cannot be turned off for a single entry. Changing the provider clears the settings you typed for the last one, and does not move comments between services.

With Cusdis, Hyvor Talk and Disqus, comments stay with an entry when you change its title or address. Giscus does the same while it finds threads by **Its permanent ID**. **Remark42 uses the page's full address**, so its comments no longer show if the entry's address or your domain changes.

## Which comment service to choose {#which-service}

- **Hyvor Talk**: a hosted, paid service with a free trial. You need an account and one number from it. Check its site for current plans.
- **Remark42**: free software you run on your own server. Choose it to keep the comments yourself.
- **Giscus**: keeps comments in the Discussions of a public GitHub repository. Visitors need a GitHub account, so it suits a technical audience.
- **Disqus**: a widely known hosted service. It tracks visitors, sets cookies on its own domains, and its free plan can show ads.
- **Cusdis**: a small open-source service, hosted or on your own server. **Its makers have marked it as deprecated**, so choose another service for a new site.

Each service has its own terms and privacy policy. Add the one you use to your site's privacy notice.

## Set up Remark42 on your own server {#remark42}

You need a working Remark42 server first. It must be reachable at an `https://` address with a public domain name, not a number or `localhost`.

- **Server address**: the address in your server's `REMARK_URL` setting, such as `https://comments.example.com`, with no path after it.
- **Site ID**: one of the names in the server's `SITE` setting. Remark42 uses `remark` unless you changed it.
- **Theme**: **Match the page**, **Light** or **Dark**.

Remark42 files comments under the full address of the page. A note under **Provider** says so too. Settle the site's domain and the entry's address before people comment. After a change, the old comments stay on your server under the old address.

How visitors sign in, and who moderates, is set on your server. Every way of signing in is off at first, so turn on at least one there. If the server has a list in `ALLOWED_HOSTS`, add your website to it, or the comments do not load.

## Set up Hyvor Talk {#hyvor-talk}

1. Add your website, with its name and domain, in the Hyvor Talk Console.
2. In the Console, open the website's settings and copy its ID, which is a number. Paste it in **Website ID**. You can paste the whole embed code instead.
3. Set **Loading**: **With the comments**, or **Once scrolled into view** to wait until a visitor reaches them.

The third choice, **When your own code asks**, is for developers. Nothing appears, even after a visitor chooses **Load comments**, until code on your site starts the comments.

**Hyvor Talk's setup guide** opens the service's instructions in your browser. Set the look and the moderation rules in its Console. If the comments say that the domain is not allowed, add your site's domain to the allowed domains in the same settings.

## Set up Giscus with GitHub Discussions {#giscus}

1. Use a public GitHub repository, turn on **Discussions** in its settings and install the Giscus app for it.
2. In Studio, choose **Get your embed code from Giscus** and follow the steps on that site.
3. Choose a category for the comments there. Giscus suggests one of the **Announcements** type, where only you and Giscus can start new threads.
4. Copy the script it gives you and paste it in **Repository**. Studio fills in the other settings.
5. Set **Find each entry's thread by** back to **Its permanent ID**. The pasted script usually changes it to the page's path. Skip this step if the site already has threads made that way.

If you type the settings yourself, **Repository** is the owner and the name with a slash between them, **Repository ID** starts with `R_`, and **Category ID** starts with `DIC_`. **Discussion category** is optional.

- **Find each entry's thread by**: **Its permanent ID** suits a new site. The other choices use the path, address or title. They exist for sites that already have threads, and comments are lost from view when that detail changes.
- **Match threads**: **By similar title** or **Exactly**. It makes no difference for threads found by permanent ID.
- **Reactions to the entry**: shown above the comments, or hidden.
- **Comment box**: below or above the comments.
- **Theme**: **Match the page**, or one of the GitHub and Giscus themes.

## Set up Disqus {#disqus}

1. Register your site with Disqus and open its settings.
2. Under **General**, copy the shortname and paste it in **Shortname**. You can paste the embed code instead. Disqus does not let you change a shortname later.
3. If you limit where your comments can load, add your site under **Trusted domains** in the advanced settings of Disqus.

Disqus tracks the visitors who load its comments and sets cookies that your site cannot delete. Turn on [asking visitors for consent](help:site.privacy-and-consent), and mention Disqus in your privacy notice. If your site asks about marketing separately, the comments wait for a yes to that too.

Studio gives Disqus a permanent ID for each entry. Comments that Disqus linked to a page address on your old site do not appear by themselves. Use the migration tools in Disqus to connect them.

## Set up Cusdis comments {#cusdis}

The makers of Cusdis call it deprecated on its project page, as the note under **Provider** says. Use these steps if you already have a Cusdis site or run your own server.

1. In your Cusdis dashboard, open the embed code of your website.
2. Copy the value of `data-app-id` and paste it in **App ID**. It is 32 letters and digits in five groups, with the letters in lower case.
3. Leave **Server address** empty for the hosted service. If you run Cusdis yourself, enter the `https://` address of your server with no path after it. It must be a public domain name, not a number or `localhost`.
4. Choose a **Theme**: **Match the page**, **Light** or **Dark**.

A new comment stays hidden until you approve it in Cusdis.

## Load comments only when a visitor asks {#load-on-click}

**Load on a click** is on from the start. Visitors see a **Load comments** button with a line that names the service, and nothing from it loads until they press it. This keeps the page fast and sends no data to the service before then.

Turn it off to load comments with every page view.

If your site shows a consent banner, comments also wait until the visitor accepts analytics. A note and a **Privacy settings** button take their place until then. See [privacy and consent](help:site.privacy-and-consent).

You can change the words of the button and the heading with the site's other [visitor text](help:site.visitor-text). Comments are left out when someone prints the page.

## Turn off or remove comments {#turn-off}

In **Collection settings**, turn off **Comments under each entry** and save. The provider and its settings are kept, so you can turn comments on again later. Choose **Remove comments** to clear the settings too.

Both take effect when you publish the site. Neither deletes the comments people wrote. Do that in the service itself.

If comments do not appear on your live site, check that you published after saving, that the ID matches the service, and that Remark42, Hyvor Talk or Disqus allows your domain. A setting that cannot be used shows an error in **Collection settings**.
