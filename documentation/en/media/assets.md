---
id: media.assets
title: Find and organize files in Assets
summary: Search, sort, group, rename, replace and remove the pictures, videos, recordings, documents and fonts in your project.
aliases:
  - media library
  - media manager
  - file manager
  - uploads
  - delete unused images
  - image folders
---

**Assets** holds every file your site can use: pictures, videos, recordings, documents and fonts. The files are copied into your project, so the originals elsewhere on your computer can move or go without affecting the site. To bring files in, see [adding files](help:media.import).

## What the tabs and tools in Assets are for {#tabs}

Open **Assets** and choose a tab:

- **Images**: photos, drawings and SVG files.
- **Videos**: clips the site plays in its own player.
- **Audio**: recordings the site plays in its own player.
- **Documents**: files visitors download or open, such as a menu. The tab says **Docs** when there is little room.
- **Fonts**: your own font files. See [fonts](help:styles.fonts).

The button beside the title adds files of the kind you are looking at: **Add images**, **Add videos**, **Add audio**, **Add documents** or **Add fonts**. A warning mark on a tab means a file in it is missing or damaged.

On the **Images** tab, **Expand** widens Assets across the editor so you can work through many pictures. The details of a picture then open beside the grid. Choose the button again to go back, or press Esc, which closes an open picture first.

The title is a menu too. It switches from the project to a [connected media host](help:media.hosts). Guests in a live session don't have the Assets panel.

## Search for a picture or file {#search}

Type in **Search** on the **Images** tab. It looks at the name, the original file name, the format, your private note and the suggested alt text. Type several words in any order to narrow the results. Capital letters and accents don't matter.

The other tabs have a search field of their own, such as **Search videos**.

If nothing matches, Studio offers a button for each thing that is hiding results, such as **Clear search**, **Clear series** or **Show every format**.

With the focus on a picture in the grid, the arrow keys move between pictures, Home and End go to the first and last, Enter opens one, and Space starts selecting.

## Change the order or view of the library {#view}

Use the sort menu on the **Images** tab to choose:

- **Newest first** or **Oldest first**
- **Name (A–Z)** or **Name (Z–A)**
- **Largest first** or **Smallest first**
- **Type**

The same order is used where you pick a picture in the **Inspector**. The other tabs offer **Newest first**, **Name (A–Z)**, **Largest first** and **Smallest first**.

**View** changes how pictures are drawn:

- **Grid**: pictures with their names.
- **List**: a row for each picture with its dimensions, file size and format.
- **Compact**: small pictures only.

Studio remembers the view for each project on this computer.

## Filter pictures by format, group or series {#filter}

Choose **Filter** on the **Images** tab:

- **Format**: **All**, **Photos**, **Vectors (SVG)** or **Animated**.
- **Group**: one of your own groups. This appears once you have made one.
- **Series**: pictures named alike apart from a number at the end, such as "Kitchen 1" and "Kitchen 2". This appears when the library has such a run.

**Clear filters** shows everything again.

Above the pictures, a second set of choices appears when it applies:

- **Unused**: pictures nothing on the site shows.
- **Missing**: pictures with a missing or damaged file.
- **Unchecked**: pictures whose alt text was written by AI and that you haven't confirmed. See [checking alt text](help:media.alt-text#automatic).

## Put pictures into groups {#groups}

A group is a label that helps you find pictures. It is only for the editor and never appears on the website. One picture can be in several groups.

To group several pictures:

1. Choose **Select images** and select the pictures.
2. In **Put in group**, choose a group or type a new name.
3. Choose the button that adds them. It names what it will do, such as **Add to new group**.

You can also add groups to one picture in its details, and after an import the message offers **Add to a group**.

To rename or delete a group, choose it under **Filter**, then **Rename group** or **Remove group**. Removing a group leaves its pictures in Assets. To take pictures out of one group, select them while that group is showing and choose the **Take out of group** button, which shows the number selected. For one picture, remove the group in its details.

A group name can have up to 60 characters, and two groups can't share a name. A picture can be in up to 50 groups.

## Select several pictures at once {#select}

Choose **Select images**, then select up to 100 pictures. **Select all** takes the pictures showing now, so a search or filter narrows what it selects. It reads **Select all shown** when some you selected earlier are hidden, and those stay selected. If that would come to more than 100, search or filter first. You can't select pictures in a read-only project.

