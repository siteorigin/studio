---
id: code.custom-code
title: Add code to the page head or a stylesheet of your own
summary: Paste a script, meta tag or stylesheet link into every page’s head, write CSS for the whole site, and fix code Studio refuses.
aliases:
  - head code
  - header scripts
  - tracking snippet
  - paste script tag
  - global css
  - additional css
  - footer scripts
  - custom html head
---

**Custom code** in **Site settings** adds HTML to the head of every published page and CSS to the whole site. Changing it needs [Developer mode](help:code.developer-mode). With Developer mode off, code that is already there is still used, and you can read it.

## Paste a script or tag into every page {#head}

First check whether you need code at all. [Integrations](help:site.analytics-and-integrations) sets up common analytics services, and search engine verification, without it.

1. Open **Site settings** and go to **Integrations and code**.
2. Under **Custom code**, paste the code into **Head code**.
3. Click outside the field. Studio checks the code and saves it.
4. Publish the site.

Head code can hold `<meta>`, `<link>`, `<script>`, `<style>` and `<noscript>` elements, and comments:

```html
<link rel="preconnect" href="https://example.com">
<script async src="https://example.com/widget.js"></script>
```

It is added to published pages only. It never runs in the editor, so test it on the published site or a preview link. It can hold 32,768 characters.

If your site’s **Public URL** ends in a folder, such as `https://example.com/shop`, start the addresses of your own files with it: `/shop/assets/widget.js`. Studio keeps addresses in **Head code** as you typed them, and the site may not build if one leaves the folder out. In **Custom CSS**, it adds the folder to your own files’ addresses for you.

There is no field for code at the end of the body. If a service tells you to paste a script before `</body>`, put it in **Head code**. If the tag has a `src`, add `defer`. On code written inside the tag, `defer` does nothing, so make that code wait for the page:

```html
<script>
  function start() {
    // the service’s code
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
</script>
```

If a service needs markup in one place on the page, use an [embed](help:media.maps-and-embeds) or a [code component](help:code.components).

A `<noscript>` that holds an image or frame, as some tag managers use, is placed at the start of the body for you. It can’t also hold `<meta>`, `<link>` or `<style>`, so put those in a `<noscript>` of their own.

## Make a pasted script wait for cookie consent {#consent}

When the site asks visitors for consent, Studio holds back parts of **Head code** until the visitor agrees. You don’t need to change the snippet. See [privacy and consent](help:site.privacy-and-consent).

- **Waits**: every script, including one written in the field or loaded from your own site. Also stylesheets and fonts from another server, links that fetch or connect early such as `preconnect`, and elements with an event handler such as `onerror`.
- **Loads at once**: `<meta>`, `<style>`, your own site’s stylesheets and fonts, and scripts that only hold data. Data scripts have the type `application/ld+json`, `application/json` or `importmap`.
- **Left out**: a `<noscript>` with anything but `<meta>` in it, such as a tracking image or frame. It serves visitors whose browsers run no scripts, and they have no way to accept.

Scripts that wait start after the page’s `DOMContentLoaded` event. One that only listens for that event never runs, so check `document.readyState` too, as in [the example above](help:code.custom-code#head).

A visitor who declines never loads them, so don’t put code there that the site needs in order to work. Put that in a [code component](help:code.components).

A script inside your own code component isn’t held back. If it sets cookies or contacts another company, asking first is up to your code.

## Write CSS for the whole site {#css}

Enter it under **Custom CSS**. It loads after every other stylesheet, on every page, and shows in the editor too:

```css
.so-btn {
  border-radius: 0;
}
```

Use it for what the visual tools don’t offer. For a color, font or size used across the site, change [Site styles](help:styles.site-styles). For one element, add [extra CSS in the Inspector](help:design.style#extra-css), which stays with that element when you move or copy it.

As you type a site variable, such as `--so-color-accent`, or a class name, Studio suggests matches. Press Ctrl+Space to see them at any time, and Enter or Tab to use one.

- Addresses in `url()` must start with `https:`, `data:` or `/`. For a picture in **Assets**, use its address on the site, such as `/assets/pattern.svg`.
- `@import` isn’t supported, even inside a comment. Add the stylesheet to **Head code** as `<link rel="stylesheet" href="…">`.
- Leave out `@charset`, `@namespace` and source map comments.
- CSS can hold 65,536 characters.

Class names that Studio generates can change when you edit a design. Prefer simple element selectors, or a class from your own code component.

## Studio refuses my head code or CSS {#refused}

Studio checks the code when you leave the field. A message such as “Line 3, column 12” is a button that goes to the place. Until the code is right, the website keeps the version you saved before. Escape drops your unsaved changes.

- **Head code holds only…**: remove other elements, such as `<div>`, and any loose text.
- **Each page’s title comes from its title and SEO settings**: set it in [page settings](help:site.page-settings).
- **The website already says its character set** or **sets the viewport**: remove that tag.
- **A `<meta http-equiv>` stands in for a header the host sends**: set the header at your host.
- **A `<base>` element would change where every link on the site leads**: remove it.
- **This comment is never closed** or **This block is never closed**: add the missing end.
- **The value needs quotes around it**: an attribute without quotes can’t contain a quote mark, `<`, `=` or a backtick. Add quotes.
- **This tag names its attribute twice**: remove one.
- **Text follows `</script>`**: a script ends at the first `</script>`, even inside a string. Write it as `<\/script>` there.
- **A script cannot hold `<!--`**: write it as `\u003C!--` inside a string.

If saved code stops being valid, such as after a file was edited by hand, the site is built without it until you correct it.
