---
id: design.states-and-visibility
title: Style hover and focus, or hide an element
summary: Change how something looks when pointed at, focused, pressed or selected, add ready-made hover effects, and hide elements at some screen sizes.
aliases:
  - mouseover
  - rollover
  - hover color
  - hover animation
  - hide on mobile
  - element disappeared
---

A state is a moment when an element looks different, such as while the pointer is over it. Visibility decides whether it shows at all at a screen size.

## Change how an element looks on hover or focus {#states}

For example, a card can change color when the mouse goes over it.

1. Select the element and open **Style**.
2. Choose **State** and pick a state. The canvas shows the element in it.
3. Change the colors, border, shadow or anything else offered. Unchanged rows say **From Default**.
4. Set **State** back to **Default** to edit the normal look again. Selecting another element does that too.

On a placed component, changing the normal look of a setting also [replaces the hover and focus look its design gave it](help:design.style#placed-sizes). Set **Hover** and **Focus** again if you want them.

The states are:

- **Default**: at rest.
- **Hover**: the pointer is over it.
- **Selected**: it is the chosen tab, a toggle that is on or an open panel.
- **Focus**: it has keyboard focus.
- **Active**: it is being pressed.
- **Group hover** and **Group focus**: the pointer or focus is anywhere in its [group](help:design.states-and-visibility#group-hover).

You see the states an element can have, and any that already hold changes. Plain text, a picture, an icon or a divider offers **Hover** but not **Focus**. **Selected** appears on containers, and on a button that changes something in its component.

Give **Focus** a look as clear as **Hover**. Visitors using a keyboard see only that one, and touch screens have no hover.

## Know what a state can and can’t change {#state-limits}

A state changes how an element looks, never the room it takes. That way nothing jumps when a visitor points at it.

- Every state can change colors, backgrounds, borders, corners, shadows, opacity, filters, outlines, **Text shadow**, text decoration, **Backdrop blur**, **Blend mode**, **Drawn underline**, **Cursor** and **Pointer events**.
- **Hover** and **Focus** can also shift, scale and transform the element.
- **Group hover** and **Group focus** can do that and rotate it.
- No state can change the text size, spacing, width, layout, clip shape, visibility or **Extra CSS**.

If two states apply at once and set the same thing, **Selected** wins over all the others. A chosen tab keeps its **Selected** color while the pointer is on it.

States work with screen sizes. Choose **Tablet** and **Hover** together to change the hover look at that size only. It shows where there is a mouse, such as in a narrow window on a computer. Touch screens don’t show hover at any size.

Within one element, a state set for **All sizes** wins over the normal look you set for one size. If **Focus** has a color for **All sizes** and **Default** has another for **Phone**, the focus color shows on phones too. Set **Focus** for **Phone** if it should differ there.

Changes happen at once unless you ease them. Set [Animate changes](help:design.motion#transitions) on the **Default** state. For visitors who ask for reduced motion, colors still change but nothing moves.

## Add a ready-made hover effect {#hover-effects}

**Hover effect** sets the hover, focus and timing styles in one step you can undo. It writes them for the size chosen in **Edit styles for**, and adds its timing to your own **Animate changes**, which stay. **Lift card** also replaces the **Shadow** and **Shift up or down** you set for hover and focus.

- **Lift card**: on a container. It rises 4 pixels and gets a shadow.
- **Zoom image**: on a picture. It grows slightly inside its frame.
- **Underline link**: on a text link. A line draws across under it.

Only the effects that suit the element are listed. For a picture inside a placed component, a note can say that **Zoom image** needs the box around it to clip it first. That box belongs to the design. In a visual component of your own, set its **Overflow** to **Clip** with **Edit everywhere…**.

Choose **None** to take the effect off. Your own **Animate changes** stay, but a **Shadow** or shift that **Lift card** replaced doesn’t come back. Undo brings it back. You can also change its styles afterward under **State**. **Hover effect** then says **None**, with a note that the effect **was changed here**. Everything still works. **Remove them** in that note clears the effect’s
remaining styles and keeps the ones you changed. **Reset** those rows to clear them too. The field isn’t shown while you are editing a container width.

The underline is an ordinary setting called **Drawn underline**, which is **Ready, not drawn** at rest and **Drawn** on hover.

## Change parts of a card when any of it is hovered {#group-hover}

Use this to move an arrow or change a heading’s color when the pointer is anywhere on the card.

1. Select the container that is the whole card. Open **Advanced** and turn on **Interaction group**.
2. Select the part inside it. In **Style**, set **State** to **Group hover** and change it.
3. Do the same for **Group focus**, which applies while a link or button in the card has keyboard focus.

If **Group hover** isn’t in the menu, no container around the element is an interaction group. A group inside another group is separate: what it holds follows the inner one.
Some components already have one in their design.

## Show or hide an element at one screen size {#hide-by-size}

Use this to hide a picture or a section on mobile, or to show it only there.

1. Select the element and open **Style**.
2. Under **Edit styles for**, choose the size, such as **Phone**.
3. In the **Visibility** group, set **Visibility** to **Hidden**.

To show something on phones only, choose **All sizes** and **Hidden**, then **Phone** and **Visible**.

[**Layers** has the same commands](help:editing.screen-sizes#visibility) in each row’s menu, for the size on the canvas or for every size.

A hidden element is still in the page’s code, and its pictures may still download. Don’t use it to keep something private or to store content you no longer want. Two copies of a section, one
for each size, also mean two places to update. **Visibility** can’t change by state or by container width. To show something depending on its content, use
[conditions](help:components.conditions).

## Hide a container when nothing inside it shows {#hide-empty-container}

When every item in a container is hidden or a list in it has no entries, the container’s own padding and background can leave an empty box. A switch on the container can hide it together
with its contents. The container comes back when any of them shows. Select the container and look for the switch in the **Inspector**. Its name depends on where you are:

- **On a page, in the header or footer, or in an archive layout**: **Hide when everything inside is hidden**, under **List visibility**. That section shows only when the container directly holds a list filled from a
  collection, or another container with its own switch on. It also shows wherever the switch is on already.
- **In an entry layout, or in what a collection list repeats for each entry**: **Hide when empty**, at the end of the section named after your entries, such as **Which posts show it**. It says **Also hide when empty** if the
  container has a rule of its own there. A list of entries inside the container counts as shown here. Inside a list that is itself in an entry layout, the switch shows only if it is on already.
- **In a component’s design**: **Hide container when all items inside are hidden**, under **Conditions**. See [hiding a container in a component](help:components.conditions#containers).

The switch isn’t there while the [design is locked](help:together.content-mode). To hide the items themselves, see [conditions](help:components.conditions) for components and
[layouts](help:content.layouts) for entries.

## Find out what is hiding an element {#find-hidden}

If something is missing from the canvas, find its row in **Layers**. A closed eye means it is hidden at the size on the canvas. An arrow on a dimmed row means a layer above hides it, and choosing the arrow takes you there.

Right-click the row. If a container around it is the cause, the menu says **Hidden on** that size **by** the container’s name, and **Select** takes you to it. **Also hidden on** means the element and a container are both hidden. Show the container, or move the element out of it.
If the element is hidden itself, choose **Show on** the size or **Show at every size**.

If its row has neither mark, look for another cause:

- Its **Opacity** is 0, or its text is the same color as the background.
- Another element covers it. Check [Layer](help:design.position#layer).
- It is outside a box whose **Overflow** is **Hidden** or **Clip**.
- A [condition](help:components.conditions) isn’t met.
- Its container is set to hide when it is empty, and nothing in it shows. See [hiding an empty container](help:design.states-and-visibility#hide-empty-container).
