---
id: design.backgrounds
title: Add background colors, gradients and pictures
summary: Fill a section or card with a color, gradient or picture, darken a photo behind text and pick or link colors.
aliases:
  - background image
  - hero background
  - overlay
  - gradient
  - color picker
  - frosted glass
---

Select the section, container or element, open **Style** in the **Inspector** and find **Appearance**. **Background** is one color or gradient. **Background layers**
is a stack that can include pictures. Sections and containers have it, while text, buttons and icons have only **Background**. A picture element has neither.

## Change a background color {#color}

Set **Background** to one of your site’s colors, or choose **Custom value…** and pick or type one. Set **Text color** on the same
container if the words in it need to change with the background.

Prefer a site color. It follows changes in **Site styles** and has its own value in a dark
[color scheme](help:styles.color-schemes). A custom color stays the same in both.

If the background doesn’t show, an element inside may have one of its own that covers it, or a layer in **Background layers** is on top of it.

## Pick, sample or type a color {#color-picker}

In a **Style** row such as **Background** or **Text color**, open the menu and choose **Custom value…**. A color swatch then appears in the row. Choose the swatch to open the picker. The colors in a custom border, a shadow, a filter or a background layer show their swatch from the start.

You can drag to a color, set its **Opacity**, sample one from the screen or type a value. See [how the picker works](help:styles.colors#picker).

Under **Copy a site color**, choose one to copy it as it is now. To keep following a site color, link to it from the row’s menu instead. A color linked to a site color keeps the link when you change its **Strength**.

For a background, the picker also has **Gradient**. If the picker can’t show a color written as CSS, choosing one there replaces it.

## Put a picture behind a section {#picture}

1. Select the section or container. In **Background layers**, choose **Add a layer…** and then **Picture**.
2. Choose a picture.
3. Set **Fill**:
   - **Fill the box (crop)**: covers the whole box.
   - **Show the whole picture**: fits it inside.
   - **Its own size**: natural size, repeated. Type a **Width (px)** from 1 to 4000 to resize the tile.
4. For a filled box, set **Focus** to the point to keep in view. Drag on the picture, or type percentages.

A background picture has no alternative text, so screen readers don’t mention it. If it carries meaning, use a picture element.
Give the box a **Min height**, because a background doesn’t make its box any taller.

You can choose a different picture for phones. Set **Edit styles for** to **Phone** and change the layers there, which makes a separate copy for that size.

## Keep text readable over a background photo {#overlay}

Add a layer above the picture that darkens or lightens it.

1. In **Background layers**, choose **Add a layer…** and then **Gradient** or **Color**. These go on top of the layers you have, and a new picture goes underneath.
2. Under **Start from**, choose a ready-made overlay. A **Color** layer has:
   - **Darken** and **Darken strongly**: an even dark layer.
   - **Fade to the page background**: your page color, mostly solid. It follows dark mode.

   A **Gradient** layer has:
   - **Darken toward the bottom** and **Darken from the left**: darker on one side, for text there.
3. Adjust its color or opacity until the words are clear at every size.

Look at the text on a phone too, where the photo is cropped differently. To check contrast across the site, see [accessibility](help:health.accessibility).

## Order, repeat or remove background layers {#layers}

The first layer is on top. Use **Move up**, **Move down** and **Remove** on each one, up to 8 layers. Choose a layer to open its settings. **Kind** turns it into a **Picture**, **Gradient** or **Color**, and keeps where the layer is placed and cut. A color turned into a gradient usually starts as a fade from that color to clear. The layer’s other settings are lost.

A picture has the rest under **Kind, repeat, scrolling and placement**:

- **Repeat**: **Both ways**, **Across**, **Down** or **Once**.
- **Scrolling**: **Moves with the page**, or **Stays put** while the page scrolls over it.
- **Placed in** and **Cut to**: **Whole box**, **Inside the border** or **Content only**. They control where the layer starts and where it is cut off.

A gradient or color has only **Placed in** and **Cut to**, under **Placement and clipping**.

The line under a layer’s kind can point to a problem. **Not in the library** means its picture was deleted from **Assets**, so choose another. **Can’t be shown** means the saved value is damaged. Remove the layer and add it again. **Written in CSS** is a gradient the
editor has no controls for, and it still works.

When the layers shown come from another size or the design, the first change you make saves a copy here, and later changes there no longer show.
**Reset** goes back to them. If you remove every layer to hide inherited ones, the row says **No background layers here, whatever shows through.**

## Make a linear, radial or conic gradient {#gradient}

Choose **Gradient** in the color picker of **Background**, or add a gradient layer in **Background layers**.

- **Linear**: runs in a line. Turn the **Angle** dial, or type degrees. Hold Shift while dragging for steps of 15.
- **Radial**: spreads from a point. Set its **Center**, its **Shape** (**Ellipse** or **Circle**) and its **Size**, which is how far it reaches: **Farthest corner**, **Farthest side**, **Closest corner** or **Closest side**.
- **Conic**: sweeps around a point, like a clock hand. Set its **Center** and **Start angle**.
- **Repeating**: repeats the stops to the edge, for stripes and rings.

Click the bar to add a color stop, and drag a stop to move it. For the chosen stop, set its color, **Position** and **Opacity**. To remove the chosen stop, press Delete or Backspace, or choose **Remove this stop**. A gradient keeps at least two stops.
A stop can follow a site color, and still follows it after you change the stop’s opacity.

If the editor says it can’t show a gradient, for instance one with positions in pixels, it still works on the site. Change it as CSS. A gradient can be up to 400 characters long as CSS.

## Fill text with a gradient or picture {#text-fill}

1. Select the heading. Set **Background** to a gradient.
2. Set **Background clip** to **Text**.
3. Set **Text color** to `transparent`, or lower its opacity, so the background shows through the letters.

A heading can’t hold a picture. To show a photo through the letters:

1. Select the container around the heading, or [put it in one](help:design.layout#wrap).
2. Add the picture in the container’s **Background layers** and set its **Background clip** to **Text**.
3. Set **Text color** to `transparent` on the heading.

Keep nothing else in that container, because its background shows only inside letters.

The other choices for **Background clip** are **Whole box**, **Inside the border** and **Content only**, which limit how far the background is
painted. Make sure every part of the gradient contrasts with the page behind the words.

## Blur what is behind a see-through panel {#backdrop-blur}

For a frosted glass effect, give the panel a see-through **Background**, such as white at 60%, then set **Backdrop blur** to **Light**, **Frosted** or **Heavy**.
You can also type a value of up to 64 pixels.

With a solid background there is nothing to see through, so the blur has no effect. To blur the element itself, use a [blur filter](help:design.borders-and-effects#filters).
