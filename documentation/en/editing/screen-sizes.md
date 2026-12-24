---
id: editing.screen-sizes
title: Check a page at different screen sizes
summary: Compare a design’s pictures before starting, then test your own content at phone, tablet and desktop widths.
aliases:
  - mobile preview
  - responsive design
  - device sizes
---

Before you start a site, use **Preview** on a recommended design to see its available pictures.
In an open project, use **Preview width** to see how your own content fits, or run a layout check
in **Project health**.

## Preview a design before starting {#designs}

On the Welcome screen, choose **Preview** on a recommended design to open it in **Themes**.
Choose a page if there is a choice. When the pictures are available, use **Desktop**, **Phone** or **Side by side**.
A picture may show only the top of the page. To check your own text or try the links, open a project with that design.

## Preview a page at phone and tablet widths {#preview}

1. Open the page in your project. Choose **Preview** on the toolbar to try the menu and links as a visitor.
2. Choose a preview width on the toolbar. Use **Phone** (390 pixels), **Tablet** (834), **Desktop** (1280)
   or **Wide desktop** (1920). You can also enter a width in pixels to try a size in between.
   From the keyboard, press Shift+Cmd+H (Ctrl+Shift+H on Windows and Linux) for the next narrower size and
   Shift+Cmd+O (Ctrl+Shift+O) for the next wider one.
3. For a responsive view of a site page, open **Zoom** (or **Zoom and preview colors** in a narrow window)
   and choose **Compare sizes**. Check the desktop, tablet and phone views together. Look for text that gets cut off or feels too small for comfortable reading on mobile.

Changing the width shows how the page fits. Zoom scales the view. A width alone cannot tell you how the page
behaves on a particular device, so try the site on a real phone too.

## Hide a section without deleting it or show a hidden section {#visibility}

1. Open the page in **Edit**. In **Layers**, find the section you want to hide, such as a gallery.
2. Right-click the section’s row and choose **Hide at every size**. The row stays in **Layers**.
3. Choose **Preview** and [check the page at different widths](help:editing.screen-sizes#preview).

To bring the section back, select **Edit**, right-click its row in **Layers** and choose **Show at every size**.
Both commands replace any visibility choices you made for individual sizes.

To hide a section on phones alone, switch the preview width to **Phone** in the editor.
Right-click the row and choose **Hide on phone only**. Check the desktop view too.
These commands are missing for a locked layer and for the shared header and footer.

## Adjust text just for phones {#phone-text}

1. Choose **Edit** and select a heading whose text size you can change.
2. In the **Inspector**, open **Style** and choose **Phone** under **Edit styles for**.
   Choosing **Phone** on the toolbar does this too, and shows a pencil on the button.
   Typing or dragging a narrow width does not: it leaves **All sizes** selected, so a change would reach every screen.
3. Under **Typography**, adjust **Text size**. Check the result at tablet and desktop widths too.

**Edit styles for** also has **Tablet** (768 to 1023 pixels), **Desktop** (1024 and wider) and **Wide** (1440 and wider).
A wide screen uses your **Desktop** changes unless **Wide** has its own.

Choosing **All sizes** leaves the phone change in place. To undo just that change, choose **Phone** again
and use **Reset** beside **Text size**.

## Check reading order when stacking images and captions on a phone {#reading-order}

**Layout** → **Order** changes the visual order of items in a grid or row. A phone override leaves the source order in **Layers** unchanged. Screen readers and keyboard focus can still follow that original order.

1. In **Layers**, expand the parent and check the sequence of its children. For a comparison, put each image immediately before the text describing it.
2. To change the source order, use **Move up** or **Move down** on a child layer where available. A move affects every screen size. Check for existing **Order** overrides as well.
3. Check phone and desktop layouts in **Preview**. Tab through interactive items. Use a screen reader to check the sequence of images and descriptions too.

## Check for layout problems {#check}

Open **Project health** from the command menu. Under **Responsive layout**, choose the page and select
**Check responsive layout**. Studio checks that page at phone, tablet and desktop widths. Look for content
past the edge, overlapping elements, clipped text, small tap targets, poor contrast and missing pictures.

The check runs when you ask. After making changes, select **Check again** to see the latest result.
