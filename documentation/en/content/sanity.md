---
id: content.sanity
title: Edit Sanity drafts in Studio
summary: Write, publish, discard and restore Sanity documents from a connected collection, and know which parts stay in Sanity Studio.
aliases:
  - Sanity Studio
  - edit CMS content
  - publish Sanity document
  - Sanity editor token
  - Portable Text
---

A collection connected to Sanity is normally read-only in Studio. With draft editing on, you can change its documents here. Your changes are saved in Sanity, and Studio's entries follow when a document is published.

## Turn on editing for a Sanity collection {#turn-on}

1. In Sanity, make an API token that may edit documents, with the Editor role.
2. In Studio, open the collection's options and choose **Source settings…**.
3. Under **Signing in**, tick **Edit its drafts in SiteOrigin Studio**.
4. Keep the suggested name in **Editing token's name** or type another, give its value and choose **Keep on this computer**.
5. Choose **Test and fetch a sample**, then **Save**.

This token must be different from the one the source reads with. Studio sends it only when you edit a draft.

Draft editing needs records read **Detail by detail**, and **ID** read from `_id`. The query must return whole documents, such as `*[_type == "post"]`, or name its fields plainly, such as `{ _id, title, "summary": excerpt }`. A document unpublished in Sanity always makes its entry a draft.

## Change a Sanity document and save its draft {#edit}

1. Open the collection's options and choose **Sanity drafts…**, or open the options of an entry in the list and choose **Edit Sanity draft…**.
2. Pick a document. Each is marked **Published**, **Published, with unpublished changes** or **Draft, not published**.
3. Change its details, then choose **Save draft**.

The draft is saved in Sanity, where others can see it. The published document and the website stay as they are. Changes you have not saved are lost when you close the dialog or go back to the list.

Text with formatting is written with simple marks: `**bold**`, `*italic*`, `` `code` ``, `##` for a heading, `>` for a quote and `[words](https://example.com)` for a link. Start a list item with `-`, or `1.` in a numbered list, and put two spaces before it for each level deeper. Pictures, blocks of code and other blocks inside the text stay as they are. An empty formatted text detail can be started here only when the source's **Text is written in** is Sanity Portable Text. Otherwise write its first words in Sanity Studio.

If someone changed the document in Sanity meanwhile, Studio reads it again and sets your changes aside. Choose **Put them back** or **Let them go**: you cannot publish until you do. Text whose pictures, code or other blocks also changed in Sanity cannot be put back. Your words stay in a read-only box, for you to copy into Sanity Studio.

## Publish or unpublish a Sanity document {#publish}

Save the draft first, then choose **Publish** and confirm. The draft becomes the published document everywhere Sanity's content is shown. The collection then syncs, and your website shows it the next time you publish the site.

**Unpublish** takes the published document down in Sanity and keeps it as a draft. Its entry becomes a draft as the collection syncs, and leaves the website at the next publish.

If a document cannot be published yet, the details that need attention are marked. If a detail the collection requires cannot be edited here, publish the document in Sanity Studio. Publishing and unpublishing also wait while the AI is making changes.

## Discard a Sanity draft or restore an earlier version {#discard}

- **Discard changes** deletes the draft. The published document stays as it is.
- **Delete draft** appears when the document was never published, so it deletes the document from Sanity. It can be restored in Sanity Studio.
- **History**, then **Show earlier versions**, lists up to 50 versions. Choose one to see it, then **Restore into the draft** puts it in the form. Save the draft to keep it.

An earlier version brings back words, dates, choices and other plain details. It never brings back an earlier picture or recording. It also leaves a formatted text as it is now when the pictures, code or other blocks in it have changed since. Studio names each one it left, and you restore those in Sanity Studio.

These changes are made in Sanity, which keeps its own history of each document.

## Replace pictures and recordings in a Sanity document {#files}

Choose **Upload…** or **Replace…** beside a picture or file, then save the draft.

- **Pictures**: JPEG, PNG, GIF or WebP, up to 20 MB. SVG is not accepted.
- **Recordings**: MP3, M4A, WAV, Ogg, Opus or FLAC, up to 50 MB.

A new picture keeps the old one's description and caption, and clears its crop and hotspot. **Remove** takes the picture out and keeps its description and caption.

## What can only be edited in Sanity Studio {#limits}

The dialog names details it cannot change under **Edited in Sanity Studio only**. These include:

- lists of rows, galleries, link fields, links to other entries, and formatted text in the collection's own fields
- **Text** the source reads as HTML, Markdown or plain text
- details the query works out instead of reading straight from the document
- anything past the first 40 details

A detail that holds a value of another kind, such as a date with a time of day, is shown but cannot be changed here. Pictures, code and tables inside a document's text are edited in Sanity Studio too.

In a live session, the host edits Sanity drafts. Collaborators cannot. In a project open read-only, you can read the drafts and not change them.
