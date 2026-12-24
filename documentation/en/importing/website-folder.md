---
id: importing.website-folder
title: Import an HTML website folder, ZIP file or web page
summary: Turn a plain HTML site into Studio pages, or copy one published page by its address, and see what is left out.
aliases:
  - static HTML site
  - index.html
  - import a web page by URL
  - copy my existing website
  - site export ZIP
---

Studio can read a website made of plain HTML files, from a folder or a ZIP file. It can also read one published page from the web. The words, links and pictures come across, and the pages take your project's design.

## Start a project from an old website's folder {#new-project}

1. On Welcome, choose **Website folder…** under **Import**, or choose **New Project from Website Folder…** in the File menu.
2. Pick the folder that has the site's `index.html` directly inside it. The folder is not changed.
3. Choose a design and create the project. It opens on the import review.

A ZIP file cannot start a project this way. Extract it and choose the folder, or import the ZIP into a project you already have.

## Add an HTML site to an open project {#existing-project}

1. Choose **Import…** from the File menu.
2. Drop the site's folder or ZIP file on the dialog, or choose it.
3. Check [the review](help:importing.review), then confirm.

Studio reads a folder as a website when it has an `index.html` at its top and no Markdown posts or site generator files beside it. A site generator, such as Jekyll, Hugo or Astro, builds a site from source files. What happens to its source folder depends on where you choose it:

- **In an open project's Import dialog**: it is read as [a folder of Markdown posts](help:importing.markdown). For its finished pages, build the site and choose the folder it builds.
- **As the start of a new project**: it is refused. Choose the built folder.

A ZIP file of a website that Studio exported is refused, because it cannot be edited. Open the project it came from instead.

## What an HTML page becomes {#pages}

Each `.html` or `.htm` file becomes a page. `about.html` becomes `/about/`, and its old address sends visitors to the new one. The title comes from the page's first heading or its title tag. The text comes from the main part of the page, without the navigation.

These are left out:

- scripts and forms
- pages that only redirect somewhere else
- Webflow's `detail_` template pages: import the CMS items from CSV files instead
- `404.html`: its wording is shown in the review, for you to copy into [the not-found page](help:site.error-page)

## Keep the old site's colors, fonts and stylesheets {#styles}

Imported pages use your project's theme, not the old design. If the old stylesheets declare colors and fonts by name, the review shows them under **Colors and fonts**. Tick **Apply these colors and fonts to the site's styles** to use them. Undoing the import puts the old values back.

The stylesheets are kept in Assets in one file, **Website stylesheets.zip**, with the fonts and pictures they use beside it. They are there for reference and do not change your pages.

## Copy a published page by its address {#address}

1. Choose **Import…** from the File menu.
2. Type the page's address under **Or a published page's address**, such as `example.com/about`.
3. Choose **Read page**, check the review and confirm.

The page's text and links arrive as a new draft page. The layout, scripts and forms do not. To bring its pictures, choose **Download** in the review before you confirm. Studio takes up to 60 from one page, and those you do not download are left out. Read the same address again later and Studio recognizes the page it made.

The page must be public. If it cannot be read, Studio says why:

- The website could not be found, or answered with an error.
- The address leads to something other than a web page.
- The page's HTML is larger than 4 MB, or took too long to arrive.
- The page has no text of its own because a script draws it in the browser.

## Website folder and ZIP limits {#limits}

- **Pages**: up to 200 new pages in one import, each up to 2 MB and 64 MB in all.
- **Folder**: up to 20,000 files and folders, with subfolders up to 8 deep.
- **ZIP file**: up to 20,000 files and 1 GB once unpacked. A larger one is refused, so extract it and import the folder. Any single file over 25 MB is left out.
- **Stylesheets**: up to 200, each up to 1 MB.
- **What stylesheets use**: up to 200 fonts and 200 pictures, each up to 25 MB. The review names those left out.
