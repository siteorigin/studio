---
id: site.header-and-footer
title: Edit the header and footer
summary: Change the logo, menus, submenus, button, notice, footer columns, social links and breadcrumbs.
aliases:
  - dropdown menu
  - submenu
  - hamburger menu
  - mobile menu
  - sticky header
  - change logo
  - announcement bar
  - copyright text
  - social media icons
  - breadcrumbs
---

The header and footer are shared, so one edit reaches every page that shows them. The options here are those of the Foundation theme. Another theme’s header can offer different ones.

## Select the shared header or footer {#select}

Click the header or footer on the page, or choose it in **Layers**. Its settings open under **Content** in the **Inspector**.

To go straight to the menu, choose **Pages options** at the top of **Pages**, then **Edit header menu…**. If Studio says no page shows the shared header, turn it on in [Page settings](help:site.page-settings#header-footer) first.

A site in several languages can give each language [a header and footer of its own](help:site.languages#menus).

## Change the logo and site name in the header {#logo}

- **Site name**: the name shown in the header. It follows the site name in [Site details](help:site.details) while the two match.
- **Logo**: a picture from Assets.
- **Show site name**: turn this off to show the logo alone. While it is on, screen readers read the name and skip the logo, so the logo has no alt text to fill in. Once it is off, give the logo alt text with the words on it.
- **Logo size**: **Medium** to start with. **Small** suits a wide wordmark, **Large** a compact mark.
- **Background**: **Page background**, **Cards and panels**, **Alternate background** or **Dark**.

The icon in a browser tab is a different picture. Set it as the [Favicon](help:site.details#images).

## Make a dropdown menu {#dropdown}

1. Select the header and open **Navigation** in the **Inspector**.
2. Put the links that belong in the dropdown straight after the link that opens it.
3. Open each of those links and turn on the switch that starts with **Show under** and names the link above, such as **Show under Services**. The first link has no such switch.

To add a new link to a dropdown, press the **+** button on the row of the link that opens it. This works even when the top level is full.

Each link has a **Label** and a **Destination**. Submenus are one level deep. The menu holds up to 40 links, and up to 10 of them can be at the top level.

On a narrow screen the links fold behind a menu button without any setup. Check it at the **Phone** width in [Preview](help:editing.screen-sizes#preview).

To choose whether the menu follows the Pages list or keeps an order of its own, see [Change header menu links](help:editing.pages#menu).

## Add a button, search or notice to the header {#extras}

- **Action label** and **Action link**: one button at the end of the header, such as Book a table. **Action style** is **Filled button** or **Outlined button**.
- **Show search**: a search icon that opens your search page. Cmd+K (Ctrl+K on Windows and Linux) opens it too. It appears once a page has a [Site search](help:site.search) section.
- **Notice text**: a bar above the header, up to 160 characters. Add **Notice link label** and **Notice link** to give it a link. Clear the text to remove the notice.
- **End date**: a reminder for you. The notice stays on the website until you clear it. See [Notices](help:editing.publishing#notice).

## Keep the header at the top while visitors scroll {#sticky}

Select the header and turn on **Stick to top while scrolling**. It is on by default in Foundation. Turn it off to let the header scroll away with the page, which leaves more room on a phone.

If the header covers the top of a section after someone follows a link, check the page in Preview with the setting off to see whether the header is the cause.

## Set up footer columns and small print {#footer}

Select the footer. In Foundation you can set:

- **Tagline**: a sentence under the name. It follows the **Default search description** in Site details while the two match.
- **Column 1 heading** to **Column 4 heading**: titles for up to four columns of links.
- **Links**: up to 32 links. **Column** chooses which column each one is in. **Copy from header menu** replaces them with the header’s top-level links. Undo brings the old ones back.
- **Contact heading** and **Contact details**: up to eight lines, such as an email address or a phone number.
- **Copyright**: type `{year}` to show the year the site was last built.
- **Policy links**: up to six links, such as Privacy and Terms.
- **Show logo** and **Footer logo**: leave the logo empty to use the header’s, or choose a light one for a dark footer.

**Tone** is **Dark** or **Light**. **Layout** is **Columns** or **One row**. One row hides the contact details. For a sign-up form in the footer, see [Newsletter sign-up](help:editing.contact-form#signup).

## Add social media links to the footer {#social}

Select the footer and open **Social links**. Choose **Add social link**, then set all three. A link with one missing doesn’t show.

- **Platform**: the icon.
- **Name**: what screen readers say, such as Studio on Instagram.
- **Profile**: the address of your profile.

You can add up to 12. To tell search engines which profiles are yours, add them to **Profiles** in [Site details](help:site.details#publisher) as well.

## Show breadcrumbs on a page {#breadcrumbs}

Breadcrumbs show the pages above the current one, so visitors can step back up. In Foundation they are part of the **Page introduction** section.

Select that section at the top of the page and turn on **Show breadcrumb**. The links come from the page’s place in **Pages**, so nesting a page changes them. Home shows none.
