---
id: design.transforms
title: Move, scale, rotate and tilt elements
summary: Shift, resize or turn an element as drawn without moving what is around it, and build 3D effects such as a flipping card.
aliases:
  - transform
  - 3D effect
  - skew
  - tilt
  - flip card
---

These rows are in the **Transform and motion** group of **Style**. A transform changes how an element is drawn. The room it takes on the page stays the same, so
nothing around it moves, and it can overlap its neighbors.

## Nudge, enlarge or rotate an element {#basic}

- **Shift sideways** and **Shift up or down**: move it by a length or by a percentage of its own size. Negative values go left and up. The limits are 500 pixels, 32 `rem` or `em`, and 100%.
- **Scale**: 1 is normal size, 0.5 is half and 2 is double, up to 3.
- **Rotate**: degrees, from -360 to 360. Positive is clockwise.

Plain text inside a sentence, such as a link, doesn’t move. A picture drawn larger than its file looks soft.

To make it happen when a visitor points at the element, choose **Hover** under [State](help:design.states-and-visibility#states) first. **Rotate** isn’t offered there, but a
**Rotate** layer in **Transforms** is.

## Combine several transforms {#list}

**Transforms** is a list for effects the basic rows can’t make. Choose **Add a transform…**:

- **Move**: along X, Y and Z. Z brings it nearer or farther, and takes a length but not a percentage.
- **Scale**: on each axis. Link X and Y to keep its shape.
- **Rotate**: around X (tips forward), Y (turns like a door) and Z (spins flat).
- **Skew**: slants it along X and Y.

You can have up to 12. The basic **Shift**, **Rotate** and **Scale** rows apply first, then the list from the top down. Order matters: moving and then rotating isn’t the same as
rotating and then moving. Drag a slider or type a value, and use the buttons on a layer to hide, move or remove it.

An axis also takes one `calc()`, `min()`, `max()`, `clamp()` or `var()`, such as `calc(100% - 2rem)`. Its slider is then off, because it moves plain numbers only. Change the value in the text. An expression can have up to 120 characters.

## Choose the point an element turns or grows from {#origin}

**Transform origin** appears once the element is scaled, rotated or has a transform. Choose one of nine points, or set **Left** and **Top** as percentages from 0 to 100. The
default is the center. Choose the left edge to make a bar grow from its start, or the top to make a sign swing.

## Build a 3D tilt or flipping card {#three-d}

Turning around X or Y looks flat until there is depth.

- For one element, add a **Rotate** layer in its **Transforms**. **Perspective** then appears above the layers. Set it to a length such as `800px`. A smaller value looks deeper, and 0 is none.
- For several that share one viewpoint, set **Children perspective** on the container around them. **Children perspective origin** then appears, and moves the point it is seen from.

For a flipping card, two faces sit in the same place, and one starts turned 180 degrees around Y. Set **Back face** to **Hidden** on both so each vanishes when it faces away.
Set **Animate changes** on them, and turn both in **Group hover** and **Group focus** of an [interaction group](help:design.states-and-visibility#group-hover).
Don’t put anything visitors need only on the back, because touch screens have no hover.
