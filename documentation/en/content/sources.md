---
id: content.sources
title: Connect a collection to an outside source
summary: Keep a collection in step with a CMS, spreadsheet, feed or API, choose what each detail is read from, and sync or detach it.
aliases:
  - external source
  - headless CMS
  - sync content
  - connect API
  - detach collection
  - field mapping
---

A collection can read its entries from somewhere else, such as Contentful, a Google Sheet or a blog feed. You keep writing there, and each sync brings the changes into the project. The entries are read-only in Studio. For a one-time copy, [import the content](help:importing.other-sites) instead.

## Connect an empty collection to a source {#connect}

Only an empty collection can be connected, because its first sync brings in every entry.

1. In Content, open the collection's options and choose **Connect external source…**.
2. Give the source a **Name** and choose the **Kind of source**.
3. Fill in where its records are. [Each kind's settings](help:content.source-reference) differ.
4. If the source is private, name its key or token and [save the value](help:content.sources#secrets).
5. Choose **Test and fetch a sample**. Studio reads the source and shows what it would bring in, without changing the project.
6. Check [where each detail is read from](help:content.sources#mapping), and test again after any change.
7. Choose **Save**, then **Sync now**.

**Save** works once a test of the current settings has passed. A new key you typed must be kept before you can test. The kind of source cannot be changed after the first sync. In a live session, only the host can connect a source, change its settings, sync or detach it.

While the [design is locked](help:together.content-mode), unlock it before you connect a source or save changed settings. In a project open read-only, **Source settings…** opens to read and test, but nothing can be saved.

If you close the dialog before saving, your settings are still there when you open it again, until the project is closed. A link beside them starts over from the saved settings, or from the beginning when none were saved.

## Read the sample before you save {#test}

A test reports how many records the source sent, and how many entries a sync would add, change, leave unchanged, make drafts or delete. Below that, the first three records are shown as they would look as entries, beside what the source sent.

- Beside each record, Studio names the details it lacks, such as a picture's description.
- **Changes since the last test** shows what your last edit to the settings changed.
- **Reply from the source** appears when the records could not be found in the reply. For a REST or GraphQL source, choose **Use this path** beside the list that holds the records.

## Find a field's name in the source's records {#paths}

You do not have to know the names in advance. Run a test with the usual settings first, then use what it shows:

- **The record as the mapping reads it** shows a record with the names to type. Follow the names inward and put a dot between them: a `name` inside `author` is `author.name`. The first item in a list is `0`, as in `authors.0.name`.
- In the sample, choose the name a detail is read from to go to its box.
- Studio lists each of the collection's own fields that is empty in every record, and each other detail you gave a name for that is. **Read it from …** fills in a likely name it found for a field. **Say where it is** takes you to the box, to type one.

Test again after each change. For a sheet, a test lets you choose the ID, title and address from its columns, and suggests its columns for the rest.

## Words cut, links lost or crossed-out text in a sample {#warnings}

A test and a sync warn about text that does not carry over as written. A sync writes the entries again, so fix these at the source:

- **Text longer than an entry holds**: the entry ends where the limit is reached. Shorten the text.
- **Words struck through**: an entry has no strikethrough. A replacement is written as "new (was old)", and other crossed-out words as "(struck through: old)".
- **Links with no address an entry can keep**: the words stay and the link goes. Correct the link's address.

## Choose where each detail is read from {#mapping}

Under **How records become entries**, **Detail by detail** has a box for each part of an entry. Type [the name the detail has in a record](help:content.sources#paths), such as `author.name`. An empty box is not read, or uses the source's usual name where it has one. Those with a usual name are folded together under a line such as **Details WordPress reads by default**.

- **ID**: required. It must be different for every record and never change, because it says which entry a record is.
- **Title**: required.
- **Address (slug)**: the entry's part of its web address. Without one, it is made from the title.
- **Published** and **Updated**: dates. Without a published date, the day the entry was added is used. Contentful, Sanity, Notion and Airtable use the date the record was made, unless you say otherwise.
- **Draft**: when this is true, `1`, `yes` or `draft`, the entry is a draft. Without it, every entry is published.
- **Author**: a name, or a list of up to 16 names.
- **Excerpt**, **Featured image address** and **Featured image alt text**.
- **Text** and **Text is written in**: plain text, HTML, Markdown, Contentful Rich Text, Sanity Portable Text or Strapi Blocks.

Under **Search settings** you can also read the search title, search description, canonical address, and whether search engines should skip the entry or its links.

## Map groupings, fields and lists from a source {#fields}

Each of the collection's groupings and [fields](help:content.fields) has a box too.

- **Categories, tags and other groupings**: read by name or ID, up to 50 on an entry. A name the grouping does not have stops the sync, so add it in Content first.
- **A list field**: takes a box for the list and one for each part of a row.
- **Links to other entries and galleries**: a sync does not fill these in.

For example, suppose each record has `team`, a list of people who each have an `id`, a `name` and a `role`. In the list's own box, type `team`. In the boxes for a row's parts, type `name` and `role`, without `team` in front. In the row's key, type `id`: a value that stays the same for that person, so the row is recognized when the source moves or edits it.

If the list holds plain words, such as `["red", "blue"]`, type `.` in the box for the row's part. It means the item itself.

## Convert records with your own script {#script}

When the records need more than matching names, choose **By a script you write** under **Each record is read**. This needs some JavaScript. The script is a function, `convert(items, helpers)`, that is given the records and returns the entries. **Keys and helpers the script can use** lists what it may return.

- `helpers.get(value, "a.b[0]")` reads a value inside another.
- `helpers.image(url, { alt })` makes a picture from its web address.
- `helpers.date(value)` makes a date. `helpers.dateTime(value, "Europe/Paris")` makes a date and time in that time zone.
- `helpers.richText` makes an entry's text, with `fromText`, `fromHtml`, `fromMarkdown`, `fromContentful`, `fromPortableText` and `fromStrapiBlocks`.
- An optional second function, `export async function fetchAll(helpers)`, reads the records itself with `helpers.fetchJson(url, { method, headers, query, body })`. Use it to join several addresses on the source's own server. It reaches no other server, and is not available for a sheet or a feed.
- `helpers.fetchJson` asks with GET and sends no `body`. For a GraphQL source it can also use POST, to send a query that only reads to the source's own address. Name a secret in a header or variable, never in the query's text.
- The script cannot import packages or use the network in any other way. It can be up to 60,000 characters and run for up to 10 seconds.

In the script box, Tab moves to the next control. A failed test names the line the script stopped on.

## Choose what happens when a record is removed at the source {#removed}

**When the source no longer has a record** offers:

- **Make it a draft (comes off the website)**: the default. The entry stays in the project as a draft. If a published page still links to it, the website cannot be exported until that link is changed.
- **Delete it (comes off the website)**: the entry is deleted. The sync stops if something in the project still uses it, such as a link, a field that links to it, or a redirect you added.
- **Keep it as it is (stays on the website if published)**.

The change reaches visitors the next time you publish. If the record comes back, so does its entry.

If the source suddenly sends no records at all, Studio asks before it deletes entries or makes them drafts. A changed filter or a fault at the source can look the same. Choose **Keep entries** if you are unsure.

## Sync a connected collection {#sync}

Choose **Sync now** in the collection's options or in the note above its entries. It works while the design is locked too, but not in a project open read-only or while the AI is making changes. The note says when it last synced. One collection syncs at a time, and Studio waits 30 seconds before the same one can sync again.

A sync adds, updates and removes entries to match the source, and copies their pictures into Assets. It cannot be undone. The website changes when you next publish. [Sync and republish](help:editing.code-and-sync#sync) explains how a published site can update itself.

One sync reads up to 5,000 records and 32 MB. Pictures can be JPEG, PNG, WebP, GIF or AVIF, up to 25 MB each and 128 MB in all.

Two badges tell you something is out of date:

- **Not updated**, beside the collection: its last sync failed, so its entries are from an earlier one. It goes when a sync succeeds.
- **Missing picture**, on an entry: a picture could not be fetched. Each sync tries again. If it stays, check that the picture loads at the source and is one of the kinds above.

## Keep a source's keys and tokens private {#secrets}

A private source needs a key or token. In the settings you give it a name, such as `cms-token`, then type its value and choose **Keep on this computer**. The value is saved for this project's folder and never goes into the project. A copy of the project in another folder, or on another computer, needs the value again.

- A badge says whether the value is **Saved for this folder** or **Not saved yet**. It must have at least 4 characters. A new value replaces the saved one.
- For a REST or GraphQL source, write the name in a header, as in `Bearer ${secret:api-token}`. Studio refuses a key typed straight into an address or header.

If the settings were changed outside Studio, the source does not sign in until you test and save them again. If the saved values cannot be read, choose **Read them again**.

## Share a key between a source and your endpoints {#shared-secret}

With [Developer mode](help:code.developer-mode) on, a source can sign in with a variable your endpoints already use, so the key is kept in one place, the project's `.env` file.

- **Or share the value of the endpoint variable**: choose the variable, then **Use its value**. The value saved for the source before is forgotten.
- **Change shared value**: a new value changes it for the endpoints too. With Developer mode off, a shared value cannot be changed here.
- **Keep a separate copy**: ends the sharing, and the source keeps a value of its own.

Give the editing token for [Sanity drafts](help:content.sanity) a value of its own: Studio refuses to edit drafts with a shared one. If the badge says the variable can't be used, a note under it gives the reason.

## Edit synced entries in Studio by detaching {#detach}

Synced entries are changed at the source. To edit them in Studio, choose **Detach to local collection** in the collection's options. Its entries stay as they are and become yours to edit. The source's settings are removed and later changes there no longer arrive.

If the source's settings are no longer in the project, a note above the entries says so. Detaching is then the only choice.

If entries link to articles on the source's own website, a ticked box offers to point those links at the entries here. The question also names links to things this project does not have, which stop working if that website closes.

Detaching is not available in a project open read-only, or while the design is locked. You can undo it. After that, a collection that has entries cannot be connected again, so to start over, connect an empty one.

## Fix a sync that failed {#errors}

The note above the entries says why, and **Try again** repeats the sync. The entries from the last good sync stay.

- **The source refused its credentials**: check the key or token, and what it is allowed to read.
- **Its settings need saving again**: open **Source settings…**, test and save.
- **The source could not be reached**, or **it took too long**: check the address and your connection, then try again.
- **What the source sent could not be read as entries**: a record lacks an ID or title, has an unreadable date, or uses a category the collection lacks. Test the settings to see which. If its pages repeat or go round in a circle, choose another way under **How it sends long lists**.
- **The source could not be read**: if its records changed or moved while they were read, sync again.
- **It sent no records**: the entries were kept. Check the filter at the source, then sync again.
- **The secrets it signs in with could not be read**: open **Source settings…** and choose **Read them again**.
- **What the source sent holds one of your secrets**: nothing is saved, so the secret cannot reach the website.
- **The source holds more than one sync can bring**: narrow what it reads with a filter or a smaller query.
- **The project changed while it was syncing**, or **the sync stopped unexpectedly**: sync again.
- **A picture could not be fetched**: its website could not be reached, or Studio does not read from its address. One picture that does not load is left out without stopping the sync.
- **The converter could not put the records in shape**: test the settings to see the line your script stopped on.
- **This kind of source cannot be read by this version of the app**: update Studio.
- **The Google Sheet isn't shared with everyone who has its link**: see [the sheet's settings](help:content.source-reference#sheet).
