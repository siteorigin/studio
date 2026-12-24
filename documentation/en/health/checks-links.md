---
id: health.checks-links
title: Health checks for links, addresses and services
summary: What the Project health warnings about links, redirects, languages, integrations and Shopify connections mean.
aliases:
  - broken link warning
  - redirect chain
  - redirect loop
  - too many redirects
---

These findings are about where visitors are sent, and about services connected to the website. See [how to fix, tune or turn off a check](help:health.overview#fix).

## Link and button warnings {#links}

- **Buttons with no link**: the button is left out of the website, because it goes nowhere. Choose where it goes, or hide it.
- **Menu links with nowhere to go**: choose a page or address for the menu item, or remove it.
- **Social links with no profile address**: the icon doesn't show. Add the address, or remove the link.
- **Links to sections hidden at some screen sizes**: a visitor on a phone, say, follows the link and nothing happens. Show the section there, hide the link there, or choose another section.
- **Buttons that call or email something other than their words**: a button or link says one number or address and opens another. Make them the same.
- **Payment links to check before publishing**: the link is missing, isn't a checkout page from a provider Studio knows, or is a test link that takes no money. Paste the live one.
- **Code components linking to this computer**: an address such as `localhost` works only on your computer. Use a public one.
- **Links to pages the site doesn’t have**: someone typed an address on your own site that no page has. Choose the page instead, or add a redirect.
- **A link goes to an example address**, such as `example.com`, or to your own computer. Use the real address.
- **Links that say only “click here”**: say where the link goes.
- **A button calls an API endpoint on a static site**: only a site with its own server can answer, so the button tells visitors it failed. Choose **Site with server** under **Deployment**, or change the button.
- **New-tab links without noopener**: your own code opens another website without a safety setting. Add `rel="noopener"`.

## Redirect warnings {#redirects}

Edit these in **Site settings**, **Redirects**. See [redirecting an old address](help:editing.links#redirects).

- **Redirects to addresses the site doesn’t have**: the redirect is left out of the website until something is there, so visitors reach the not-found page. Choose a page that exists.
- **Redirects that lead to another redirect**: send the old address straight to the last one.
- **Redirects a page’s address hides**: a page or file already uses that address, so the redirect never runs. Remove one of them.
- **Old addresses outside the website’s folder**: the site lives in a folder of its domain, and can't answer for addresses beside it. Publish in the old folder or at the root, or remove them.
- **A redirect goes to a section that is gone**: visitors land at the top of the page, or the export stops. Choose another section.

## Redirects your host can’t use {#host-redirects}

Studio also writes redirects in the form some hosts read. Each has limits:

- **Redirect addresses too long for the host**: Cloudflare Pages leaves out very long rules. Shorten where it sends visitors.
- **More redirects than the host takes**: Cloudflare Pages reads 2,000 rules, and one old page address takes three. Remove old addresses that no longer matter.
- **Redirects the host won’t be told about**: a character in the address can't be written as an Apache rule. Change the address.

If your site isn't on the host the warning names, you can [turn off the check](help:health.overview#turn-off).

## Language and translation warnings {#languages}

- **Language codes that can’t be used**: use a code such as `en`, `fr` or `pt-BR`. Until then, the page uses the site's language.
- **Translations in the wrong language**: two linked pages claim the same language, or one isn't in the language it was linked as. Correct the page's language, or unlink it.
- **Translations to review**: another version of the page changed after this one. Check that this one still says the same, then choose **Mark up to date**.

See [languages](help:site.languages).

## Page date and web address warnings {#dates}

- **Page dates that can’t be read**: the date under **Last revised** isn't a real one. Choose it again.
- **Canonical addresses that can’t be used**: enter a full address starting `https://`, or clear the field. Until then, the page's own address is used.
- **Shop pages replaced by the site’s own**: a page of yours has an address a Shopify store page uses. Give yours another address to bring the store's page back.

## Warnings about integrations and site code {#services}

A setting that can't be used is left out of the website, and the rest of the site is built as usual.

- **Integrations that aren’t set up right**: correct the ID or address in [Integrations](help:site.analytics-and-integrations#fix).
- **Site verification codes that can’t be used**: paste the code or the whole tag again. See [verifying the site](help:seo.crawlers-and-ai#verification).
- **Site code that can’t be used**: the head code or custom CSS has a mistake. The finding gives the line and column.
- **Password protected pages the website can’t check**: the page or collection asks for a password that only some hosts check, no password is set, or a version in another language is open to all. **Project health** doesn't look at where you publish, so the message names what checks the password for your kind of site. Check [which hosts do](help:site.visibility-and-passwords#hosts) before you publish, and read the warnings in the **Publish** window.

## Shopify store warnings {#shopify}

- **Shopify sections with no store connected**: visitors see no products. Connect a store in **Site settings**, **Shopify store**.
- **Shopify connections that can’t be used**: check the store's address and access token.
- **Shopify products the store doesn’t have**: the product or collection was chosen from another store, or no store is connected now, so it shows nothing. Connect the store, then choose it again.
- **Shopify products that can’t be shown**: the choice is damaged. Choose the product again in the Inspector.
- **Sample shops that can’t be shown**: the sample products for the editor are damaged, so its built-in ones are shown, or one names a picture that isn't in the project. Visitors never see these.

See [selling with Shopify](help:site.shopify).
