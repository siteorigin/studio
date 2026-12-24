---
id: content.fields
title: Choose the fields of a collection
summary: Every kind of field an entry can have, its options and limits, and what changes when you edit or remove one.
aliases:
  - custom fields
  - content types
  - custom post type
  - dropdown field
  - relationship field
  - gallery field
  - repeater field
---

Fields are the details every entry of a collection fills in, such as a price, a role or a photo. To change them, open **Content**, open the collection's options and choose **Collection settings…**. The same window opens from the settings button beside the collection in **Pages**. Design editing must be unlocked. The window is not available in a project open read-only or to guests in a live session.

## Add a custom field to every entry {#add-field}

1. In **Collection settings**, go to **Fields** and choose **Add a field**.
2. Pick a kind. You can change it under **Kind** until you save. After that it is fixed.
3. Type a **Label**. This is the name you see in the entry's form, and visitors may see it on cards.
4. Add a **Hint (optional)** to tell writers what to enter. It is shown under the field.
5. Use **Move up** and **Move down** to set the order. Choose **Save**.

Existing entries get the new field empty, or with its default, so check older entries after adding one.

Tick **Required** when no published entry should go without the field. An entry can be saved half written, but it can’t leave drafts until the field is filled in, and it can’t be emptied after that. If entries that have left drafts lack it, Studio refuses to save the settings and names one, so fill them in first. **Required** is offered for text, rich text, images, links and audio, and for a choice with a blank option. It isn’t offered for a collection synced from an external source.

