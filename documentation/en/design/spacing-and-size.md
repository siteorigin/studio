---
id: design.spacing-and-size
title: Set spacing, width, height and image cropping
summary: Change padding, margins, width, height and shape, drag them on the page, and choose how a picture fills its box.
aliases:
  - padding
  - margin
  - white space
  - full width
  - crop image in box
  - aspect ratio
  - too much space
---

These rows are in the **Spacing** and **Size** groups of **Style** in the **Inspector**. Choose a [screen size](help:design.style#sizes) first if the change
is for one of them.

## Add space inside or around an element {#padding-margin}

Padding is space inside an element, between its edge and its content. A background fills it. Margin is space outside it,
between it and its neighbors.

- **Vertical padding**: inside, at the top and bottom together. **Top** and **Bottom** under it set one side.
- **Side padding**: inside, on the left and right together. **Left** and **Right** under it set one side. On a section it is also the gap to the edge of the screen.
- **Space above** and **Space below**: outside, before and after the element.
- **Space left** and **Space right**: outside, on either side.

A single side wins over its pair when both are set for the same screen size. A pair set for one size, such as **Phone**, replaces a single side set only for **All sizes**. If changing **Side padding** moves only one side, the other has a value of its own. **Reset** that side’s row.
A picture or an icon has only the outside spaces. Put it in a container to give it padding.

Outside spaces can be negative, which pulls the element over its neighbor. Padding can’t.

Point at a spacing row to see its sides marked on the canvas with their size. To space out the items in a stack or grid,
set **Gap** on the container instead of a margin on each one. See [layout](help:design.layout).

## Fix a margin that seems to have no effect {#collapsed-margin}

When two margins meet above and below each other in normal page flow, browsers use the larger one and don’t add them
together. If you give a paragraph more **Space above** and nothing moves, the item before it may already have a larger
**Space below**. The same happens between a container and its first or last item when no padding or border separates them. A
negative margin is taken off the other one. Margins at the left and right never merge.

Point at the row. When the margin is absorbed, the canvas draws a line at the edge and names the margin that shows instead. You can:

- raise this margin above the other one
- lower or remove the other margin
- put both items in a vertical stack and use **Gap**, where spaces never merge

## Set padding and margins by dragging {#drag-handles}

Select the element in **Edit** and point at its edges. A handle on each side sets its padding, if it can have any, and the ones above and below it set the space outside.
Read the value beside the handle as you drag. It stops at your site’s spacing styles, so spacing stays consistent across pages. Hold Option (Alt on Windows and Linux) for an exact value.

The same handles set gaps, widths, heights, columns and picture sizes. For those, the keyboard steps and what each key does, see [dragging on the page](help:design.layout#handles).

If no handle appears, one of these is usually why. The rows in **Style** may still work.

- You are editing a **Container width**, or a component’s design with **Edit everywhere…**.
- The canvas is zoomed out and the element is small, or its neighbors are too close. Zoom in.
- The layer is locked, the project is read-only or the AI is working.
- It is part of a component, which shows only the handles its design allows.

## Set or limit the width {#width}

Containers and pictures have all three rows. Text has only **Max width**, and a button has **Width** and **Min width**. An icon has none: change its **Text size**.

- **Width**: **Fill** takes all the room there is, **Fit content** is as wide as its content needs, and **Auto** leaves it to the layout. You can also type a width.
- **Max width**: the widest it can get. The menu has your site’s page widths. This is the best way to keep lines of text short enough to read, because
  the element still shrinks on a small screen.
- **Min width**: the narrowest it can get. A large value can push content past the edge of a phone.

If a page scrolls sideways on a phone, look for a fixed **Width** or **Min width** in pixels and use **Max width** instead.

## Center a narrow block on the page {#center}

Select a container, set its **Max width** or **Width** so it is narrower than the space around it, then set **Placement** to **Centered**.
**Start** puts it back at the side where reading begins.

A heading, picture or button has no **Placement**. Put it in a container, with **Arrange** set to **Vertical stack**, and set **Align items** to **Center** there. A part of a component has **Placement** only if its design allows it.

**Placement** does nothing while the block fills its container. It moves the block, not the text in it. To center the
words, use **Alignment** under **Typography**. To center items in a stack or grid, use **Align items** or **Distribute** on the container.

## Set a height or keep boxes from collapsing {#height}

A container has all three rows, and a picture has **Height** and **Max height**. Text, buttons and icons have none, because their content sets their height.

- **Min height**: at least this tall, and taller when the content needs it. Use it for a hero, such as `80vh` for four fifths of the screen.
- **Height**: exactly this tall. Longer content can spill out, especially on a phone or with larger text.
- **Max height**: never taller than this.

Prefer **Min height** for anything holding text. `svh` and `dvh` are heights that allow for the address bar on phones.

## Keep a picture or box in a fixed shape {#aspect-ratio}

On a picture or a container, **Aspect ratio** sets the shape, and the height then follows the width. The choices are **Auto**, **Cinema 2.39:1**, **2:1**, **16:9**, **3:2**, **4:3**, **Square**,
**Portrait 4:5**, **Portrait 3:4**, **Portrait 2:3** and **Portrait 9:16**.

Choose **Custom** to type your own width and height, such as 5 and 7, up to 10000 each. The arrow keys step by 1, by 10 with Shift, and by 0.1
with Option (Alt on Windows and Linux).

Give every picture in a row of cards the same shape so the text under them lines up. If the shape doesn’t change, the box has both
a **Width** and a **Height**, which leave nothing for the ratio to decide.

## Choose whether a picture fills or fits its box {#image-fit}

**Image fit** decides what happens when a picture and its box have different shapes: it can fill the box and crop the rest, show the whole picture, stretch, keep its own size, or only ever shrink. The picture file isn’t changed.

See [what each choice does](help:media.edit-images#fit). To crop the file itself, see [cropping a picture](help:media.edit-images#crop).

## Keep a face or product in view when a photo is cropped {#image-focus}

When **Image fit** crops a photo to fill its box, **Image focus** sets the point that stays in view. Phones often crop differently, so you can choose **Phone** under **Edit styles for** and set another point there.

If the whole picture already shows, the focus makes no difference until you choose **Cover** and give the box an **Aspect ratio**. See [how to set the focus](help:media.edit-images#focus).

## Cut off or reveal content that spills out {#overflow}

On a container, **Overflow** says what happens to content larger than its box:

- **Visible**: it shows past the edge.
- **Hidden**: it is cut off at the edge.
- **Clip**: it is cut off at the edge too, and the box can’t be scrolled at all, even by a script.

Use **Clip** to keep a picture that grows on hover inside a rounded card. Be careful with text: with a fixed **Height**, cut-off words are
lost to visitors. Prefer **Min height**.
