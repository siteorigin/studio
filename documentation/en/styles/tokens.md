---
id: styles.tokens
title: Add your own site styles and import design tokens
summary: Make reusable colors, sizes, fonts and text styles, or bring them in from a design tokens or Figma variables file.
aliases:
  - design tokens
  - variables
  - DTCG
  - figma variables
  - css variables
  - style dictionary
---

A design token is a named value, such as a color called "Leaf". Studio calls these site styles. You can add your own beside the theme's.

## Add a reusable color, size or text style {#add}

1. Open **Site styles** and choose **Yours**.
2. Choose **Add style**.
3. Give it a **Name** of up to 60 characters and choose its **Kind**.
4. Enter the value and choose **Add style**.

- **Color**: `#2e8b57`
- **Spacing**, **Page width** or **Corners**: `24px`
- **Shadow**: `0 4px 12px rgb(0 0 0 / 0.12)`
- **Border**: `1px solid #d0d5dd`. It needs a line style, such as solid.
- **Font**: chosen from the font list. If Studio can't tell what kind of font it is, choose a **Fallback** too.
- **Text style**: choose one to copy in **Start from**, then edit it in **Text**.

Your styles appear in the **Inspector** with the theme's. Choose one there and the element follows it from then on. A project can have up to 200 styles of your own.

## Rename a style or make it follow another {#edit}

Open the style in **Yours**.

- **Name**: changing it does not affect the places that use it.
- **Value**: changes every place that uses it.
- **Same as**: makes the style follow another of the same kind, so both change together.

A text style has **Edit text style**, which opens it in **Text**. A font has **Fallbacks**, where you add and order [fallback fonts](help:styles.fonts#fallbacks), and **Edit font stack**, where you type the same list as CSS.

The badge beside a style counts its uses. **Used in CSS** means that custom CSS or code refers to it by name.

## Delete a style of your own {#remove}

Choose **Remove** beside the style in **Yours**. An unused style goes at once, and you can undo that.

If the site uses it, Studio lists where and asks what to put **In its place**:

- **Keep the value they show now**: each place keeps its look as a value of its own.
- **Use** another style: each place follows that style instead.

Some styles have to be replaced by another one. These are text styles, styles chosen in a component's settings or under **Elements**, and colors with a different dark value that a page or component uses directly. If you have no other of that kind, add one first.

If the style is written into custom CSS, change that CSS first. The style's row in **Yours** says where it is written and gives the exact name to look for, such as `--so-color-custom-leaf`. That name stays the same when you rename the style.

## Import colors and fonts from a design tokens file {#import}

1. In **Site styles**, open **Basics** and choose **Import tokens…**. You can also choose **Import design tokens** in the **Import** dialog or the command menu.
2. Choose a JSON file. Studio reads the W3C design tokens format (DTCG) and exports of Figma variables.
3. Review what changes, then choose **Apply tokens**.

A token named like one of the theme's styles sets that style. For example, `color.brand` sets **Brand** and `spacing.md` sets the medium spacing step. The rest are added to **Yours**.

Nothing changes until you apply, and one undo takes the whole import back. **Import tokens…** is unavailable while a project is read-only, and isn't there while the design is locked or for a guest in a live session.

**Choose another file…** starts the review again with a different file. A dark file you added stays, so remove it if it doesn't belong to the new one.

If the file has a companion with dark colors, choose **Add dark file…** before applying, and **Remove dark file** to leave it out again. Colors are matched by their names. The dark palette then follows the visitor's device, unless your site already has a [header switch](help:styles.color-schemes#switch).

A Figma variables export can't be the dark file. Import it on its own and choose its **Dark palette** there.

Studio imports token files, but has no command to export its styles as one.

## Import Figma variables {#figma-variables}

Studio reads the JSON file that Figma's API, its service for other programs, returns for a file's local variables. Figma's own save and export menus don't make this file. Ask a developer for "the response of the local variables endpoint, saved as JSON". If you have a design tokens file from a Figma plugin instead, [import that](help:styles.tokens#import).

Open the file with **Import tokens…**, then choose what to use:

- **Collection**: the group of variables to import.
- **Main palette**: the mode that gives the site its values.
- **Dark palette**: the mode for dark colors, or **None**.

Names with slashes work the same way as names with dots, so `color/brand` sets **Brand**.

Studio takes colors, numbers used for spacing or corners, and text used as a font family. Figma's scopes help it decide what a number is for. True or false variables are left out.

A collection from a library can't be imported from a file that only uses it. Export the variables from the library file itself. Collections that aren't offered are listed with the reason.

To bring in a design rather than its variables, [import a frame](help:styles.figma).

## See why some tokens were left out {#left-out}

Open **Left out** in the review. It is already open when only a few were left out. Each token has a reason. The usual ones are:

- **Its type is not imported**: only colors, font families, spacing and corner sizes, and typography come in. Shadows, borders, gradients, durations and font weights on their own do not.
- **The size has no home**: put it in a group named `spacing` or `radius`.
- **The unit is not px or rem**.
- **The color is not sRGB**: save it as sRGB or as a hex code.
- **It has no type**: add `$type` to the token or to its group.
- **The font is not installed**: [add the font](help:styles.fonts#change) to the project, then import the file again.
- **It follows a token the file doesn't have**, or refers to itself in a loop.

A design tokens file can be up to 1 MB and 2,000 tokens. A Figma export can be up to 5 MB and 10,000 variables, with 2,000 imported from one collection.

**No dark value** marks a color that came in but has nothing for the dark palette. The review says which color it uses there.

## Update styles from a newer version of the file {#update}

Import the new file the same way. Studio remembers where each imported style came from. Tokens that have changed are listed under **Here from an earlier file, with another value**.

- **Add the new value as a separate style**: the present choice. Places that use the old style stay as they are.
- **Update** and the style's name: changes the style everywhere the site uses it.
- **Keep** and the style's name: offered when a style already has the new value.

When several have a clear match, **Update all** updates them together. If only some do, the button gives their number, such as **Update the 3 with one match**. **Update none** clears the choices. The rest of the review changes as you choose.

Tokens that set one of the theme's styles need no choice. They set it again.
