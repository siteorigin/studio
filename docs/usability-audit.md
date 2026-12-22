# SiteOrigin Studio usability audit

Desktop editor, 12 December 2026

In several workflows the editor lost track of what I was working on. I picked **People** and saw **Home** after leaving Preview. I chose a page that used a component and still saw the catalogue’s example. When I updated an API handler, the test panel still showed a success response from the previous version.

This branch keeps authors on the right page, takes keyboard focus to the next field, makes tools easier to find and simplifies backup setup. Every issue it left open is fixed since.

Jump to [changes in this branch](#what-changed), [later fixes](#fixed-on-22-december-2026) or [coverage and limits](#coverage-and-limits).

## What changed

### Edit a collection index where it appears in Pages

In Pages, selecting People opened [Preview at /people/][old-people]. The editor still had Home selected underneath, so Back to editing [returned to Home][old-back]. The index row looked like an ordinary page but acted like a link to the published site.

Now choose the index from Pages, the toolbar, Layers or the command menu in an editable project. A [ready-made index][people-fixed] opens in Edit with its layout controls in the Inspector. Use **Index settings** for order, filters and search details. Use **Design index** for a custom layout. **Manage entries** edits the records the page lists. Opening an index alone creates no design and writes nothing to the project.

A [custom index][edit-layer] opens its own layers. I renamed the list, entered Preview, returned to editing, visited another page and reopened the index. [The new name was still there][index-layer-real]. Undoing the first design change returns to the ready-made controls. [Dark appearance][people-dark] uses the same navigation.

- If a [custom index has no published entries][empty-designed], the canvas can be empty. The Inspector now explains why and points to Layers. The regression test renames a layer on an empty index.
- **Edit header menu** used to switch away from People to an ordinary page. It now [keeps the index on screen][index-header-after] when it shows the requested header. The [shared part test](../tests/unit/component-open.test.ts) also covers a collection with its own translated header.
- Content offers **Edit index** separately from the layout of a single entry. The search appearance editor can also open a ready-made index directly.
- **Preview** from an index returns to that index. I also chose **View page** for Services while editing People. **Back to editing** returned to People. From Home, it returned to Home.
- Content mode, read-only projects and guests retain their access limits. A collection without an index gains no page.

[Page selection](../src/renderer/src/panels/collection-preview.ts) and [regression coverage](../tests/e2e/page-switchers.mjs)

### See the page a component is used on

On About, preview the dark Split hero in Components, then choose Home under its uses. [The toolbar changed but the sample stayed on screen][placement-home]. Choosing a page now dismisses the sample and [reveals the actual instance and Inspector][placement-fixed]. The Components sidebar stays available. The same rule applies to the toolbar page switcher.

[Page action](../src/renderer/src/lib/actions.ts) and [tests](../tests/unit/component-open.test.ts)

### Reach the intended tool by name

I tried common editing and project-management phrases in the command menu with a multi-collection project and inspected the leading results. These were particularly misleading when using Enter to accept the first result.

| Search                   | Previous result         | Destination now                  |
| ------------------------ | ----------------------- | -------------------------------- |
| Export files             | Import from Squarespace | Export files tab                 |
| Backup                   | Bring in from WordPress | Backup settings for this project |
| Restore version          | Save version            | Version history                  |
| Review before publishing | No result               | Project health                   |
| Edit People index        | No direct editing route | People in Edit                   |
| New collection           | Go to News              | Choose a starter in Content      |

The menu also recognises terms such as “Image library”, “Manage entries” and “New section”. Plain “Publish” still opens publishing. [Command menu](../src/renderer/src/panels/CommandMenu.tsx)

**New collection** uses the existing chooser. Pending entry edits save before the writer closes. Cancel creates nothing.

### Show authors what they can change in Content mode

I could select a starter and [get a refusal after choosing][locked-rejected]. I could also rename News and [find out at Save][locked-collection-save] that its settings were protected. The failed save left the original name intact.

[Protected Content][locked-settled] now offers the collections that authors can work on. It leaves out creation and design actions, including changing fields, connecting a new source and opening the layout editor. Authors can still add a first entry and view an index. I filed an existing draft under Glaze. Typing a new tag explained how to unlock design editing before I could try to create it.

[Collection checks](../tests/e2e/collection-jumps.mjs) and [categories and tags](../tests/e2e/post-taxonomy.mjs)

### Reach a new section by keyboard

In a simulated 920 × 640 viewport I inserted Testimonials on the Studio starter’s Work page with Enter. The Inspector replaced the sidebar, but [focus stayed on Insert][inserted-review-stable]. It took 30 Tab presses to reach the Inspector and 35 to reach the first text field, including stops inside the canvas.

Now, when the Inspector replaces Insert, [the new section’s first field receives focus][keyboard-insert-after]. I repeated the check at the minimum 1100 × 700 window with [the interface enlarged to 120%][zoom-insert]. Focus landed in the first text field. At 1440 × 900 and normal zoom, the open search keeps focus for another insertion. If someone has moved elsewhere while the change saves, their new focus takes precedence. [Insertion focus](../src/renderer/src/lib/insert-focus.ts) and [both window sizes](../tests/e2e/first-edit.mjs)

### Set up a local backup

Following **Set up backups** to the destination offered [another Set up backups button][backup-setup]. The destination now starts with [Choose folder][backups-fixed]. The status describes whether there is a backup in ordinary language and keeps Git details where a remote exists. Choosing a local folder produced an automatic ZIP. **Back up now** produced a second one. The warning about using the same disk remained visible.

[Backup settings](../src/renderer/src/panels/BackupSettings.tsx) and [version and backup checks](../tests/e2e/versions.mjs)

## Fixed on 22 December 2026

Two more passes over the running app, the second on Windows as well as macOS, closed the findings the first left open. Findings 5 and 11 no longer happen.

- **1.** Import for the whole site offers the other collections of articles before a file is read.
- **2.** The API tester says when an answer is to an earlier request or earlier code.
- **3.** The site name survives Back from a design chosen on Welcome.
- **4.** Images with the same name in Review alt text say which one each is, such as “1 of 3”, in their links and fields.
- **5.** The asset picker counts the selected images that are out of view.
- **6.** Find and Replace returns to Project health, or to the Publish tab it was opened from.
- **7.** A saved version shows each collection's index, with the content it had then, and so does the comparison before a theme update. Neither shows category, tag or author pages.
- **8.** Client review starts with the page open in the editor. A choice never moves to another page at the same address.
- **9.** Export files names the collection indexes the website publishes.
- **10.** Publish says that a demo store holds the website back, with the way to its settings.
- **11.** The width and padding handles on a heading no longer share a target. The [resizing script](../tests/e2e/size-handles.mjs) now runs to its end.
- **12.** Redirects offer collection indexes under **A page**, kept as an address.
- **13.** Welcome keeps the folder that matched a search in view.
- **14.** A paste cut short by any field's limit says how much of it went in. New project says when a name it was given was cut.
- **15.** The command menu tells same-named sections apart by their words and place, and Layers names an image layer by its picture. Copies of one image still read the same in Layers.

It also stopped several forms from losing what was typed in them, and added the open page's settings, duplicate and delete to the command menu.

## Coverage and limits

I walked the built Electron app on macOS using temporary projects and headless desktop controls. I used the [interaction inventory](../tests/coverage/interactions.ts) to cross-check the app’s workflows. AI features and chat were excluded throughout the usability review. The baseline was `9813fe978c`. I repeated changed paths on this branch. Projects included Business and Studio starters, a fresh install without themes, and a site with five collections spanning published indexes, detail pages, list-only content, drafts and an empty collection. Screenshots use sample data.

| Goal                          | Tasks exercised                                                                                                                                                                                      |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Start and reopen a project    | Browse, preview and install themes, compare starters, name a site, duplicate it, open a ZIP, find and pin recent projects, resume editing, locate moved projects and open read-only.                 |
| Organise a site               | Change Home, rename the site, edit a shared header, nest and move pages, follow redirects, try Japanese addresses and use a submenu by keyboard and touch at phone width.                            |
| Build and navigate            | Switch pages, locales, entries and layouts, insert sections, target empty slots, group layers, copy and paste, undo, use keyboard commands, navigate Preview and compare widths.                     |
| Style and manage media        | Check saved styles, hover states, fonts, theme changes, contrast and responsive layout warnings. Drag and rotate images, undo, filter assets and edit alt text.                                      |
| Manage content                | Create and filter entries, use the table and writer, file drafts under tags, follow category links, import posts, check invalid source input and edit search appearance.                             |
| Configure the site and editor | Check site details, redirects, form destinations, visibility, search, visitor text, project settings, integrations and a demo store. Change appearance, reduced motion and editor language.          |
| Coordinate work               | Pin a note to About and reopen the right section from Contact, manage tasks, capture a client review, share pages and exercise viewer and collaborator roles on a local relay.                       |
| Recover                       | Recover after a crash and a preview error. Save, inspect and restore versions with and without Git snapshots, undo a restore and create backup ZIPs.                                                 |
| Deliver a site                | Follow warnings to the affected field, simulate publishing, recover from an export error and check the exported site under a subpath.                                                                |
| Extend a site                 | Open the code editor, insert content into slots, style a marked part, verify the editor markers stay out of exports, keep endpoint drafts, test a local handler, edit it and send the request again. |

I sampled **33 interface states at three sizes**. These were Welcome, the editor panels, eight Site settings groups, two collection indexes with Layers and Inspector, and eight dialogs. I checked 1440 × 900, the minimum window of 1100 × 700 and a compact viewport of 920 × 640. I found no duplicate visible IDs, missing label or description references, or horizontal overflow in the main containers sampled. Chromium’s accessibility tree gave names to the common interactive controls sampled. Two image links in Review alt text had the same name (finding 4, fixed since), which shows why checking for a name alone falls short.

The walks combined direct interactions with **65 targeted [Electron scripts](../tests/e2e)**. Of those, **61 completed successfully** including reruns. All the scripts changed in this branch passed. Four other scripts stopped early.

- [Fresh install](../tests/e2e/no-themes.mjs) waited for a Themes dialog where Welcome now renders an embedded [Themes view](../src/renderer/src/components/ThemesView.tsx). The [catalogue walkthrough](../tests/e2e/themes-view.mjs) passed. I separately browsed themes, returned Home, installed a theme from a file and reached the project choices.
- [Spelling](../tests/e2e/spelling.mjs) passed the Inspector correction and undo steps. Twice, the native menu returned an empty word for “recieve” in a heading on the canvas. Later steps were not reached. It passed on 22 December.
- [Canvas resizing](../tests/e2e/size-handles.mjs) stopped twice at the handle overlap in finding 11. It passed on 22 December.
- [Domain setup](../tests/e2e/publish-domains.mjs) tried to open a hidden section after the first simulated publish. In a separate walkthrough, **Add a domain** revealed the section and focused its heading. One Tab reached the field. Entering a test address reached the two setup options. The script passed on 22 December.

On 22 December I also used the app on a Windows 11 laptop at 125% scale, with its own mouse and keyboard. I made a project, edited and undid text on the canvas, and used the right-click and command menus, spell checking, a form in Preview, the folder dialog and the Publish dialog. This found one fault of its own: the window's buttons stayed bright behind every dialog. They now dim with the rest of the window.

This was a task-based inspection with no recruited participants. Tab counts describe one page. The accessibility checks did not include a screen reader study. I used simulated publishing services and sample content. I excluded live deployments, purchases, external account sign-in, packaged installers and native interaction on Linux.

[people-fixed]: https://pub-423baa1e74ff457f9b976d8f9d801dc4.r2.dev/2026-12-12/app-usability-9813fe9/people-fixed.png
[old-people]: https://pub-423baa1e74ff457f9b976d8f9d801dc4.r2.dev/2026-12-12/app-usability-9813fe9/old-people.png
[old-back]: https://pub-423baa1e74ff457f9b976d8f9d801dc4.r2.dev/2026-12-12/app-usability-9813fe9/old-back.png
[edit-layer]: https://pub-423baa1e74ff457f9b976d8f9d801dc4.r2.dev/2026-12-12/app-usability-9813fe9/edit-layer.png
[placement-home]: https://pub-423baa1e74ff457f9b976d8f9d801dc4.r2.dev/2026-12-12/app-usability-9813fe9/placement-home.png
[placement-fixed]: https://pub-423baa1e74ff457f9b976d8f9d801dc4.r2.dev/2026-12-12/app-usability-9813fe9/placement-fixed.png
[backup-setup]: https://pub-423baa1e74ff457f9b976d8f9d801dc4.r2.dev/2026-12-12/app-usability-9813fe9/backup-setup.png
[backups-fixed]: https://pub-423baa1e74ff457f9b976d8f9d801dc4.r2.dev/2026-12-12/app-usability-9813fe9/backups-fixed.png
[inserted-review-stable]: https://pub-423baa1e74ff457f9b976d8f9d801dc4.r2.dev/2026-12-12/app-usability-9813fe9/inserted-review-stable.png
[index-layer-real]: https://pub-423baa1e74ff457f9b976d8f9d801dc4.r2.dev/2026-12-12/app-usability-9813fe9/index-layer-real.png
[empty-designed]: https://pub-423baa1e74ff457f9b976d8f9d801dc4.r2.dev/2026-12-12/app-usability-9813fe9/empty-designed.png
[people-dark]: https://pub-423baa1e74ff457f9b976d8f9d801dc4.r2.dev/2026-12-12/app-usability-9813fe9/people-dark.png
[index-header-after]: https://pub-423baa1e74ff457f9b976d8f9d801dc4.r2.dev/2026-12-12/app-usability-9813fe9/index-header-after.png
[keyboard-insert-after]: https://pub-423baa1e74ff457f9b976d8f9d801dc4.r2.dev/2026-12-12/app-usability-9813fe9/keyboard-insert-after.png
[locked-rejected]: https://pub-423baa1e74ff457f9b976d8f9d801dc4.r2.dev/2026-12-12/app-usability-9813fe9/locked-rejected.png
[locked-collection-save]: https://pub-423baa1e74ff457f9b976d8f9d801dc4.r2.dev/2026-12-12/app-usability-9813fe9/locked-collection-save.png
[locked-settled]: https://pub-423baa1e74ff457f9b976d8f9d801dc4.r2.dev/2026-12-12/app-usability-9813fe9/locked-settled.png
[zoom-insert]: https://pub-423baa1e74ff457f9b976d8f9d801dc4.r2.dev/2026-12-12/app-usability-9813fe9/zoom-insert.png
