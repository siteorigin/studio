---
id: design.style
title: Style an element, section or card
summary: How the Style section of the Inspector works, including screen sizes, site styles, custom values, resets and finding where a value comes from.
aliases:
  - style panel
  - CSS settings
  - custom CSS
  - style not applying
  - override a style
---

Select something on the page, then open **Style** in the **Inspector**. The rows you see depend on what you selected: a
heading has text settings, a container has layout settings, and an icon has only a few of either. The number beside
**Style** counts the changes made here.

If the rows are there but can’t be changed, the layer may be locked, or someone else in a live session may be editing it. The Inspector says
which, and offers **Unlock** or **Take over**. While the [design is locked](help:together.content-mode), and for a [Copy editor](help:together.live-roles#copy-editor) in a live session, **Style** isn’t shown at all.

## Find a style setting in the Inspector {#find-setting}

The rows are grouped under these names: **Layout**, **Spacing**, **Size**, **Typography**, **Multi-column**, **Appearance**,
**Position**, **Transform and motion**, **Visibility** and **Custom CSS**. You see only the groups that apply to the
selected element, and the order depends on it. A picture starts with **Size**, for example, and a container with **Layout**.
Text elements have **Text color** under **Typography**.

When an element has many rows, the first groups show their common ones and any that already have a value. Choose **Show more**, which gives the number of
hidden rows, to see the rest, and **Show fewer** to fold them away. Other groups open when you choose their name.

If a row is missing altogether, the element can’t use it. For example, **Image fit** appears for a picture and
**Columns** for a container. A button has no **Line height**, **Alignment**, **Max width** or **Opacity**, and a heading has no **Width**. For those, style the container around it. A placed component and its parts offer only the settings the design allows. To reach the others in a visual component of your own, change the
[design itself](help:components.create#edit-everywhere). For a theme’s section, see [ways to change it](help:components.theme-sections#which-way).

If a number field is awkward to type in, drag sideways on the field or on its name. Hold Shift to move ten steps at a time, or Option (Alt on Windows and
Linux) for a tenth of a step where the setting takes decimals. Each drag is one step to undo. Dragging works on a single plain number, not on a
site style or a calculation.

## Choose which screen sizes a style changes {#sizes}

**Edit styles for**, at the top of **Style**, decides where your next change goes:

- **All sizes**: every screen. A size you gave its own value here keeps it. On a placed component, the change also [replaces the design’s own phone and tablet values](help:design.style#placed-sizes).
- **Wide**: 1440 pixels and wider.
- **Desktop**: 1024 pixels and wider. Wide screens follow Desktop unless **Wide** has its own value.
- **Tablet**: 768 to 1023 pixels.
- **Phone**: narrower than 768 pixels.

Choosing one size also shows the canvas at that size. **All sizes** leaves the canvas as it is. While one size is chosen, changing the
canvas width moves the choice with it, and a desktop width turns it back to **All sizes**. Selecting another element keeps **Phone**, **Tablet** or **Wide**, but
turns **Desktop** back to **All sizes**. So look at the choice before you edit. A dot marks a size that already has changes, and a line under the choices
says where a change goes when it isn’t everywhere.

A good order is to style **All sizes** first, then fix what doesn’t fit on **Phone** or **Tablet**. For a worked example,
see [adjusting text for phones](help:editing.screen-sizes#phone-text).

Some column settings made for **All sizes** apply from tablets up, so columns don’t get squeezed on a phone. The row then says
**Tablet and desktop only**. Choose **Phone** to give phones a value.

## Keep a component’s phone, tablet and hover look when you restyle it {#placed-sizes}

Your styles on a placed component, on one of its parts or on one card are stronger than the ones underneath. For each setting you change, that has two effects:

- A change for **All sizes** also replaces the values the design has for phones and tablets. A large **Text size** on a placed heading, for example, stays large on a phone, even if the design makes it smaller there.
- A change with **State** on **Default** also replaces the look the design gives that setting on hover and focus. After you change **Background**, a card whose design changes color on hover stays the color you chose.

**This card** replaces the values of the style all the cards share in the same way.

Under **All sizes**, a row you haven’t changed names the sizes that have their own value in the design, such as **Phone uses 1rem from the design**, and says that a value for **All sizes** replaces them. No line warns you about hover and focus. Check after each change:

1. Look at the page on **Phone** and **Tablet**. If something is too large or too wide, choose that size under **Edit styles for** and set the value again.
2. Set **State** to **Hover**, then **Focus**, and set those looks again if you want them.

To go back to everything the design does, **Reset** the row. Some column settings are an exception and leave phones alone. Their row says **Tablet and desktop only** or shows the phone value.

While you change the design itself with **Edit everywhere…**, its phone, tablet and hover values stay. The row says which sizes keep their own. A design option’s styles replace the base design’s in the same way as yours do.

## Style by the width of a column instead of the screen {#container-width}

A card in a narrow sidebar can need a different style from the same card across the full page, on the same screen. Container
widths handle that.

1. Select the container around the element. Under **Layout**, set **Query container** to **Its width**.
2. Select the element inside. Beside **Edit styles for**, open **Container width**.
3. Choose a width, then change the style.

**Container width** appears by itself when the canvas finds a query container around the element, or when the element already has container width changes. To set widths before there is one, open
**More style options** in the same place and choose **Style by container width**. The choices are:

- **Any width**: goes back to **All sizes**.
- **Narrow**: the container is under 480 pixels.
- **Medium**: 480 to under 720 pixels.
- **Wide**: 720 pixels or more.

A container width’s value wins over the values for screen sizes. The line under the choices gives the container’s measured width: **shown here at** 520px means
your change is on the canvas now, **not shown here at** 900px means the container is a different width at this preview size, and **no query container here** means
step 1 is missing. Visibility can’t vary by container width.

Selecting another element, page or component turns the choice back to **All sizes**, so choose the container width again before you edit.

Set **Its width** only on a box that its parent sizes, such as a grid column or a stretched item in a stack. A box sized by its content, such as one set to **Fit content**
or an item in a horizontal stack without **Grow**, shrinks to nothing.

## See where a style value comes from {#where-from}

A row with no change of its own shows the value it is getting from somewhere else. When that is another size or state, a line says so, such as **From All sizes**,
**From Desktop** or **From Default**. A value from the component’s design or the theme may have no line.

For the full story, choose **Where it comes from** on the row. It lists every rule that sets this property, such as this
element, a style preset, the component’s design or its selected look. The one that counts is marked **In effect**,
or **In effect on its side** for one side of a padding or margin. One part of another setting, such as a corner, a border side or one direction of a gap, says **In effect on its part**. Each of the others says why it loses. Choose a rule to go to the size and state it was set for. A rule
you can’t open from here isn’t a button. The list ends with **In the browser**, where **Computed value** is what the
canvas is using now, in the browser’s own units. **Not measured** means the canvas couldn’t read it.

The button is on rows where more than one rule takes part, or where the row says its value comes from somewhere else. **Visibility** doesn’t have it.

## Find out why a style change does nothing {#no-effect}

Choose [Where it comes from](help:design.style#where-from) on the row to see which rule counts. The usual reasons are:

- Another screen size has its own value, and that is the size you are looking at.
- A single side has its own value. **Padding top**, for example, wins over **Vertical padding** when both are set for the same screen size.
- The setting needs another one first. **Outline width** draws nothing until **Outline style** is set.
- A code component marks the property as `!important` in its own code. A note under **Style** names those properties.

## Reset a style or remove all style changes {#reset}

A changed row has a small circular button, **Reset**, beside its name. It removes the change for the size and state you are editing.
Its tooltip says what the row goes back to, which can be the design, a style preset, another size or the theme.

Wider resets appear at the bottom of **Style** when there is something for them to clear. With **State** on **Default**:

- **Reset the change for** a size, or the number of changes: clears what you set for the size you are editing, including its hover, focus and other state changes. The line under it counts those.
- **Reset all** changes **at every size**: clears this element’s changes for every screen size, container width and state. It shows only under **All sizes**, when single sizes have changes too.

While you are editing a state, such as **Hover**:

- **Reset the hover change for** a size: clears that state at the size you are editing.
- **Reset hover at every size**: clears that state everywhere. It shows when other sizes have hover changes too.
- **Reset all states**: clears every state and leaves the normal look alone. It shows when another state has changes.

For one card in a list, the button under **All sizes** is **Reset to shared style**. While you edit a component everywhere, it can be **Restore original design**, **Clear styles on this element** or, for one design option,
**Clear the** option’s **look here**.

A reset is a normal edit, so you can undo it. Elements that Studio inserted with some styles go back to those starting styles.

## Use a site style instead of a fixed value {#site-styles}

Most menus have a **Site styles** group with your site’s colors, spacing, fonts, corners, shadows and widths. A setting linked to a
site style follows it. Change the brand color once in **Site styles** and every linked button changes.

- Choose **Use a site style** beside a setting that can follow one. You can search the list, and each style shows a preview or its value. If the setting has a menu, you can also pick from **Site styles** there.
- The link shows as a small chip with the style’s name. Click the chip to choose another, or press Backspace or Delete on it to remove the link.
- In a calculated value such as `calc()`, put the cursor right beside a chip and press Option+Down (Alt+Down on Windows and Linux) to choose another style in its place.
- A color linked to a site color has a **Strength** from 0 to 100%. Lower it to make the color see-through while it still
  follows the site color.
- Point at a site style in the open list to preview it on the canvas before you choose.

In a component’s design, the same menus can also list the component’s properties, so each placement picks its own value.
To create or change the site styles themselves, see [site styles](help:styles.site-styles).

## Type a custom value, unit or CSS expression {#custom-values}

Choose **Custom value…** in a menu, or type in the field. Press Enter or leave the field to save, or press Escape to go back.
If Studio can’t use what you typed, it keeps the text, explains why and says **Not saved.** The page keeps its old value. A field that takes only a number, such as **Opacity** or **Layer**, goes back to its old value instead.

- **Lengths** take a number and a unit, such as `24px`, `1.5rem`, `50%` or `10vw`. The units are `px`, `rem`, `em`, `%`,
  `vw`, `vh`, `svh`, `dvh`, `ch` and `ex`. Only `0` can go without one.
- **Calculated lengths** use one `calc()`, `min()`, `max()` or `clamp()`. For example, `clamp(1rem, 4vw, 3rem)` grows with the
  screen between two limits. With the cursor inside the expression, **Use a site style** inserts the style there.
- **Colors** take a hex code, a color name, or `rgb()`, `hsl()`, `oklch()`, `oklab()`, `lab()`, `lch()` or `color-mix()`, as well as
  `transparent` and `currentcolor`.
- **Negative lengths** work for the space around an element, offsets and shifts. Padding, gaps, sizes and corner radius
  can’t be negative.

Use `rem` for text and spacing when you want them to grow for visitors who have a larger text size set in their browser.

## Style one card or every card in a list {#cards}

Cards, plans, questions and other repeated parts share one style. Click a card on the page, open **Style** and look at **Apply to**:

- **All cards** changes the style every card shares, including cards you add later. It names your items and their number.
- **This card** changes only the selected one. Anything you don’t set still follows the shared style. What you do set also [replaces the shared phone and hover values](help:design.style#placed-sizes). It is chosen already when the card has a style of its own.

If you select the repeated part in **Layers**, there is no **Apply to**, and your changes go to the style all the cards share. The choice
is also missing in a list filled from a collection, in a list inside another list and while you edit a component’s design.

A card’s own changes win over the shared style, so a shared change can seem to miss one card. Click that card, then choose
**Reset to shared style** to bring it back in line. In a theme section made of code, such as Foundation’s, click each card to find
the ones with a style of their own. A visual component lists them for you: a line under the shared style starts with **Styled on its own** or **Styled on their own** and links to each card.

## Style one part of a component {#parts}

A placed component has a style for the whole and a style for each of its parts, such as its heading, image or button. A
change to either affects only this placement. Check the phone and hover looks afterward, because your change can [replace the design’s](help:design.style#placed-sizes).

- In Foundation’s sections, and any other code component with several parts, choose one from the **Part** menu at the top of **Style**. You can also click the part on the canvas. The part’s own sliders
  and choices, if its author added any, appear with the other rows. If one says your value **is not a value it takes**, the component’s allowed range has changed since you set it. The page ignores the
  old value until you choose a new one.
- In a visual component, such as one you made, choose a name after **Style one part**, or click the part on the canvas.

A placed **Section** also has **Column layout**, which arranges its columns without your having to select its container first.

To change every placement of a visual component of your own at once, choose **Edit everywhere…** in its menu. Most theme sections don’t have it. See [ways to change a theme section](help:components.theme-sections#which-way). If the component has design options, **Styling** there chooses between
**Base design** and one option, such as a dark look. See [editing a component’s design](help:components.create#edit-everywhere).

If a code component’s part says its code doesn’t place the classes it is given, styles can’t reach that part until its code changes.

## Add CSS the Inspector has no setting for {#extra-css}

Open the **Custom CSS** group and type into **Extra CSS**, with each declaration separated by a semicolon:

`text-wrap: balance; isolation: isolate`

It applies to this element only, at the size you are editing. It can’t be set for hover or another state. It takes up to 24 declarations and
2,000 characters. Selectors, `@media` rules, `url()`, comments, quotation marks and `!important` aren’t accepted.

It takes a fixed list of properties and not all of CSS. Among those refused are `position`, `z-index`, the offsets, `float`, `clear`, `font-family`, `cursor`, `pointer-events`,
`background-clip`, `perspective`, `content` and anything that starts with `animation`. Most of them have a row of their own in **Style**. The `transition` properties are accepted.

You can use your site styles as variables, such as `var(--so-color-brand)`, but not in `filter`, `backdrop-filter` or `clip-path`. `background-image` takes only a gradient or `none`.

Press Cmd+Enter (Ctrl+Enter on Windows and Linux), press Tab or click elsewhere to save. If any declaration can’t be used, none of them are saved: a message names the property and the field goes back to what it held. Copy a long block before you leave the field, so
you can correct it and paste it again.

For CSS that covers the whole site, or needs selectors, see [custom code](help:code.custom-code).
