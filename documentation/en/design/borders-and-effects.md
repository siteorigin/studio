---
id: design.borders-and-effects
title: Add borders, rounded corners, shadows and effects
summary: Style the edges of an element, add shadows, filters and blend modes, cut it to a shape and choose the pointer.
aliases:
  - round corners
  - box shadow
  - drop shadow
  - grayscale image
  - mask
  - transparency
  - focus ring
---

These rows are in the **Appearance** group of **Style** in the **Inspector**. Which ones you see depends on the element. An icon, for example, has no **Border** or **Shadow**.

## Add a border on all sides or one side {#borders}

Set **Border** to one of your site’s borders, or choose **Custom value…** and set:

- **Width**: how thick the line is.
- **Line**: **Solid**, **Dashed**, **Dotted** or **Double**.
- **Color**: the text color, a site color or your own.
- **CSS**: the same border written as text, such as `2px solid #1c2742`, in under 200 characters.

For one side, such as a line under a heading, choose **All sides follow Border** and set **Top**, **Bottom**, **Left** or **Right** in the rows it opens. Once some sides differ, that line names the ones that still follow, or says which sides **Setting Border** here would change.

You can also choose a side in the small box diagram above **Border**. It appears once a border or a rounded corner has a value, set here or inherited, and both **Border** and **Corner radius** are in view. If it is missing, use the line under **Border**, or open **Appearance** or choose **Show more** to bring both rows into view. From the keyboard, the arrow keys move around it.

A side with its own border keeps it when you change **Border** for the same screen size. **Border** set for one size, such as **Phone**, replaces a side that was set only for **All sizes**. **Reset** the side to follow again.

## Round the corners of a card, button or picture {#corners}

Set **Corner radius** to a site style or a length. A larger value is rounder. On a square picture, `50%` makes a circle.