Until you change them, the entry pages of a set of fields use a layout that Studio makes from the fields. If you have edited the entry layout, [add the new field to it](help:content.layouts#show-field) yourself.

A collection can have up to 30 fields, and a label up to 80 characters.

## Kinds of field you can choose {#kinds}

- **Text**: one line of words. Turn on **Several lines** for a longer plain passage.
- **Rich text**: words with formatting and links.
- **Number**: a number. Set **Smallest** and **Largest** to limit it.
- **Yes or no**: a switch.
- **Choice**: one option from a list you write.
- **Image**: a picture from your library, with its own alt text.
- **Link**: a page, an entry, a web address or another destination.
- **Date**: a day, with a time if you want one.
- **Entries of a collection**: one or more entries of a collection, such as the author of a book or the staff on a project.
- **Gallery**: up to 24 photos in order, each with alt text and a caption. In the entry, use **Choose images…** to add them. To show them, see [a gallery on the entry's page](help:content.layouts#gallery).
- **Audio**: a recording from your library or a web address that starts with `https://`. In your own project, you can also pick one from [a connected media host](help:media.hosts#use).
- **List**: up to 50 rows, each with the same small set of fields.

Every entry already has a title and details such as an excerpt, a featured image and a publication date. You do not need fields for those. A person's photo or a product picture can be the only **Image** field. For entries made of fields, cards use the featured image first and then the first image field that is filled in. An article's card uses only its featured image.

## Set the options of a Choice field {#choice}

A **Choice** field lets the writer pick one answer from a list, such as Small, Medium and Large. Under **Options**, type each answer and choose **Add an option** for more. Select **Default** beside the one new entries start with. A choice has at least one option and at most 50.

Use a choice when there is a short, fixed list and each entry has one answer. If an entry can have several, or if each answer should have its own page, use a [grouping](help:content.categories-and-tags) instead.

You can rename an option later and entries that use it follow. See also [removing an option that entries use](help:content.fields#removed-option).

Visitors can [filter the index](help:editing.collections#browsing) by a choice field.

## What happens when I remove a Choice option in use? {#removed-option}

Studio refuses to save the settings while an entry has the option you removed. The message names one entry and the field, and nothing changes. A row of a **List** field that has the option stops the change too.

To remove the option:

1. Leave **Collection settings** without saving.
2. Give the entries that use the option another answer. For many entries, [use the table](help:content.manage-entries#table) and sort by that field to bring them together.
3. Open **Collection settings** again, remove the option and choose **Save**.

If the option only needs other words, rename it instead. Entries that use it follow, and you do not have to change them.

To drop the whole question, [remove the field](help:content.fields#change-field). That deletes the answer in every entry, and Studio asks first.

## Set number limits and dates with a time {#numbers-and-dates}

For a **Number** field, **Smallest** and **Largest** set what can be entered. Leave them empty for any number. A number has no unit or currency of its own. Put the unit in the label, such as "Price in USD", or add it in the layout. A gray `0` in the entry means nothing is entered yet, so the site shows no number. Type `0` if you want zero to show.

For a **Date** field, turn on **Include a time** when the hour matters, such as when an event starts. Entries then sort to the minute. In the form, choose the date first and then the time.

Numbers and dates can sort lists. Numbers can also be a range filter for visitors. Dates can [keep past events off a list](help:content.lists-and-queries#dates).

## Connect entries of two collections {#references}

Use **Entries of a collection** to join records, such as a project and the people who worked on it.

Under **Links to entries of**, choose the collection. Turn on **Can name several entries** if one is not enough. That choice cannot be changed after you save the field. A field can name up to 50 entries.

In the entry, pick from the list, or use its search when there are many. With several chosen, their order is the order visitors see. An entry is not offered in its own list. If an entry you chose is later deleted, the field says so, and your next change to a field that takes several removes it.

The entry layout can show the names, or the names as links to their pages. A draft is left out on the website until it is published. You cannot delete an entry that others name without [choosing a replacement](help:content.manage-entries#delete).

The connection works one way. A project can show its people. To show a person's projects on their page, add a list of projects to a page and filter it by that person, or add a second field to the people collection.

## Set up the rows of a List field {#lists}

A **List** field gives each entry rows of its own, such as steps, prices or questions and answers.

- **One row is called**: the word on the button, such as "Add step".
- **A row's title is**: the field that names a row while it is closed, or its position. It can be a text, a number or a choice.
- **Add a field to each…**: adds a detail to every row. A row has at least one and at most 20.

Tick **Required** on a detail that every row must fill in. Rows that lack it have to be filled in first.

A row can hold text, a number, yes or no, a choice, an image, a link, rich text or audio. It cannot hold a date, a gallery, another list or a link to other entries. Type a date as text.

In the entry, add, move and remove rows. A list shows on the entry's own page. It cannot be shown in a list of entries elsewhere. See [showing rows in the layout](help:content.layouts#rows). If each row needs its own page or appears in more than one place, make a collection instead.

## Rename, reorder or remove a field {#change-field}

Change a **Label** or **Hint (optional)** at any time. Layouts read a field by its **Name in layouts**, which is set when you first save it and stays the same, so renaming the label breaks nothing.

A label cannot be empty, and two fields in the rows of one **List** field cannot share a label. Studio shows the field to correct when you save. Two other fields may have the same label, but writers cannot tell them apart.

The kind of a saved field cannot be changed. To change it, add a field of the new kind, copy the values over and then remove the old field. For many entries, [edit them in the table](help:content.manage-entries#table).

**Remove field** deletes the value every entry holds. For a **List** field the button is **Remove list**. If entries hold values, Studio asks **Remove what the entries hold?** before **Save and remove**. You can undo it.

The removal is refused while something still reads the field, and the message says what. It can be an [entry layout you have changed](help:content.layouts#show-field), a list on a page that shows, filters or sorts by it, or a choice in a form. Change that first, then remove the field. The index drops an order, a filter or a card fact that used it.

Other changes are refused too while an entry holds a value they would alter, such as a number outside new limits, or a time in a date when you turn off **Include a time**. Change those entries first.

If the settings changed somewhere else while the window was open, choose **Reload settings** and make your change again.

## Choose which facts appear on index cards {#card-facts}

Cards on the ready-made index of a set of fields can show up to 3 facts. A fact is a one-line **Text**, **Number**, **Choice**, **Date** or **Entries of a collection** field.

By default, each card shows the first 3 facts that its entry has, in field order. Cards can then differ from each other. To show the same facts on every card, turn on **Choose the facts on index cards** under **Pages** in **Collection settings**, then tick the facts. Once that is on, each field that can be a fact also has **Show on index cards** in its own settings.

This setting needs a page for each entry and a page listing them all. Articles show their date, author and excerpt instead. A [custom index design](help:content.archives-and-feeds#custom-index) shows what you put in it.

## Values Studio fills in for you {#automatic-values}

Some values are worked out for every entry. You do not add fields for them, and you cannot type a formula of your own.

- **Reading time**: from the length of the text, shown as "4 min read". Only for entries with text.
- **Previous entry** and **Next entry**: the neighbors in the collection's order, with their titles.
- **Author's name**, role, bio, portrait and website: from the [author's details](help:content.authors). If an entry credits several authors, these are the first one's.
- **Categories (links)** and **Tags (links)**: each term linked to its page.
- **Publication date** and **Last updated**: from the entry's details.
- **Slug**: the last part of the entry's address.
- **External ID**: for synced entries, the ID the entry has at its source.
- **Card picture**: the featured image, or the first image field that has a picture. It is offered in lists of entries made of fields, not in the entry layout.
- **Link to its page** and **Entry ID**: also for lists only. The link is there when entries have their own pages.

Place the others with the [entry layout](help:content.layouts#show-field). Lists on other pages can show them too, except the previous and next entry. For a calculated value, such as a price with tax, type the result in a field, or ask a developer for a [code component](help:code.components).

## Show or hide a field when another has a value {#conditional}

The entry's form always shows every field of the collection. A field cannot appear or disappear depending on another answer.

What visitors see can depend on the entry. In the entry layout, choose the part of the page and set when it shows, for example only when **On sale** is on or only when there is a **Website** link. See [show part of the layout on some entries](help:content.layouts#conditions).

If two kinds of entry need very different forms, make two collections.
