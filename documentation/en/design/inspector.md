---
id: design.inspector
title: Find your way around the Inspector
summary: What the panel on the right shows for a section, a basic element or a component, and where each kind of setting is.
aliases:
  - inspector
  - properties panel
  - settings panel
  - right sidebar
  - element options
---

The **Inspector** is the panel on the right. It shows the settings of whatever is selected. Open it from the buttons at the right edge, or choose **Inspect** on the canvas toolbar. Choosing its button again hides it. With nothing selected on the page, it has the page's own settings.

## The parts of the Inspector {#sections}

The heading names the selection and says what it is, such as a basic element, one of your components or a section from the theme. Below it, settings are in sections you can open and close:

- **Content**: words, pictures, links and lists.
- **Design**: choices the component offers, such as **Tone** or **Layout**. For a visual component on a page, point at a choice, or move to it with the arrow keys, to see it on the page before you pick it. A theme section made with code changes once you choose.
- **When clicked**: what a button does. Only for buttons.
- **Style**: spacing, size, colors, type and layout. See [style an element](help:design.style).
- **Component**: actions on a placed component, and how many times it is used.
- **Advanced**: the HTML tag, anchor ID, motion and other less common settings.

A section is left out when the selection has nothing for it. While the design is locked, the design sections are hidden.

## Buttons in the Inspector heading {#header}

- **Edit with AI** asks the assistant to change the selection.
- **Try variations** makes alternatives to choose from. It is there for elements of a page and of the shared header and footer. Both buttons are missing when the assistant is turned off or unavailable to you.
- **Edit code** opens the code of a code component of your own. It shows in [Developer mode](help:code.developer-mode).
- **More actions** has the commands for the selection, such as **Create component…**, **Copy style**, **Duplicate**, **Lock** and **Delete**.

When several layers are selected, a line under the heading says how many. Settings change only the named one. In **More actions**, the commands under its name act on it alone, and those under the number selected act on all of them: **Paste style…**, wrapping, copying, **Duplicate** and **Delete**. **Edit with AI** and **Try variations** in the heading are about all of them too. In a collection's layout, **Edit with AI** is about the whole layout. To move them together, use [Layers](help:design.layers#several).

## Change one part of a component {#parts}

A placed component, such as a hero section, has settings for the whole and for its parts.

1. Select the component, and click the part on the page. A visual component also lists its parts under **Parts**, and once a part is selected, **Parts** leads to the others.
2. Change what is offered for that part.
3. To go back to the whole component, choose its name beside **Part of**.

To style one part and leave the rest alone, open **Style** on the whole component. Foundation's sections, and other components made with code, have a **Part** menu there when they have several parts to style. A visual component lists the names beside **Style one part**.

What you change here affects this placement. In a visual component of your own, **Edit everywhere…** changes the design for every page that uses it. **Make unique…** gives this placement a separate copy. See [components](help:components.overview).

## Remove a part you do not need from a section {#remove-part}

Many sections have parts you can leave out, such as the small line above the heading, a second button or a picture. Select the part on the page and press Delete, or right-click it and choose **Delete**. Studio empties its field, and the section closes the gap.

To bring the part back, select the section and fill in the field again under **Content**. For a card or another list item, open its row there first.

**Delete** is missing when the section needs that part, when an entry supplies it, or when the design always shows it. To take it out of a component of your own, use **Edit everywhere…** or **Make unique…**. Most theme sections don’t have **Edit everywhere…**. See [ways to change a theme section](help:components.theme-sections#which-way).

## Fix a problem shown at the top of the Inspector {#problems}

When something would stop working for visitors, a message shows above the settings, even while **Content** is closed. Examples are a button whose link no longer goes anywhere, a form with no service and a video with no address.

Choose the button in the message, such as **Go to field** or **Choose another link**, to go to the setting. One or two problems show in full. With three or more, the first one shows and a **Show** button with the number left opens the rest. The message goes when the setting is put right.

## Save, undo or reset a setting {#saving}

A one-line text field saves when you press Enter or leave it. In a field that takes several lines, Enter starts a new line. Press Cmd+Enter (Ctrl+Enter on Windows and Linux) or leave the field to save. Escape, pressed before that, puts the saved words back. Menus, switches and colors save as you choose. Every change can be undone with Cmd+Z (Ctrl+Z).

In a component made in your project, a setting this placement has changed says **Set on this placement.** Choose **Reset to default** under it to go back to the component's own value. Lists, and most settings of a theme's section, do not have the button. Use **Undo** for those. In **Style**, use **Reset** beside a property.

If text is longer than a field allows, the field says so and the text is not saved. Shorten it, or press Escape to put back the saved text.

## Edit the items of a list {#lists}

Cards, questions, prices and similar items are rows of a list under **Content**. Open a row to edit it. Drag a row, or use its move buttons, to reorder. Use **Add** followed by the item's name for another, and **Remove** on a row to take one away.

A list can have a smallest and a largest number of items. When it is full, the add button is unavailable. A list filled from a collection has no rows to edit here. Its settings choose which entries show.

## Set an anchor ID or HTML tag {#advanced}

Open **Advanced**.

- **Anchor ID** gives the element an address on the page, so a link can jump to it, as `#services`. It must be different from every other anchor on the page. You can also let Studio make one when you [link to a section](help:editing.links#section).
- **Tag** sets the HTML element of a container. See [HTML tags](help:design.elements#tags).

## Add a data attribute for a script or analytics tool {#data-attributes}

A data attribute is a name and a value written into the element's HTML. Some analytics, animation and testing tools ask you to add one. You do not need Developer mode.

1. Select the element and open **Advanced**.
2. Under **Data attributes**, choose **Add data attribute** and type the name the tool gives, such as `data-track`.
3. Type its value, such as `hero-cta`. Leave it empty if the tool asks for the name alone.

Containers, text, images, buttons, icons and dividers have this setting. A placed component does not.

- **Name**: `data-`, then a lower-case letter, then lower-case letters, numbers, hyphens, underscores and dots, up to 64 characters. An element cannot have the same name twice.
- **Value**: one line of up to 2,000 characters.
- **Per element**: up to 32 attributes, and 4,000 characters of values together.

If Studio says the site itself uses a name, choose another. This covers names that start with `data-so-`, `data-siteorigin-`, `data-appear-` or `data-sveltekit-`, and a few others.

## The Inspector is missing or shows the wrong thing {#missing}

- **It is hidden**: choose **Inspect** on the canvas toolbar.
- **Insert is open in a small window**: Studio can put the Inspector away so the page has more room while you choose something to add. It comes back when you leave **Insert**, or as soon as you choose its button.
- **Another panel is in its place**: the right side shows one panel at a time, so choose the Inspector's button at the right edge.
- **The selected element no longer exists**: it was deleted or changed elsewhere. Select something else.
- **It shows a note in place of settings**: another view, such as the search view, covers the page. Go back to the page.
- **There are no style settings**: a list or a slot shows only what it holds and has no styles. Select the element inside it.
- **Fields cannot be changed**: the element is locked, comes from an entry, or your role in a live session does not allow it. A guest with the copy editor role sees only the words and pictures they may change, or the page's **Search & sharing** settings when nothing is selected.
