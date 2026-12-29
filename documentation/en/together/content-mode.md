---
id: together.content-mode
title: Lock the design so only content can change
summary: Protect layout and styles, see what stays editable, preview the editor as a client or Copy editor, and unlock it again.
aliases:
  - content mode
  - client can’t break the site
  - content-only editing
  - design locked
  - view as client
---

**Lock design** protects a site’s layout and styles while its words, pictures and posts stay editable. Use it before you hand a site to someone who will only update content, or to avoid moving things by accident yourself.

## Turn the design lock on {#lock}

Before you lock, undo anything you want to take back. While the lock is on, you can’t undo changes made before it.

Open the project menu, the one with the project’s name in the toolbar, and choose **Lock design…**. In **Site settings**, under **Project**, turn on **Lock design**.

The lock is saved with the project, so everyone who opens it gets it. A **Design locked** bar appears under the toolbar. **Insert** and the site styles are hidden.

The lock changes nothing on the website itself. You can’t change it while the project is read-only or the AI is working on it.

## What people can still edit {#allowed}

- **Words**: reword text on pages and in the shared header and footer, including the words in existing list items, such as slides or questions.
- **Pictures**: swap one picture for another in the same places, and edit its description.
- **Links**: send an existing link somewhere else.
- **Page details**: a page’s title, menu label, search and social details, structured data, and whether search engines and the site’s own search include it.
- **Posts and other entries**: write, publish, reorder and delete them, and file them under categories and tags the collection already has.
- **Authors**: add, edit and remove author profiles, and choose a collection’s default author.
- **Library files**: add any file except a font, edit names, descriptions and groups, and replace a picture everywhere if it is used in only one place on a page or in the header or footer.
- **Private notes**: the project summary, AI working notes, to-do list and welcome note.
- **Project health**: turn a check off or change how serious it is, and mark items from a WordPress import as resolved.

## What the lock stops {#blocked}

**On a page, or in the header and footer**

- colors, fonts, spacing, motion and every other style
- adding, copying, moving, renaming, hiding or deleting sections and other elements
- adding, removing or reordering list items, such as gallery pictures, slides, dishes in a price list or rows of opening hours
- anything in a table section or block, including the words in its cells
- a section’s other settings: videos, recordings, icons, numbers, switches, and choices such as a layout or variant
- which collection, category or entry a list of entries shows, and content filled in from a collection or another source
- clearing text or a picture, removing a link, or adding a link to an element that has none, because these change the layout. For example, a header notice or **Special opening note** can be reworded but not cleared
- where a contact form sends messages

**In Assets**

- adding fonts, or replacing a picture that is used in more than one place
- cropping or rotating a picture, restoring its original, replacing its file, converting its format, or removing any file. Apart from **Convert format…**, these buttons still look available, and Studio refuses the change when you apply it.

The lock also covers [site-wide changes and history](help:together.content-mode#blocked-site). A change that is refused says why. The AI assistant follows the same rules.

## Site-wide changes and history the lock stops {#blocked-site}

**Across the site**

- the theme, site styles, components and collection layouts
- adding, copying, deleting or reordering pages, and a page’s address, draft state, password, language, or whether it shows the header and footer
- the menus
- adding or removing collections, their settings, and new categories or tags
- content sources, redirects, the shop connection and Site settings, apart from the **Project** group

**In the project’s history**

- undoing or redoing any change made before the lock was turned on, even a change of wording
- restoring a whole saved version or a single page, because both bring back their design. You can still restore a single post or other entry, or a picture used in one place, unless Studio says why not.

A change that is refused says why. The AI assistant follows the same rules.

## Unlock the design again {#unlock}

Choose **Unlock design editing** on the **Design locked** bar and confirm. Unlocking changes nothing on the site by itself.

The lock prevents accidents. It has no password, and anyone with the project can turn it off. If someone should never have access to the design, don’t send them the project. Give them a [contributor link](help:together.contributors) instead.

## See the editor as your client will {#view-as}

Open the project menu, choose **View as**, then a role:

- **Client**: the editor someone gets with the design locked.
- **Copy editor**: the editor a live session’s Copy editor gets.

A bar says whose view you are using. Only your view changes, but **edits you make are real and are saved to the project**. You can’t publish, save or restore versions, or send AI requests until you go back. **Undo** and **Redo** reach only the edits you made in this view. As a **Copy editor**, you can read pinned notes but not change them.

Choose **Back to Author** on the bar, or press Shift+Cmd+B (Ctrl+Shift+B on Windows and Linux). If an AI request starts changing the project, Studio goes back to your own view by itself.

**View as** is unavailable while the project is read-only, during a live session, while the AI or a publish is running or a request is queued, while **Design Variations** is open, or while you are editing a component or collection layout. The menu says which.
