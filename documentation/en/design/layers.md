---
id: design.layers
title: Use the Layers panel
summary: Find, select, rename, reorder, hide and lock everything on a page from its outline of layers.
aliases:
  - layers panel
  - page structure
  - navigator
  - element tree
  - z-order
---

**Layers** lists everything on the page as a tree, in reading order. Open it from the panel buttons on the left. It has three groups: **Shared header**, **Page content** and **Shared footer**. The name at the top is the page you are on. Choose it to go to another page.

## Find a layer by name {#find}

Type in the find field at the top, which says how many layers it searches. It matches a layer's name, its type and the words in it, opens the layers that hold a match and counts the matches. Press Escape to clear it and get the tree back as it was.

You cannot drag layers while the find field has words in it. Clear it first.

With the tree focused you can also type the first letters of a name to jump to it.

## Open and close branches of the tree {#fold}

Choose the arrow beside a row to open or close it. From the keyboard, Right arrow opens a row and Left arrow closes it. To do every row at once, open **Layers options** and choose **Expand all** or **Collapse all**.

If you close a row that holds the selection, the row itself becomes the selection.

## Select several layers together {#several}

- Shift-click a second row to select everything between the two.
- Cmd-click (Ctrl-click on Windows and Linux) to add or remove one row.
- Press Shift with the Up or Down arrow to extend the selection.
- Press Shift+Home or Shift+End to select up to the first or last layer beside it.
- Press Cmd+A (Ctrl+A) to select every layer beside the current one.
- To pick layers that are apart, press Cmd (Ctrl) with the Up or Down arrow to move without selecting, and Space to add or remove a row.

A bar at the foot of the panel says how many are selected and has an **Actions** menu. Moving, copying, duplicating, wrapping, pasting a style, **Edit with AI…** and deleting then act on all of them as one change, which one **Undo** takes back. Hiding, showing and locking work on one layer at a time. To act on all of them, use **Actions** or right-click one of the selected rows. On the canvas, **More actions** and the right-click menu act on a single layer.

If one of them is locked or holds a locked layer, they can't be moved, wrapped, cut or deleted together. You can still duplicate them. On a page you can also copy them and paste a style onto them. Press Escape to keep only one.

Only layers that share a parent can be selected together. Layers in the shared header and footer, slots, and the parts of a component are picked one at a time.

## Rename a layer {#rename}

Double-click a row, or select it and press F2. Type a name of up to 60 characters and press Enter. Escape cancels. You can also use **Layer name** under **Advanced** in the **Inspector** for a placed component.

A layer without a name of its own takes one from its type or its words. To go back to that, clear the name. Names help you find things in Studio. Visitors do not see them.

## Drag a layer to another place {#drag}

Drag a row between two others to put it there, or onto a container to put it inside. A line or highlight shows where it will land. With several layers selected, dragging one moves them all. Hold a drag over a closed row for a moment and it opens.

You can also drag an item from **Insert** onto a row or a slot, which helps when the place is hard to reach on the page. Hold it over the **Layers** button on the left until **Layers** opens in place of **Insert**, then carry on to the row.

A locked layer cannot be dragged, nor can one in the shared header or footer. In a live session, viewers and copy editors cannot drag, rename or hide layers.

Without a mouse, right-click the row (or press Shift+F10) and use **Move up**, **Move down**, **Move within…** or **Move into…**. See [move and copy](help:design.move-and-copy).

## Hide or show a layer at one screen size {#eye}

Use the eye on a row. A click hides the layer at every size, and a click on a hidden layer shows it again. If only the size on the canvas hides it, that size alone is changed. For one size, right-click the row and choose **Hide on phone only**, or the same command for the size on the canvas. A badge on the row names the sizes that hide it. The eye shows on the row you point at or have selected, not while several are selected.

If a layer above hides this one, the row is dimmed and has an arrow in place of the eye. Choose the arrow to select the layer that hides it. In a collection's layout, a closed eye can also mean that the part is hidden for the entry you are viewing, because of a condition.

A hidden layer keeps its row and its content. From the **Inspector**, see [show or hide at one screen size](help:design.states-and-visibility#hide-by-size). If something is missing, [find what is hiding it](help:design.states-and-visibility#find-hidden).

You cannot hide a locked layer, a layer in the shared header or footer, or a part of a component this way.

## Lock a layer so nothing changes it {#lock}

Lock a layer to stop yourself changing or deleting it by accident. Right-click the row and choose **Lock**. A locked layer, and everything in it, cannot be changed, moved or deleted, by you or by the assistant. A layer that holds a locked one cannot be deleted until you unlock what is inside.

Choose **Unlock** in the same menu, on the canvas toolbar or in the **Inspector** to work on it again. You can still copy a locked layer. Locking is a safeguard in Studio and does nothing on the published site.

## Fill a slot from Layers {#slots}

A slot is a place in a component for content of your own, such as the **Primary** area of a Split layout. It has a row of its own under the component, whether it is empty or not. Select the row, which then says **Adding here**, and choose something in [Insert](help:design.insert). It goes after anything the slot already holds. Slots in the shared header and footer have no such row. You can also drag a layer onto the slot's row.

## See a page's headings in Layers {#headings}

Choose **Headings** at the top of **Layers** to list the headings of the page, the shared header and the shared footer, in order. In a collection's layout it lists the layout's own.

- Choose a heading to select it on the page.
- **Go to warning** jumps to a heading with a problem. If the problem is only at one screen size, the canvas changes to that size.
- **Make Heading 2**, or the level it suggests, puts a level right. If the page has no main heading, **Make** with a heading's words and **Heading 1** may be offered at the top. Changing a level doesn't change how a heading looks, except for a subheading inside rich text.
- **Change in** and a section's name shows for a heading whose level is set by its section. It opens the setting, and **Back to** and the heading's words returns you.

If what you selected isn't a heading, a badge such as **In selection** or **Before selection** marks the closest one.

The list leaves out headings written in custom code. While you edit a component, **Headings** is missing. For what makes a good outline, see [accessibility](help:health.accessibility#headings).

## Layers shows a note instead of the tree {#no-tree}

- **The index of a collection uses a ready-made layout**: there are no layers to edit. Choose **Index settings** to change it.
- **The index has a design of its own**: choose **Edit index design** to open its layers.

If a collection has no entries, the note is on the canvas and **Layers** still lists the layout. See [collection layouts](help:content.layouts).

## What the marks on a row mean {#marks}

- **Hidden**: the sizes at which the layer is hidden.
- **Paintbrush**: the layer has style changes of its own.
- **An entrance name**, such as **Fade**, or **No entrance**: its entrance animation differs from the one the site uses.
- **Padlock**: it is locked.
- **Conditions**: it shows only when a condition is met.
- **A dot**: the component was made in this project.
- **H1 to H6**: a heading's level, on headings you have not renamed.
