---
id: design.text
title: Format text on the page
summary: Use the text toolbar for bold, links, subheadings, quotes and lists, paste from other apps, and know the limits.
aliases:
  - rich text
  - bold and italic
  - text formatting toolbar
  - bullet points
  - line break
---

Double-click words on the canvas to type in them. [Edit page content](help:editing.first-edits#edit-text) has the basics of starting, keeping and canceling an edit. This article covers formatting.

## Plain text and rich text {#kinds}

Some text takes formatting and some does not.

- **Plain text**, such as a heading, a button or a card title, is words alone. Its look comes from [typography styles](help:design.typography).
- **Rich text**, such as the body of a text section or a list element, can hold bold, links, subheadings, quotes and lists.

A toolbar named **Text formatting** shows above rich text as you edit it. If it does not appear, the text is plain. To write formatted text, insert a **Text section**, or a **Bulleted list** or **Numbered list**, and type there.

## Make words bold, italic or a quote {#format}

Select the words, then use the toolbar or a key.

- **Bold**: Cmd+B (Ctrl+B on Windows and Linux).
- **Italic**: Cmd+I (Ctrl+I).
- **Heading 3** and **Heading 4**: turn the paragraph into a subheading. Choose the button again to turn it back.
- **Quote**: sets the paragraph apart as a quotation.

On the page, **Heading 3**, **Heading 4** and **Quote** are unavailable while the caret is in a list. Take the words out of the list first. In the **Inspector** they work there too, and take the item out of the list. They do not show when the element is a single paragraph.

There is no underline, since visitors read underlined words as links. Colors and text sizes belong to the element's **Style**, so they apply to the whole element and not to a few words.

In a live session, a copy editor has no toolbar on the page, but the keys for bold and italic work. In the **Inspector** they have **Bold**, **Italic** and, except in a checklist, the list buttons. They cannot add links, subheadings or quotes, and what they paste loses its formatting.

Tab moves from the text to the toolbar. Left and Right move along it, and Escape goes back to the text.

## Add a link to words in a paragraph {#link}

1. Select the words and choose **Link**, or press Cmd+K (Ctrl+K).
2. Choose a page from the list, or type a web address, an email address or a phone number. A page can be typed as its address, such as `/about/`.
3. Choose **Apply**. **Cancel** leaves the words as they were.

To change a link, put the caret in it and choose **Edit link**. **Remove link** is there too. A link address can have up to 2,000 characters. A payment link cannot go on words in text. Use a button for it.

Links in a rich text field in the **Inspector** have more choices:

- Pages, collection indexes and entries are suggested as you type.
- **Open in a new tab** is offered for pages, collection indexes, entries, the RSS feed, a storefront and web addresses.
- A web address also has [**Search engines**](help:editing.links#search-engines) and [**Count clicks in analytics**](help:site.analytics-and-integrations#clicks).
- A link to a document has **Count clicks in analytics**, **Open in the browser instead of downloading** and, once that is on, **Open in a new tab**.

Choose **Apply** when you are done. Until then the text keeps its old link.

To link a whole heading, a button or a menu item, use its **Link** setting. See [links](help:editing.links).

## Make a bulleted or numbered list in text {#lists}

Put the caret in a paragraph and choose **Bulleted list** or **Numbered list**. A subheading or quote cannot go inside a list. Press Enter for the next item. Choose the button again to turn the list back into paragraphs.

With the caret in an item, the toolbar also has **Add item**, **Remove item**, **Move item up** and **Move item down**.

A list inside another list is for the text of a collection entry only, along with tables, code blocks, dividers, pictures and Heading 2. See [writing entries](help:content.writing).

## Start a new line {#lines}

- In rich text, Enter starts a new paragraph and Shift+Enter breaks the line within it.
- In plain text that takes several lines, Shift+Enter starts a new line and Enter saves.
- In plain text of one line, Enter saves. There is no way to break the line. To make a heading wrap sooner, give it a **Max width** under **Style**.

## Paste text from Word, Google Docs or a web page {#paste}

Paste into rich text keeps paragraphs, headings, quotes, lists, bold, italic and links. Fonts, colors, pictures and other styling are left out, so the text takes your site's look. Text written in Markdown is turned into formatting too. Headings become **Heading 3** or **Heading 4**, a list inside a list joins the outer one, and each table row becomes a paragraph.

To paste the words alone, use **Paste and Match Style** in the **Edit** menu. Plain text always takes the words alone. A one-line field joins the lines with spaces, and one that takes several lines keeps them.

A pasted link to anything other than a page, web address, email or phone number is left out and its words stay. The Inspector tells you when this happens.

## Type formatting in the Inspector {#markup}

A rich text field in the **Inspector** has the same buttons, plus **Show markup**, which shows the text with its marks so you can type them:

- `**bold**` and `*italic*`
- `[words](/page/)` for a link
- `### ` or `#### ` at the start of a line for a subheading
- `> ` for a quote
- `- ` for a bullet and `1. ` for a number

Write one paragraph on each line. End a line with a backslash to break it inside the paragraph.

## How long text can be {#limits}

- Plain text in a component has a limit set by its design. Without one, it is 2,000 characters.
- Rich text holds up to 20,000 characters, and up to 500 paragraphs, headings and lists.

Text over the limit is refused whole and never cut short. Studio says how long it is and what the limit is. Shorten it, or split it over two sections. If a paste has too much formatting to keep, paste it in smaller parts or use **Paste and Match Style**.

For a long article, use [a collection entry](help:content.writing), which holds more.

## Text that will not open for typing {#blocked}

- **It comes from an entry**: a message says so, with a button that opens the entry when it can be edited.
- **It is in a collection's layout**: the words come from each entry, so edit them there. Choose what the element shows in the **Inspector**.
- **It is part of a component's design**: in a component of your own, use **Edit everywhere…** or **Make unique…** in the **Inspector**. For a theme's section, see [ways to change it](help:components.theme-sections#which-way).
- **It is inside another component**: edit it from the **Inspector** after selecting it.
- **It is locked**: unlock it first.
- **The preview is catching up**: wait a moment and double-click again.
