---
id: site.error-page
title: Customize the 404 not-found page
summary: Change the heading, message, search box and links visitors see at an address that doesn’t exist.
aliases:
  - page not found
  - error page
  - 404 page
  - broken link page
---

Visitors see the not-found page when they open an address your site doesn’t have. It shows your header and footer.

## Edit the 404 page {#edit}

Open **Site settings**, choose **Visitor text and not-found page** and open **Not-found page**. An empty field uses the built-in wording.

- **Heading**: the page’s main heading.
- **Message**: what happened and where to go.
- **Home link**: the words of the link to your home page.
- **Search box**: a box under the Home link. It needs a published page with a [Site search](help:site.search) section.
- **More links**: up to four links to pages or collection indexes. Use **Add link**, move them up or down, or remove them. A link to a draft or deleted page is left out.

**How the page reads** shows the result once you leave a field.

## Preview the not-found page {#preview}

Choose **Preview not-found page** to open it in Preview. If the preview is still starting, the page opens when it is ready.

After you publish, open an address that doesn’t exist, such as `/no-such-page`. The website includes a file named `404.html`. Supported hosts show it by themselves. On your own web server, set that file as the error page. See [Publish to a web server](help:publishing.web-server).

If people reach this page from old links, send those addresses somewhere useful with [redirects](help:site.redirects).

## Use the visitor’s language on the 404 page {#language}

If Home has published translations, a **Language** menu appears above the fields. Choose each language and write its wording.

At a missing address under a translated Home, such as `/fr/`, the page reads in that language and its link leads to that Home. The change happens in the visitor’s browser after the page starts. Anywhere else it uses the site’s language.
