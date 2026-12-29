---
id: importing.markdown
title: Import Markdown posts from Jekyll, Hugo, Eleventy or Astro
summary: Bring a folder of Markdown files into a blog, with dates, tags, authors, pictures and old addresses read from front matter.
aliases:
  - md files
  - MDX
  - front matter
  - static site generator
  - import Jekyll posts
  - Hugo content folder
  - Obsidian
---

Markdown is plain text with simple marks for headings, links and lists. Studio reads a folder of Markdown files as posts, one post per file.

## Import a folder of Markdown files {#folder}

1. Choose **Import…** from the File menu to bring the posts into the project's blog. To use another collection of articles, choose **Import…** in that collection's options in Content.
2. Choose **Choose a folder…** and pick the folder. It can be the posts folder or the whole site's folder.
3. Check [the review](help:importing.review), then confirm.

Choose the folder, not a single file. If your posts are in a ZIP file, extract it first.

Pictures the posts show are copied into Assets when they are in the folder. Links between the posts are kept.

## Which Markdown files are read {#files}

Studio reads `.md`, `.markdown` and `.mdx` files, in subfolders too. When you choose a whole site, it looks in the usual place for posts: `_posts`, `content/posts`, `content/post`, `content/blog`, `src/content/blog` or `src/content/posts`. A Hugo post kept in its own folder as `index.md` is read with the pictures beside it.

These are skipped:

- files and folders whose names start with a dot or an underscore, apart from Jekyll's `_posts`
- Jekyll's `_drafts`, unless you choose that folder itself
- `README` files and `node_modules`, and a whole site's `themes` and `vendor` folders
- translations named like `post.fr.md`: one language is imported

One import adds up to 1,000 new posts. Import the folder again to bring the rest. Each file can be up to 2 MB, and all of them together up to 64 MB. Studio looks through up to 50,000 files and folders, 16 levels deep. Save files as UTF-8 so accented letters come across.

## Front matter settings that are imported {#front-matter}

Front matter is the block of settings at the top of a Markdown file. It can be YAML between `---` lines, TOML between `+++` lines, or JSON. From Eleventy it can also be JavaScript, where only settings with plain values are read.

- **Title**: `title`. Without one, a `#` heading that opens the text is used, then the file name.
- **Address**: `slug`, or else the file name without its date.
- **Publication date**: `date`, `pubDate`, `publishDate`, `published_at` or `published`. A file named like `2026-11-18-my-post.md` takes its date from the name.
- **Revision date**: `updatedDate`, `lastmod`, `last_modified_at`, `updated` or `modified`.
- **Excerpt**: `description`, `excerpt` or `summary`.
- **Byline**: `author` or `authors`.
- **Categories and tags**: `categories` or `category`, and `tags`, `tag` or `keywords`.
- **Featured picture**: `image`, `featured_image`, `featuredImage`, `cover`, `thumbnail`, `hero`, `banner`, `heroImage` or `images`.
- **Search settings**: `canonical_url`, `canonicalUrl` or `canonical`, and `noindex`.
- **Old addresses**: `url`, `permalink`, `aliases` or `redirect_from`, up to 50 a post and 1,000 an import. Visitors to them are sent to the post. The review names any that can't be kept.

Any other setting is left out, and the review names it.

## Why Markdown posts arrive as drafts {#drafts}

A post arrives as a draft when its file has any of these:

- `draft: true` or `published: false`
- a date in the future, no date, or an expiry date that has passed
- a draft setting, date or text that cannot be read
- Hugo's `render: never`, or `permalink: false` in an Eleventy site
- a place in Jekyll's `_drafts` folder, when that is the folder you chose

An expiry date still to come does not make a draft, and Studio does not take the post down when it arrives. The review shows the reason beside each one. Publish the posts in Content when they are ready.

## Shortcodes, Liquid tags and MDX components {#shortcodes}

Common Hugo shortcodes and Jekyll tags are turned into ordinary content: figures, highlighted code, links to other posts, and videos, social posts or gists as links. A figure inside a list, quote or table loses its picture. Any other shortcode or tag is removed and named in the review.

In an MDX file, imports and components are left out. Words written inside a component are kept. Nothing in the files is run.
