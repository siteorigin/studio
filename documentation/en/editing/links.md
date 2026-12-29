---
id: editing.links
title: Link to a section, a page or another website
summary: Set where a button or menu item goes, jump straight to a heading or send an old address to a new one.
aliases:
  - button destination
  - jump link
  - anchor links
  - URL forwarding
---

Select an editable button or text element and look for **Link** in the **Inspector**. For a menu link, open [the header menu](help:editing.pages#menu) and expand the item to see its **Destination**. Set **Link type** to **Page** for a page on this site or **Web address** for another site. [Every kind of link](help:editing.links#types) is listed below. **No link** clears a link where offered.

## Make a link jump to a section or anchor on a page {#section}

To make a header menu item jump straight to a section on the Contact page, for example, open **Pages options**, then **Edit header menu…**. Expand the item in the **Inspector**. Under **Destination**, set **Link type** to **Page**, choose **Contact** and open **Section**. Select the heading you want in place of **Top of page**.

Choosing a section without an ID gives it one automatically. To set your own, select a section that supports it and look in **Advanced** for **Anchor ID**. The page link can target a section even when the section has no ID field under **Content**.

If you know the ID, choose the **#** button beside the menu, **Type a section ID**. An ID starts with a letter and has up to 61 letters, numbers, hyphens or underscores. **Choose from the list** goes back to the menu.

## Link a button to another website with an external URL {#website}

Select the button. Open **Link** in the **Inspector**, choose **Web address** and paste the full address, including `https://`. To get a page's web address, open the page in your browser and copy it from the address bar. For a button inside a section, open its link in the section's **Content** fields. Leave the address field to save it. Choose **Open in a new tab** if offered and needed. Check the destination in preview.

## Which link type to choose {#types}

On this site:

- **Page**: a page, and a **Section** of it if you want. The search also finds collection indexes.
- **Section on this page**: jumps to a place on the page the link is on.
- **Collection index**: the page that lists a collection's entries. **Archive** narrows it to one category or tag.
- **Entry**: one entry's own page. **Section** jumps to a heading in it.
- **Document**: [a file for visitors to download](help:editing.links#document).
- **RSS feed**: the feed that readers subscribe to. The site needs a public URL and a published entry first.
- **Shopify storefront**: a page of your connected store.

Elsewhere:

- **Web address**: another website.
- **Payment link**: a checkout page from your payment provider, with an optional **Price** to show on the button. See [shops](help:editing.shop#payment-link).
- **Email** and **Phone**: open the visitor's email or phone app. If the link's words are the email or phone number in your site details, choose **Use email from Site details** or **Use phone from Site details**.

**Open in a new tab** is offered for all of these except **Email**, **Phone** and **Section on this page**. A **Document** has it once **Open in the browser instead of downloading** is on. A **Web address** or **Document** also has [**Count clicks in analytics**](help:site.analytics-and-integrations#clicks).

A type shows only when it can work, so **Entry** needs a collection whose entries have pages. Until you choose a destination, the old link stays in place. A link to a draft page stops the website export until you publish that page or choose another.

## The link does not open what visitors see {#mismatch}

In a list of contact details or links, each item can have words and a link of its own. When the words show one email address or phone number and the link opens another, the **Inspector** warns **The link doesn’t open what visitors see.** It shows both, as **Visitors see** and **Link emails**, **Link calls** or **Link opens**.

If the words are right, choose **Use displayed email as destination** or **Use displayed number as destination**. If the link is right, change the words. When a phone number has other words around it, or the link dials a short number, there is no button, so change the text or the link yourself.

A label such as "Call reception" shows no number, so it gets no warning.

## Mark a link as sponsored or not vouched for {#search-engines}

Search engines ask you to mark paid links and links you do not vouch for. A link to a **Web address** has **Search engines** below its address. Open it and tick what applies:

- **Not vouched for (nofollow)**: you link to the site without recommending it.
- **Paid or affiliate (sponsored)**: you were paid for the link or earn from it.
- **Added by visitors (UGC)**: the link comes from a comment or another visitor.

Most links need none of these. They do not change what visitors see.

## Redirect an old URL after a page address changes {#redirects}

If visitors see a 404 after a move, check which address they used. When you change the address of a page or entry that has been published or exported, Studio keeps the old address working by itself, unless something else now uses it or you removed that redirect. **Site settings**, under **Redirects**, lists it as **Recorded when it moved**, so look there before adding one yourself. A page you have never published or exported gets none.

If you paste a full web address, Studio keeps only the path. For example, `https://example.com/about` becomes `/about`. If you changed domains, point the old domain at this site or set up forwarding on the old host. Test the full old address after publishing.

1. Choose **Add redirect** and enter the old path under **Old address**.
2. Under **Sends visitors to**, choose **A page** and pick the **Page**. **An entry**, **A document** and **An address** are the other choices. An address in use by a page cannot be an old address.
3. Use **Permanent (301)** for a move or **Temporary (302)** for a temporary destination. A temporary redirect has no automatic end date. A document always uses a temporary redirect.
4. Choose **Add redirect** and try **Test an address**. A redirect to a draft waits until the destination is published. [Publish your changes](help:editing.publishing#publish) to update the live site.

## Link a document from the library for visitors to download {#document}

Select the button or linked text. In the **Inspector**, open **Link** and choose **Document**. Use **Choose a document…** to select a file already in **Assets** or **Import and link…** to add one, such as a PDF.

Leave **Open in the browser instead of downloading** off for a download. With it on, the browser decides how to open the file. Test the link after you publish. If you remove the file from Assets, update the link too.

## Embed content from another website or use custom code {#embed}

For a booking calendar, player or newsletter form, open **Insert** and select Foundation’s **Embed** section. Paste the HTTPS address or the service’s embed code with one iframe into **Embed address**. Set **Embed title** to describe what visitors can use there. The editor never loads the content, in Edit or in Preview, so check it on your published site.

From iframe code, Embed takes only the address and leaves out any script. Some services give widget code instead, with a script that loads from an https:// address. Embed accepts that too, and the script runs in your page on the published site, so use only services you trust. Code with script written inside it is refused, apart from Cal.com’s inline embed code: Studio reads its booking address and settings, and runs none of the script. [Maps and embeds](help:media.maps-and-embeds) has the full details.

For code that belongs in the head of every published page, **Site settings** has **Custom code** and **Head code** with Developer mode enabled. This is a site-wide setting. For a [Shopify store](help:editing.shop), you can link to the store or connect it in Studio.
