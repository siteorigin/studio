---
id: site.privacy-and-consent
title: Cookie consent and what the website loads
summary: Ask visitors before analytics, ads, widgets and comments load, and see which other companies a page contacts.
aliases:
  - cookie banner
  - GDPR
  - cookie notice
  - CCPA
  - privacy policy
  - ePrivacy
  - third-party requests
---

A Studio website sets no cookies and contacts no other company until you add something that does, such as analytics or a video. This article shows how to ask visitors first. It isn't legal advice. What you must ask and say depends on where you and your visitors are.

## Add a cookie consent banner {#ask}

1. Open **Site settings**, **Integrations and code**, **Integrations**.
2. Turn on **Ask visitors for consent**. The line under it lists what now waits for an answer.
3. Publish the site.

The banner shows **Accept** and **Reject**, which look the same. With **Reject**, nothing that waits is loaded. If you have an advertising service, the banner asks about **Analytics** and **Marketing** separately, with **Accept all**, **Reject all** and **Save choices**.

If the site has a Shopify store or uses Upstash search, the line also says that these don't wait. Other things can [load without asking](help:site.privacy-and-consent#loads-anyway) too, and it doesn't name those.

If nothing on the site waits for consent, visitors aren't asked. The banner isn't shown in the editor's preview, so look at the published site.

Turn this on before you publish if you use a service that sets cookies and your visitors are in a place that requires consent, such as the European Union or the United Kingdom.

## What waits for consent {#waits}

While **Ask visitors for consent** is on, these wait until a visitor accepts:

- Every service under **Integrations**, including those without cookies. Advertising services wait for **Marketing**, the others for **Analytics**. Counting forms and link clicks waits with them.
- The Cloudflare Turnstile check on forms. The form can't be sent until the visitor accepts, so it shows a note and a **Privacy settings** button.
- Widgets you pasted as code, and Calendly and Cal.com booking calendars. A calendar from another service, embedded by its web address, doesn't wait.
- A MailerLite or Beehiiv sign-up form shown on your page.
- Comments under posts. Disqus can carry ads, so it needs **Marketing** as well when the site asks about both.
- Scripts and outside files in your head code. They wait for **Analytics**. A `<noscript>` part that holds anything but `<meta>` tags is left out altogether, because its visitors can't answer the banner.

Those widgets, calendars and sign-up forms, and comments, also wait for a press of their own button after the visitor accepts, unless you turned that off.

Everything else loads without asking. See [what doesn't wait](help:site.privacy-and-consent#loads-anyway).

## What loads or sends data without asking {#loads-anyway}

The consent switch doesn't hold these back, whatever the visitor answers. The line under it names only a Shopify store and Upstash search, so check which of the others your site has.

As a page opens:

- **A Shopify store**: on every page, the site asks Shopify where the store sells, and about the visitor's cart and any products shown. On a static site the visitor's browser asks. On a site with a server, your server asks, and may pass on the visitor's IP address. Product pictures come from Shopify either way.
- **Embeds that load at once**: any embed with **Load only when visitors press Show** off, except widgets you pasted as code and Calendly and Cal.com calendars.
- **Pictures, videos and sound files at an outside web address**, including files you keep with a media host.
- **Outside fonts and pictures named in your styles**: in custom CSS, or in a `<style>` part of your head code.
- **Code components**: whatever their code contacts.

When the visitor does something:

- **Presses the button on a video, map or other embed**: the other company's player or page loads.
- **Searches**, if the site uses **Upstash search**: the words go to your search server.
- **Sends a form**: the message goes to your form service or newsletter provider. If the site's own server handles forms, it passes the message on by email, through Resend, or to your webhook.
- **Presses a button that calls an API endpoint**: what happens depends on that endpoint.
- **Goes to checkout**: Shopify's own page opens.

Your host sees every request for a page or file.

## What the website keeps in the visitor's browser {#browser-storage}

Studio's own features keep these without asking, on your own domain:

- **The answer to the banner**, for 180 days.
- **Light or dark**, if the site has the switch and the visitor uses it.
- **The Shopify cart**: in a cookie on a site with a server, and in the browser's storage on a static site.
- **The country and language chosen for the shop**, in a cookie. The store's list of countries is kept for the visit.
- **A page password that was accepted**, in a cookie that lasts 7 days, so visitors aren't asked on every page.
- **A random mark for each form sent**, until the tab closes, so the same message isn't sent twice. It holds nothing the visitor typed.

The services you add keep things of their own. Look at what each one says about its cookies.

## Let visitors change their mind {#withdraw}

A **Privacy settings** button shows after the footer once a visitor has answered. It opens the banner again.

If a visitor withdraws consent, the page reloads without the services, and the cookies that services under **Integrations** set on your domain are deleted. Studio can't delete cookies set by scripts in your own head code, or those a service keeps on its own domain, as Disqus does.

An answer is kept in the visitor's browser for 180 days. Visitors are asked again sooner if you change what waits, for example by adding a service. Studio keeps no central record of who agreed.

## Change the words of the banner {#words}

Open **Site settings**, **Visitor text and not-found page** and find the privacy texts. You can change the title, message, every button, and the descriptions of **Analytics** and **Marketing**, in each language of the site. See [visitor text](help:site.visitor-text).

Name what you really use. "May we count visits with Google Analytics?" tells people more than a general line about cookies.

The banner uses your site's colors and button style.

## Videos, maps and embeds that load on a click {#click-to-load}

- **YouTube and Vimeo videos**: show a play button, over your cover picture if you added one. The player, from `youtube-nocookie.com` or `player.vimeo.com`, loads when a visitor presses play.
- **Maps**: show a **Show map** button that names the map's provider, OpenStreetMap or Google Maps. Directions are an ordinary link.
- **Other embeds**: show **Show content** and the site the content comes from.

Until the button is pressed, the other company learns nothing about the visitor. Afterward, its own privacy rules apply. A video file you uploaded plays from your own site.

## Which other companies the website contacts {#third-parties}

Your pages, pictures, uploaded videos and fonts are served from your own website. Fonts chosen from the library are copied into the site, so visitors don't contact Google for them.

A page contacts someone else only if you add one of these:

- An integration, or a script in your head code or a code component.
- A video, map or embed, once shown.
- A form service, such as Formspree, or a newsletter provider, such as Mailchimp. It receives what the visitor sends, including the email address.
- Resend or a webhook, if the site's own server handles your forms.
- Cloudflare Turnstile on a form.
- A comment service on a collection.
- A Shopify store. Products, their pictures, the cart and the checkout come from Shopify.
- A search service outside the site, if you chose one in **Site search**.
- An outside picture or file typed in as a web address, or one kept with a media host such as Cloudflare R2 or Bunny.
- An outside font or picture named in your own CSS.

Most of these [don't wait for consent](help:site.privacy-and-consent#loads-anyway). A password page contacts no one else.

Your host also keeps its own records of visits. Look at its privacy terms.

## Write a privacy notice {#notice}

Studio doesn't write a legal text for you. Make an ordinary page, link it from the footer, and say:

- who runs the site and how to contact them
- each service you added, what it collects and why
- where form messages go and how long you keep them
- how to change a choice, with the **Privacy settings** button
- your host
- what the site keeps in the visitor's browser

Go through the list of companies above, and check the notice again whenever you add a service. If you are unsure what the law asks of you, ask a lawyer or your data protection authority.