With pictures selected you can:

- add them to a group or take them out of one
- choose **Convert** to [change their format](help:media.edit-images#convert)
- choose **Remove** to delete the ones nothing uses

**Convert** and **Remove** show how many pictures they affect. Neither works while the [design is locked](help:together.content-mode#blocked).

Pictures in use are kept. If you selected pictures and then changed the search or filters, the hidden ones are not changed until you show them again. Choose **Done** to finish.

## See picture details, name and private note {#details}

Select a picture to see its size, format and original file name. The details also hold:

- **Name**: what Studio calls it, up to 120 characters. This is for you, and it can't be empty.
- **Suggested alt text**: filled in for you when you place the picture. See [describing pictures](help:media.alt-text).
- **Private note**: helps you and the AI pick images, in up to 500 characters. Visitors never see it.
- **Groups**: the groups it belongs to.

A photo from the stock photo search also shows its credit and license.

If AI features are on, **Use in AI chat** attaches the picture to your next message. This sends its ID and name. The picture itself stays on your computer.

## Place a picture on the page {#place}

There are three ways:

- Drag a picture from **Assets** onto the page. Drop it on an existing image to replace that image, or between elements to add a new one. Press Esc to cancel.
- Open the picture in Assets and choose **Place on page**, or **Add as new section** when that is what's offered. The text beside the button says where it will go.
- Start from the page and [replace the picture there](help:editing.first-edits#replace-picture). In its image field you can also drop a file from your computer, import one or search for a stock photo. If a picture is open in Assets, the list offers it first as **Use** and its name, marked **Selected in Assets**.

The first two work in Edit with a page open, not in Preview, while the AI is working or while you edit a component or collection layout. While the [design is locked](help:together.content-mode#blocked) you can put a picture in an image that is already on the page, but you can't add a new image. In a read-only project you can't place pictures at all. A picture with a missing file can't be placed until you repair it. If you remove a picture from a place, it stays in Assets.

What happens to the alt text depends on how you change the picture:

- **Dragged from Assets**: the new picture's suggested alt text replaces the old words. If it has none, the alt text is left empty. **Decorative image** is turned off.
- **Chosen in the Inspector**: the new picture's suggested alt text is used if it has one. If not, Studio keeps words you wrote yourself and asks you to check them. Edit **Alt text**, or choose **It still fits**.

## Find where a file is used {#where-used}

Open the file in Assets. A picture says **Used in** with the number of places, or that it isn't used anywhere yet. A document lists the places it is **Linked from**, and a video or recording the places it plays in. Choose a place to go there. It can be an element on a page, the shared header or footer, a component, a post or **Site settings**.

A place marked **Part of the theme** is a theme component's own starting picture. You can't edit it there, so change it with **Replace everywhere…**.

Long lists show the first few places, with a button for the rest.

A video or recording can also be the target of a link, so visitors can download it. Its list then says which places are a **Player** and which are a **Link**.

To check what a file is, play it: open a video or recording in Assets and use the player in its details.

## Replace a file everywhere it is used {#replace}

Choose the option that matches what you have:

- **Replace file…** puts a new version from your computer in its place, up to 25 MB. Every use follows. A picture can be replaced with a JPEG, PNG, WebP, GIF, AVIF or SVG, and any other file with one of the same kind. See [what changes with the file](help:media.assets#replace-effects).
- **Replace everywhere…** swaps a picture for a different one in Assets. The swap happens as soon as you pick the new picture. If you choose **Import a replacement…**, a single file is usually used right away too. To swap only some places, see [replacing a picture in chosen places](help:media.assets#replace-some).
- **Switch to another video…**, **Switch to another recording…** or **Move to another document…** does the same for the other kinds of file. Choose the other file, then confirm with the button below. The option appears when the file is in use and Assets has another of that kind that isn't missing.

To replace a picture with a HEIC or TIFF photo, or one over 25 MB, use **Add images** first, then **Replace everywhere…**.

While the [design is locked](help:together.content-mode#allowed) you can only use **Replace everywhere…**. The picture must be used in only one place, as an image on a page or in the shared header or footer. A post's picture, a background or a sharing image doesn't count. If the editor's sample shop shows the picture too, **Replace everywhere…** changes only the place on the page. Unlock the design for the rest.

You can undo a replacement. The change reaches the live site the next time you publish.

If a synced collection entry uses a video, recording or document, you can't switch it here. Change the entry at its source, or [detach the collection](help:content.sources#detach) first. **Replace file…** still works.

## Replace a picture in chosen places only {#replace-some}

When a picture is used in more than one place, you can swap it in some of them and leave the rest:

1. Open the picture in **Assets** and choose **Replace everywhere…**.
2. Choose **Choose places…** before you pick a picture. Without this step, picking one changes every place at once.
3. Every place you can change starts ticked. Clear the ones that should keep the old picture.
4. Pick the new picture, or choose **Import a replacement…**.
5. Read the line above the button, which says how many places will change. Then choose the **Replace in** button.

**Every place instead** goes back to replacing them all. A place you can't tick can only be changed along with all the others. You can undo the replacement.

## What stays and what changes when you replace a file {#replace-effects}

After **Replace file…**:

- **Name**: stays if you typed your own. A name that came from the old file changes to match the new one.
- **Groups and private note**: stay.
- **Suggested alt text**: is cleared, because it described the old picture.
- **Alt text on the page**: each place keeps its words.
- **Crop and rotation**: carry over when they fit the new picture. If they don't, Studio clears them and says so.
- **Stock photo credit**: goes, because it belonged to the old photo.

After **Replace file…** or **Replace everywhere…** on a picture, its details list the places where the alt text may no longer fit, under **Check the alt text**. Choose a place to go there and edit it. Where a place has no alt text, you can choose **Write with AI** in the list if AI features are on. Choose **Done** when you have checked them all.

An SVG used as an icon can only be replaced with another SVG.

## Delete files you no longer use {#remove}

Open an unused file and choose **Remove image**, **Remove video**, **Remove recording** or **Remove document**. Studio doesn't let you remove a file that is still in use, so nothing on the site is left empty. Replace it or take it out of the places listed first. If a synced entry uses a video, recording or document, change the entry at its source, or [detach the collection](help:content.sources#detach).

To clear out many pictures, choose **Unused** on the **Images** tab. Look through them first: a picture you plan to use later counts as unused. Then choose the button that removes them, such as **Remove all 12**. They go at once, without a question first.

You can't remove files while the [design is locked](help:together.content-mode#blocked).

You can undo removing files. Removing a file here doesn't free disk space right away, because Undo still needs it. See [freeing space](help:media.assets#storage).

## Repair a missing or damaged picture {#missing}

If a file was moved, deleted or changed outside Studio, the **Missing** filter shows it, and its details say **File missing**, **Original missing**, **Original damaged** or **Original changed**.

- **Locate file…**: find the same file on your computer. If you pick a different picture, it shows everywhere the old one was used. You can undo that.
- **Make the copy again** or **Make copies again**: rebuild the smaller versions when only those are affected.
- **Replace everywhere…**: use another picture instead.

**Original changed** means the file in the project folder was edited or swapped outside Studio. Decide which picture you want:

- To keep the new one, choose **Replace file…** and pick that edited file.
- To go back, restore a [saved version](help:history.versions). Or move the changed file out of the project folder, then choose **Locate file…** and pick the original.

You can't export the site while a picture it uses has a missing, damaged or changed original, or while a smaller copy it uses is missing or damaged.

## See and free up project storage {#storage}

At the bottom of Assets, **Storage** shows how much space the project's files take. Open it to see:

- **In Assets**: files in the library. Counts include the smaller copies Studio makes.
- **Kept for Undo**: files you removed that Undo can still bring back.
- **Undo history**: the steps themselves.
- **Versions**: saved versions, which you delete in [History](help:history.versions).

When there is something to clear, a **Free** button shows how much. Clearing deletes the removed files for good and can't be undone. Your site doesn't change.

**You can lose more Undo steps than the removed files need.** Studio drops steps from the ends of the history only. Every Undo step from the oldest up to the newest one that needs a deleted file goes, and so does every Redo step from the first one that needs a deleted file onward. That includes edits that have nothing to do with the files, and it can be all your steps.

The designs Studio keeps for recent AI replies can go too, if they use a deleted file. You can then no longer [branch](help:ai.branches-and-variations) from those replies.

Choose the button to see which steps go, and how many replies lose their design. Then choose **Free** again to confirm, or **Cancel** to keep them. See [how far back Undo goes](help:history.undo-and-steps#limits).

You can't do it in a read-only project, while the AI is working or while Project health has file conflicts to resolve.
