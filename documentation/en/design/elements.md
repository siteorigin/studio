---
id: design.elements
title: Reference of basic elements and their settings
summary: Every basic element in Insert and what each one can do, plus where tables, lists, form fields and code blocks are.
aliases:
  - basic elements
  - accordion
  - slider
  - separator
  - table
  - HTML tag
---

Basic elements are the small pieces you build with. Find them in **Insert** under **Elements**. Select one to see its settings in the **Inspector**. All of them also have **Style** and **Advanced** settings, except where noted.

## Heading and Paragraph {#text}

Both hold plain words. Their settings under **Content**:

- **Tag**: what the text is. For a heading, **Heading 1** to **Heading 6**. Use one Heading 1 on a page, and do not skip levels. The tag sets the page's outline and leaves the size alone. Change the size under [typography](help:design.typography).
- **Text**: the words. You can also double-click them on the page.
- **Link**: makes the whole text a link.

Other tags are **Paragraph**, **Block of text** and **Quotation**; **Inline text**, **Important text**, **Small print** and **Citation**; and **Term**, **Description** and **Figure caption**, which only go inside a matching container.

A new heading is a Heading 2.

## Bulleted list and Numbered list {#lists}

Each starts with three sample items. Double-click to edit, and press Enter for another item. It is [rich text](help:design.text), so it can hold paragraphs, links and subheadings too.

