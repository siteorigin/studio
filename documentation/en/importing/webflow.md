---
id: importing.webflow
title: Paste a Webflow section or HTML into a page
summary: Copy a section from Webflow's Designer, or a piece of HTML, and paste it as elements you can edit.
aliases:
  - copy from Webflow
  - paste HTML code
  - Webflow Designer
  - HTML snippet to elements
---

You can copy part of a design from Webflow, or part of a page's HTML, and paste it into the page you are editing. It becomes ordinary elements, added as one change you can undo. To move a whole Webflow site, see [Move a Webflow site](help:importing.other-sites#webflow).

## Copy a section from Webflow's Designer {#webflow}

1. In Webflow's Designer, select a section or element and copy it.
2. In Studio, open the page and select where it should go.
3. Choose **Paste a Webflow section…** from the command menu.
4. Paste into the box.

You can also paste on the canvas with ⌘V (Ctrl+V on Windows and Linux).

Containers, headings, paragraphs, lists and images come across, with the layout, spacing, type, color, background, border and corner styles of their classes. Images are downloaded into Assets, so the page needs nothing from Webflow.

These are left out: buttons and link blocks, embeds, forms, components (which Studio's note calls symbols), interactions, and the styles of combo classes, states and breakpoints. Check the result at [other screen sizes](help:editing.screen-sizes). A note after the paste says what was left out.

## Turn copied HTML into elements {#html}

1. Copy the HTML from a website's source, a prototype or a design tool.
2. Open the page and select where it should go.
3. Choose **Import…** from the File menu, then **Paste HTML…** under **Design and pictures**.
4. Paste into the box.

You can also paste HTML code on the canvas with ⌘V (Ctrl+V on Windows and Linux).

Sections, containers, headings, paragraphs, lists, quotes, figures, links, buttons, images and rules become elements. Only styles written in each element's own `style` attribute are kept, so a page styled by a separate stylesheet arrives plain.

Images come in empty, so pick each picture in the Inspector. An image copied from this project's own pages keeps its picture. Scripts, frames, embeds, video, audio, drawings written as code (SVG) and event handlers are removed. Forms and background pictures are left out. Nothing is downloaded or run.

To keep custom HTML as it is, [write it as code](help:code.custom-code) instead.

## When a Webflow or HTML paste is refused {#errors}

- **That isn't content copied from Webflow's Designer**: copy the element in the Designer itself, not from the published page.
- **Damaged, or holding no elements**: copy it in Webflow again.
- **Too large, too many elements or too much text**: copy a smaller part of the page and paste the parts one after another. [The limits](help:importing.webflow#limits) are below.
- **Nothing can be added**: what you copied holds only things that are left out, such as an embed.
- **No place to put it**: open a page, or select where the section goes.
- **The project cannot be changed now**: a project open read-only takes no paste, and one the AI is changing takes it once the AI is done.
- **The design is locked**: unlock design editing first.
- **You joined a live session to view or to edit words**: only the host and collaborators can paste.
- **Only images were copied, and none could be added**: a section with other content is still pasted, with those images left out and a note that says why. A collaborator in a live session cannot add images to Assets, so the host should paste a section that needs them.

## How much Webflow content or HTML fits in one paste {#limits}

The same limits apply to a Webflow section and to HTML:

- **Copied content**: about one million characters, code included.
- **Elements copied**: up to 4,000, nested up to 40 levels deep.
- **Text**: up to 16,384 characters in one text, and 65,536 in all.
- **Elements made**: a paste is one change of up to 240 steps. Each element takes one step, and one more for things such as a picture, a tag other than its usual one, or a button's link. Around 100 to 200 elements fit.

When a paste is over a limit, nothing is added to the page. Copy a smaller part, such as one section at a time.
