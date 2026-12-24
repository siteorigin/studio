---
id: health.checks
title: What each health check means
summary: Where to look up a Project health finding, and the problems that come from files changed by hand.
aliases:
  - error list
  - warning list
  - validation errors
  - what does this error mean
---

Every finding in Project health says what is wrong in its own words. These articles explain the checks by group, under the names Studio uses in **Check options** and **Checks turned off**:

- [Addresses, links, redirects and services](help:health.checks-links)
- [Pages, pictures, forms, shops and collections](help:health.checks-content)
- [Accessibility, layout, styles and components](help:health.checks-design)
- [Search, AI and speed](help:health.checks-search)

## Which findings stop an export or publish {#blocking}

These stop a website export. While the site shows a coming soon or maintenance page, links to drafts don't:

- a link to a draft or scheduled page or entry
- a link to a section that the page doesn't have
- a picture or other file in use that is missing from the project folder
- files that changed in two places, a change that could not be saved, or a code component whose file is gone
- a read-only project

Fix the other findings under **Problems** first too. The export may go ahead without the broken part, such as an old address that is left out.

Warnings and notes don't stop an export. A page that asks for a password can, although it is listed as a warning: if no password is set, a site exported as a Node.js server, or published to or exported for Cloudflare Pages, stops until you set one.

## The problems that come up most {#common-problems}

Project health lists these under **Problems**:

- **A link or an old address goes to something deleted.** Choose another target.
- **A link goes to a draft.** Publish the page or entry, or change the link. For a scheduled entry, wait until its time.
- **A link goes to a section the page doesn’t have.** Choose one of the page's sections in the link's **Section** list.
- **Two pages have the same address, or an address can’t be used.** Change it in the page's settings, or in the collection's.
- **An entry names another entry that is gone.** Choose a different one in that field.
- **A picture or recording is missing from the library.** Choose another, or find the file.
- **A required value is empty.** Choose **Go to field** and fill it in.
- **An old address sends visitors to itself, or in a circle.** Point it at a real page.
- **A link or button sits inside a card that is itself a link.** Move it out, or remove the card's link.

## Problems with the home page or page list {#site-structure}

- **The site has no Home page**, or **The Home page must use "/"**: another page may use the address `/`. Give that page a different one.
- **Page order references a missing page**, **lists a page twice**, or **a page is not in the page order**: the project's list of pages doesn't match its files. This follows an edit by hand, a sync that brought only some files, or a merge in Git.
- **The theme is not installed**: the project is checked once it is there. See [a missing theme](help:health.upkeep#missing-theme).
- **A component is not installed**: a page uses a component the project no longer has. Undo the change that removed it, or delete it from the page.
- **A code component has no file**: put the file back, or delete the component.

If you didn't edit any files, restore a [saved version](help:history.versions#saved-versions) from before the problem began.

## Problems after editing project files by hand {#damaged-files}

Studio writes its files in a strict form. If you, a script or a Git merge change one, a problem may say that something is damaged, not in the expected form, not declared or not a list. Such messages can be about:

- elements missing from a page, or used twice
- styles, screen sizes, states or style presets
- slots, variants and properties of a component
- links between a property and the element that shows it, or a component that contains itself
- menus, dialogs, carousels and other behavior kept in a component's design
- a collection, its fields, its groupings, an entry or an outside source
- a redirect, a table or a form

These are problems in a project that still opens. If it doesn't open, see [recovering a damaged project](help:history.recovery).

What to do:

1. Read the message. It names the page or component and the part that is wrong.
2. If a button leads to a setting, set it again there. That writes it correctly.
3. If not, undo the edit to the file, or restore that one item from a [saved version](help:history.versions#one-item).

A style with a problem is left out of the page until it is fixed. The rest of the page still works.

## Site styles that refer to something missing {#missing-styles}

A page or a component's property can use a color, size or text style that no longer exists, often after a theme change or a pasted section. The finding names the style. Select the element, open its style controls and choose a value again.

- **A style refers back to itself**: two site styles point at each other. Open **Site styles** and give one its own value.
- **The style is of the wrong kind**: for example, a spacing setting uses a color. Choose a value from the list the control offers.
- **The dark palette follows a color that doesn't exist**: set that dark color again in **Site styles**.
- **A style variable isn’t known**: a style sets something only one code component understands. Reset it.

## Code components that can’t be built with the page {#browser-only-code}

**Its code uses a browser-only object** means a component of your own reads `window`, `document` or `localStorage` while the website is being built, when there is no browser. Pages that show it can't be written ahead of time.

Open the component with **Edit code** and use the object inside `onMount` or `$effect`, or after checking that `window` exists. If you didn't write the code, choose **Fix with AI** when it is offered.

This check, a required value that may be empty, a social link without a profile address and a few others can't be turned off or changed.
