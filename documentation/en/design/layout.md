---
id: design.layout
title: Arrange content in columns, rows and grids
summary: Choose between a Stack, a Row and a Grid, set gaps and alignment, size columns and place items in a grid.
aliases:
  - columns
  - side by side
  - flexbox
  - css grid
  - align items
  - two column layout
---

A container is a box that holds other elements and decides how they sit. Select the container, not the items in it, then open **Style** in the **Inspector** and look under **Layout**.

## Choose a Stack, a Row or a Grid {#kinds}

- **Vertical stack**: items go one under another. This is what a **Stack** is.
- **Horizontal stack**: items sit side by side, each as wide as its content needs. This is a **Row**, good for a line of buttons.
- **Grid**: items line up in columns and rows. Good for cards and for text beside a picture.
- **Flow**: items follow each other as in an ordinary document, with no gap control.

To make one, choose **Stack**, **Row** or **Grid** in [Insert](help:design.insert). To change a container you have, right-click it and choose **Switch to Stack**, **Switch to Row** or **Switch to Grid**. What it holds is kept. The change applies at every screen size, and switching from a grid to a Stack or Row drops its columns, row sizes and named areas. **Undo** brings them back. The same commands are in **Layout actions**, beside the **Layout** heading in **Style**.

## Put content side by side in columns {#columns}

Open **Insert**, choose **Elements** and pick one of the **Column layouts**. The columns are empty frames. Click a frame to select it and choose what goes in it from **Insert**. The frames show only while you edit.

- **2 columns**, **3 columns** and **4 columns**: even columns.
- **5 / 7 split** and **7 / 5 split**: one column a little wider.
- **4 / 8 sidebar**: a narrow column that stays in view while the wide one scrolls.
- **Twelve-column grid**: twelve narrow columns with one item across them all, to divide as you like.
- **Bento grid**: one wide tile, one tall tile and two small ones.
- **Row** and **Grid**: a container to fill yourself.

The ready-made columns stack in a single column on phones. On tablets, **2 columns**, **3 columns** and **Bento grid** show two to a row, and the uneven splits, the sidebar and **4 columns** keep their columns. A plain **Grid** has one column on phones and tablets, and three on desktops.

