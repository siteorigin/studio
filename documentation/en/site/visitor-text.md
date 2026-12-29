---
id: site.visitor-text
title: Change the site’s built-in wording
summary: Reword the menu button, form messages, search, cart, consent and other text the website says by itself.
aliases:
  - system text
  - translate buttons
  - default messages
  - string translation
  - change button wording
  - Show map button
  - image viewer text
---

Some words on your website don’t belong to any section. The menu button’s name, a form’s progress message and the words around a carousel are examples. You can change all of them in one place.

## Reword a message or button visitors see {#edit}

1. Open **Site settings**, choose **Visitor text and not-found page** and open **Visitor text**.
2. If the site has several languages, choose the **Language**.
3. Type part of the current wording in **Find wording**.
4. Type your own words in the field, up to 300 characters.

An empty field uses the built-in wording it shows. **Changed** limits the list to what you have reworded. The reset button beside a field puts the built-in wording back.

If a component has a field for the same words, such as a form’s **Sent message**, that field wins for that form.

## Keep the parts in curly brackets {#fills}

Some wording holds a part in curly brackets, such as `{query}`, `{count}` or `{link}`. The website replaces it with the real value. Keep it, spelled the same way, anywhere in your sentence.

If you leave out a part, Studio warns that visitors won’t see that value. The wording is still used. The exception is `{title}` in **Previous post** and **Next post**, which is marked optional. Without it, the website adds the title at the end.

## Change “Show map”, “Play video” and “Show content” {#media-buttons}

Find these with **Find wording**, or look in their groups:

- **Show map**: the button that loads a map. **Map note** is the line under it, and **Get directions** is the link beside the map.
- **Show content**: the button that loads an embed, such as a booking calendar. **Content note** is the line under it, and **Open on its site** is the link to the original.
- **Embed needs consent**: shown in place of some embeds until the visitor accepts optional services.
- **Play video** and **Pause video**: a video’s buttons. **Player note** says where the player comes from.
- **Play recording**, **Pause recording** and **Recording position**: an audio player’s controls, on themes with a player of their own.
- **Pause logos** and **Play logos**: the button on a moving logo strip.

Notes hold `{host}`, which becomes the name of the site the content loads from. Keep it, so visitors know who they are loading from.

## Change the words of the image viewer and carousel {#image-viewer}

Under **Image viewer**:

- **Open image**: what screen readers say on a picture that opens full size.
- **Viewer**: the viewer’s name when the picture has no caption or alt text.
- **Close**, **Previous image** and **Next image**: its buttons.
- **Position**: such as “2 of 8”, with `{index}` and `{count}`.

Under **Carousel**, **Previous slide** and **Next slide** name the buttons. **One slide showing** and **Several slides showing** are the counts beside them. **Slides** is the name screen readers give a carousel that has no heading.

## Which wording you can change {#groups}

The list is grouped by where the words appear:

- **Header and navigation**: the menu, home link, breadcrumb and language selector.
- **Contact form**: sending, sent and not sent messages, and the security check.
- **Site search**: the search box, results and advice.
- **Image viewer** and **Carousel**: names of buttons and counts.
- **Button actions**: what a button says when it has copied text, or while it waits for an answer.
- **Category filters**: the All button and the number of items showing.
- **Video, tickers, tables and moved pages**, **Audio**, and **Maps and embedded content**: controls and notes.
- **Posts**: next and previous links, archive titles and comments.
- **Collection browsing**: the search, filters and sorting on a collection’s index.
- **Shop**: buying buttons, stock and sold-out words.
- **Shopify store** and **Cart**: store pages, the cart and the country selector. These are listed even without a store.
- **Privacy**: the consent question and its buttons.

Text you typed on a page is edited on the page instead. The 404 page has [fields of its own](help:site.error-page).
