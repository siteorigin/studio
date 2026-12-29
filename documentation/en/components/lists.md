---
id: components.lists
title: Repeat cards and items as a list
summary: Turn one card into a list each placement fills in, and add, order, style and limit the items.
aliases:
  - repeat as list
  - repeater
  - repeating cards
  - loop items
  - add another card
  - dynamic list
---

A list repeats one design for each item. Build the card once, and every placement can have as many as it needs, with its own words and pictures. You set this up in visual components of your own. Most theme sections are code and don't have **Edit everywhere**: see [ways to change a theme section](help:components.theme-sections#which-way).

## Turn one card into a repeating list {#repeat}

1. Build one card inside a component: a container with a heading, text, a picture or a button.
2. Open your component with **Edit everywhere** and select the card's container.
3. Choose **Repeat as list…** from its menu in the **Inspector**, on the canvas or in **Layers**.
4. Enter a **List name** of up to 80 characters, such as Cards, and confirm.

Every text, image, icon and link in the card becomes a field of the item. The list starts with three items, each a copy of your card, in every placement. Values that already come from a property stay the same in every item. So does what is inside a component placed in the card, and formatted text in a card that is a link.

To lay the items side by side, make the container around the list a row or a grid. One Undo turns the list back into the single card.

If your card is on a page rather than in a component, [create a component](help:components.create#from-page) from the group around it first.

## Why is Repeat as list missing or refused? {#refused}

It works on a container below the top of one of your own visual components. It isn't available, or says why, when the container:

- is the whole component. Put the card in a container inside it.
- is already in a list, or holds a list or a slot.
- holds an anchor, which every item would share. Remove the anchor first.
- holds a dialog or drawer, or takes part in tabs or other UI state.
- has no text, image, icon or link of its own, or has more than 20.
- holds the image that a container around it opens full size.
- is in a slot with a limit on how many items it holds.
- has conditions of its own, inside a container that hides when everything in it is hidden.

The component also needs room for one more property, out of 60.

## Add, reorder and remove items on a placement {#items}

Select the placement and open the list under **Content**. Choose the **Add** button at the bottom, open an item's row to fill in its fields, and use its move or remove buttons. You can drag rows too. For the basics, see [reorder items](help:editing.first-edits#reorder-list) and [add items](help:editing.first-edits#items).

- A count beside the list's name shows the limit, if there is one. At the limit, **Add** says so: remove an item first.
- Some lists need a minimum, such as two tabs. Then **Remove** says to add one first. A list can also be fixed at one length, and says so.
- A list of pictures shows as a grid. **Choose images…** adds several at once from **Assets**.
- An item marked **Incomplete** is missing a required value.

After you remove an item, the notice offers Undo.

## Style one item differently from the others {#style-item}

Click an element inside an item on the page. In **Style**, choose whether the change goes to every item or this one only. Styles for one item are kept with that item when you reorder the list, and you can reset it to the shared style later.

To make items differ by their content instead, give the design a [condition](help:components.conditions) that reads the item, for example a badge that shows only when it has text.

To change the design of all items on every page in a component of your own, use **Edit everywhere** and select the card inside the list.

## Fill a component's list from a collection {#collection}

A list can show entries from a collection, such as posts or team members, in place of items typed by hand. Where a placement's list supports it, the switch is above the list under **Content**. The items then come and go with the collection, and you edit them as entries.

See [lists and queries](help:content.lists-and-queries) for choosing, filtering and ordering entries. A placement connected this way can't be [detached](help:components.create#detach) until it shows its own items again.
