---
id: components.conditions
title: Show or hide parts of a component by condition
summary: Hide an element when its content is empty, show it for one choice or state, and collapse a container with nothing left in it.
aliases:
  - conditional visibility
  - hide empty field
  - hide when empty
  - show if
  - conditional logic
---

Conditions belong to a component's design. They look at the values a placement has and decide what the published page contains. To hide something at certain screen widths instead, see [states and visibility](help:design.states-and-visibility). You set this up in visual components of your own. Most theme sections are code and don't have **Edit everywhere**: see [ways to change a theme section](help:components.theme-sections#which-way).

## Hide an element when its field is empty {#hide-empty}

For example, to leave out a badge that has no text:

1. Open your component with **Edit everywhere** and select the badge.
2. Open **Conditions**.
3. Under **Show when…**, choose the badge's property, and leave the test on **has a value**.

Placements with a badge show it. In the others the element is left out of the page, so no gap or empty box remains from the element itself.

Test it in Component Studio with **Sample** set to **Empty fields**. If a padded or colored container is still there, [hide the container too](help:components.conditions#containers).

## Which rules can a condition use? {#rules}

Every element inside a component has two rules under **Conditions**. **Show when…** starts at **Always shown** and **Hide when…** at **Never hidden**. An element with both shows only while the first holds and the second doesn't.

Choose what the rule reads:

- **Component properties**: any value the placement fills in.
- The fields of each item, for an element inside a [repeated list](help:components.lists).
- **UI state**: something visitors change with a click, as in [tabs](help:components.interactive).

Then choose the test:

- **has a value**: it isn't empty. For a yes or no, it is on.
- **is**: it equals the value you give.
- **is not**: it equals anything else.
- **is this item**: the only test for an [active item of a list](help:components.interactive#active-item). It holds for the item visitors chose, and is offered inside that list.

Only text, numbers, icons, choices and yes or no values can be compared. Pictures, links, lists and formatted text are tested for having a value.

If an element has an [entrance when shown](help:components.interactive#entrance), keep at least one of its rules on **UI state**. Changing or clearing the last one removes the entrance too. **Undo** brings back both.

## Hide a container when everything inside it is hidden {#containers}

Select the container in **Edit everywhere**, open **Conditions** and turn on **Hide container when all items inside are hidden**. The container goes, together with its spacing and background, once the rules on the items inside have hidden them all.

A list inside counts as shown while it has items and its own rules show it. A container that is turned into a slot can't use this switch, because it can't tell what a slot holds.

## A condition says it reads something that is gone {#broken}

The message "which the component no longer has here" means the property, item field or state the rule used was removed, or the element moved out of the list it belonged to. Choose another source in the rule, or set it back to **Always shown** or **Never hidden**.

If an element never shows and there is no message, look at both rules, then at the container around it. Any container that is hidden hides what is inside it. In **Layers**, an element's row says which conditions it has.
