---
id: design.select
title: Select things on the page
summary: Pick a section, the element inside it or what holds it, and use the canvas toolbar, right-click menu and keyboard.
aliases:
  - selection
  - click to select
  - parent element
  - selection toolbar
  - context menu
---

In **Edit**, a click on the canvas selects something so you can change it. The selection has an outline on the page, its row is marked in **Layers**, and its settings show in the **Inspector**.

## Select a section or something inside it {#click}

The first click selects the whole section. Click again on the same spot to go one step further in: from the section to a card in it, then to the card's heading. Once you are working inside a section, a click on another part of it selects that part at the same depth.

- **Go straight to the innermost element**: hold Cmd or Option (Ctrl or Alt on Windows and Linux) as you click.
- **Edit words**: double-click them. A double-click on something with no words to type selects it and shows its settings, unless you have hidden the right panel.
- **Pick an empty column or slot**: one click on its frame selects it, ready for **Insert** to fill.

If a click keeps selecting the wrong thing, select it by name in [Layers](help:design.layers). Links, menus and forms do not work while you edit. Switch to [Preview](help:design.preview) to use them.

## Select the parent, or step out of a selection {#parent}

To select what holds the current selection, do one of these:

- Press the Left arrow, with focus on the canvas and no text being edited.
- Choose a name in the path in the status bar at the bottom of the window. When the path is too long to fit, the names left out are in the **Parent elements** menu.
- In [Layers](help:design.layers), select the row it sits inside.

For a part of a placed component, you can also press Escape, choose the name after **in** on the toolbar above the page, or right-click and choose **Select** followed by the component's name.

For an element you placed yourself, on a page or in a collection's layout, Escape steps out one layer at a time: to the container around it, then the one around that. Pressed on whatever sits straight on the page, it clears the selection.

Selecting the parent is the way to change the space between items, because the gap belongs to the box that holds them.

## What the canvas toolbar buttons do {#toolbar}

When you select something, a toolbar shows in the strip above the page. Its contents depend on the selection:

- **Drag to move**: the grip at the start. Drag it to move the element.
- **Previous item** and **Next item**: step to the same part in the next card of a repeated list. They only change the selection.
- **Edit with AI…**: ask the assistant to change the selection.
- **Edit text**: start typing in the words on the page.
- **Show**: scroll back to the selection when it is out of view.
- **Inspect**: open the **Inspector** when it is hidden.
- **Move up** and **Move down**, or **Move left** and **Move right**: change places with a neighbor. The names follow how the items sit on the page.
- **Duplicate**: add a copy right after the selection.
- **Unlock**: shown on a locked element.
- **More actions**: the full menu, for the one element the toolbar names.

With several layers selected in **Layers**, the move buttons and **Duplicate all** act on all of them. **More actions** and a right-click on the page act on one and let the others go, so use **Actions** in **Layers** for the rest.

In a narrow window the buttons lose their words. For a single element, moving and duplicating go into **More actions**. A part of a placed component has fewer buttons, because its place is set by the component's design.

## What is in the right-click menu {#menu}

Right-click anything on the canvas, or choose **More actions** on the toolbar. The menu lists only what works for that element, in this order:

- Editing: **Edit text**, **Select** and the component's name for a part of one, **Inspect**, **Pin a note…**, **Edit with AI…** and **Try variations…**. For something a collection fills, there is also **Edit** and the entry's name, or **Open** and the collection's. Where a section lists several entries, **Edit an entry in** and the collection's name lets you choose one. A synced collection has **View** instead.
- Style: **Copy style** and **Paste style…**.
- Position: **Move up**, **Move down**, **Move within…**, changes to the layout and columns, **Wrap in Stack**, **Wrap in Row**, **Wrap in Grid** and **Ungroup**. See [moving and copying](help:design.move-and-copy) and [layout](help:design.layout).
- Clipboard: **Cut**, **Copy**, **Paste** and **Duplicate**.
- Reuse: **Create component…**, **Repeat as list…**, **Detach component**, **Save to personal library** and **Export component…**.
- **Delete**, showing and hiding, and **Lock** or **Unlock**.

The shared header and footer cannot be copied, duplicated or deleted, and what they hold can only change places with what is beside it. You can hide either one on a page in that page's settings. While you edit text, a right-click opens the writing menu for the words instead, with spelling suggestions.

## Move the selection with the keyboard {#keyboard}

With focus on the canvas and no text being edited:

- Down and Up arrows: select the next or previous neighbor.
- Right arrow: select the first thing inside.
- Left arrow: select what holds it.
- Escape: step out from a part to its component. For an element placed yourself, step out to its container, and clear the selection once there is none.
- Tab: move to the selection's toolbar. Left, Right, Home and End move between its buttons.

F6 moves between the panels and the canvas, and Shift+F6 goes back. For every key, see [keyboard shortcuts](help:start.shortcuts).

## Select several elements at once {#several}

Several elements are selected together in **Layers**, not on the canvas. Hold Shift or Cmd (Ctrl on Windows and Linux) as you click their rows. They must share a parent, but do not have to be next to each other. See [select several layers](help:design.layers#several).

## Why something cannot be changed {#blocked}

- **Locked against changes**: the element, or something around it, is locked. Choose **Unlock**.
- **It is part of a component**: the [Inspector](help:design.inspector) offers what this placement can change. The rest belongs to the design. **Edit everywhere…** opens it for a visual component of your own. For a theme's section, see [ways to change it](help:components.theme-sections#which-way).
- **It comes from an entry**: a card or row filled by a collection is [changed in its entry](help:editing.first-edits#named-entry).
- **Someone else is editing it**: in a live session, wait or choose **Take over**.
- **You are in Preview**: choose **Back to editing**.
