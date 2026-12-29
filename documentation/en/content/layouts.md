---
id: content.layouts
title: Design the page every entry uses
summary: Change the shared entry layout, show fields and lists on it, and hide parts an entry has nothing for.
aliases:
  - single post template
  - post template
  - article layout
  - dynamic content
  - conditional visibility
  - next post link
  - bind field
---

All entries of a collection share one layout. Change it once and every entry's page follows. The words and pictures come from each entry, so you edit those in **Content**.

## Edit the entry layout {#edit-layout}

The entry layout decides how all the posts in a blog look, or all the entries of another collection.

1. Open **Pages** and find the collection under **Collections**. Choose **Entry layout**. You can also choose **Edit entry layout** from the collection's options in **Content**.
2. The canvas shows the layout with a real entry. Use **Shown with** above the canvas to try another one, including drafts.
3. Select a part on the canvas or in **Layers** and change it in the **Inspector**, as on any page. Add sections and elements from **Insert**.
4. Choose **Done editing** to leave. In a narrow window the button says **Done**.

If the collection is empty, a card offers **Add a** and the name of an entry, such as **Add a project**. It makes an untitled draft and shows the layout with it. **Edit in Layers** lets you work without an entry.

With nothing selected, the **Inspector** lists the parts that come from each entry. For a part that some entries hide, it says how many show it. It also marks the parts hidden on the entry you are looking at.

To change the words of the entry you see, choose the edit button beside **Shown with**. The collection needs **A page for each entry** in its settings, and design editing must be unlocked. A project open read-only, and a guest in a live session, cannot open the layout. The changes reach visitors on the next publish.

## Show a field in the entry layout {#show-field}

1. Open the entry layout and select a text, image, button or link. To add one, use **Insert**.
2. In the **Inspector**, find the menu for its **Text**, **Image**, **Label** or **Link**. At first it says that the part is the same on every entry, such as **Text typed here, the same on every post**.
3. Choose what to show instead, such as the title, the publication date, the author or a field you made.

The part now shows a different value on each page. Only values that fit are offered: an image takes pictures and a button's **Link** takes links. A value with formatting or links needs an element that can hold them, such as a **Bulleted list** from **Insert**, whose menu is called **Rich text**. The value replaces the sample list.

The settings of a ready-made section can also read from the entry, such as the heading of a hero. Select the section and look under the title that names the entry, such as **From each post**. To go back to the same value on every page, choose the first item in the menu.

You choose the look, such as size and color, in the same way as for other elements. A new field you add to a collection does not appear by itself in a layout you have changed.

## Show the rows of a List field on the page {#rows}

In the entry layout, open **Insert** and look for the list's name followed by "rows", such as **Ingredients rows**. It adds a heading and one item for each row, with the row's details inside. Select a detail to style it, move it or remove it. The change applies to every row.

To use a ready-made section instead, such as Foundation's **Process steps** or **Steps with pictures**, add the section. In the **Inspector**, find the title that names the entry, such as **From each recipe**, and choose the field for the section's list. Then choose what fills each part of an item. A title or description you leave alone stays empty. Another part, such as the icon in **Process steps**, shows the section's own default on every item.

Sections that need a text on every item cannot take a **List** field, because a row's text can be empty. Foundation's **FAQ**, **Team**, **Testimonials**, **Schedule**, **Events and classes**, **Menu / price list**, **Alternating features**, **Pricing comparison**, **Picture notes**, **Key facts** and **Downloads** are like that, so your field is missing from their menu. Use the rows element for those.

