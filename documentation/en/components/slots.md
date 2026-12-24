---
id: components.slots
title: Leave space for content in a component with slots
summary: Add a slot to a component, choose what it takes, turn a container into a slot, and fill it on each placement.
aliases:
  - slot
  - empty area in a component
  - drop zone
  - nested content
  - component children
  - wrapper component
---

A slot is an open place in a component where each placement puts elements of its own. Use one when a [property](help:components.properties) is too narrow: a card whose lower half holds a form on one page and a list on another. You set this up in visual components of your own. Most theme sections are code and don't have **Edit everywhere**: see [ways to change a theme section](help:components.theme-sections#which-way).

## Add a slot to a component {#add}

1. Open your component with **Edit everywhere** and select the container the slot should go in.
2. Open **Slots**, enter a name for the slot and choose **Add slot**.

The slot appears in the design as a marked space and takes anything until you say otherwise. Placements show nothing there until you fill it.

If you are told to select a container, pick one in the design that can hold other elements. If a slot says it isn't in the design yet, add it from **Insert**.

## Limit what a slot accepts {#limits}

Open **Slots** in **Edit everywhere** and edit the slot:

- **Name**: what placements and **Insert** call it, up to 60 characters.
- **What belongs there**: a note for you and the AI, up to 300 characters.
- **Takes**: **Anything**, or **Only what's checked**. You can check kinds of component, such as media or conversion, and kinds of element: **Containers**, **Text**, **Images**, **Buttons**, **Icons** and **Dividers**.
- **Holds at most**: a whole number up to 1000. Leave it blank for no limit. 0 keeps the slot empty.

Choose **Save**. A limit that content on your pages already breaks is refused, and the message says where that content is. Move it out first.

## Turn a container into a slot {#from-container}

Select the container inside the component and choose **Turn into slot…** from its menu. Enter a **Slot name**, then say what happens to what the container holds now:

- **Move it into each placement**: every placement gets its own copy to edit. New placements start empty. This needs at least one placement, and is unavailable if another component's code uses this one.
- **Keep it as the slot's default content**: it shows wherever a placement leaves the slot empty.
- **Leave the slot empty**: the content is removed, and the button says so.

The container keeps its place, layout and styles. One Undo puts it all back.

If the item is unavailable, its note says why. Common reasons: the container is repeated by a list or holds one, already holds a slot, or hides when everything inside it is hidden. Content that takes part in tabs or other UI state can't move into a slot either.

## Put content in a slot on a page {#fill}

Select the placement and open **Slots** in the **Inspector**. Each slot shows what it takes and how much it holds. Choose **Add…** and pick from the list, which offers only what fits.

Two other ways:

- In **Layers**, open the placement to see its slots, empty or filled. Select one, then choose something in **Insert**. It goes after anything the slot already holds. Press Escape to stop adding there. In the shared header and footer, use **Add…** instead.
- Drag an element onto the slot, on the page or in **Layers**.

If **Add…** is unavailable, the note under it says why: the slot is full, takes no content, or isn't shown with this placement's settings. All of these wait while the AI is making changes. If something you drag won't go in, the slot doesn't accept that kind.

Choose an item listed in the slot to select it, and then edit it as you would anywhere on the page.

## Empty a slot or move its content out {#empty}

Select the placement and open **Slots** in the **Inspector**.

- **Move out**, or **Move all out**: puts the content after the placement on the page. At the top level of a page, loose elements get a new section around them.
- **Clear**, or **Clear all**: deletes the content.

Both can be undone. Content can't be moved out in the shared header or footer, so only **Clear** works there.

After clearing, the slot shows its default content if it has some.

## Remove a slot from a component {#remove}

Open **Slots** in **Edit everywhere** and remove the slot. If no placement has anything in it, it goes at once.

If placements hold content there, a review lists them. Choose **Go to placement** to rescue what you want to keep. **Remove slot and its content** deletes the slot together with everything the placements hold in it. Undo brings both back.

The review can also say why the slot can't be removed yet, for example because that would hide what another slot holds. Settle that first, then remove the slot.
