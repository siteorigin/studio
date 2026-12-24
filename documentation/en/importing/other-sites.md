---
id: importing.other-sites
title: Move from Squarespace, Webflow, Ghost, Framer, Notion or Wix
summary: Find the way in for your old website or app, what it brings and what stays behind, and whether it copies once or keeps in step.
aliases:
  - migrate my website
  - switch from Squarespace
  - move from Wix
  - import from another platform
  - Ghost to Studio
  - Framer export
---

Studio's **Import** dialog lists the platforms it has a route for. Some routes copy your content once. Others connect a collection, so it keeps following the old site.

## See the import options for your platform {#routes}

1. In a project, choose **Import…** from the File menu or the command menu.
2. Under **Coming from another platform?**, open your platform.
3. Read how to get the file or key it needs, then use its button.

Each route has a badge. **One-time copy** brings the content in once, and later changes on the old site do not follow. **Stays in sync** connects a collection, which updates each time it syncs.

On Welcome, **More ways to import…** under **Import** shows the same list before you have a project.

A connection needs an empty collection that is not already connected. If you have none, the route says so: add one in Content, then choose **Connect external source…** in its options. When you came from a platform's route, that command can name the platform instead.

## Drop a file and let Studio recognize it {#files}

Drop one file or folder on the **Import** dialog, or use **Choose a file…** or **Choose a folder…**. Studio looks at what the file holds, whatever it is called, and shows a review. Nothing is added until you confirm it. **Cancel reading** stops a long read.

The whole-site import takes a WordPress export, dump or backup, a folder of Markdown posts, and a website's folder or ZIP file. A spreadsheet goes into [a collection of records](help:importing.spreadsheets). To send posts to another collection of articles than the blog, use the buttons under **To import posts alone into another collection:**.

## When Import refuses a file {#refused}

When a file cannot be used, Studio says what it is and what to do instead:

- A Studio project is opened, not imported.
- Pictures and PDFs are added in [Assets](help:media.import).
- An Excel workbook must first be saved as CSV UTF-8.
- A single Markdown file: choose the folder it is in.
- A ZIP file of Markdown posts: extract it, then choose the folder.
- A feed is [connected as a source](help:content.source-reference#feed).
- An empty file, a Word document or plain text: these hold nothing Import reads.
- One HTML page: choose its website's folder or ZIP file, or use the page's published address.
- A ZIP file with several WordPress exports: import them one at a time.
- A ZIP file with a password on the export inside it: extract it, then choose the export.
- A PostgreSQL or SQLite database: WordPress content comes from a MySQL dump, or from an export file.
- A compressed `.gz` file that is not a WordPress database: extract it first.
- A damaged file: download or copy it again.

When a file belongs somewhere else, a button under the message takes it there, so you do not have to choose it again. **Import it into …** opens the collection for a spreadsheet. **Open it in the site's Import** takes a website or page to the whole-site import.

Import is not available to collaborators in a live session, or in a project open read-only. While the [design is locked](help:together.content-mode), you can import a spreadsheet, add pictures by address, and update posts and pages an earlier import brought. New posts, pages and whole sites need design editing unlocked first, and so do Figma frames, pasted sections and design tokens.

## Move a Squarespace site {#squarespace}

Squarespace exports a site only when it is published, public and not on a trial.

1. In Squarespace, open the **Import & export content** panel. Choose **Export**, then **WordPress**.
2. If the site has more than one blog, choose the main one. When the export is ready, choose **Download**.
3. In Studio, choose **Import…**, then choose the file you downloaded.
4. Check the review and confirm.

The ordinary pages and one blog come across. Store, events and portfolio pages, drafts and other blogs are not in Squarespace's file. The file is in WordPress's format, so [the review](help:importing.review) is the same as for a WordPress site.

## Move a Webflow site {#webflow}

Webflow content comes in three parts:

- **Pages**: in Webflow, **Code export** saves a ZIP file. It needs a paid Workspace plan. Import the ZIP as [a website folder or ZIP file](help:importing.website-folder).
- **CMS items**: in Webflow's CMS panel, open each collection and choose **Export** to save a CSV file. Import each file into [a collection of records](help:importing.spreadsheets#webflow-cms). Formatted text and pictures come too.
- **One section**: copy it in the Designer and [paste it into a page](help:importing.webflow).

## Move a Ghost blog {#ghost}

Ghost posts or pages come in through a connection, with their authors and tags.

1. In Ghost, go to **Settings › Integrations › Add custom integration** and copy the Content API key and the API URL.
2. In Studio, open **Ghost** in the **Import** dialog and choose the button that connects your empty collection of articles.
3. Fill in [the Ghost settings](help:content.source-reference#ghost), test them, save and sync.

Only public posts and pages come across. Those for members or paying members do not.

To keep a copy that no longer follows Ghost, [detach the collection](help:content.sources#detach) after the first sync.

## Move a Framer or Wix site {#framer}

Studio cannot read an export from either, so bring each published page by its address.

1. Choose **Import…** and type the address under **Or a published page's address**.
2. Choose **Read page**. In the review, choose **Download** to bring the page's pictures. Those you do not download are left out.
3. Check the review and confirm.
4. Repeat for the next page.

The page's text and links arrive as a new draft page, with the pictures you downloaded. Its layout and interactions stay behind. [Copy a published page by its address](help:importing.website-folder#address) has the details.

## Bring content from Notion {#notion}

There are two ways:

- **Connect a database** to keep following it. You need an integration's token, and the database must be shared with that integration. See [the Notion settings](help:content.source-reference#notion).
- **Copy it once**: in Notion, export the database as **Markdown & CSV** and unzip the file. Import the CSV into [a collection of records](help:importing.spreadsheets).

## Import designs and pictures from other tools {#design-tools}

**Design and pictures** in the whole-site **Import** dialog opens tools for smaller jobs:

- **Import a Figma frame…** opens [the Figma import](help:styles.figma).
- **Paste a Webflow section…** and **Paste HTML…** open [the paste dialog](help:importing.webflow).
- **Import design tokens…** brings [colors and other values](help:styles.tokens) into Site styles.
- **Import pictures by address…** downloads [pictures from the web](help:media.import) into Assets.
