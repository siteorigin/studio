---
id: site.settings
title: Find your way around Site settings
summary: What each part of Site settings controls, who can change it and when a change reaches visitors.
aliases:
  - website settings
  - general settings
  - configuration
  - where is the setting
---

**Site settings** holds everything that belongs to one website. Settings for the app itself, such as your editor language, are in App settings.

## Open Site settings and jump to one setting {#open}

The settings for your whole website are here. Choose **Site settings** on the left. It covers the canvas. Press Escape or choose **Close** to go back to the page.

To go to a setting by name, press Cmd+K (Ctrl+K on Windows and Linux) and type it, such as favicon or redirects.

Changes are saved in the project as you make them. Visitors see them after you [publish the site again](help:editing.publishing#publish).

## What is in each group of settings {#groups}

- **Site details**: name, description, public address, language, favicon, sharing image and business details. See [Site details](help:site.details).
- **Visibility**: [who can see the site](help:site.visibility-and-passwords), plus crawlers, AI agents and search engine verification. See [Crawlers and AI](help:seo.crawlers-and-ai).
- **Site search**: [what the search box on your site uses](help:site.search).
- **Redirects**: [where old addresses lead](help:site.redirects).
- **Visitor text and not-found page**: [the site’s built-in wording](help:site.visitor-text) and [the 404 page](help:site.error-page).
- **Project**: your brief, welcome note, design lock and project name. It also has **Publishing posts**, **Backups** and any Project health checks you turned off. Visitors never see these.
- **Integrations and code**: [analytics and other services](help:site.analytics-and-integrations). **Custom code** is here too, and needs Developer mode to edit.
- **Shopify store**: [the store the site sells from](help:site.shopify).
- **Deployment and API endpoints**: how the site is built, its endpoints and its environment variables.

## Choose between a static site and a site with a server {#deployment}

Open **Deployment** in Site settings when it is shown, and look at **Site type**:

- **Static site**: pages are built ahead of time and any host can serve them. This suits most business sites, blogs and portfolios.
- **Site with server**: content pages are still built ahead of time, and a server answers live pages, API endpoints and server hooks.

The choice appears with Developer mode on, with a Shopify store connected, or when the site already has a server. **Publish to web** adds a server by itself when the site’s code needs one. [Static or server](help:publishing.static-or-server) compares the two.

## Why some settings are missing or locked {#missing}

- **The design is locked**: the website’s own settings are locked and only **Project** stays open. The person who owns the design can turn the lock off.
- **Developer mode is off**: API endpoints and environment variables are hidden. **Custom code** shows a note, or your code without letting you change it. Choose **Open App settings** there to turn Developer mode on.
- **You joined someone’s live session**: **Project**, **Shopify store** and **Deployment and API endpoints** aren’t shown. They are set on the host’s computer. You can look at the other groups, but only the host can change them. A Copy editor has no **Site settings** at all.
- **The project is read-only**: Studio says why at the top of the window.
