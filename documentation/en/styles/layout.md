---
id: styles.layout
title: Set site-wide spacing, buttons and motion
summary: Change section spacing, page width, the column grid, corners, shadows, borders, button shape and entrance motion.
aliases:
  - content width
  - container width
  - padding between sections
  - rounded corners
  - button style
  - square buttons
  - fade in animation
  - page transitions
---

These settings are shared by the whole site. To change one element only, use the **Inspector**.

## Change the space between sections {#spacing}

Open **Site styles**, then **Layout**, and find **Spacing**. It lists the theme's steps, then any you added. In Foundation, the steps from **2XS** to **3XL** are used for gaps and padding inside sections, and **Section** is the space above and below each one.

Change a step to change every place that uses it. A step that grows with the window has **Smallest** and **Largest** fields. A step that follows another says **Same as** and its name. Choose **Use its own value** to separate it.

Spacing can be negative, which pulls things together. **Edit as CSS** beside the heading shows the values as CSS, and **Use simple fields** goes back.

If one section still has too much space, it has its own padding. See [spacing and size](help:design.spacing-and-size).

## Make the page content wider or narrower {#widths}

Open **Site styles**, then **Layout**, and find **Page widths**. In Foundation:

- **Reading width**: the longest line of text.
- **Content width**: the widest the page content gets.
- **Page gutter**: the space between the content and the edge of the window.
- **Opening picture shape**: the shape of the picture in a **Split hero** on a desktop, when it runs to the edge.

Backgrounds that fill the window still do. Only the content inside them changes. A section with a maximum width of its own keeps it.

Very long lines are hard to read, so widen **Content width** before **Reading width** if pages feel cramped.

## Set the number of columns in the site grid {#grid}

Open **Site styles**, then **Layout**, and find **Grid**.

- **Grid columns**: the columns that sections line up on at desktop widths. Use a whole number from 1 to 24.
- **Grid gutter**: the space between the columns. In Foundation it follows one of the spacing steps until you choose **Use its own value**.

These are Foundation's names. Another theme may use its own.

Tablets use at most 8 columns and phones at most 4, whatever number you choose. Grids that use the site's columns change with this setting. A grid with its own columns stays as it is.

To see the columns over the page while you work, choose **Column grid** in the zoom menu on the toolbar, or the button beside it when there is room. It shows in **Edit**, and is never part of your website.

## Round or square off corners, shadows and borders {#corners}

These groups are in **Site styles**, under **Layout**.

- **Corners**: the small, medium and large roundness of cards, pictures and fields. Set a step to `0px` for square corners. Foundation also has a pill step for fully rounded ends.
- **Shadows**: a sample of each shadow. Choose **Edit as CSS** to change one, and **Hide CSS** to close it. In `0 4px 12px rgb(0 0 0 / 0.12)`, the numbers are how far the shadow moves sideways and down, how soft it is, and its color. Raise the last number for a darker shadow. Type `none` to remove it.
- **Borders**: a width in pixels, a line (**Solid**, **Dashed**, **Dotted** or **Double**) and a color. A border that doesn't fit these fields shows as CSS.

Corners, widths and border sizes cannot be negative. A value that can't be used is not saved, and the old one stays.

## Change button shape and labels {#buttons}

Open **Site styles**, then **Buttons**. The sample at the top shows a filled and an outlined button.

- **Corners**: follow one of the theme's corner steps, or choose **Its own value**. `0px` makes buttons square. This affects buttons only.
- **Button label**: the font, size, weight, case and spacing of the words. The padding grows and shrinks with the text.
- **Secondary buttons**: the text color, outline color and **Edge width** of outlined buttons. A thicker edge does not make the button larger.

Filled buttons take their colors from the brand colors, so change those in [Colors](help:styles.colors#list). A button with styles of its own keeps them.

If **Buttons** is not in the list, your theme has no shared button styles. Style the button in the **Inspector** instead.

## Animate sections as visitors scroll, or turn it off {#motion}

Open **Site styles**, then **Motion**.

- **Entrance style**: how each page's sections come in. Choose **None** to turn it off, or **Fade**, **Lift** or **Subtle scale**.
- **Speed**: **Brisk**, **Standard** or **Leisurely**.
- **Page transition**: **None** or **Cross-fade**, which fades between pages of the published site.

Your theme may start with motion of its own. The reset arrow goes back to it.

A section can have its own entrance, which wins over this one. The header, footer and navigation are never animated by the entrance style.

Page transitions do not show in the editor's preview. The browser's Back and Forward buttons also change pages at once.

Visitors whose device asks for reduced motion see everything in place without animation. For motion on one element, see [motion](help:design.motion#entrance).
