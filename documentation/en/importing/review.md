---
id: importing.review
title: Review an import before and after it runs
summary: Read the import review, decide what happens to content you already have, download missing pictures, and undo an import.
aliases:
  - import dialog
  - undo import
  - missing pictures after import
  - import again
  - duplicate posts
---

A WordPress, Markdown, website or web page import opens on a review. Nothing changes until you choose the button that names what it will import, such as **Import 12 posts and 5 pages**. A spreadsheet has [its own review](help:importing.spreadsheets#review).

## Read the import summary {#summary}

The rows at the top count what will happen:

- **Posts** and **Pages**: what will be added. They read **New posts** and **New pages** when some are already in the project.
- **Into**: the collection the posts go into.
- **Already here**: what the project has from an earlier import.
- **To check**: items that need a look, such as those kept as drafts.
- **Pictures** and **Linked files**: what will be added to Assets, and how many are missing.
- **Old addresses**: how many keep working through redirects, and how many cannot.
- **Old redirects**: how many of the old site's own redirect rules are ticked to keep.
- **Reader comments**: how many stay behind.
- **Not imported**: what is left out. The full list is further down.

**Import details** holds the rest, such as author profiles, new categories and tags, and search settings.

Some choices need the file to be read again. When the button says **Update review**, choose it to see the new counts before you import.

## Import the same file again without duplicates {#again}

Studio recognizes what it imported before. In the review, choose what happens to it:

- **Skip them**: they stay as they are, with your changes. This is the default.
- **Update them from …**, which names the export, database, backup or folder: their text and settings come in again, over any changes you made here.

When you update, the review lists the posts and pages that differ. **Compare** shows both versions side by side. Tick **Keep the version in this project** for any you want left alone, or **Keep every page as it is** to update only the posts. Sections you added to a page here stay.

Updating can also turn a published post into a draft, or publish a draft, when the old site says so. The review warns you first.

## Choose what happens to the Home page and sample content {#home}

- **The old front page**: make it **A page of its own**, **Add to Home (/)** below what is there, or **Replace Home (/)**. The last two also replace Home's title and search settings. **Replace Home (/)** is not offered when Home is empty, has a locked section, or has a section that a link leads to. An empty Home starts on **Add to Home (/)**.
- **The old front page showed the latest posts**: choose **Show them on Home (/)** or **Leave Home as it is**.
- **The old posts page**: an export file does not say which page listed the posts. If one did, choose it, and the collection's own list takes its place.
- **A page that shares an address with a starter page**: **Keep both pages**, or replace the starter's.
- **The starter's sample content**: **Remove it** or **Keep it**. This is offered only in a new project made from a WordPress site.
- **Site menus**: when the import makes the blog, a ticked box adds a link to it in the header menu, the footer links or both. Untick it to leave them alone. It is not offered where a menu has no room, or where you chose one of the old site's menus.

## Choose which old site settings to use {#settings}

**The old site's settings** offers the site's name, tagline, language, icon and logo when the file has them. The icon becomes the favicon, and the logo becomes the publisher's logo. Each shows the value the project has now. Tick the ones to use.

Untick **Its posts and pages** to bring only the settings and menus you chose.

## Download pictures the import file does not hold {#pictures}

When pictures are missing from the file, the review can offer to download them from the old site. The button names how many and the review names the website they come from. Nothing is downloaded until you choose it.

- One import downloads up to 1,000 files and 1 GB, for up to 15 minutes.
- Each picture can be up to 25 MB.
- Only secure `https://` addresses on public websites are used.

Pictures that fail are listed with the reason. HEIC and TIFF pictures are converted to web-sized copies. Documents and recordings that posts link to are added too, when Assets takes that kind of file. Links to the others keep going to the old site.

## Check the import report {#report}

When something still needs you after the import, a report stays open and lists it: pictures that could not be added, files left out, posts and pages to check, comments, old addresses and menus. **Open** goes to an item. **Copy list** copies the missing pictures, the posts and pages to check, and the comments left behind. **Review redirects** opens the redirects it added.

When there is nothing to list, the review closes and a short notice says what was imported.

## Undo a finished import {#undo}

Choose **Undo import** in the report, or **Undo** in the notice. You can also undo it like any other change. The whole import goes in one step: posts, pages, pictures, menus, settings and redirects. **Undo update** does the same for an update. See [Undo and steps](help:history.undo-and-steps).

## When an import cannot be read or finished {#errors}

- **These posts can't be imported**: the review lists the problems. Fix them in the file or in the collection's settings, then import again.
- **The collection is synced from an external source**: its source writes its entries. [Detach it](help:content.sources#detach) first, or choose another collection.
- **The collection holds records**: Markdown posts need a collection of articles.
- **The collection has no entry text or no entry pages**: turn them on in [the collection's settings](help:content.fields), then import again.
- **The design is locked, and this import would change more than the content already here**: unlock design editing, then import again. Nothing was imported. Studio says so in place of the review.
- **The AI is making changes**, or **the project changed during the review**: let the change finish or stop it, then choose **Import…** again.
- **The file is damaged or incomplete**: download or copy it again.
- **A new project whose WordPress file cannot be read**: the message offers **Delete project**, so you can start again with another file.
