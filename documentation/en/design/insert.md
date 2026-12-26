---
id: design.insert
title: Add sections and elements with Insert
summary: Search the Insert panel, use the plus buttons on the page, start an empty page and control where new things land.
aliases:
  - add block
  - add element
  - widget
  - plus button
  - patterns
  - blank page
---

Everything you can add to a page is in **Insert**, on the left. The same things are behind the **+** buttons on the canvas. See also [insert a section](help:editing.first-edits#insert).

## Find something in the Insert panel {#panel}

**Insert** has two tabs.

- **Sections**: whole bands of a page from your theme, such as a hero or a gallery. Choose a **Category** to narrow them. **Patterns** are ready-made groups of sections.
- **Elements**: **Column layouts**, **Basic elements** such as a heading or button, and the theme's **Blocks**, which go inside a section.

Type in **Search sections and elements** to search both tabs at once. Search finds names and related words, so "price" finds pricing. Use the arrow keys to move through the results and Enter to add the one highlighted. Escape clears the search.

Your own components are in **Components** and in the **+** list on the page. Themes you installed but do not use can show here too, marked with the theme's name. A guest in a live session sees only the site's own theme.

## See a section before you add it {#preview}

Point at a section to see a larger picture of it. It is added in its standard design. If it comes in others, such as a dark tone, choose one afterward under **Design** in the **Inspector**.

The picture uses your site's style. If one cannot be drawn, a sketch of the layout shows in its place.

## Choose where a new element lands {#place}

A click in **Insert** adds the item near the selection. Point at an item, or move to it with the keyboard, and a line on the page marks the place. For a section or a block, the larger picture beside the panel also says where it goes.

- A section goes after the section that holds the selection.
- An element goes inside a selected container or a component's slot. Otherwise it goes right after the selection.
- With nothing selected, a section goes at the end of the page, and an element goes in the last section that holds content.
- Where an element has nowhere to go, Studio puts it in a new section.

For an exact spot, drag the item from **Insert** onto the page. A line and a label show where it will land. To reach a place out of view, scroll as you drag, or hold the item near the top or bottom edge of the page. To drop it into **Layers** instead, hold it over the **Layers** button on the left until the panel opens. Press Escape to cancel. **Patterns** can only be clicked, not dragged.

One **Undo** takes back what you added.

## Use the plus buttons on the page {#plus}

Point at a section, or select it. A **+** at its top edge adds a section above, and one at its bottom edge adds a section below. A **+** inside a selected container, or an empty one you point at, adds an element in it.

A short list opens with what fits there. Type to search it, use the arrow keys and press Enter. It lists only what fits. If your search finds nothing, choose **Open Insert** for everything. The button is also there when nothing fits, unless the place is full. The buttons show in **Edit** only.

## Add something from the keyboard {#command-menu}

Press Cmd+K (Ctrl+K on Windows and Linux) and type a name, such as "gallery". Each result says where it will go. Press Enter to add it. See [the command menu](help:start.command-menu).

## Start an empty page {#empty-page}

A page with no sections shows **Your first section** between the header and footer, with a few layouts from your theme. Nothing is added until you choose one.

- Choose a layout to add it.
- **Browse all sections** opens **Insert**. It reads **Add a section** when the theme offers no layouts here.
- **Write with AI** asks the assistant for a first draft, when the assistant is available.
- **Paste** shows when you have copied something that can go there.

## Why an item cannot be added here {#refused}

Point at the item to see why it cannot go where a click would put it. While you drag, the reason shows on the page. Common ones:

- **A slot takes only some things**: a component can limit what goes in it, and how many. Select a different place.
- **The place holds only inline content**: a paragraph or span container takes only inline text, buttons, links and icons. Other items go after it where they can.
- **Order styles**: when elements have an **Order** style, you cannot drop an item in some spots at this size.
- **An index with a ready-made layout**: **Insert** has only **Design index**. Choose it to start a design of your own.

Sometimes an item is added, but not where you expected:

- **The section has no place for extra content**: a ready-made section keeps its own parts, so your element goes after it.
- **The shared header or footer is selected**: **Insert** does not add to them, so the item goes on the page. See [header and footer](help:site.header-and-footer).

## Replace the sample words in a new element {#sample-words}

New elements start with sample words, such as "New heading", "Write something here." and "Add a caption." Replace them, or delete the element. [Project health](help:health.overview) points out the ones you leave. A new **Button** has no link, and a button without one is left out of the published site until you [give it a link](help:editing.links).

## Make your own version of a theme section {#duplicate}

Right-click one of your site theme's sections or blocks in **Insert** and choose **Duplicate…**. Other installed themes don't offer it here. Studio makes a component of your own from it, and sections you have already placed stay as they are. A section made with code, as all of Foundation's are, says **Make an editable copy…** instead and needs [Developer mode](help:code.developer-mode). See [how the editable copy works](help:components.theme-sections#editable-copy).
