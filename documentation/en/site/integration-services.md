---
id: site.integration-services
title: Integrations list with settings and cookies
summary: Every analytics and advertising service in Studio, the ID each needs, and whether it sets cookies.
aliases:
  - Plausible
  - Fathom
  - Matomo
  - Umami
  - PostHog
  - Microsoft Clarity
  - Meta Pixel
  - Facebook Pixel
  - TikTok Pixel
  - analytics without cookies
---

Add these in **Site settings**, **Integrations and code**, **Integrations**. See [adding a service](help:site.analytics-and-integrations#add). Where a setting is for your own server, leave it empty to use the service's normal address.

## Analytics services without cookies {#cookieless}

These count visits and set no cookies:

- **Fathom Analytics**: **Site ID** from your Fathom site's settings. A paid service.
- **Plausible Analytics**: **Domain or script ID**, as you added the site in Plausible. **Custom domain**, **Script address** and **Collector address** are for your own server or a proxy.
- **Simple Analytics**: nothing is required, but add your domain in the service. **Hostname** counts visits under a different website.
- **Pirsch**: **Identification code** from its Integration settings.
- **Umami**: **Website ID**. **Custom domain**, **Script address** and **Collector address** are for your own server.
- **Rybbit**: **Site ID**. **Custom domain** is for your own server.
- **GoatCounter**: **Code or collector address**, such as `mycode` from `mycode.goatcounter.com`. Free for sites that aren't commercial.
- **Cloudflare Web Analytics**: **Token** from its JS snippet. If your domain goes through Cloudflare, choose the JS snippet there and not automatic setup, or it loads before visitors are asked.

## More analytics services without cookies {#more-cookieless}

- **Matomo**: **Site ID** and **Matomo address**, for Matomo Cloud or your own server. **Cookie use** is **Without cookies** or **With cookies**. With them, Matomo can recognize a visitor who returns.
- **Ahrefs Web Analytics**: **Data key** from the Web Analytics snippet of your Ahrefs project.
- **DataFast**: **Website ID** and **Domain**, both in its tracking script. It runs in its cookieless mode.
- **Cabin Analytics**: nothing to enter. Add your domain in Cabin.
- **OpenPanel**: **Client ID**. Add your domain to the project's allowed domains there. **API address** and **Script address** are for your own server.
- **Swetrix**: **Project ID**, 12 characters. **Script address** and **Collector address** are for your own server.
- **Vemetric**: **Project token** from its snippet.
- **Seline**: **Project token** from its settings.

## Heatmaps, session recordings and visitor tracking {#behavior}

These follow how a person uses a page. Tell visitors about them in your privacy notice:

- **Microsoft Clarity**: **Project ID** from Settings, Overview in your Clarity project. It makes heatmaps and records sessions, and sets cookies.
- **PostHog**: **Project API key**, starting `phc_`, and the region, US or EU. **Storage** is **Memory only** or **Cookies**. With **Memory only**, each visit counts as a new visitor. **Session recordings** and **Autocapture** are off until you turn them on. **Proxy address** is for sending data through your own domain.
- **Clicky**: **Site ID** from the site's Preferences. It sets cookies unless visitor privacy is on in Clicky.

## Google Analytics and Google Ads settings {#google}

- **Google Analytics**: **Measurement ID**, starting `G-`, from Admin, Data streams. It sets cookies. In the data stream's Enhanced measurement, keep page changes based on browser history events on. Studio sites open pages without a full reload, and those views are missed without it.
- **Google Ads**: **Conversion ID**, starting `AW-`, and **Conversion label**. Both are in the event snippet of a website conversion action, in `send_to`, before and after the slash. Pasting the whole value fills in both. It records each form a visitor sends as a conversion and sets advertising cookies.

With consent on, neither loads until the visitor accepts: **Analytics** for Google Analytics and **Marketing** for Google Ads.

## Meta, TikTok, LinkedIn and Pinterest pixels {#advertising}

These record pages seen and forms sent, so the network can measure and aim your ads. All of them set advertising cookies and wait for **Marketing** when the site asks for consent:

- **Meta Pixel**: **Pixel ID** from Meta Events Manager, for Facebook and Instagram ads. Keep automatic events and automatic advanced matching off in Meta too.
- **TikTok Pixel**: **Pixel ID**, 20 characters, from TikTok Events Manager. Keep its single-page application measurement on, and Automatic Advanced Matching off.
- **LinkedIn Insight Tag**: **Partner ID** from Campaign Manager. **Conversion ID** is needed only to count forms. It also records what visitors click.
- **Pinterest Tag**: **Tag ID**, 13 digits, from Ads Manager under Conversions. Keep Automatic enhanced match off there.

Studio adds the Meta and Pinterest tags with automatic matching off, so they don't read what visitors type in forms. The matching settings at the network can turn it back on, which is why they need to stay off there.
