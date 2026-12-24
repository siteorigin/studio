---
id: health.checks-design
title: Health checks for accessibility, layout and components
summary: What the Project health warnings about contrast, headings, names, layout, fonts and component design mean.
aliases:
  - contrast warning
  - duplicate id
  - missing h1
  - sticky not working
  - font not loading
---

These findings are about how the site is designed and how people with a screen reader or keyboard get on with it. See [how to fix, tune or turn off a check](help:health.overview#fix) and [accessibility](help:health.accessibility).

## Contrast warnings {#contrast}

- **Colors too close to read**: two colors in Site styles fall below the ratio that keeps text readable. The finding gives both numbers and the palette. Change the color under **Colors** or **Elements** in Site styles.
- **Text too close to its background**: this element needs at least 4.5 to 1, or 3 to 1 when its text is large. Change the text or the background.
- **Text contrast that can’t be checked**: the text is on a picture with no overlay, a gradient one, or one too weak to be sure. Add a stronger solid overlay, or check it by eye.

## Heading warnings {#headings}

Choose **Show headings** to see the page's outline.

- **Pages with no main heading**: make the page's title a Heading 1. If the finding names a screen size, the title is hidden there.
- **Pages with more than one main heading**: keep the title as Heading 1 and make the others Heading 2.
- **Headings that skip a level**: for example, a Heading 4 right after a Heading 2. Use the next level down.
- **Post headings that skip a level**: the same, in the text of an entry.
- **Empty headings**: a heading with no words is still announced. Write it or remove it.

## Missing names and titles {#names}

- **Links with no name**: a link or a linked card has no words and no picture with alt text. Add some, or ask the assistant to give it an accessible name, which only screen readers say.
- **Buttons with no name**: type a **Label**, or ask the assistant for an accessible name if it shows only an icon.
- **Videos with no title** and **Embeds with no title**: say what each is.
- **Elements with the same HTML ID**: a link to that ID reaches only the first. Give each its own.

## Videos, embeds and maps that can’t be shown {#players}

- **Video addresses that can’t be played**: use the address of one YouTube or Vimeo video, or an MP4 or WebM file.
- **Embed addresses that can’t be shown**: use a full `https://` address that allows embedding. See [embeds](help:editing.links#embed).
- **Map places that can’t be shown**: enter an address, or the latitude and longitude.
- **Videos that start by themselves without muted or controls**: your own code plays a video that browsers refuse to start with sound, or that visitors can't stop. Add `muted` and `controls`.

## Layout warnings {#layout}

- **Sticky elements that can’t stick**: a box around the element hides what spills over, which also stops sticking. Set the **Overflow** of that box to **Clip**.
- **Positioned elements with nothing to hold them**: an element with an absolute position is placed against the whole page. Set the **Position** of the box around it to **Relative**.
- **Grid items wider than their grid**: an item spans more columns than there are. Lower its **Column span**, or add columns.
- **Boxes that can squeeze down to nothing**: a box measures its own width but has none to start from. Choose **Give it room**.
- **Elements placed where HTML doesn’t allow them**: browsers move such elements, so the page can look different from the editor. Move the element or change its tag.

## Font and style warnings {#styles}

- **Fonts the site doesn’t load**: a style names a font that isn't in the project, so visitors see another. Add the font, or choose one the site has. See [fonts](help:styles.fonts).
- **Fonts whose use can’t be checked**: a code component sets a font in a way Studio can't read, so the export may leave the font out. Name the font in a comment, as the finding shows.
- **Style values that can’t be used**: nothing is written for that style until you choose a value again.
- **Styles from groups the site doesn’t have**: an element has styles for when its group is hovered or focused, but it isn't in a group. Mark a box around it as an interaction group, or reset the styles.
- **Site styles the site doesn’t have**: a style, dark color or font setting refers to something missing. Choose another.
- **Text styles used as link colors**: a text style follows another text style, which it can't. Give it its own font, size and spacing in Site styles.

## Component design warnings {#components}

These are about components you made or changed:

- **Component variants that don’t exist**: the placement asks for a version the component no longer has, so its default shows. Choose another.
- **Component variant IDs that can’t be used**: the variant is ignored. Rename it with ordinary letters and numbers.
- **Component slots not placed**: a slot, an area for other content, is declared but isn't in the design. Place it or remove it.
- **A slot holds too much, or something it doesn’t take**: a problem to fix. Remove or move the extra content.
- **Component text not connected to a property**: words, a picture or a link are fixed in the design, so every copy has the same. Connect them to a property. If they are meant to be the same everywhere, start the layer's name with **Shared**.
- **Component styles not from the site’s styles**: a color or spacing is typed in, so it won't follow a change to Site styles. Choose a site style.
- **Component parts that are missing**: a card or picture repeats for each item of a list, but isn't one of the component's parts, so it can't be styled on a page. Turn on **Let each placement style this** for it. See [properties](help:components.properties).

See [properties](help:components.properties) and [slots](help:components.slots).