For a list of cards, prices or questions, use a section from **Insert** and [edit its rows](help:design.inspector#lists). For labels with values, such as opening hours, use the **Key facts** block. For steps, use **Process steps**.

## Button {#button}

- **Label**: the words on it.
- **Link**: [where it goes](help:editing.links). A button with no link is left out of the published site, and the Inspector warns you.
- **Appearance**: **Primary button**, **Secondary button**, **Text with arrow** or **Underlined link**.

Under **When clicked**, **Does** has three choices:

- **Goes to its link**: the usual choice.
- **Copies text**: puts the text you enter, up to 2,000 characters, on the visitor's clipboard and tells them.
- **Calls an API endpoint**: sends a GET request to an endpoint of your site. It is offered in [Developer mode](help:code.developer-mode) and needs a site with a server. See [API endpoints](help:code.endpoints).

A button that copies or calls something has no link. Both work in [Preview](help:design.preview), so you can try them there. If the button's link comes from an entry or a component's property, it can only go to its link.

## Picture element, with or without a caption {#image}

The image element shows a picture from **Assets**. A **Figure** is an image with a caption under it. Double-click the caption to change it, or delete it. For the picture's own settings, see [pictures](help:editing.pictures) and [alt text](help:media.alt-text). Video, audio, maps and embeds are [sections and blocks from your theme](help:media.video-and-audio).

## Icon {#icon}

A small symbol. Choose it under **Icon**, and set its color and size under **Style**. See [icons](help:media.icons).

## Divider {#divider}

A line between two things. **Shape** has four choices:

- **Line**: a plain line. Screen readers announce it as a separator.
- **Angle**: a fine zigzag.
- **Wave**: a fine wavy line.
- **Line with icon**: lines on both sides of an icon you choose.

The last three are decoration and are hidden from screen readers. They take the text color around them. **Insert** has each shape as its own item: **Divider**, **Angled divider**, **Wave divider** and **Divider with icon**.

## Stack, Row, Grid and Container {#containers}

These hold other elements. A **Stack** puts them one under another, a **Row** puts them side by side, and a **Grid** lines them up in columns. A **Container** is a stack that starts with space above and below its content.

- **Add element** opens **Insert** for the container. It shows while the container's **Tag** is **Container**. With another tag, select the container and choose from **Insert**.
- **Style**, under **Layout**, sets how the contents sit. See [layout](help:design.layout).
- **Tag**, under **Advanced**, sets the [HTML element](help:design.elements#tags).
- **Interaction group**, under **Advanced**, makes the elements inside show their group hover and group focus styles when any part of the box is pointed at or focused.

The column layouts, such as **2 columns** and **Bento grid**, are grids with empty columns ready to fill. See [columns](help:design.layout#columns).

## Card and Badge {#card}

A **Card** is a padded box with a border, rounded corners and your site's surface color. It starts with a heading, a line of text and a button. Add, change or delete what is in it. To make several, put one in a **Grid** and duplicate it.

A **Badge** is a small pill with a label, such as "New", to put above a heading or in a line of text.

## Content carousel {#carousel}

A row of slides that visitors swipe or scroll sideways. It starts with three empty slides. Click a slide and fill it from **Insert**.

- **Carousel**: turns the behavior on or off. It works only on a bulleted list container that is not itself a link.
- **Add slide**: adds one at the end.

**Previous** and **Next** buttons show when the slides do not all fit. Each slide takes 85% of the width on phones and 45% on larger screens. Select a slide and change **Width** to show more or fewer. Keep the layout a horizontal stack that does not wrap.

For a carousel of pictures, use the theme's **Carousel** section.

## Expandable section {#expandable}

A title that visitors click to show or hide what is under it. It works on its own, without code. Edit the title on the page, and put elements in the **Content** part. **Add expandable section after** adds another below it.

For a list of questions, the [FAQ section](help:editing.first-edits#faq) is quicker to edit.

## Table {#table}

Tables come from your theme. In Foundation, use the **Data table** section, which has a heading, or the **Table** block, which goes inside a column. Select it and open **Table** under **Content**.

- **Rows**: choose a cell or row to edit it. An open row can be moved, duplicated and removed. Turn on **Group heading** to make the row a heading for the rows below it. That needs a row with no more than one filled cell.
- **Columns**: choose a column's name at the top of the table to go to its settings. Set each **Name**, up to 80 characters, and its **Align**, which is **Start**, **Center** or **End**. **End** lines up prices. Columns can be moved, added and removed, but a table keeps at least one.
- **Use the first column as row headings**: tells screen readers that the first cell names its row.
- **Cell spacing**: **Standard**, **Compact** or **Roomy**.

In a cell, type `**bold**`, `*italic*` or `[words](/page/)` for a link. A cell is one line of up to 300 characters.

A table holds up to 60 rows and 12 columns. On a phone, a wide table scrolls sideways.

In a live session, a copy editor can change the words in cells and the column names. Only the host or a Collaborator can add, remove, move or align rows and columns.

## Fill a table from a spreadsheet {#table-import}

1. In the table's settings, choose **Import…** beside **Rows**.
2. Paste cells copied from a spreadsheet, or choose **Choose file…** for a CSV, TSV, text or Markdown file. The file can be up to 2 MB and must be saved as UTF-8 text, which a spreadsheet may call **CSV UTF-8**.
3. Check **Read as**. **Automatic** works out how the text is split. You can choose tabs, commas, semicolons, a Markdown table or one column.
4. Turn on **First row is column names** if the first row holds names. It is on already when they match your table's columns or the text is a Markdown table. Each cell of that row needs a name.
5. Choose **Add after the existing rows** or **Replace all rows**, check the preview and import. **Show whole values** shows long cells in full.

Imported cells keep their characters as they are, so `**bold**` shows its asterisks. Add bold, italic or links in the cells afterward.

What the names in the first row do depends on your choice in step 5:

- **Add after the existing rows**: every name must be a column the table already has, in any order. Columns the first row leaves out stay empty in the new rows.
- **Replace all rows**: the table takes its columns from the first row. New ones are added, the order follows the first row, and columns it does not name are removed. The dialog lists these changes first.

If a message names a line with too many cells, remove the extra cells, or add the columns to the table before you import.

## Paste several cells into a table {#table-paste}

Copy a block of cells in a spreadsheet, open the table cell that should take the first one and paste. A dialog shows how many cells it fills, whose words it replaces and which rows and columns it adds.

- **Paste** with the number of cells fills them from that cell to the right and down.
- **Paste into this cell only** puts all of the text in the one cell, on one line.

One **Undo** takes the paste back. A paste that would go over 60 rows or 12 columns is refused. So is one that puts words in the other columns of a **Group heading** row. Paste below that row, or turn off **Group heading** first.

## Form fields {#form-fields}

A form is one section, such as **Contact form**, or the **Signup form** block, and its fields are rows in its **Fields** list. There is no separate text box or checkbox to insert. A field's **Type** can be **Short text**, **Email address**, **Telephone**, **Web address**, **Number**, **Long text**, **Date**, **Time**, **Single choice**, **Multiple choice**, **Dropdown**, **Checkbox**, **File upload** or **Hidden value**.

For what each one does, see [form settings](help:site.forms-reference). To build your first form, see [contact forms](help:editing.contact-form).

## Code block {#code-block}

A block of code, shown as written, goes in the text of a collection entry, such as a blog post. Add it in the [writer](help:content.writing). There is no code block to insert on a page. To add working code to a page, see [custom code](help:code.custom-code).

## Repeating lists and slots {#lists-of-entries}

**Insert** also offers an element for each collection, named for it, such as **Posts list**. It repeats a design once for each entry. See [lists of entries](help:content.lists-and-queries). While you edit a collection's layout, list fields and **Authors rows** show here too. While you edit a component, its unused slots do. See [slots](help:components.slots).

A list or slot has no styles. Style the element inside it.

## Choose the HTML tag of a container {#tags}

The tag tells browsers, search engines and screen readers what a box is. It does not change how it looks. Open **Advanced** and choose **Tag**.

- **Containers**: **Container**, **Paragraph**, **Inline container**, **Quotation** and **Contact details**.
- **Page regions**: **Section**, **Article**, **Aside**, **Header**, **Footer**, **Navigation** and **Main area**.
- **Lists**: **Bulleted list**, **Numbered list**, **List item**, **Description list**, **Term** and **Description**.
- **Figures and expandable sections**: **Figure**, **Figure caption**, **Expandable section** and its title.

A tag that cannot go where the element is shows as unavailable, with the reason below. For example, a list item only goes directly inside a list, and a page already has its main area. If you are not sure, leave it as **Container**.