With the rows element, an entry with no rows shows nothing, heading included. If a ready-made section leaves its heading behind, [show the section only when the field has a value](help:content.layouts#conditions).

## Show a Gallery field on the entry's page {#gallery}

First add the photos. In the entry, find the **Gallery** field and choose **Choose images…**. You can put them in order and give each one alt text and a caption.

Then place them in the shared layout:

1. Open the [entry layout](help:content.layouts#edit-layout) and insert a **Gallery** or **Carousel** section.
2. With the section selected, find the title that names the entry in the **Inspector**, such as **From each project**.
3. Set **Images** in a **Gallery**, or **Slides** in a **Carousel**, to your gallery field.

Every entry's page now shows its own photos with their captions. A **Carousel** has a **Layout** for how many photos show at a time. Both sections have a **Tone** for their background.

For entries without photos, set the section to [show only when the field has a value](help:content.layouts#conditions). A gallery cannot be shown on cards in a list. Cards use the featured image or an **Image** field.

## Show part of the layout only on some entries {#conditions}

Select the part and open the section that says which entries show it, such as **Which posts show it**. Under **Show when**, choose a field and then a test:

- **has a value** or **has no value**: for example, show a **Website** button only when there is a link.
- **is** or **is not**: compares with a value you type or pick.
- **is on** or **is off**: for a yes or no field.

The panel counts the entries that show the part. **Show a post without it** and **Show a post with it** open an example.

Comparisons match the whole value, including capital letters. Write dates as year, month and day, such as 2026-12-31. If the entry's date has a time, include it, such as 2026-12-31T18:30. Pictures, links, formatted text, lists, galleries, recordings and entries of another collection can only be tested for having a value. **Author** is every name the entry credits, in order. **Author's name** and the author's role and bio are those of the first author only. Categories and tags are compared as one line, with every name in order and a comma and a space between them.

To remove the gap a missing field leaves, use **has a value** on the part that shows it. For a box around several parts, select the box and turn on **Hide when empty**. It then goes, with its spacing and background, when everything inside it is hidden. Words you typed in the box without a condition keep it, and so does a list of entries inside it. If the box has a condition of its own, the switch is called **Also hide when empty**.

These conditions decide what is on the page. For parts that change as a visitor clicks, see [conditions in components](help:components.conditions).

## Add previous and next links between posts {#next-previous}

The starting article layout has links to the entries before and after, below the text. If you removed them, or your collection has another layout:

1. In the entry layout, insert a button or link.
2. In its section in the **Inspector**, set **Link** to the previous or next entry, and set its label to the matching link text or title.
3. Set it to show only when there is a previous or next entry.

The order is the collection's own: newest first, or the order you set with [Move to first](help:content.manage-entries#order). Previous is the entry listed directly before, so on a blog it is the newer post. Drafts and scheduled entries are skipped. The words visitors read, such as "Next", can be changed with the site's other [visitor text](help:site.visitor-text).

## Show the reading time {#reading-time}

The starting article layout shows the reading time beside the date and author. To add it elsewhere, insert a text element in the entry layout and choose the reading time in its **Text** menu, such as **Each post's reading time**. Visitors see "4 min read" or the wording of your language.

Studio works it out from the length of the entry's text and rounds up to whole minutes. You cannot type a time for one entry. An entry with no text shows nothing.

Reading time needs entries with text of their own. For a collection of fields, turn on **Entries have text of their own** in **Collection settings**.

## Add a breadcrumb to entry pages {#breadcrumb}

A breadcrumb is the line of links that leads back to the home page, such as Home / Blog.

With the Foundation theme, open the entry layout, insert **Page introduction** at the top and turn on **Show breadcrumb**. Set its heading to the entry's title. Clear or replace the sample **Eyebrow** and **Description**, which would otherwise show on every entry. If the layout already shows the title, remove one of them so the page has a single main heading.

The links come from where the entry sits: the home page, then any page whose address the entry's address is inside, and the collection's index if it has one. You do not type them. The section can also be used in a custom index design.

Search engines are told the same trail without a visible breadcrumb. See [structured data](help:seo.structured-data).

## Add an author box under a post {#author-box}

In the entry layout, open **Insert** and choose **Authors rows**. It repeats once for each author the post credits. Each item shows the author's name, role, bio, portrait and website, and leaves out what an author does not have.

Fill in those details under [Authors](help:content.authors#add-author). A name written out on one post has only the name.

For a single line of names, insert a text element and choose the entry's author. It shows the names alone, such as "Ana Ruiz, Sam Lee". To link each name to its author page, insert a **Bulleted list** instead, which can hold links, and choose the authors with links. The names replace the sample list. For a word such as "By", put another text element before the names.

## Return an entry layout to its original design {#reset-layout}

There is no button that restores the starting layout. Use Undo soon after a change. A saved version cannot bring back the layout alone. [Restoring one](help:history.versions) returns the whole site to that point, so later changes elsewhere go too. Studio saves your current work first.

If an entry must look different from the rest, use a condition for the parts that differ, or build an ordinary page for it. One collection has one entry layout. For two clearly different designs, make two collections.
