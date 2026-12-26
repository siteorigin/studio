---
id: components.interactive
title: Add tabs, carousels, switches and drawers
summary: Use ready-made interactive sections, or build tabs, disclosures, toggles, dialogs and drawers in a component without code.
aliases:
  - tabs
  - slider
  - accordion
  - popup
  - modal
  - drawer
  - monthly yearly toggle
  - slideshow
  - show content on click
---

For most sites a ready-made section is enough. When you need your own design, a component can hold UI state: a value visitors change by clicking, which decides what shows.

## Which ready-made section has tabs, a slider or a toggle? {#ready-made}

Open **Insert** and search for the name. In the Foundation theme:

- **Tabbed showcase**: one to six tabs, each with text and a picture.
- **Steps with pictures**: choosing a step shows its picture.
- **Carousel**: a slider of pictures that scrolls sideways by swiping or with buttons.
- **Logo strip**, with **Layout** set to **Ticker**: logos that move past when there are [too many to fit in a row](help:components.foundation-business#logo-strip).
- **Before and after**: a divider that slides between two pictures.
- **Picture notes**: numbers on a picture that open notes.
- **FAQ**: rows that open and close, for an accordion.
- **Pricing with billing switch**: plans with a monthly and annual price.
- **Checklist**: tasks that visitors tick off.

Other themes have their own sections, with their own names and settings. See the [Foundation reference](help:components.foundation) for the details of each.

For open and close rows of your own design, insert an **Expandable section** element. See [basic elements](help:design.elements).

## Make a carousel from my own cards {#carousel}

To make a slider that holds anything, insert the **Content carousel** element from **Insert**. It starts with three empty slides, and each takes any elements: a card, a quote, a picture with text. Add more with **Add slide**.

To turn an existing row of cards into one, the container has to be a bulleted list, with a list item for each card. Select it, set its tag to **Bulleted list**, and turn on **Carousel** under **Content**. Then, under **Style**, set **Layout** to **Horizontal stack** and turn **Wrap** off. A row that wraps, or a grid, keeps its own arrangement and doesn't slide. The switch can't be turned on if the container is a link or opens something when clicked.

Visitors swipe or scroll it sideways, or use the **Previous** and **Next** buttons, which show when the slides don't all fit. To repeat the slides from a list, make the card inside the carousel [a repeating list](help:components.lists#repeat).

For slide widths and other settings, see [basic elements](help:design.elements). For a row of pictures, the theme's **Carousel** section is quicker.

## What is UI state in a component? {#ui-state}

UI state is a value that belongs to one placement while a visitor looks at the page, such as which tab is open. Buttons change it, and conditions and variants read it. It isn't saved: a reload starts again.

This is for visual components of your own, not for theme sections written in code. Open the component with **Edit everywhere**, select the whole of it, and open **UI state**. Name the state, up to 80 characters, choose its kind, and choose **Add state**:

- **Options**: one of 2 to 50 named values, for tabs or a billing switch. Type them separated by commas. It starts on the first.
- **Yes or no**: on or off, for something that opens. It starts off.
- **Active item of a list**: which item of a list is chosen. Pick the list beside it. It starts on the first item. The kind is offered only when the component has a list: see [clicking an item to show it](help:components.interactive#active-item).

You can change the starting value afterward. A component can have 20 states. To remove one, first clear every use of it.

## Build tabs without code {#build-tabs}

1. Under **UI state**, add a state of the **Options** kind, such as "Tab" with one option for each tab.
2. Add a row holding one button for each option, and nothing else.
3. For each button, open **When clicked** and set **Also changes** to switch the state to its option. Leave the button without a link.
4. Add one container for each option, and put that tab's content in it.
5. For each container, open **Conditions** and set **Show when…** to the state, **is**, and its option.

Built this way, the published site treats them as real tabs: the arrow keys move between them, screen readers announce them, and printing shows every panel. If you leave out an option's button or panel, the content still shows and hides, but as plain buttons.

Try it in **Preview**. In Component Studio, the preview bar can show each state while you edit.

## Click an item in a list to show its details {#active-item}

Use this when each item of a list has a button and one item is open at a time, such as a list of steps with a picture for each.

1. Make sure the component has a [repeating list](help:components.lists#repeat). Under **UI state**, add a state named "Active step", choose **Active item of a list**, and pick the list.
2. Select the button inside the list's item. Under **When clicked**, set **Also changes** to **Make its item the** followed by the state's name. The button should have no link.
3. Select the content of the item that should show only for the chosen one. Under **Conditions**, set **Show when…** to the state, and leave the test on **is this item**.

Buttons outside the list can offer **Next** and **Previous** instead, with **Go round at the end**. The two choices about "its item" appear only for things inside that same list.

**Each placement starts on** sets which item is open at first. If a placement has fewer items than that, its last one is used.

## Make a button change what the component shows {#when-clicked}

Select a button inside the component in **Edit everywhere** and open **When clicked**. **Also changes**, which is there once the component has UI state, lists what it can do with the component's UI state: toggle it, turn it on or off, switch to an option, or go to the next or previous one. A button inside a list can also make its own item the active one. **Go round at the end** lets next and previous start again from the other end.

A button that has a link keeps it and does both. A button without a link only changes the state, and it is still shown on the site.

For a price that changes with a billing switch, put one text for each price in the card, and give each a condition on the state.

If the section warns that the change is no longer allowed, the state or its option was removed. Choose another, or clear it.

## Make a button copy text {#copy-text}

Select the button, open **When clicked** and set **Does** to **Copies text**. Enter the **Text to copy**, such as a discount code. Visitors who click are told that it was copied, or that their browser didn't allow it.

A click does one thing, so once you enter the text, the button's link and any change to UI state are removed, and **Also changes** is hidden. Until then the button works as before. The text can have up to 2,000 characters.

If you can't choose it, the button's link comes from a property or an entry. Set its link to none in the design first.

**Calls an API endpoint** works the same way once you choose the endpoint: the button calls one of your site's own endpoints and does nothing else. It is offered in Developer mode, and needs a site with a server. See [endpoints](help:code.endpoints).

## Build a popup dialog or a slide-out drawer {#dialog}

1. Add a **Yes or no** state, such as "Menu open".
2. Add a container with the content, and in **Conditions** set **Show when…** to that state.
3. With the container selected, open **Dialog or drawer** and set **Show it**.
4. Give a button outside it a click that turns the state on, and a button inside it one that turns it off.

**Show it** has these choices:

- **In its place**: an ordinary part of the page that opens and closes.
- **Dialog in the middle**: over the page, centered.
- **Drawer from the start side**, **Drawer from the end side** or **Drawer from the bottom**: slides in from an edge.

Escape closes it. Each dialog or drawer needs a state of its own, as its only condition. It has to be a plain container without a link, an anchor or a scroll entrance. It can't be the component's top container, or sit inside a list, a slot, a carousel, a linked card or something that has a condition. If it can't open over the page, the section says why, and it shows in its place.

To edit what is inside, open it in Component Studio with the state set to on in the preview bar.

## Animate content as a tab or panel opens {#entrance}

Select the container or text that has a condition on UI state and open **Entrance when shown**. Set **When its state shows it**:

- **At once**: no animation.
- **Fade in**: it fades into view.
- **Fade in and lift**: it fades and rises slightly.

It plays each time a visitor's click shows the content, never as the page first loads. Hiding is always immediate. Visitors who ask their device for reduced motion see the content at once.

The entrance needs a condition on UI state. If you change or clear the last one, the entrance is removed with it. **Undo** brings back both, or set the entrance again after you add a new condition.

Dialogs, drawers and content that already has a scroll entrance don't use this. For scroll effects, see [motion](help:design.motion).
