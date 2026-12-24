---
id: site.details
title: Site name, public address, favicon and business details
summary: Set the site’s name, description, address, language, icon, sharing image, contact details and opening hours.
aliases:
  - favicon
  - browser tab icon
  - site title
  - opening hours
  - business address
  - Open Graph image
  - base URL
---

Open **Site settings** and choose **Site details**. Each field saves when you leave it. If a value can’t be used, the field says why and the saved value stays.

## Change the site name and description {#name}

- **Site name**: up to 80 characters. It is used in page titles in search results. A header or footer that shows the same name follows the change, and so does a copyright line that contains it. If a footer keeps a name of its own, Studio says so.
- **Default search description**: up to 320 characters. It is used for pages without a description of their own. A footer tagline with the same words follows it.

If the site has pages in more than one language, each other language gets its own name and description field. Leave one empty to use the main one.

To change the name of the project on your computer instead, use the project name under **Project** in Site settings.

## Set the public URL {#public-url}

**Public URL** is the address visitors type, such as `https://example.com`. Studio uses it in the sitemap, in shared links and in search data. It can include a folder, such as `https://example.com/handbook`.

If the site has no public address, enter only the folder, such as `/handbook`. A site on a private network can use an `http://` address.

If you type an address without `https://`, Studio offers to add it. You can leave the field empty when you publish to a supported host, which can fill it in.

This setting doesn’t buy a domain or connect one. See [Domains](help:publishing.domains). After you change it, publish or export again. If the address in search results or shared links is wrong, check this field first.

## Set the site language and text direction {#language}

- **Language**: search the list, or choose **Enter a code** for one that isn’t there, such as `fr-CA`. Browsers, screen readers and search engines read it, and it chooses the site’s built-in wording.
- **Text direction**: **Automatic** follows the language. Choose **Left to right** or **Right to left** to set it yourself. Pages in other languages keep the direction of their own language.

This changes no words you wrote. For a site in several languages, and for the language switcher, see [Languages and translations](help:site.languages).

## Add a favicon and a sharing image {#images}

- **Favicon**: the icon in browser tabs and bookmarks. Use a square picture larger than 48 by 48 pixels. A mark or a single letter reads better than a whole logo.
- **Social sharing image**: the picture shown when a link to your site is shared and the page has no picture of its own. Use one of about 1200 by 630 pixels.

Browsers and social networks keep old copies. If the old icon or picture still shows after you publish, try a private window. **Edit the header logo** takes you to the logo at the top of your pages, which is separate.

[Social sharing](help:seo.social-sharing) covers pictures for single pages.

## Tell search engines who publishes the site {#publisher}

Choose **Published by**: **Organization**, **Local business** or **Person**. Studio writes the details below into the site’s structured data, which visitors don’t see.

- **Name**: the site name is used when this is empty.
- **Home page**: the publisher’s own site, if it isn’t this one.
- **Publisher logo**, or **Publisher photo** for a person: used by search engines and shown on the site’s [holding page](help:site.visibility-and-passwords#holding). It isn’t the header’s logo.
- **Profiles**: your pages on other sites, one per line, up to 20.
- **X handle**: up to 15 characters.

Changing away from **Local business** clears the fields only a local business has.

## Add an address, phone number and email {#contact}

Fill in **Address**, **Telephone** and **Email** under **Contact**. They show whatever you chose under **Published by**. Enter one telephone number, with its country code.

When you change one of these, Studio also changes it on your site. Every section, header, footer and layout that shows the old value, or still shows the starter’s sample, gets the new one, links included. Studio leaves these alone:

- A section that shows a different value, such as a second phone number.
- Words you typed into a plain text or button.
- The settings of a form, such as where messages go.

Under **Telephone** and **Email**, a note lists links that call or write to a different number or address. Choose a link’s name to go to it and change it yourself.

You can also change the email address or telephone number in a section on a page. If the old one still shows elsewhere, Studio asks what to do. **Update Site details** changes it here and everywhere that follows it. **Change only here** keeps it to that section. You aren’t asked while the design is locked, or as a guest in a live session.

Clearing a detail, opening hours included, doesn’t remove it from your pages. A note under the field says where it is still shown. If you enter a new value later, those places keep the old one until you choose the button in that note, such as **Use the new address there**. It updates them in one step, and they follow later changes again.

A **Local business** also has **Street address**, **City or locality**, **Region**, **Postal code** and a two-letter **Country**. **Service area** takes the places you travel to, one per line, up to 20. These are for search engines only and change nothing on your pages.

## Add opening hours, prices and a menu {#hours}

Choose **Local business** under **Published by** to see these fields:

- **Opening hours**: one period per line, up to 14. Write them as `Mon-Fri 9am-5pm`, `Saturday 10:00-14:00` or daily, 24 hours.
- **Hours note**: a short remark, such as Closed on public holidays. It can stand alone if you have no fixed hours, such as By appointment only. Search engines don’t read it.
- **Business type**: from Restaurant, Dentist and Hair salon to Plumber, Store and more. A closer match helps search engines.
- **Cuisine**, **Menu** and **Reservations**: shown for places that serve food or drink.
- **Price range**: a short text, such as $$.
- **Map position**: a latitude and longitude, or a map link.

When you change the opening hours or the hours note, sections that show the old ones, or a starter’s sample hours, change too. If no section shows them yet, add them to a page or the footer yourself. A map that shows your business’s place moves when you change **Map position**. The other fields here are for search engines and don’t change your pages. See [Structured data](help:seo.structured-data) for how to check the result.

To show hours or dishes on a page, use Foundation’s [Visit and opening hours](help:components.foundation-business#visit-and-opening-hours) and [price list](help:components.foundation-business#price-list) sections. To take bookings, see [Add a booking calendar](help:site.booking).
