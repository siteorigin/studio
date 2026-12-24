---
id: styles.fonts
title: Choose your site's fonts
summary: Change heading and body fonts, use the font library or Fontsource, work offline, and control fallbacks and loading.
aliases:
  - google fonts
  - typeface
  - web fonts
  - font pairing
  - change font
  - fontsource
---

Studio puts font files inside your project, so your website serves them itself. Visitors' browsers make no request to a font company.

## Change the heading or body font {#change}

1. Open **Site styles** and choose **Basics**.
2. Find the theme's font styles. Foundation has **Display font** for headings and **Body font** for the rest.
3. Choose a font from the list.

The list has the theme's own font, fonts you imported, built-in ones, and the font library. A library font is added to the project when you choose it. **Browse fonts** opens the library with previews, and **Add a font file** uses a file from your computer. In someone else's live session, only the host can add fonts, so choose one the project already has.

If Studio can't tell what kind of font you added, open **Fallbacks** under it and end the list with **Any sans-serif**, **Any serif** or **Any monospace**. See [fallback fonts](help:styles.fonts#fallbacks).

If some words stay in the old font, their [text style](help:styles.text-styles#edit) or the element itself uses another font.

## Pick two fonts that go together {#pairings}

Under **Font pairings** in **Basics**, choose a pair to set the heading and body fonts in one step. Each card shows both fonts and says what the pair suits. The pair in use has a check mark.

Font pairings appear when your theme has both a heading and a body font, and Studio has pairs for them. If you do not see them, set the two fonts one at a time.

Choosing a pair does not change sizes. If the new heading font looks too large or too small, try another [type scale](help:styles.text-styles#scale).

## Browse and compare fonts in the font library {#library}

Open the library with **Browse fonts** beside a font in **Site styles**, or with the **Font library** button in the **Fonts** part of **Assets**.

- **Included**: families that come with Studio and work offline.
- **Downloaded**: families you saved to this computer. It appears once you have one.
- **All of Fontsource**: the full Fontsource collection of open-license fonts. It needs an internet connection, and lists only fonts whose license allows this.

Search by name, kind or script, and filter by kind. In **All of Fontsource** you can also order the list by **Popular first** or **A to Z**. The preview starts with your site's own name and its description, or sample words if it has none, and you can type other words into it. **Pin to compare** keeps one font in view while you look at others.

Choose **Add** and the font's name to put it in the project. When you came from a font field, the button is **Add and use for** and the field's name, or **Use for** if the font is already yours. **In your fonts** and **In your theme** mark fonts you already have. When you open the library from **Assets** and pick a family in your fonts, the button is **Add any missing** and its name, followed by "files". It adds only what your copy lacks.

If a font you want is missing, or its license does not allow this, [add its files yourself](help:styles.font-files#add).

## Save fonts for working offline {#offline}

In the font library, choose a Fontsource family and then **Save for offline use**. The family and its license are kept on this computer, and you can use it in any project without a connection. The project you have open does not change.

You can do the same without a project. Open **App settings**, choose **Downloads**, then **Choose fonts…**. Pick a family, choose **Download font**, and choose **Done** when you have finished. Without a connection the button is **Browse fonts…**, and shows only what is on this computer.

To delete a saved family, choose **Remove** beside it in **Downloads** and confirm. Projects that use it keep their own copies.

Choose **Cancel download** to stop a download that is running. If one fails, check your connection and choose **Try download again**. If **Downloads** says **Incomplete download** beside a family, remove it and download it again.

## Why a library font came with only some weights {#limits}

Studio adds the variable version of a Fontsource family when there is one, because one file covers a range of weights. Italics and some scripts may come as files of their own.

Other families arrive as one file for each weight and style. Studio adds all of them if they fit within its limits: 256 files and 24 MB for a family, and 8 MB for one file. If they do not fit, it adds the weights nearest Regular and Bold first, then their italics, and tells you what came.

Only fonts under the SIL Open Font License or Apache License 2.0 can be added this way.

If you need a weight that was left out, download it from the font's maker and [add the file](help:styles.font-files#add).

## Check that a font has the letters your language needs {#scripts}

In the font library, search for a script, such as Greek, Arabic or Japanese. The details of a family list the scripts it covers. If the preview says some characters show in another font, the family does not have them.

For your own files, open the family in **Assets**, under **Fonts**. Each file says which alphabets it covers.

When a font lacks a character, the browser takes it from the next font in the fallback list. Words then mix two designs. Choose a family that covers your language, or add a second family for it as a [fallback](help:styles.fonts#fallbacks).

## Set fallback fonts {#fallbacks}

Fallbacks are tried in order while the main font loads, and for any character it does not have.

1. In **Site styles**, open **Basics** and find the font.
2. Open **Fallbacks**.
3. Choose **Add a fallback…** and pick a generic family, one of your fonts, a built-in font or a system font.

Use the arrow buttons beside a fallback to move it up or down, and the cross to remove it. You can also drag it by its handle, or press Alt+Up and Alt+Down while it is selected. System fonts work only for visitors whose device has them, so end the list with a generic family such as **Any sans-serif**.

A font with its fallbacks can be up to 200 characters long. Studio says when there is no room for another.

## Stop text jumping or flashing while fonts load {#loading}

Open **Font loading** in **Basics**. Each family has its own choice:

- **Show text at once, then switch**: the default. Words appear in the fallback font and change when the font arrives, which can move the text a little.
- **Use the font only if it is ready**: the page never moves, but a first visit may not show the font.
- **Wait a moment, then use the fallback**: text is hidden for a split second, and switches only if the font arrives within a few seconds.
- **Hide text until the font loads**: text is invisible for up to about three seconds. A slow connection shows a blank page first.
- **Let the browser decide**: most browsers hide the text until the font loads.

Fewer families and weights also load faster. See [performance](help:health.performance).
