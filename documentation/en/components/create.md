---
id: components.create
title: Create, edit, separate and swap components
summary: Make a reusable component from a section, a blank design or a description, change it everywhere, and separate or swap one placement.
aliases:
  - make a reusable section
  - save section as template
  - edit all copies at once
  - unlink from component
  - break apart a component
  - create symbol
---

## Turn a section or group into a component {#from-page}

Right-click the section or group on the page or in **Layers** and choose **Create component…**. Enter a **Component name** and choose **Create component**. What you selected becomes the first placement. If something in it can't go into a component, such as an entry's fields in a collection layout, a message says what to change.

Read the note in the dialog, because it depends on what you selected:

- **A group you built from elements**: each placement keeps its own text, images and buttons.
- **A theme section that you filled in**, such as a call to action: its text, items, design and styles become part of the component and are the same in every placement. Change them with **Edit everywhere**, or use **Make unique…** on one placement.

**Create component…** is missing for the shared header and footer, for a part inside a placed component, for a list, and for a placement with nothing in its slots. A theme section that has no slots, such as a call to action, is the exception. For a block, such as a card, group it into a container and use that. It is also missing while the design is locked and while the project is read-only.

## Start a new component from a blank design {#blank}

In the **Components** tab, choose **New component**. You can also open the command menu and choose **Create component…**. Enter a **Component name**, add a **Description** if you like, and choose **Start blank**.

The component is placed on the page you have open and its design opens, ready for elements. Add them from **Insert** or with **+**. Choose **Done editing** when you are finished. One Undo takes the whole component back.

You need a page open, since the first placement goes there. If you don't want it on that page, delete the placement afterward. The component stays in **Your components**.

## Have the AI build a component {#with-ai}

In the **Components** tab, choose **Build a component with AI**. Give it a name, a description, or both, and choose **Build with AI**. The request goes to the AI chat, which builds the component from what your site already has. One Undo takes it back.

Say what the component shows and how it should look, for example "One plan with its name, price, a short list of features and a button".

The button is missing while AI features are off. It waits while the AI is working or another request is waiting in the chat. If the AI isn't set up, the dialog says so, and **Start blank** still works. See [set up the AI](help:ai.setup).

To change a component you made, open its card's menu in the **Components** tab and choose **Edit with AI**. For a code component this needs Developer mode. It is unavailable while the project is read-only.

## Change a component on every page at once {#edit-everywhere}

To edit all copies of a visual component together, select any placement and choose **Edit everywhere** in the **Inspector**. The dialog says where the component is used. Choose **Edit everywhere**, or **Edit design** if it shows in one place only. The design opens on the page with a bar across the top.

Change its text, layout, styles and elements as you would on a page. The **Inspector** says how many placements the change reaches. Choose **Done editing**, or press Escape with nothing selected.

What each placement filled in is kept, and so are styles set on one placement. Content that isn't a [property](help:components.properties) belongs to the design, so it changes on every placement. If a placement doesn't show your change, it has its own value for that content or style. Select it and choose **Reset to default** beside the field, or reset the style.

If a visual component comes from the theme, the button reads **Make a copy and edit**. The placements switch to that copy and the original stays available. Any inside the theme's own components stay on the original.

**Edit everywhere** isn't there for a component written in code, which most theme sections are. Placed more than once, a theme's code section offers to switch every placement to a copy. Placed once, it offers **Make unique…**. Both need Developer mode, and [Make it my own](help:components.theme-sections#make-it-my-own) doesn't.

## Why can't I edit this text inside a component? {#fixed-text}

The words belong to the shared design rather than to this placement. The **Inspector** says so when you select them.

- To change them everywhere, choose **Edit everywhere** and edit them there. Most theme sections are code and don't have it: see [ways to change a theme section](help:components.theme-sections#which-way).
- To change them on this page only, choose **Make unique…** first.
- To let every placement have its own words from now on, [make the text a property](help:components.properties#add).

If the text belongs to a component inside the one you selected, edit that inner component, or make the outer one unique.

A button without a link is left off the site. If you see that note for a button inside a component, choose a link for it, or choose **Hide button**.

## Separate one placement from the rest {#make-unique}

Select the placement, open the **Component** section of its **Inspector**, and choose **Make unique…**. Name the copy and choose **Make unique**. This placement moves to a component of its own and stops following the old one. The others carry on as before.

The copy's design opens for editing if you are editing that page. If the component is code, you need Developer mode, and the copy's code opens instead.

Use this when one page needs a different design. If only the words or colors differ, you don't need it: a placement can have its own content and styles while still following the shared design.

## Duplicate a component as a starting point {#duplicate}

In the **Components** tab, open the card's menu and choose **Duplicate…**. You can also choose **Duplicate component…** in a placement's **Inspector**. Name the copy and choose **Duplicate**. For a code component, both need Developer mode. For a component that comes from the theme, see [editable copies](help:components.theme-sections#editable-copy).

You get a second component with the same design. Nothing on your pages moves to it: every placement keeps following the original. For a visual component, the notice offers **Open in Component Studio** so you can start changing the copy. A copy of a code component opens in the code editor, or the notice offers **Open code**.

**Duplicate…** makes a new design and leaves placements alone. **Make unique…** does the same and moves one placement onto it.

## Swap a section for a different design {#swap}

Select the section and choose **Change section design…** from its menu in the **Inspector**. For a block inside a section, the item is **Change design…**. Pick a design from the list and read the plan beside it:

- What carries over, wherever the new design has a matching field.
- What it drops, with the reason for each field.
- Settings it leaves behind because the new design has no place for them.

Similar designs are listed first, then your components, then the rest. Designs that can't go there are listed last under **Can't be used here**, with the reason.

Choose **Change design**. If something would be lost, the button says so, for example "Change and drop 2 fields". The section stays where it is, and one Undo brings the old design back.

If no design has a place for something inside the section, move that element out first.

The item is offered on pages and in entry layouts. It is missing in the shared header and footer, in archive layouts, inside a component's design and while the project is read-only.

## Turn a component back into ordinary elements {#detach}

Select the placement and choose **Detach component** in the **Component** section of its **Inspector**, or in its right-click menu. The placement is replaced by plain elements that look the same, and you can change each one freely. The component stays in your list, and other placements are untouched. Undo brings the placement back.

**Detach component** is missing where it can't work:

- In the shared header or footer, in an entry or archive layout, and inside another component's design.
- On a code component, because its markup is in its code. Most theme sections are code.

Otherwise a message says why a placement can't be detached. The usual reasons are:

- The component has [UI state](help:components.interactive#ui-state), such as tabs, or a list its visitors can filter.
- It shows entries from a collection.
- It shows nothing with its current settings, or has content in a slot those settings don't show.
- Styles for hovering, for the width around it, or custom CSS are set in several places and can't become one element's.

For most of these, **Make unique…** gives you a separate design to edit instead.

## Choose whether a component is a section or goes inside one {#placement-role}

Open your component with **Edit everywhere** or in Component Studio, with the whole component selected. Under **Placement**, set **Placement role**:

- **Automatic**: the editor decides from the design and shows its choice in brackets.
- **Page section**: **Insert** and **+** put it among a page's sections.
- **Inside layouts**: they put it inside a column, a container or a slot.

Placements you already made stay where they are.
