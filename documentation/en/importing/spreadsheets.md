---
id: importing.spreadsheets
title: Import and export collection entries as a spreadsheet
summary: Fill a collection from a CSV or JSON file, match its columns to fields, update entries in bulk, and export them again.
aliases:
  - CSV import
  - Excel
  - Google Sheets export
  - bulk edit entries
  - JSON records
  - import products
  - Webflow CMS CSV
---

A collection of records, such as team members or products, can be filled from a spreadsheet. Each row becomes an entry. This is a one-time copy. To follow a sheet as it changes, [connect it as a source](help:content.source-reference#sheet) instead.

## Import rows from a CSV or JSON file {#import}

Use this to add products, staff or events from an Excel file or another spreadsheet, saved as CSV.

1. In Content, open the collection's options and choose **Import…**.
2. Choose the file, or drop it on the dialog.
3. Check where each column goes, then choose the import button.

The first row of a CSV file must name the columns. A JSON file must be a list of objects, or an object that holds one such list.

Save an Excel workbook as **CSV UTF-8** first. Files separated by commas, semicolons or tabs are read.

A file can be up to 4 MB, with up to 1,000 rows and 128 columns. Split a larger one. A collection of articles does not take a spreadsheet: it takes WordPress and Markdown imports. A collection of records can take a WordPress export, dump or backup as well, when its entries have [text and pages of their own](help:importing.wordpress#existing-project).

## Match spreadsheet columns to fields {#columns}

**Where each column goes** lists every column with its first value. Columns are matched by name where the names agree. Change any with its menu, or choose **Leave out**. Each field takes one column, so choosing it again moves it.

A column can fill the title, slug, excerpt, status, publication date, revision date or author, any of the collection's groupings, or a custom field. The slug is the entry's part of its web address. A column matched to **Archived** makes a draft of each entry it says yes for.

An entry's main text, its featured image, galleries, lists of rows and recordings cannot be filled from a file. The review names them, for you to fill in the editor.

## How to write each value in the file {#values}

- **Title**: required for a new entry. One over 200 characters is shortened, and the review says so.
- **Slug**: up to 60 lowercase letters, numbers and hyphens. A blank one is made from the title.
- **Excerpt**: up to 320 characters.
- **Status**: `published` or `draft`. `publish`, `live` and `public` also publish, and `unpublished` makes a draft. Any other word makes a draft, and the review names it, but `yes` and `no` are errors.
- **A status column named for its answer**: `Draft`, `Is draft`, `Published`, `Is published`, `Live` or `Public` also takes `yes` and `no`. Any other word in it is an error.
- **Dates**: `2026-11-18`. A field that includes a time also takes `2026-11-18T19:30`.
- **Author**: separate several with semicolons. Write a name, or `@` and the slug of an author in the site's directory.
- **Categories, tags and other groupings**: names separated by commas. New names are added to the grouping.
- **Yes or no**: `yes`, `no`, `true` or `false`.
- **Number**: `1200`, `12.5` or `$1,200`.
- **Choice**: one of the field's choices.
- **Link to another entry**: its slug or ID, separated by semicolons where the field takes several.
- **Formatted text**: Markdown or HTML. A picture in it is kept as a link. The addresses of all the links in one cell can add up to 100,000 characters.
- **Picture**: its full public web address, starting with `https://`. It is downloaded into Assets.

One import downloads up to 500 pictures, 1 GB in all, for up to 15 minutes. If a picture fails, nothing is imported and the review names the row. While you use **View as**, pictures cannot be downloaded: go back to Author view, or leave the picture columns out.

While the design is locked, a file cannot add new categories, tags or other terms. Use the ones the collection has.

## Update existing entries from a spreadsheet {#update}

A row whose slug matches an entry is that entry. A matching title alone is never enough. Choose what happens to the entries already there:

- **Skip them**: they stay as they are. This is the default.
- **Update them from the file**: the values in the matched columns replace theirs, including changes made in Studio.

When updating, a blank cell resets its field to the default. A blank status or publication date is left as it is, and a title cannot be blank. In a JSON file, `null` resets a field to its default, `""` empties a text field, and a value a record leaves out stays as it is. The review lists which entries would change and which would be published or go back to drafts.

## Choose whether imported entries are drafts or published {#review}

New entries with no status in the file are imported as drafts. Choose **Import as published** to put them on the website the next time you publish it.

An entry that leaves a field marked **Required** empty comes in as a draft, whatever its status, and the rest are imported as usual. The review names each one and the field it lacks. An entry that is already published keeps the value it has instead.

Everything lands in one step, which you can undo. If any value does not fit, nothing is imported. The review names each problem by row and column, and **Leave this column out** skips a column you can do without. Otherwise fix the file and import it again.

## Import Webflow CMS items from a CSV file {#webflow-cms}

Studio recognizes a Webflow CMS export and matches its name, slug, draft, archived and publication date columns. An archived item becomes a draft. Match the other columns to the collection's fields.

Studio remembers which Webflow item each entry came from. If you import a later export in which an item has a new slug, **Match by Webflow item ID** keeps it as the same entry, and updating moves it to the new slug. **Match by slug alone** adds it as a new entry and leaves the old one in place.

## Export a collection to a spreadsheet {#export}

In Content, open the options of a collection of records and choose **Export as a spreadsheet (.csv)…**. Save the file outside the project folder.

The file has a row for every entry, drafts included. To change many entries at once, edit it in a spreadsheet and import it again with **Update them from the file**. Keep the `slug` column, because it says which entry each row is.

A spreadsheet cannot hold everything. Pictures, galleries, recordings, lists of rows, body text, search settings, language links, scheduled release times and settings of a link, such as opening in a new tab, are not in the file. Studio tells you what it left out. All of it stays in the project.

A collection synced from an outside source can be exported, but not imported into.