The **Split layout** section of the Foundation theme also gives two areas. Drag the divider between them to [share the width](help:components.foundation#widths).

## Add, remove or swap columns {#change-columns}

Right-click the grid and choose:

- **Add column**: adds an empty column, up to 12. In a split of unequal columns, the widest one gives half its room to the new one beside it. In other grids the new one goes at the end.
- **Remove empty column**: takes away the last empty one. A column with something in it stays.
- **Swap columns**: makes two neighboring columns change places. With more than two, the menu names each pair.

These commands show only when the grid's items are plain columns side by side. They are left out when items are placed by line, area or order, when the grid wraps onto a second row on desktop, or when a carousel or placed component is involved. Change **Columns** or **Column sizes** in **Style** instead.

## Set the space and alignment between items {#align}

These are under **Layout** once the container is a stack or grid:

- **Gap**: the space between items. **Row gap** and **Column gap** set one direction.
- **Align items**: where items sit across the direction of the layout: **Start**, **Center**, **End**, **Stretch** or **Baseline**. In a horizontal stack, **Center** lines up items on their middles.
- **Distribute**: where items sit along the direction of the layout: **Start**, **Center**, **End** or **Space between**.
- **Wrap**: lets a stack's items go onto another line when they run out of room.

To center everything in a vertical stack, set **Align items** to **Center**. Text inside a wide item may also need its own [text alignment](help:design.typography).

You can also [drag gaps on the page](help:design.layout#handles).

## Set the number and width of grid columns {#tracks}

**Columns** takes a number from 1 to 12 and makes even columns. For uneven ones, use **Column sizes**, which replaces it. Pick from **Presets** or edit each column:

- **Match site grid**: the site's own columns and the space between them.
- **Equal halves**, **Narrow, wide**, **Wide, narrow**, **Slightly wider second** and **Slightly wider first**.
- **As many as fit (small)** and **As many as fit (medium)**: the grid adds columns as the screen gets wider.

Choose a column to set its size. These are the usual sizes:

- `1fr`: one share of the free room. A `2fr` column beside a `1fr` column is twice as wide.
- `16rem`: a fixed width. One rem is normally 16 pixels, so this is 256.
- `auto`: as wide as the content needs.

**Default** is one size. **Min/Max** sets the narrowest and widest it may get. The smallest size cannot be a share in `fr`. **Auto-fit** repeats one column as many times as fit, and needs a length such as `16rem`. Use it for cards that should go from four across to one without a setting for each screen.

The Up and Down arrow keys step a size, and Shift makes the steps larger. The same panel has **Move earlier**, **Move later**, **Duplicate** and **Remove**.

A grid takes up to 12 columns. The **CSS** button shows the same setting as text.

## Set row heights in a grid {#rows}

- **Row heights**: how tall each row is: **Fit each row**, **All equal**, or at least 8, 12 or 16rem. A fixed height lets taller content spill out, so choose one of the "at least" sizes when you can.
- **Row sizes**: the first rows one by one, up to 12.
- **Extra column widths**: how wide columns are when an item is placed past the last one.
- **Grid packing**: **Keep order** leaves holes beside large items. **Pack gaps tightly** lets later items move up into them. Keyboard and screen reader order stays the same.

## Make one item wider, taller or first {#items}

Select an item inside a grid or stack. Its own **Layout** settings place it:

- **Column span**: how many columns it takes, or **Full width**.
- **Row span**: how many rows it takes, up to 6.
- **Column start**: the column line it starts at. **Auto** takes the next free spot.
- **Align self**: aligns this item differently from the rest.
- **Order**: lower numbers show first, from -10 to 10. Items without one count as 0.
- **Grow** and **Shrink**: how much spare room a stack's item takes, and how much it gives up when room is short.

A small map of the grid shows above these settings and marks the cells the item covers. If the grid has [named areas](help:design.layout#areas), click one in the map to place the item in it. Before you click, the map says if another item is already there, since the two would share it. Click the chosen area again to take the item out.

Column span, row span, column start and grid area apply from tablets up unless you set a phone value.

**Order** changes only what people see. Keyboard and screen readers follow [the order in Layers](help:editing.screen-sizes#reading-order), so move the layer itself when the order matters.

## Place items with named areas {#areas}

Named areas let you draw a layout, such as a header across the top with a sidebar and main column below.

1. Select the grid and find **Named areas** under **Layout**. Choose **Add area**, or click an empty cell in the small map of the grid. Click an area in the map to edit it.
2. Give the area a name and set **Column start**, **Column end**, **Row start** and **Row end**. An area is a rectangle, and two areas cannot share a cell.
3. Select an item in the grid and choose the area in **Grid area**. **Auto** places it by its order again. **Custom name…** takes a name that is not in the list, for example one you will add later.

A grid can have areas over up to 12 columns and 12 rows. Areas apply from tablets up, unless you add some for phones.

## Drag spacing, sizes and columns on the page {#handles}

Select a box and point at its edges to find the handles. You can drag its padding, the space above and below it, the gaps between its items, its width and height, the line between two columns, and the corner of an image. An item in a grid also has handles on its sides and bottom edge, which make it cover more or fewer columns and rows.

- A drag snaps to your site's spacing and page widths. Hold Option (Alt on Windows and Linux) for exact pixels.
- An image's corner keeps its shape. Hold Shift to change the shape. It then catches at 16:9, 4:3, square and portrait 3:4.
- In a code component, a picture or other part whose shape comes only from its **Aspect ratio** has one handle for it, on its bottom edge. Select the part first. Dragging the handle changes the shape and keeps the width.
- Release to save one change, or press Escape to cancel.
- From the keyboard, focus a handle and use the arrow keys, then Enter to save. Hold Option (Alt) with an arrow for one pixel, or one percent on the line between columns.

The change applies to the size named in **Edit styles for**. Handles show only for settings the element has. If none fits, set the value in [spacing and size](help:design.spacing-and-size).

To snap widths and columns to a grid you can see, turn on the [column grid](help:design.preview#column-grid).

## Group elements in a container, or ungroup them {#wrap}

To group, select one element, or [several side by side in Layers](help:design.layers#several), and press Cmd+G (Ctrl+G on Windows and Linux). They go into a Stack. For another kind, right-click and choose **Wrap in Row** or **Wrap in Grid**. In **Layers** these are under **Wrap in…**.

To ungroup, select the container and press Shift+Cmd+G (Ctrl+Shift+G), or choose **Ungroup**. Its contents stay in the same place, and the container goes with its own styles. A placed component inside a section also has **Ungroup** when its slots hold content. That keeps what you placed in it and removes the rest of the component.

These do not work on whole page sections, on layers that are not next to each other, or on anything locked.

**Ungroup** is missing from the menu when a container does more than hold things. Examples are a carousel, an empty container, and one with a link, an anchor, a condition, data attributes, an entrance or a **Tag** other than **Container**. Press the shortcut to read the reason, then remove what it names.

## Change a layout on phones only {#phone}

Choose **Phone** in the toolbar, check that **Edit styles for** in **Style** says **Phone**, then change **Layout**, **Columns** or **Gap**. The other sizes keep theirs. A grid you insert already uses one column on phones. See [check different screen sizes](help:editing.screen-sizes).

A box can also respond to the room it has instead of the screen. Set **Query container** to **Its width** on the box around the content, then style what is inside by [container width](help:design.style#container-width).

Use it on a box whose width comes from outside, such as a grid column. On a box that is only as wide as its content, such as an item in a **Row**, it shrinks the box to nothing. If content disappears after you turn it on, set it back to **None**.

## Let people drag a part of a code component {#code-controls}

This needs [Developer mode](help:code.developer-mode). A code component of your own can offer layout controls, such as a slider for the width of its picture or a divider to drag on the canvas.

Open the component's code and choose its **Layout** tab, then **Add layout control**. Give it a **Name**, choose the **Part** and the **CSS property** it changes, and set **Smallest**, **Largest**, **Step** and **Starting value**. Under **Canvas handle**, choose **None, set in the Inspector**, **Divider between two parts** or **One edge of a part**. You can add up to 12 **Quick choices**. See [code components](help:code.components).
