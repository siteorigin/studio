---
id: seo.social-sharing
title: Control how links look when shared
summary: Choose the picture, title and description people see when a page is shared on Facebook, X, LinkedIn, WhatsApp or Slack.
aliases:
  - Open Graph
  - og image
  - social media preview
  - link preview
  - Facebook preview
  - Twitter card
  - thumbnail when sharing
---

When someone shares a page, most apps show a card with a picture, a title and sometimes a description. You can set all three for each page and check them before you publish.

## Choose the picture for shared links {#set-image}

Open **SEO**, choose the page and go to **Sharing**. Under **Sharing image**, choose a picture for the page, or keep the site's. The site's own sharing image is in [site details](help:site.details), and covers every page without one.

- Use a wide JPEG or PNG of about 1200 by 630 pixels.
- Keep words and faces away from the edges, because some apps crop the picture.
- Don't use an SVG. Link cards generally can't show one.

A blog post or other entry uses the first of these it has: its own sharing image, its featured image, the picture its cards show, then the site's.

To take a page's own picture off, choose **Use the site’s image**, or **Remove image** if the site has none. On a post with a featured image, the button is **Use the featured image**. If the entry's picture comes from one of its fields, the button names it, such as **Use the Photo**. A page's sharing image can also appear on its card in lists of pages.

Messages under the picture tell you what is wrong with it:

- **Landscape link cards may crop the top and bottom of this image**: choose a wider picture, or accept the crop.
- **The chosen image is no longer in Assets**: choose another, or go back to the site's.
- **The chosen file is not an image**: choose a picture.
- **The site’s sharing image is no longer in Assets**: choose a new one with **Change site image**, or one for this page.

Shared links can't show any picture until the site has a [public URL](help:seo.overview#public-url).

## Write a different title for shared links {#sharing-text}

Shared links use the search title and description unless you write others. A post with no search title is shared under its own title, without the site's name. To do so, open the page in **SEO** and fill in **Sharing title** and **Sharing description**.

This helps when a search title is written for people looking for a service, and a friendlier line would suit a post on social media. Leave both empty to go back to the search text.

## Preview a link in each app {#preview-cards}

Open the page in **SEO** and choose the **Link preview** tab. It shows the card as each app is likely to draw it, and says whether the title or description is cut:

- **Facebook**: a large picture with the title over up to two lines and one line of description. A picture smaller than 600 by 315 pixels becomes a small thumbnail, and one under 200 by 200 is left out.
- **X**: a large picture and one line of title, with no description. Without a picture, it shows a small card with the description. A picture under 300 by 157 pixels may be left out.
- **LinkedIn**: a picture and the title, with no description. A picture under 401 pixels wide becomes a thumbnail, and a published post may shrink a larger one too.
- **WhatsApp**: a picture, title and description. A picture under 300 pixels wide becomes a thumbnail, and one under 100 by 100 is left out. One more than four times as wide as it is tall, or over 600 KB, may be shown smaller or not at all.
- **Slack**: the title, up to three lines of description, and the whole picture under them.

The cards are estimates. Each app decides for itself and changes its design from time to time.

## A shared link shows the old picture {#old-picture}

Apps keep a copy of a card after the first time a link is shared. If the preview in Studio is right but the app shows something else:

1. Check that you have published since the change.
2. Open the live page and make sure it is not behind a password.
3. Ask the app to read the page again. Facebook's Sharing Debugger and LinkedIn's Post Inspector both do this.
4. Share the link again. Posts you already made usually keep the old card.

If there is no picture at all, check that the **Public URL** is the address people use, and that Project health doesn't list the sharing image as missing.
