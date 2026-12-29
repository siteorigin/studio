---
id: design.reuse-styles
title: Copy styles and make style presets
summary: Copy the look of one element onto others, or save it as a style preset that updates everywhere it is linked.
aliases:
  - format painter
  - paste style
  - CSS class
  - reusable style
  - style preset
---

Copying gives another element the same changes once. A style preset stays linked, so changing it later changes every element that uses it.

## Copy the style of one element onto another {#copy-paste}

Only changes made on the element itself are copied. What it gets from a style preset, its component’s design or the theme is left behind, so link the same preset too.

1. Select the element or section you want to copy from. Open its menu, by right-clicking it on the canvas or in **Layers**, or from the
   **Inspector**, and choose **Copy style**. The status bar shows whose style you copied.
2. Select the element to change and choose **Paste style…** from the same menu. To change several at once, select them together in **Layers** first.
3. Under **Sizes**, keep **Match the copy**, or choose one size to paste only what the copy sets for it. **Match the copy** can [clear values on the element you paste onto](help:design.reuse-styles#paste-clears).
4. Read the list of changes. Clear the checkbox of anything you don’t want, then choose the **Paste** button, which shows how many styles it will change.

The paste is one edit, so one undo takes it back. Only styles are pasted, and that includes pictures in **Background layers**. Text, links, picture elements and design options stay as they are.

## What pasting a style clears or moves {#paste-clears}

For each style in the copy, **Match the copy** makes the other element match everywhere. It also clears the values the copy doesn’t have for that style: at other screen sizes, at container widths, and for hover, focus and other states.
Pasting a plain **Background** onto a button, for example, removes the hover background you gave that button. The review counts the values cleared, so read it before you paste. Styles the copy doesn’t set at all stay as they are.

Choosing one size clears nothing. It pastes the values the copy sets for that size, including its hover and other states. Container width values are pasted only with **Match the copy**.

Some styles can move or hide the element:

- **Position**, its offsets, **Layer**, its place and span in a grid, and **Order** start unchecked, so the element stays where it is. Check them to move it too.
- Outside spaces and **Visibility** start checked. Clear their checkboxes if you don’t want them.

## Fix a style that won’t paste {#paste-problems}

The review lists what it leaves out under **Not pasted**, with a reason for each. Common ones are:

- The element doesn’t offer that setting. A picture has no **Text size**, for example.
- **Extra CSS** is never pasted. Copy its text by hand.
- The value follows a site style that has been removed since you copied it.
- A part’s style came from a component, and the other component has no such part.

If **Copy style** says the element has **no style changes of its own to copy**, its look comes from its component, a preset or the theme. Copy from there, or link the same preset.

## Find out why Paste style is unavailable {#paste-unavailable}

If **Paste style…** is unavailable, its menu line says why. **Copy a style first** means nothing has been copied from this
project since you opened it, and **Read-only** means the project can’t be changed. With several layers selected, a line such as **1 takes no style** means one of them, a list for example, can’t be styled. Leave it out of the selection. The commands aren’t offered while you are editing a
component’s design everywhere, or while the [design is locked](help:together.content-mode).

When you paste onto one card of a list, the review says whether it changes this card or the style they all share. To switch,
cancel and change [Apply to](help:design.style#cards) in the **Inspector**.

If the review says the layers **have changed place** or that what the paste reaches **has changed**, the page was edited while it was open. Close it and choose **Paste style…** again. A guest in a live session can also see **Too many changes for one edit**. Clear some checkboxes or select fewer layers.

To let go of the copied style, choose the close button beside its name in the status bar.

## Save a look as a style preset {#create-preset}

A style preset is a named set of styles for ordinary elements, like a class in CSS.

1. Style one element the way you want it.
2. At the top of **Style**, find **Style presets** and choose **New preset**. The element’s spacing, typography and appearance
   styles for all sizes move into the preset and the element is linked to it, so it looks the same.
3. The preset opens for editing with a name such as **Preset 1**. Give it a name that says what it is for, and change its styles if you want to. To open it again later, choose **Edit preset**.
4. On another element, choose the preset from **Link a preset…**, which shows when the site has a preset that element doesn’t use yet.

A preset holds the normal look for all sizes. Styles for one screen size, for hover or for another state stay on the element,
and so do layout, size, position, columns of text, transforms, motion, visibility and **Extra CSS**. **Cut off long text**, **Background layers**, **Background clip** and **Drawn underline** can’t be part of a preset.

Presets work on elements in pages, in the shared header and footer, and in collection layouts. Placed components, lists and slots don’t have them, and neither does anything inside a component’s design.
A component’s own design is the way to share a look there.

If Studio refuses to turn content into a component, or to move it into one, and says it **links the style preset**, unlink the presets from the elements in it first. Unlinking takes the preset’s look away, so note its values if you want to set them again in the component’s design.

## Edit, order, unlink or delete a style preset {#manage-presets}

Editing a preset changes every element linked to it. An element’s own styles win over its presets, so an element that
doesn’t change has a value of its own, or a later preset that sets the same thing. **Reset** the row to clear its own value. For a later preset, change the order.

- **Move up** and **Move down**: change the order when an element has several. A later preset wins over an earlier one.
- **Unlink**: takes the preset off this element. The preset stays for others.
- **Delete preset**: removes it from the site. Choose **Edit preset** first, because the button is at the end of the preset’s settings there. It is also under **Yours** in **Site styles**. If elements still use it, Studio lists where and asks you to choose **Unlink and delete**.
  Those elements lose the look the preset gave them.

You can link up to 8 presets to an element and have up to 200 in a site. **New preset** isn’t shown once you reach either limit. A name has up to 60 characters, and two presets can’t have the
same one, even with different capitals. All of them are
listed in **Site styles**. The published site has plain CSS for them, with nothing extra for visitors to download.
