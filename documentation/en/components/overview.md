---
id: components.overview
title: Use components and find them again
summary: What a component is, how the Components tab works, and how to insert, copy, rename, trace and delete components.
aliases:
  - components tab
  - reusable blocks
  - symbols
  - global section
  - synced pattern
  - component library
---

A component is a design you can place on many pages and keep in step. Each copy of it on a page is called a placement. A placement has content of its own, while the design behind it is shared.

## What is a component and what is a placement? {#what}

A **component** is a design with a name, such as a pricing card. A **placement** is one use of it on a page, in a layout, in the header or footer, or inside another component.

- Change a placement's content, and only that placement changes.
- Change the design of a visual component of your own with [Edit everywhere](help:components.create#edit-everywhere), and every placement changes.
- Style one placement in its **Inspector**, and that placement keeps the style when the shared design changes later.

The sections in **Insert** come from your theme and are components too. You can fill in their content and choose their design options, but the theme owns the design. To change the design itself, [make a version of your own](help:components.theme-sections).

There are two kinds. A visual component is built from elements in the editor and can be changed there. A code component is written in Svelte, a language for web interfaces, and its code is edited in Developer mode: see [code components](help:code.components).

The published site holds ordinary pages, styles and code. Visitors never load anything from SiteOrigin Studio to see a component.

## Browse every component in the Components tab {#tab}

Open the **Components** tab on the left. It lists everything the site has or can use, in groups:

- **Your components**: the ones you made, with copies listed under the component they came from.
- **Header and footer**: the shared top and bottom of the site.
- **Saved across projects**: your [personal library](help:components.share#library).
- **Theme components**: first those **On this site**, then more from the theme, in categories that stay closed until you open them. **Manage themes** leads to the themes themselves.

Each card says how far the component reaches, such as "On 2 pages", "On every page" or "Not used yet". A card can carry one badge: **Update available**, **Made with AI**, **Code** in Developer mode, or a note that it is a copy of a theme component.

While **Your components** is empty, it offers ways to start one. Select a section or group on the page and **Create from selection…** appears there too.

Choose a card to open it. One of yours opens in [Component Studio](help:components.studio). A theme component opens as a [read-only preview](help:components.theme-sections#preview). The header or footer is shown on a page. A card under **Saved across projects** opens nothing: use its **Insert** button or its menu.

The tab is hidden while the design is locked.

In a live session, a copy editor doesn't have the tab. Other guests can browse the list and go to the pages that use a component, and a collaborator can also insert the host's visual components. Guests don't see **Saved across projects**. For them, cards don't open Component Studio or a preview, can't be copied and have no menu. Places inside a collection layout or another component's design are for the host to open.

## Search and filter the list of components {#search}

Type in **Search components** at the top of the **Components** tab. The search looks at names, descriptions, tags, categories and theme names. Use the **Show** menu to narrow the list:

- **All components**: no filter.
- **In use on this site**: placed somewhere, or needed by something that is.
- **Unused on this site**: in the project but placed nowhere. Good for finding what to delete.
- **Made with AI**: components the assistant built.
- **Code**: code components. Shown in Developer mode only.
- **By kind**: one category, such as heroes or media. Shown when the list has more than one.

If nothing matches, choose **Clear search**, or clear the filter. When AI features are on, you can also build what you searched for.

With the keyboard, the arrow keys choose a card, Home and End go to the first and last, Enter opens it, and Shift+F10 opens its menu. The right and left arrows open and close a category.

## Put one of my components on a page {#insert}

Select the place on the page where it should go. In the **Components** tab, point at the card and choose the **+** button (**Insert**), or drag the card onto the page. The new placement goes beside or after what is selected, and one Undo takes it back.

You can also hover between sections on the page, choose **+**, and pick from **Your components**. In the command menu, type the component's name.

Theme components have no **Insert** button on their card. Open the card and choose **Insert here** in the preview, or find the section in [Insert](help:design.insert). Code components can be inserted from a card only in Developer mode.

**Insert** is missing while the project is read-only.

Whether a new placement becomes a section of its own or goes inside a container is the component's [placement role](help:components.create#placement-role).

## Copy a component and paste it on another page {#copy}

Choose the card in the **Components** tab and press Cmd+C (Ctrl+C on Windows and Linux), or choose **Copy** on the card. Open another page, select where it should go, and press Cmd+V (Ctrl+V on Windows and Linux). A fresh placement appears, with the component's starting content. The component itself is not duplicated.

From a page, select the placement and choose **Copy component** in the **Component** section of the **Inspector**. Pressing Cmd+C (Ctrl+C on Windows and Linux) with the placement selected on the page is different: that copies this placement with its content and styles.

- A theme component you have your own version of offers **Copy original** and **Copy your version**, with the name of each if you have several.
- The header and footer can't be copied, because every page shares them.
- A component under **Saved across projects** can't be copied until it is on this site. [Insert it](help:components.overview#insert) first.
- A copied component can also go [into another project](help:components.share#other-project).

## See where a component is used {#where-used}

Choose its card in the **Components** tab. The card lists the places that use it. Click a place to go there. When a place holds several placements, each click moves on to the next.

In [Component Studio](help:components.studio), with nothing inside the component selected, the **Inspector** shows the same under **Where used**. There, a click goes to the first placement in that place. A place that no page can show, such as an archive layout while archive pages are off, says why it can't be opened.

The code of another component can use this one too. Component Studio lists it as "In the code of" with that component's name, and choosing it opens that component. The **Components** tab says the same in Developer mode. Otherwise it says "Used by", and choosing it selects that component's card.

A component nobody placed says "Not placed anywhere yet." An unused component adds nothing to your pages.

## Rename a component or change its description {#rename}

In the **Components** tab, open the card's menu and choose **Rename…**. Enter a **Component name** of up to 60 characters and, if you like, a **Description** of up to 300. Choose **Rename**.

The new name shows in the list and on every placement. The design, the content and the published pages stay as they are. The description helps you and the AI tell similar components apart.

Your own components can be renamed, and so can those in your [personal library](help:components.share#manage-library). A theme's can't. To name one placement on a page, use **Layer name** under **Advanced** in its **Inspector**.

## Delete a component I no longer need {#delete}

In the **Components** tab, open the card's menu. If nothing uses the component, choose **Delete component**. It goes at once, and Undo brings it back.

If something still uses it, the item reads **Delete component…** and opens a review instead. The review lists every place. Choose **Go to placement** on each one, then delete it or change it to another design. Once nothing is left, **Delete component** appears in the review.

If the code of another component needs it, change that code first. The review names the component.

Theme components can't be deleted. One that you never place stays out of your pages. Renaming and deleting are unavailable while the project is read-only.
