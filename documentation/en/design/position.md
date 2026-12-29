---
id: design.position
title: Pin, overlap and float elements
summary: Keep something in view while the page scrolls, place it in a corner, put it in front of other content or wrap text around it.
aliases:
  - sticky
  - z-index
  - absolute position
  - bring to front
  - overlap images
  - floating button
---

These settings are in the **Position** group of **Style** in the **Inspector**. Most layouts don’t need them. Try [stacks and grids](help:design.layout) first,
because they adapt to small screens by themselves.

## Choose how an element is positioned {#modes}

- **Normal**: sits in the page in its usual order.
- **Relative**: keeps its place in the page and can be nudged from it. It is also the box that an **Absolute** element inside it is measured from.
- **Sticky**: scrolls with the page until it reaches its offset, then stays in view until its container ends.
- **Absolute**: leaves the page’s flow and is placed inside the nearest container that has a position. Other content closes up as if it weren’t there.
- **Fixed**: stays at one place on the screen while the page scrolls. Inside a container that has a transform, a filter, **Backdrop blur** or **Children perspective**, it is measured from that container and scrolls with it.

After you choose anything except **Normal**, a box of four offsets appears: top, right, bottom and left. Each takes a length or `auto`.
The arrow keys change it by 1, or by 0.25 for `rem` and `em`, and by ten times as much with Shift. Offsets don’t swap sides on right-to-left pages.

## Pin something to a corner or edge {#pin}

1. To pin inside a card or section, select that container and set its **Position** to **Relative**.
2. Select the element and set **Position** to **Absolute**. To pin it to the screen, choose **Fixed**.
3. Choose a pin button: a corner, an edge or **Fill**, which stretches it to all four sides.
4. Type an offset, such as `1rem`, to move it in from the edge.

The pin buttons show only for **Absolute** and **Fixed**. If an absolute element lands in the wrong place, probably no container around it has a **Position**, so it is measured from the page. A pinned
element can cover text on a phone. Choose **Phone** and check, or set it back to **Normal** there.

## Keep a menu or sidebar in view while scrolling {#sticky}

Set **Position** to **Sticky** and give the top offset a value, such as `1rem`. Without an offset it never sticks.

If it still scrolls away, check these:

- Its container is no taller than the element, so there is nowhere to stick. In a grid or row, set the element’s **Align self** to **Start**.
- A container around it has **Overflow** set to **Hidden**. Use **Clip** or **Visible** instead.
- The site’s header also stays at the top and covers it. Use a larger top offset.

For the site’s own header, see [the header and footer](help:site.header-and-footer).

## Put an element in front of or behind another {#layer}

Set **Layer** to a whole number from -1 to 100. Higher numbers are in front. It works on elements with a **Position** and on items in a grid
or stack.

To overlap two items on purpose, put them in the same grid cells, or give one a negative **Space above**, then use **Layer** to pick the
one on top. If a higher number doesn’t help, a container around it sits behind the other element. Raise the container’s layer.

## Wrap text around a picture {#float}

Select the picture and set **Float** to **Left** or **Right**. The text after it flows around it. Add **Space right** or **Space below** so the
words don’t touch it.

Set **Clear** on a later element to start it below the picture and not beside it. The choices are **None**, **Left**, **Right** and **Both sides**.

Items in a stack, row or grid don’t float. On a phone, choose **Phone** and set **Float** to **None**, so the text isn’t squeezed
into a thin column.
