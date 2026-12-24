---
id: health.checks-content
title: Health checks for pages, pictures, forms and entries
summary: What the Project health warnings about empty content, images, forms, collections and sample content mean.
aliases:
  - empty section warning
  - form not connected
  - missing image
  - sample content warning
---

These findings are about what is on your pages and in your collections. See [how to fix, tune or turn off a check](help:health.overview#fix).

## Empty pages and sections {#empty}

- **Empty pages**: visitors find a blank page. Add content, make it a draft or delete it. Home can only be given content.
- **Empty sections**: a section has nothing to show, which can leave a gap. Fill it or delete it.
- **Images with no picture**: visitors see an empty box. Choose a picture, or remove the image. An image that is part of a component's design can't be removed on its own.
- **Elements not placed on any page**: the project holds an element nothing shows. It does no harm to visitors. It usually follows an edit to the files by hand.

## Picture and file warnings {#media}

- **Images with no description**: write alt text, or mark the image as decorative. See [alt text](help:editing.first-edits#alt).
- **AI image descriptions to check**: AI suggested the alt text and nobody has read it. Confirm or change it in Assets.
- **Large files**: an image or font over 1.5 MB, or a video over 10 MB. Use a smaller copy or a shorter clip.
- **Images too large to make web copies of**: a picture of more than 100 megapixels is sent whole to every visitor. Replace it with a smaller one.
- **Library files the project doesn’t have**: a page uses a file that is no longer in Assets. Choose another.
- **Library files missing from the folder**: the file was moved or deleted outside Studio. Put it back, or choose it again in Assets.
- **Files used as images that aren’t pictures**: a document or video was chosen where a picture goes. Choose a picture. The same check exists for recordings.

## Form warnings {#forms}

- **Forms that send nowhere**: visitors can't send the form. Choose **Go to form** and [connect a form service](help:editing.contact-form#sending).
- **Forms missing their spam protection key**: the Cloudflare Turnstile site key isn't a valid one, so the form can't be sent. Copy the site key from Cloudflare again. Never paste the secret key here.
- **Form choices with nothing to choose**: a dropdown or set of choices is empty. Add choices, or make sure its collection has entries.
- **Form checkboxes with no label**: there is nothing for visitors to agree to, so they can't send the form. Write what ticking the box means, or remove it.
- **Form fields with the same name**: visitors can't send the form, or the service can't tell the answers apart. The finding says which. Give each field its own field name.
- **Forms with the same name**: these send to Netlify under one name, so Netlify files their messages together. Give each its own **Form name**.

## Collection and entry warnings {#collections}

- **Entries with the same address**: two entries without pages share a slug. They would clash if you gave them pages. Change one.
- **Entries filed under unknown terms**: a category or tag was deleted. Choose another.
- **Posts by authors the site doesn’t have**: the byline leaves them out. Credit someone else. If it is about a collection's default author, choose another there.
- **Entry fields with values that can’t be used**: a value doesn't suit its field, often after the field changed or an import. The value isn't shown. Enter it again.
- **Entry dates that can’t be read**: choose the publication or revision date again. An entry whose scheduled time can't be read stays off the website until you schedule it again.
- **Entry text the layout doesn’t show**: the entry has text of its own, but its collection shows only fields. Clear it, or turn entry text back on.
- **Entry authors that can’t be read** and **Entry sources that can’t be read**: set the author again. A damaged source means importing again would add the post a second time.
- **Collection order that can’t be read**: entries missing from the order follow it, newest first. Reorder them.
- **Archive addresses another page uses**: a page, entry or old address sits where archive pages go, so some of those may not show. Change it, or remove the old address.
- **Comments that can’t be shown**: correct the comment service in the collection's settings. See [comments](help:content.comments).
- **Structured data that can’t be used**: correct the type or facts under **Search engines** in the collection's settings. If the finding names one entry, choose its type again in **SEO**.

## Outside source warnings {#sources}

These are about collections filled from a service such as a CMS or a spreadsheet:

- **Collection sources mapped to missing fields**: a sync fails until you add the field or grouping, or change the mapping.
- **Collection sources with no converter**: a file that reads the source is gone. Put it back, or choose another way to read its details.
- **Links to the site a detached collection was synced from**: the entries now live here but still link to the old site. Point the links at pages of this one.

A source with no collection, two sources filling one collection, or a synced collection with no source settings is a problem. Reconnect or detach it. See [sources](help:content.sources).

## Content that can’t be read {#damaged-content}

- **Content that can’t be read**, **Tables that can’t be read** and **Lists with items in the wrong shape**: part of a value isn't in the form Studio writes. Set it again in the Inspector. Editing a table keeps the rows that can be read.
- **Post content that can’t be shown**: a page's text holds something only a post can, such as a picture. Editing the text removes it.
- **Filters that can’t be used**: the category buttons of a list are left out, and all its items show. Choose what it filters by again.

## Sample content and contact details {#samples}

- **Sample contact details**: an email address, phone number or street address that came with the starter is still on the site, so visitors reach no one. **Replace everywhere…** or **Replace on pages…** changes each copy. **Keep it** if the detail is meant to be there. If you change your mind, open **Publish** and choose **Stop keeping it**, or **Stop keeping them** if you kept several. In a read-only project, **Find on pages…** only shows where it is.
- **Sample words left in place** and **The starter’s sample words**: write your own. The same goes for an element you inserted that still shows the text it came with.
- **The starter’s sample photos** and **sample image descriptions**: choose your own picture and describe it.
- **Sample prices**: enter your real price.
- **The starter’s sample entries**: write your own, delete them or move them to drafts.
- **Header notices past their end date**: the notice is still on every page. Clear it, or change its **End date**, then publish. See [header notices](help:editing.publishing#notice).

You can keep any single piece as it is. See [reviewing sample content](help:editing.publishing#sample-content).

## Keep, unpublish or delete sample items together {#sample-bulk}

**Sample content** in Project health groups what is left by where it is: each page, the header and footer, each collection, and Site settings. Open a group to see its items.

- **Keep**: leaves one item as it is and takes it off the list.
- **Keep all** beside a group, with the number of items: keeps everything in that group. For a page, it ends with **on this page**.
- **Keep all** beside the **Sample content** heading: keeps every sample item on the site.
- **Make draft** or **Delete page…**: takes the whole page off the website. Home doesn't have these buttons here, and nor does any page while the [design is locked](help:together.content-mode).
- **Move all 6 posts to drafts**, with your own number and kind of entry: takes a collection's sample entries off the website. They stay in **Content**.

Taking a page out of the menu isn't enough, because it stays on the website. If a page is still exactly as the starter made it, its group says so.

The line at the bottom confirms each step and offers **Undo**. After you keep something, F6 moves the keyboard from the list to that button and back.

These buttons aren't there in a read-only project. In a live session only the host has them, and a guest can still replace what their role lets them edit.
