---
id: styles.font-files
title: Add and manage your own font files
summary: Import font files you have a license for, correct their details, replace a missing file, and remove fonts safely.
aliases:
  - custom font
  - upload font
  - ttf
  - otf
  - woff2
  - brand font
  - missing font
---

Use your own files for a brand font or any font that is not in the library. Check that its license allows use on websites: a desktop license often does not.

## Import a font from your computer {#add}

1. Open **Assets** and choose **Fonts**.
2. Choose **Add fonts**, or drop the files on the panel.
3. Choose the font in [Site styles](help:styles.fonts#change).

Studio takes WOFF2, WOFF, TTF and OTF files. TTF and OTF files are stored as WOFF2 copies, which load faster, with every letter and feature kept. A web font file can be up to 25 MB.

Add a file for each weight and style you use, such as Regular, Italic and Bold. A variable font covers a range of weights in one file. Without a bold file, browsers thicken the regular letters, which looks rougher.

Files that name the same family are grouped together.

## Fix a font file that will not import {#errors}

- **It is a font collection**: a TTC or OTC file holds several fonts. Export each one as its own TTF or OTF file.
- **It is damaged**: download the font again.
- **It is not a TrueType or OpenType font**: the file's name does not match what is in it. Choose the file from the original download.
- **It is missing font data browsers need**: ask the font's maker for a WOFF2 or WOFF version.
- **It does not name its font family**: get another copy from the font's maker.
- **It is larger than 64 MB**, or **its web font version is larger than 25 MB**: use a version with fewer characters.
- **It is empty**: choose the original file, or download the font again.

Fonts from a design app or a subscription service often come with no file you can export. Buy a web license to get one.

## Correct a font's name, weight or style {#details}

Open **Assets**, choose **Fonts**, then open the family. Each file shows a sample and the alphabets it covers.

- **Family name**: the name you see in font lists, up to 60 letters, numbers, spaces, hyphens and underscores. When you rename a family, the styles that use it are updated.
- **Weight**: the weight this file is used for. A variable file has its own range, so it has no choice here.
- **Style**: **Upright** or **Italic**.

If bold text looks the same as regular text, check that the bold file has the right **Weight**. If two weights are listed as separate families, give both files the same family name.

A family that your site uses is marked **In use**, and says what it is used for. One that nothing uses says **Not used**.

## Replace a font file that has gone missing {#missing}

**File missing** means that the font is still listed, but its file is no longer in the project folder. This can happen when a folder is moved or synced without all its files. Your site can't be exported while a font it uses is missing.

Open **Assets**, choose **Fonts**, open the family and choose **Locate file…**. Pick the original file. Adding the same file again with **Add fonts** also puts it back.

If you no longer have the file, choose another font in [Site styles](help:styles.fonts#change), then remove this one.

## Remove a font the site no longer needs {#remove}

Open the family in **Assets**, under **Fonts**, and choose **Remove** beside a file.

A file nothing uses goes at once. If the site uses it, Studio asks what to show instead:

- **The family's other files**: the browser uses the nearest weight that is left. If this is the only italic file, the only upright one, or the only one with an alphabet such as Greek, Studio warns you what the text will look like without it.
- **A fallback font**: offered for the last file of a family.
- **Another font**: choose one, and the styles that used this font change to it. If Studio can't tell what kind of font it is, choose a **Fallback** for it too: **Sans-serif**, **Serif** or **Monospace**.

Choose **Remove file** to confirm. You can undo it.

If custom code names the font, that code is not changed. Edit it yourself.
