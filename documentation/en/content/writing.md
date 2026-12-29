---
id: content.writing
title: Write in the post editor
summary: Format text, add pictures, links and tables, use Markdown shortcuts and write on the page itself.
aliases:
  - text editor for articles
  - rich text toolbar
  - markdown
  - autosave
  - word count
  - table of contents
  - distraction free
---

Open **Content**, choose a collection and open an entry to write it. Articles have a title and one large writing area. An entry made of fields shows its form, with a text area too if **Entries have text of their own** is on in the collection's settings.

## Find the details of an entry {#details}

An entry's date, authors, categories, excerpt and featured image are its details. They are in the **Inspector**, the panel on the right. For an article, they are under a heading such as **Post details**, which starts closed. Choose the heading to open it. An entry made of fields has them under **Cards and lists**, **Publishing** and the names of its groupings.

If the panel is hidden, choose **Inspector** at the right edge of the window, or press Shift+Cmd+\ (Ctrl+Shift+\ on Windows and Linux). From anywhere in a long article, open **More** actions above the text, such as **More post actions**, and choose **Go to post details**. It shows the panel and opens the details for you.

## Format headings, lists and quotes in an article {#format}

Select words, or place the caret in a paragraph, and use the toolbar above the text. In a narrow window, some tools are under **More formatting**.

- **Text style**: changes the paragraph to **Paragraph**, **Heading 2**, **Heading 3**, **Heading 4**, **Quote** or **Code block**. The entry's title is the page's main heading, so the text starts at Heading 2.
- **Bold** and **Italic**: emphasize the chosen words.
- **Code**: shows words in a fixed-width type, for a file name or a command.
- **Bulleted list**, **Numbered list** and **Check list**: turn paragraphs into list items.
- **Indent list item** and **Outdent list item**: move an item into or out of the list above it.
- **Link** and **Remove link**: add or take away a link. On a link, the first becomes **Edit link**.
- **Picture**: adds an image from your library. On a picture, it becomes **Edit picture**.
- **Table**: adds a table, or changes the one you are in.
- **Horizontal rule**: draws a line between two parts of the text.

A tool that cannot be used where the caret is says **Unavailable here**. The fonts, sizes and colors come from the site's design and the [entry layout](help:content.layouts), so every article matches.

## Type Markdown as you write {#markdown-shortcuts}

Markdown is a way to format text with ordinary punctuation. Type the marks and Studio turns them into formatting.

At the start of an empty paragraph, type one of these and then a space:

- `##`, `###` or `####` for a Heading 2, 3 or 4
- `>` for a quote
- `-`, `*` or `+` for a bulleted list
- `1.` for a numbered list
- `[ ]` for a check list

Type three backticks and press Enter for a code block. You can add the language's name after the backticks. Type `---` and press Enter for a horizontal rule.

Inside a line, `**words**` becomes bold, `*words*` or `_words_` becomes italic, words between backticks become code, and `[words](https://example.com)` becomes a link. The formatting appears when you type the last mark. To keep the marks as you typed them, undo once.

A single `#` does nothing, because the title is already the top heading. To bring in whole Markdown files, see [importing Markdown](help:importing.markdown).

## Keyboard shortcuts for writing an article {#keys}

- Bold: Cmd+B (Ctrl+B on Windows and Linux)
- Italic: Cmd+I (Ctrl+I on Windows and Linux)
- Code: Shift+Cmd+C (Ctrl+Shift+C on Windows and Linux)
- Link: Cmd+K (Ctrl+K on Windows and Linux)
- Paste without formatting: Shift+Cmd+V (Ctrl+Shift+V on Windows and Linux)
- Undo: Cmd+Z (Ctrl+Z on Windows and Linux)
- Redo: Shift+Cmd+Z or Cmd+Y (Ctrl+Shift+Z or Ctrl+Y on Windows and Linux)
- Indent a list item: Tab
- Outdent a list item: Shift+Tab
- Move to the formatting toolbar: Option+F10 (Alt+F10 on Windows and Linux)

In a table, Tab moves to the next cell and Shift+Tab to the one before. Tab in the last cell adds a row. Enter at the end of a heading starts an ordinary paragraph. Enter on an empty last line of a quote or a code block ends it.

## Put pictures inside an article {#pictures}

1. Place the caret where the picture belongs and choose **Picture** on the toolbar.
2. Select an image from your library, or import a new one. A search box appears once the library has more than 6 images.
3. Fill in **Alt text** with what the picture shows, for people who cannot see it. If it adds no information, turn on **Decorative image** instead. One of the two is required.
4. Add a **Caption** if you want words under the picture, up to 300 characters.
5. Choose **Add picture**.