To round some corners only, choose **All corners follow Corner radius** and set **Top left**, **Top right**, **Bottom left** or **Bottom right** in the rows it opens. Choosing a corner in the [box diagram](help:design.borders-and-effects#borders) takes you to the same rows. **Reset** a
corner to follow **Corner radius** again.

If a picture inside a rounded card still has square corners, it covers the card’s own. Set the card’s **Overflow** to **Clip**.

## Give an element a shadow {#shadow}

Set **Shadow** to one of your site’s shadows, or **None**. For your own, choose **Custom value…** and set:

- **X** and **Y**: how far it falls to the side and down.
- **Blur**: how soft its edge is.
- **Spread**: how much larger or smaller than the element it is.
- its color, usually black with a low opacity
- **Inside the box**: draws it inward, so the element looks pressed in.

If the fields can’t show the value, for instance several shadows in one, edit it as CSS below them.

A box shadow follows the element’s rectangle. For a shadow that follows the outline of a transparent logo, use the **Drop shadow** [filter](help:design.borders-and-effects#filters).
For words, use [Text shadow](help:design.typography#text-shadow).

## Fade an element or make it see-through {#opacity}

**Opacity** goes from 0, invisible, to 1, solid. You can type a percentage, such as `50%`. Text, pictures and containers have it. A button or an icon you add to a page has none, so put it in a container and fade that.

It fades the whole element, including the text and pictures in it. To make only the background see-through, lower the opacity of the
**Background** color. An element at 0 still takes up room and can still be clicked. To remove it from view, use [Visibility](help:design.states-and-visibility#hide-by-size).

## Blur, brighten or turn a picture gray with filters {#filters}

For example, you can blur a photo or make it black and white. Under **Filter**, choose **Add a filter…**. You can add up to 12:

- **Blur**: a radius of up to 64 pixels.
- **Brightness**, **Contrast** and **Saturation**: from 0 to 1000%. 100% is unchanged, and higher is stronger.
- **Grayscale** and **Sepia**: 0 to 100%.
- **Hue rotation**: turns every color around the color wheel, from -360 to 360 degrees.
- **Drop shadow**: a shadow that follows the visible shape, with **X** and **Y** up to 500 pixels either way, **Blur** up to 64 pixels, and a color.

Filters apply from the top down, so order can matter. Each has buttons to hide, move or remove it. Hiding one is a quick way to compare.

To show a gray logo in color when a visitor points at it, add **Grayscale**, then choose **Hover** under [State](help:design.states-and-visibility#states) and remove it from the list there.

## Cut an image or box to a circle, arch or custom shape {#clip-shape}

Open **Clip shape** on a picture or container and choose **Circle**, **Ellipse**, **Rounded inset**, **Arch**, **Diagonal**, **Triangle**, **Diamond** or **Hexagon**. **None** removes it.

Drag the handles to adjust the shape, or move a chosen handle with the arrow keys, in bigger steps with Shift. In a shape made of points, **Add point** and **Remove point**
change its corners, from 3 to 24. Delete also removes the chosen point. Press Escape during a drag to cancel it. You can also type the shape as CSS, with every distance as a percentage.

The shape cuts off everything outside it, including borders, box shadows and the outline that shows keyboard focus. Don’t let it cut off a link or button inside.
Clicks outside the shape don’t count. A clip shape can’t change on hover.

## Blend an element with what is behind it {#blend}

**Blend mode** mixes the element’s colors with the page behind it:

- **Multiply**, **Darken** and **Color burn** make it darker. **Multiply** hides the white background of a logo on a light page.
- **Screen**, **Lighten**, **Color dodge** and **Plus lighter** make it lighter.
- **Overlay**, **Hard light** and **Soft light** raise contrast.
- **Difference** and **Exclusion** invert colors.
- **Hue**, **Saturation**, **Color** and **Luminosity** take only that quality from the element.

**Normal** turns it off. The result depends on what is behind, so check it in each color scheme.

## Draw an outline outside the border {#outline}

An outline is a line around the element that takes no room, so nothing moves when it appears. Set **Outline style** first (**Solid**, **Dashed**, **Dotted** or **Double**), then:

- **Outline width**: up to 64 pixels.
- **Outline offset**: the gap between the element and the line, up to 64 pixels. A negative value draws it inside.
- **Outline color**.

Browsers and themes use an outline to show which link or button has keyboard focus. Setting **Outline style** to **None** removes that too, which
leaves keyboard users lost. If you change the focus look, choose **Focus** under **State** and style a clear one.

## Change the mouse pointer or let clicks pass through {#cursor}

**Cursor** sets the pointer over the element. Search the list, or see [what each cursor means](help:design.borders-and-effects#cursor-list).
Links and buttons already have a suitable pointer. A hand over something that can’t be clicked misleads visitors. **Hidden** removes the pointer.

**Pointer events** decides whether the element can be clicked. **Auto** is normal. **None** lets clicks reach what is underneath, which helps when a decorative picture covers a button.
You can still select it in **Edit**. **None** doesn’t stop someone using a link from the keyboard.

## What each cursor in the list means {#cursor-list}

Choose the one visitors already know for the action. The exact drawing depends on their computer, and touch screens show none.

- **Auto**: the browser decides, such as a hand on a link and a text bar on words.
- **Arrow**: the ordinary pointer, whatever is under it.
- **Hidden**: no pointer.
- **Pointing hand**: it can be clicked.
- **Help**: more information is available.
- **Busy**: wait, nothing can be clicked yet.
- **Working in the background**: something is loading, but the page still works.
- **Not allowed**: it can’t be used now.
- **Text**: the words can be selected.
- **Crosshair**: pick an exact point or area.
- **Cell**: select a cell in a table.
- **Copy**: something will be copied.
- **Move**: it can be moved.
- **Grab** and **Grabbing**: an open hand for something to drag, and a closed one while it is dragged.
- **Zoom in** and **Zoom out**: a click enlarges or shrinks it.
- **Resize up**, **Resize down**, **Resize left** and **Resize right**, and the four corner ones such as **Resize up and left**: an edge or corner to drag that way.
- **Resize up and down**, **Resize left and right**, **Resize diagonally, rising** and **Resize diagonally, falling**: an edge to drag either way.
- **Resize column** and **Resize row**: a divider between columns or rows.

A cursor changes only the drawing. Setting **Grab** or a resize cursor doesn’t make the element draggable.
