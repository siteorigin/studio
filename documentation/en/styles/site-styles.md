---
id: styles.site-styles
title: Find your way around Site styles
summary: What Site styles changes, what each of its sections holds, how to reset a change, and when it is unavailable.
aliases:
  - global styles
  - design settings
  - customizer
  - theme options
  - undo style changes
---

**Site styles** holds the look every page shares: the theme, colors, fonts, text sizes, spacing, buttons and motion. Your website is built from these values, so changes reach the live site the next time you publish.

## Open the panel for site-wide design {#open}

Choose **Site styles**, the palette button in the column of icons at the right edge of the window. You can also open the command menu and type "Site styles".

The panel starts with a list of sections. Choose one to open it, and choose **Site styles** at the top to return to the list. The next time, the panel opens on the section you had open last.

- **Basics**: the theme, its style variations, the brand color, fonts, saved styles and token import.
- **Colors**: every color of the theme, light and dark colors, and the palette maker.
- **Text**: the type scale and each text style.
- **Elements**: how headings, paragraphs, links and buttons look by default.
- **Buttons**: button corners, labels and outlined buttons. It appears only when the theme has button styles.
- **Layout**: spacing, page widths, the grid, corners, shadows and borders.
- **Motion**: how sections come in and how pages change.
- **Yours**: styles you added, [style presets](help:design.reuse-styles), and elements that set values of their own.

## Know what a site-wide change affects {#scope}

A change in **Site styles** applies on every page and at every screen size. The size you are previewing on the canvas makes no difference. At a size other than desktop, a note above or beside the page can remind you: **Site styles change every size**.

A page, section or element that sets its own value keeps it. If a heading does not follow a new color, it probably has a color of its own. Open **Yours** and look under **Elements with their own styles** to see each of these, grouped by the page or component it is in. Choose a value to go to the control that sets it.

To change one section and leave the rest alone, use the **Inspector** instead. See [section colors](help:editing.first-edits#section-colors).

## Reset a style to the theme's value {#reset}

A style you changed shows a small circular arrow beside its name. Choose the arrow, named **Reset**, to go back to the theme's value. If a style variation is in use, the value goes back to the variation's.

To see everything you changed, open **Basics** and choose **Review**, which shows the number of changes, on the theme card. Each row names a style and what it replaced. Choose the name to go to that style, or its arrow to reset it.

Two kinds of row have no arrow: **Elements** and **Font loading**. Choose the name and change the settings there. The list leaves out dark colors you changed. To find those, open **Colors**, choose **Dark colors** and look for the arrows.

**Reset all to**, followed by the theme's name, puts every change to the theme's styles back at once. Styles you added in **Yours** stay. It also removes the style variation in use. If you made dark colors, it makes them again from the light ones, including any you changed by hand. One **Undo** (Cmd+Z, or Ctrl+Z on Windows and Linux) brings everything back.

## See where a style is used before changing it {#where-used}

Open the style first. A color's picker has a fold named **Where it's used**, or **Contrast and where it's used**. A text style lists its uses under **On this site** and **Set directly in this project**. If only the theme itself uses a style, there may be no list.

The list can include pages, shared parts such as the header, components, style presets, other site styles, dark colors and element defaults. **Set directly in this project** lists places that chose the style themselves. The theme's own use of a style is listed separately where the theme describes it.

A style you added that nothing uses says **Not used anywhere yet.** [Project health](help:health.upkeep#unused-styles) also lists styles you added that nothing uses.

## Fix Site styles that is missing or cannot be changed {#unavailable}

- **The site is in Content mode:** design is locked, so the panel stays closed. See [Content mode](help:together.content-mode).
- **The project is open read-only:** you can look, but not change anything. **Saved styles…**, **Import tokens…** and **Review** are unavailable. **Change theme** stays, to make a [redesigned copy](help:styles.themes#redesign), unless the theme itself is the cause. The theme card in **Basics** then says what is wrong. See [a theme that is missing](help:styles.theme-updates#missing).
- **You are a guest in a live session:** a Collaborator can change site styles, including the light and dark colors, and use the theme's style variations. Changing the theme, **Saved styles…**, **Import tokens…** and color schemes of your own stay with the host. So does adding fonts: a library font or a font file is refused, but fonts already in the project work. A Copy editor or Viewer has no **Site styles**.
- **View as is set to Client or Copy editor:** the panel is hidden, as it is for them. Leave [View as](help:together.content-mode#view-as) to see it.
- **AI is changing the site:** a change you make by hand is refused, with a message. Wait for it to finish, or stop it. You can still open **Saved styles…** and **Import tokens…** meanwhile, but not apply anything.
