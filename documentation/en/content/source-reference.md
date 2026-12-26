---
id: content.source-reference
title: Source settings for each CMS, sheet, feed and API
summary: What to fill in to connect WordPress, Contentful, Sanity, Notion, Airtable, Ghost, Storyblok, Strapi, Directus, a Google Sheet, a feed or an API.
aliases:
  - Contentful space ID
  - Notion integration token
  - Airtable token
  - RSS feed
  - Google Sheets
  - GraphQL
  - REST API
  - Strapi
  - Directus
  - Storyblok
---

These are the settings for each **Kind of source**, under **Where the records are**, or under **The request** for a REST or GraphQL API. The steps they belong to, and saving a token's value, are in [Connect a collection to an outside source](help:content.sources).

Studio only reads from a source. Sanity is the one exception, when you turn on [draft editing](help:content.sanity).

## WordPress source settings {#wordpress}

This reads a live WordPress site through its public REST API, which is how other programs read its posts. It needs no password, and sees only what the public can.

- **Site address**: the site's web address.
- **Type of post**: `posts`, `pages`, or a custom post type's REST name, which is the name the site's REST API lists it under.

Title, address, dates, excerpt, author, featured image and text are read without any setup. To read more, type these names beside the detail you want: `categories`, `tags`, `terms.` and a taxonomy's name, or `yoast.` and a Yoast SEO setting, such as `yoast.description`. Custom fields are read from `acf.` for Advanced Custom Fields, as in `acf.price`, and from `meta.` for others. Both work only when the site is set to show those fields in its REST API.

If nothing is found at the address, the site may have its REST API turned off, or the type's name may be wrong.

## Contentful source settings {#contentful}

- **Space ID**: in Contentful, in the space's settings under **General settings**.
- **Environment**: the environment to read. Left empty, Studio reads `master`.
- **Content type ID**: the ID of the type to read, such as `teamMember`. Studio's field says it is shown beside the content type's name.
- **Access token's name**: any name. Its value is a Content Delivery API token.

Only published entries are read. Your own fields are under `fields`, such as `fields.summary`. The title, address and text are read from `fields.title`, `fields.slug` and `fields.body` unless you say otherwise.

## Sanity source settings {#sanity}

- **Project ID**: the project to read. Studio's field suggests looking in sanity.io/manage, under the project's name.
- **Dataset**: the dataset to read. Studio's field suggests `production`.
- **Query (GROQ)**: which documents to read, in Sanity's query language. `*[_type == "person"]` reads every person.
- **Access token's name (optional)**: leave it empty for a public dataset.
- **Edit its drafts in SiteOrigin Studio**: lets you [write and publish Sanity documents here](help:content.sanity).

Only published documents are read. The query must give a list. For text written in Sanity's editor, map **Text** to its field and set **Text is written in** to Sanity Portable Text.

## Notion source settings {#notion}

1. In Notion, make an integration and copy its token.
2. Open the database's **•••** menu and connect the integration under **Connections**. Without this, Notion does not show the database to it.
3. In the same menu, choose **Manage data sources** and copy the ID.

- **Data source ID**: the ID you copied.
- **Access token's name**: any name. Its value is the integration's token.

Read a property by its name, as in `properties.Status`. A date property needs its start, as in `properties.Date.start`. A dot in a path steps inside a value, so write a dot that belongs to a property's name as `%2E`: a property called Price.USD is `properties.Price%2EUSD`. The page's title is found by itself.

The words on the page are read only when **Text** is mapped to `body`. Notion answers about three requests a second, and each page needs at least one, so this is slow and suits a small database. The sync stops when reading the text needs more than 150 requests, or when a page has blocks nested more than 8 levels deep. Clear `body` from **Text** to sync the pages without their words.

## Airtable source settings {#airtable}

- **Base ID**: in the table's address after `airtable.com/`, starting with `app`. Paste the table's whole address to fill in both this and **Table**.
- **Table**: its name, or its ID starting with `tbl`.
- **Access token's name**: any name. Its value is a personal access token with the `data.records:read` scope and access to the base.

Read a field by its name, as in `fields.Price`. Write a dot that belongs to a field's name as `%2E`: a field called Price.USD is `fields.Price%2EUSD`. The title is read from a field called Name, so map **Title** when yours is called something else. From an attachment field, the first JPEG, PNG, WebP, GIF or AVIF picture is used. An unticked checkbox is read as no, and a record with every field empty is skipped.

## Google Sheet or CSV link settings {#sheet}

Use the link to a Google Sheet, or the `https://` address of a CSV or TSV file.

1. In Google Sheets, choose **Share** and set **General access** to **Anyone with the link**, as a viewer.
2. Copy the link while the tab you want is open. Without a tab in the link, the first one is read.
3. Paste it into the source's address and test it.
4. Choose the columns for **ID**, **Title** and the other details. **Address (slug)** is read only from a column you choose, and is otherwise made from the title.