You can also drag an image file from your computer into the text. To add more than one, see [add several pictures at once](help:content.writing#several-pictures).

To change a picture, click it and edit it in **Edit picture**. The same window has **Remove picture**. A very tall picture is shown whole across the text, so it takes up more of the page.

The picture at the top of an article and on cards is separate: see [the featured image](help:editing.collections#picture).

## Drop several pictures into an article at once {#several-pictures}

Drag the image files from your computer to the place in the text where they belong. A line shows where they will go. Studio imports them to **Assets**, and **Add pictures** then lists them in the order they will appear.

For each picture:

- **Alt text**: describe what it shows. A description saved with the picture in **Assets** is filled in for you.
- **Decorative image**: turn this on instead if the picture adds no information. Screen readers skip it.
- **Caption**: optional words under the picture, up to 300 characters.
- **Leave out**: takes it off the list. It stays in **Assets**.

Choose the button that counts them, such as **Add 3 pictures**. If one has neither alt text nor **Decorative image**, Studio takes you to it first. All of them go in together, and one Undo takes them out.

**Cancel** adds nothing to the text, and the pictures stay in **Assets**. If a picture was removed from **Assets** or its file is missing, choose **Leave out** on it to add the rest.

You cannot change the order in this window or drag pictures around in the text afterward. To move a picture, remove it and add it again in the right place. To swap two pictures, open each one in **Edit picture** and choose the other image. Then check the alt text, which changes with the image, and swap the captions, which do not.

## Link words in an article {#links}

Select the words and choose **Link**. Under **Link to**, pick a kind of destination:

- **Page**: a page of this site. The link opens the top of the page. A link that already goes to a section keeps it, and **Go to the top instead** removes that part.
- **Entry**: another entry that has its own page.
- **Collection index**: a collection's listing page.
- **Web address**: another website, an email address starting with `mailto:` or a phone number starting with `tel:`.

Turn on **Open in a new tab** if readers should keep your page open. It is not offered for email and phone links, or for a file that downloads. With no words selected, type the words to show in the same window.

If a page went away when the site was redesigned, visitors see the words of a link to it as plain text. Click the link and choose **Link**: Studio names the old page, so you can choose the one that replaces it.

For links to web addresses and files, see [more link settings](help:content.writing#link-options).

Links to your own pages and entries follow them when their address changes. A link from a published article to a draft or a scheduled entry **stops the site from publishing** until you change the link, take the draft out of drafts, or the scheduled time has passed. Click a link in the text and choose **Link** again to edit it, or **Remove link** to keep only the words.

## Mark affiliate links or count clicks in an article {#link-options}

With **Web address** chosen in the link window, more settings appear for addresses other than email and phone.

Under **Tell search engines this link is**, tick what applies:

- **Not vouched for (nofollow)**: you do not endorse the other site.
- **Paid or affiliate (sponsored)**: you earn money from the link, or were paid to place it.
- **Added by visitors (UGC)**: the link comes from something a visitor wrote.

Leave them all off for an ordinary link. Visitors see no difference.

For another website or a file, turn on **Count clicks in analytics** to record each click under a name you can set. It works on the published site once a service that records events is connected. See [analytics](help:site.analytics-and-integrations).

This window cannot pick a file from your library. For a PDF or another download, add a **Link** field to the collection, choose **Document** in it and [show the field](help:content.layouts#show-field) on the entry's page. Imported articles can already have links to files in their text. Edit such a link and turn on **Open in the browser instead of downloading** to show the file first.

## Add a table to an article {#tables}

Choose **Table** to add a table with three rows and three columns. Type in a cell and press Tab to move on. Tab in the last cell adds a row.

With the caret in a table, the same button opens its options. You can insert a row above or below, insert a column on the left or right, and delete the row, the column or the whole table. The first row is the heading row, so no row can go above it. The last row or column left can only go with the whole table. A table can have up to 30 columns and 5,000 cells.

Rows copied from a spreadsheet or another page can be pasted into the text. Pasted into an existing table, they fill the cells from where the caret is. The table does not grow to fit: if the copied cells need more room, a message says so and nothing is pasted. Add the rows or columns first. If the copy is plain text with tabs, select the same number of cells before you paste. For a table on an ordinary page, use a table section instead. See [Foundation sections](help:components.foundation).

## Paste text from Word, Google Docs or a website {#paste}

Paste into the text with Cmd+V (Ctrl+V on Windows and Linux). Headings, lists, links, tables, bold and italic are kept. Fonts, colors and sizes are not, so the text takes the look of your site.

Markdown copied as plain text, such as from a text editor, becomes formatting too: `## Prices` turns into a heading. Marks copied from Word, Google Docs or a web page stay as they are.

Pictures and embedded players are not pasted. If the copied text had captions for them, a message says the captions were left out too. Add those pictures from your library with **Picture**.

To paste plain words only, or to keep Markdown marks as they are, use Shift+Cmd+V (Ctrl+Shift+V on Windows and Linux). One article holds up to 150,000 characters.

## Write the excerpt shown on cards and in search results {#excerpt}

The excerpt is a sentence or two that sums up the entry. Lists of posts show it, search engines may use it, and the RSS feed sends it to subscribers.

Open the entry and expand [its details](help:content.writing#details) in the **Inspector** on the right, such as **Post details**. Find **Excerpt** there. For an entry made of fields, it is under **Cards and lists**. It holds up to 320 characters. Without one, the feed uses the entry's search description or the start of its text.

Whether the excerpt appears on the entry's own page depends on the [entry layout](help:content.layouts).

## Write directly on the page with Live writing {#live}

**Live writing** shows the entry in its real layout while you type. Choose it beside **Write** above the text. Both buttons appear for collections whose entries have their own pages and whose layout shows the title, excerpt, text or featured image.

Click the title, excerpt or text on the page to change it. Click away to keep the change, or press Enter. In the main text, use Cmd+Enter (Ctrl+Enter on Windows and Linux). Press Esc to cancel.

Click the featured image or a field of your own, and Studio takes you to where it is set. The featured image is in the details on the right, and so are the fields of an article. For an entry made of fields, **Write** opens at that field.

Some text must be edited in **Write**: text with pictures, code blocks or deeply nested lists, very long text, and an excerpt of several lines. You can still change the other parts on the page. A note at the top says so. If a part is missing from the page because it is empty, the note says where to add it.

## Hide the panels while you write {#focus}

Choose **Focus** above an article to hide the side panels and leave only the text. Entries made of fields do not have this button. Press Esc in the text, or choose **Focus** again, to bring them back. Your text and its formatting tools stay the same.

The number of words and the minutes it takes to read are shown under the text. Chinese and Japanese text is counted in characters.

## Autosave and text that could not be saved {#autosave}

Your text is saved when you pause, and at least every few seconds while you keep typing. To save a draft at once, open **More** actions above the text, such as **More post actions**, and choose **Save draft**. In someone else's live session, **Save draft** is a button above the text. An entry that is out of drafts has no such item, and saves by itself in the same way. Saving puts nothing online: see [publishing entries](help:content.publish-entries). In a project open read-only, you can read an entry but not change it.

If something stops a save, a note above the text explains it and your words stay on screen:

- **Try again**: the save failed. Choose it once the cause is fixed.
- **Review the saved text**: the text was changed somewhere else, such as by the assistant or a collaborator. Compare it, then choose **Use the saved text** or **Replace with my text**. To keep yours without comparing, choose **Replace saved text**.
- **Copy text**: the entry was deleted meanwhile or, in someone else's live session, the host took it out of drafts. Copy your words, or choose **Discard my text**.
- **Show the field**: one detail was not accepted. Correct it there.

While the assistant is changing the project, your typing waits and is saved afterward. To return to earlier text, use Undo or [an earlier version](help:history.versions).

## Show a table of contents in a long post {#contents-list}

Studio does not build a list of headings for an article, and the link window cannot link to a heading in the same article. For a long guide, you have these choices:

- Split it into several entries and link them to each other with **Link** and **Entry**.
- Build it as an ordinary page from sections. Buttons and menu items can [jump to a section](help:editing.links#section) of a page.
- With code, add a component that lists the headings. See [code components](help:code.components).

Clear Heading 2 and Heading 3 lines help readers scan the article, and screen readers use them to move through it.

## Copy an article as Markdown {#copy-markdown}

To use an article elsewhere, open **Content**, open the options of the article in the list and choose **Copy as Markdown**. The article is saved first. The text on your clipboard starts with its title, address, dates, status, byline, excerpt, categories and tags, and then has the article itself.

Links inside your site are written as paths, such as `/blog/hello/`. Picture files are not included. A picture is written as its caption or description. The option is for articles, not for entries made of fields. For those, [export a spreadsheet](help:content.manage-entries#export).
