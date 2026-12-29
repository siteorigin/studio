---
id: components.studio
title: Work on a component alone in Component Studio
summary: Open a component by itself, try it with long or missing content, compare its options side by side and add design choices.
aliases:
  - component studio
  - component variants
  - design options
  - test long text
  - compare variants
  - isolated component preview
---

Component Studio shows one component by itself, away from any page. Changes to the design there reach every placement, as they do with **Edit everywhere**. The choices in the preview bar change nothing.

## Open and leave Component Studio {#open}

In the **Components** tab, choose the card of one of your own components. You can also open the command menu and type "Open", then the component's name. While you are editing a component everywhere on a page, choose **Open in Component Studio** in the bar at the top.

Click a part in the preview to select it and change it in the **Inspector**. Press Escape to go back to the whole component. With nothing selected, the **Inspector** describes the whole component: **Where used**, its variants and its **Lineage**, which says what it was copied from, or that it was imported or made with AI.

The bar at the top has **Copy**, which lets you paste another placement on any page. For the header or footer it is unavailable. **Edit with AI** is there while AI features are on, and for a code component only in Developer mode. Choose **Done editing** to go back to the page. While editing, Escape also finishes once nothing is selected.

In **Preview**, clicks use the component as a visitor would, so try tabs and buttons there. Escape belongs to the component then, for example to close a dialog, so leave with **Done editing**.

A code component opens too. You can try its options and properties, but its layout and styles are in its [code](help:code.components). If it has a table property, the **Inspector** has a section for its default table, named **Default** and the table's name, where you can also turn on **Sample content**.

## Test a component with long, short or missing content {#samples}

Use **Sample** in the bar marked **Preview only**. It fills the preview with other content and changes neither the design nor your pages:

- **Starting content**: what a new placement begins with.
- **Long copy**: long words and sentences, to see what wraps or overflows.
- **Empty fields**: what remains when optional content is missing.
- **Right-to-left table** and **Largest table**: for a component with a table. The largest is 12 columns by 60 rows.
- **Content of a placement**: what one of your real placements holds.

A sample is offered only when it would change something. A reset button returns the bar to the starting content.

If a gap stays where empty content was, [hide the element or its container](help:components.conditions) when the content is missing.

## Preview an open tab, menu or dialog while editing {#states}

If the component has [UI state](help:components.interactive#ui-state), the bar marked **Preview only** has a control for each state, beside those for its variants. Set it to the tab, panel or dialog you want to work on. The preview shows it and you can select and style what is inside. What visitors start with doesn't change.

When the controls don't fit in one row, the rest are behind a button such as "3 more". It is marked when one of the hidden choices has been changed. For a code component, the bar also has its choice, yes or no, number and text properties, so you can try values without changing any placement. Other kinds, such as pictures and lists, aren't offered. These controls are hidden while **Sample** shows the content of a placement.

A reset button beside a control puts it back where placements or visitors start.

## See the component on its page's background {#surroundings}

Select a placement of a visual component of your own on the page, choose **Edit everywhere**, then **Open in Component Studio**. Studio takes the background, colors and type around that placement, for example from a dark section, and the preview bar shows **Surroundings**:

- "As on" with the page's name: the component on those surroundings.
- **Site default**: the site's own background, colors and type.

This is a preview choice only. **Surroundings** is missing when you open Studio from the **Components** tab or the command menu, since there is no page to take them from.

The surroundings are taken in light or dark colors, whichever the canvas showed. If you switch the canvas to the other, the site's own background shows until you switch back.

To check phone and tablet widths, change the canvas width as you would on a page. See [screen sizes](help:editing.screen-sizes).

## Give a component design options such as Light and Dark {#variants}

A variant is a named choice each placement makes, such as **Tone** with the options Light and Dark. Open the component, select the whole of it, and open **Variants**.

1. Enter a name for the choice and its first option, then choose **Add choice**. A **Default** option is added beside yours, and placements start on it, so your pages stay as they are. For a second choice, choose **Add another choice** first.
2. Add more options with **Add option**.
3. Choose the paintbrush beside an option. **Style** now changes that option alone, and the **Inspector** says which placements it reaches.
4. Set colors, spacing or visibility. Choose **Style the base design** when you are done.

**Each placement starts on** sets the option new placements use. Placements that never chose follow it too. An option's styles win over the base design's.

A choice's name can have up to 40 characters and an option's up to 60. If a placement shows the option or choice you remove, you are asked first. Those placements go back to the starting option. Removing the last option removes the choice. An option that another component offers through its own UI state or choice property can't be removed until it is taken out there.

On a page, select a placement and pick its options under **Design**.

## My style change went to the wrong option {#styling-target}

Check **Styling** at the top of the **Style** section, which is there once the component has a choice. It says whether you are changing the **Base design** or one option, and you can switch there.

If you choose another option in the preview bar while styling one, **Style** goes back to the base design, so that you never style something you can't see. The **Inspector** says so and offers to style the earlier option again.

A change to the base design may seem to do nothing. The option in the preview may set the same style, and it wins. The style row says when that is so. Style the option, or reset the style there.

Options can't style everything. A list or a slot has no styles of its own, so select what is inside it. If the design has more than one element at its top level, options style only the first and what it holds. On the others, **Styling** can't be changed.

## Compare all options side by side {#compare}

Choose **Compare** in the preview bar, which is there when the component has a choice with options to compare. The board shows each option next to the others with the same content.

- **Variant**: the choice to compare, when the component has more than one with options.
- **Rows** or **Grid**, also with more than one: **Rows** compares the options of one choice. **Grid** shows two choices together, a frame for each combination, and you pick them under **Down** and **Across**.
- **Backdrop**: the background behind them. Pick the canvas's, **Site default**, **Light**, **Dark** or **Checkerboard**.
- **Whole page**: shows each frame at the full page width. Otherwise a component narrower than the page is framed closely, without the empty margins. The button is there only for such a component.
- The zoom buttons and **Fit**: make the frames larger or smaller. Pinching, or scrolling with Cmd (Ctrl on Windows and Linux) held, zooms too.

Up to six options show at a time, with buttons to page through the rest. A grid shows up to three options in each direction and says how many combinations it leaves out.

Choose a frame to edit that option on the canvas. Press Escape to go back. **Compare** is unavailable in **Preview**.
