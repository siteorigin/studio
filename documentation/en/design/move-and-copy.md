---
id: design.move-and-copy
title: Move, copy and delete content
summary: Drag or step elements to a new place, copy them between pages and projects, duplicate, cut and delete.
aliases:
  - copy and paste
  - duplicate a section
  - copy section to another page
  - drag and drop
  - remove a section
---

These work on a section, an element or [several layers together](help:design.layers#several). Each one is a single change that **Undo** takes back.

## Move an element by dragging or with keys {#move}

- **Drag**: select it and drag the grip on its outline or at the start of the toolbar. A line shows where it will land. It can go beside its neighbors, into another container or into a slot. To go further than you can see, scroll as you drag, or hold it near the top or bottom edge of the page. Press Escape to cancel.
- **Step**: press Shift+Cmd+Up or Down (Ctrl+Shift+Up or Down on Windows and Linux), or choose **Move up** or **Move down**. For elements side by side, the canvas calls them **Move left** and **Move right**.
- **Jump**: right-click and use **Move within…** to put it before any neighbor or **To the end**. In **Layers**, **Move into…** puts it in another container or slot, or at the top level of the page.

You can also [drag rows in Layers](help:design.layers#drag), which is easier on a long page. To reorder cards or questions inside a section, see [reorder its list](help:editing.first-edits#reorder-list).

## Move a section to another page {#move-to-page}

1. In **Layers**, right-click the section and choose **Move to page…**.
2. Choose the page.

The section goes to the end of that page, which opens with it selected. One **Undo** puts it back. Only whole sections can move this way. If a link now goes to a section that is not there, Studio tells you, and [Project health](help:health.overview) lists it so you can point it at the new page.

## Copy a section or element to another page {#copy}

1. Select the whole section or an element you placed. A part of a ready-made section cannot be copied alone.
2. Press Cmd+C (Ctrl+C on Windows and Linux), or right-click and choose **Copy**. If you selected a part of a section, Cmd+C copies the whole section.
3. Open the other page and select what it should go after.
4. Press Cmd+V (Ctrl+V), or choose **Paste**.

With nothing selected, a section goes at the end of the page and an element goes in the last section that holds content. The copy has the content as it was when you copied it. Afterward the two are separate, so a change to one leaves the other alone. To keep them the same, [make a component](help:components.create).

**Paste** works in **Edit**, not in **Preview**. You can copy only from a page. In a component's design or a collection's layout, use **Duplicate**.

## Cut something and put it elsewhere {#cut}

Press Cmd+X (Ctrl+X), then paste where you want it. The element is removed from the page at once and stays on the clipboard. **Undo** puts it back. A part of a placed component, anything locked, and the shared header and footer cannot be cut. **Cut** is missing in **Content** mode and for guests in a live session. You can cut only from a page. In a component's design or a collection's layout, use **Move into…** in **Layers**.

## Copy between two projects {#between-projects}

A section or element you copy can be pasted only in the same project, and only until you close it. If Studio says nothing was pasted, copy it again.

For another project, use one of these:

- **Copy component** in the **Component** section of the **Inspector**, then paste in the other project. A theme's component needs the same theme there.
- **Save to personal library**, which keeps a component of your own for every project. See [share components](help:components.share).
- **Export component…**, which saves a component of your own as a file.

To move a section or element, [make it a component](help:components.create#from-page) first. The library and the file don't take a theme's own component.

You can also paste a section copied in Webflow's Designer, or a piece of HTML. See [paste from Webflow](help:importing.webflow).

## Duplicate a section or element {#duplicate}

Press Cmd+D (Ctrl+D), or choose **Duplicate** on the toolbar. The copy goes right after the original and is selected. With several layers selected, the copies go together after the last one.

## Delete a section or element {#delete}

Select it and press Delete or Backspace, or right-click and choose **Delete**. What it holds goes too. A message with **Undo** shows for a moment, and Cmd+Z (Ctrl+Z) works after that. To bring back something you deleted long ago, look in [version history](help:history.versions).

To take a section off the page for a while, [hide it](help:editing.screen-sizes#visibility) and keep its content.

You cannot delete the shared header or footer. Hide either on a page in [that page's settings](help:site.page-settings). A locked element, or one that holds a locked element, must be unlocked first.

## Copy the look and not the content {#style}

Right-click the element whose look you want and choose **Copy style**. Right-click the other and choose **Paste style…**, then choose what to paste. Its words and pictures stay as they are. See [reuse styles](help:design.reuse-styles).

## Why a command is unavailable {#unavailable}

- **Already first** or **Already last**: there is no neighbor on that side.
- **Part of a component**: a component's design sets the place of its parts. In a visual component of your own, use **Edit everywhere…**. For a theme's section, see [ways to change it](help:components.theme-sections#which-way).
- **Locked**: choose **Unlock** first.
- **Not in the header or footer**: what the shared header and footer hold can only change places with what is beside it.
- **The clipboard is empty**: copy a section or element first.
- **Its Order style keeps it out of here at this size**: change **Order** under [Layout](help:design.layout#items).
- **The page isn't answering**: drop the element in **Layers** instead.