Each row is a record, and the first row names the columns. The ID column must hold a different value in every row. Use one that never changes, such as a product code. A row number changes when rows are sorted.

A sheet can be up to 16 MB and 128 columns. Anyone who has the link can read the sheet, so keep private details out of it.

## Blog or news feed (RSS or Atom) settings {#feed}

A feed is a file many blogs, podcasts and news sites publish with their latest items.

- **Feed or website address**: paste either. If a website names its feeds, a test lists them for you to choose from.
- **Maximum items per sync**: from 10 to 200 of the newest. The default is 50.
- **Address of new entries**: made from the post's link, its GUID (the feed's own ID for it) or its title. An entry keeps its address afterward.

Feeds usually list only recent items. A feed can be up to 8 MB. When an item drops off the end, Studio treats it as removed at the source. To build an archive, choose **Keep it as it is** under [what happens to removed records](help:content.sources#removed).

## Ghost source settings {#ghost}

- **API URL**: shown beside the key in Ghost, under **Settings**, then **Integrations**, in a custom integration.
- **What it reads**: posts or pages.
- **Content API key's name**: any name. Its value is the Content API key of the same integration.

Only public posts and pages are read. Those for members or paying members never sync.

Title, address, dates, excerpt, all authors, featured image and text are read without any setup. To bring in tags, map the collection's tags to `tags`. Ghost's internal tags are left out.

## Storyblok source settings {#storyblok}

- **Region**: where the space was made: Europe, United States, Canada, Asia Pacific or China.
- **Content type (optional)**: the technical name of the block its stories are, such as `article`.
- **Folder (optional)**: only stories in this folder, such as `blog/`.
- **Stories to read in place (optional)**: fields that refer to other stories, as `block.field`, separated by commas. With `post.authors`, an author's name can be read from `content.authors.0.content.name`.
- **Access token's name**: any name. Its value is a Public or Preview token, from **Settings → Access Tokens** in the space.

Only published stories are read. Your own fields are under `content`. Blocks nested inside a story are not read.

## Strapi source settings {#strapi}

- **Site address**: where Strapi is served.
- **Collection's API name**: the name Studio adds after `/api/` to read it. For `/api/articles`, type `articles`.
- **Access token's name (optional)**: leave it empty if the public may read the collection.

Strapi 4 and 5 both work. For text from Strapi's block editor, set **Text is written in** to Strapi Blocks.

## Directus source settings {#directus}

- **Directus address**: where Directus is served, with any path before `/items`.
- **Collection's name**: the name Studio adds after `/items/` to read it. For `/items/articles`, type `articles`.
- **Primary key field (optional)**: leave it empty when the key is `id`. For another, also map **ID** to it.
- **Access token's name (optional)**: leave it empty for a public collection.

To read only some records, limit what the token's role can see.

Directus sends a picture field as the file's ID, not its address. Read it under `$files` instead: for a field called `cover`, type `$files.cover` in **Featured image address**. The public must be able to open the file, because pictures are fetched without the token.

## REST or JSON API settings {#rest}

Use this for any address that answers with JSON, a common format for data.

- **Asked with**: GET or POST. With POST, **JSON sent** is the body of each request. Use an address that only reads.
- **Address**, **Query parameters** and **Headers**: what the API asks for. Put [a key in a header by name](help:content.sources#secrets).
- **Where the records are in a reply**: the path to the list, such as `data.items`. Leave it empty when the reply is the list itself.
- **How it sends long lists**: how to ask for the rest of a long list.

What Studio needs next depends on that choice:

- **All at once**: nothing more.
- **In pages, by page number**: the **Page parameter**, **Page size parameter (optional)**, **Records per page** up to 1,000, and the **First page's number**, which is 1 when left empty.
- **In pages, by offset**: the **Offset parameter**, **Page size parameter (optional)** and **Records per page** up to 1,000. An offset is how many records to skip.
- **In pages, by cursor**: the **Cursor parameter**, and **Where a reply gives the next cursor**. A cursor is a marker for where the next page starts.
- **In pages, each giving the next page's address**: **Where a reply gives the next page's address**. Leave it empty to follow the reply's `Link` header.

ID, title and address are read from `id`, `title` and `slug` unless you map them.

## GraphQL API settings {#graphql}

- **Address**: the API's single address.
- **Query**: which records and fields to read. It must be a query. Mutations, which change data, and subscriptions are refused.
- **Variables (JSON, optional)**: values the query uses.
- **Operation to run (optional)**: needed only when the query has several.
- **Headers**: put a key here by name.
- **Where the records are in a reply**: leave it empty to read the first list under `data`.
- **How it sends long lists**: all at once, or by cursor. For a cursor, give the **Cursor variable**, such as `after`, and **Where a reply gives the next cursor**, such as `data.posts.pageInfo.endCursor`. Pages are read forwards only, with `first` and `after`. Reading stops when `hasNextPage` beside the cursor is false. Without `hasNextPage`, it stops when there is no next cursor.
