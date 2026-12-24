---
id: styles.figma
title: Import a Figma frame as editable elements
summary: Bring one Figma frame into a page by its link or a saved file, and see what comes in, what is left out and why.
aliases:
  - figma to website
  - convert figma design
  - figma access token
  - figma plugin
  - auto layout
---

Studio turns one frame at a time into ordinary stacks, rows, text and pictures. The result is a starting point to edit. Your Figma file is never changed.

## Import a frame by its link {#link}

1. In Studio, select something in the section you want the frame to follow. With nothing selected, it goes at the end of the page. To put it inside a component, select one of its slots.
2. Choose **Import…** in the **File** menu, then **Import a Figma frame**. You can also find it in the command menu.
3. In Figma, right-click the frame and choose **Copy/Paste as**, then **Copy link to selection**.
4. Paste it in **Frame link**.
5. The first time, paste your **Figma access token**. See [making a token](help:styles.figma#token).
6. Choose **Import**.

The frame goes in as one change, and one undo removes it with its pictures. A message says what was left out.

The link has to name a single frame. A link to the whole file won't work. A link from Figma's version history brings in the frame as it was then.

## Get a Figma access token {#token}

A token lets Studio read files that your Figma account can open. In Figma's account settings, make a personal access token that may read file content. **How to make one** in the dialog opens Figma's instructions.

Studio saves the token once Figma accepts it, on this computer and for every project. It is never written into a project or your website.

When a token is saved, the dialog offers **Replace** and **Remove**. **Keep the saved token** cancels a replacement. If Studio can't read the saved token, paste a new one or choose **Remove the saved token**. Removing it from Studio does not cancel it in Figma. Delete it there if someone else may have seen it.

## Import a Figma frame without a token {#file}

Choose **Choose a saved JSON file…** in the **Import from Figma** dialog. Use a [frame link](help:styles.figma#link) if you can, because this file is harder to get. It is the JSON that Figma's API, its service for other programs, returns for one frame, up to 5 MB. Figma's own save and export menus don't make it, so ask a developer. A `.fig` file will not work.

A file has no pictures in it, so image fills are left out. Import by link if you want them.

If the file holds several frames, Studio refuses it and asks for one frame at a time.

## Know what a Figma frame becomes {#result}

- **Auto Layout frames**: stacks and rows, with their gaps, padding and background color.
- **Grid frames with a column count**: grids with the same column and row sizes.
- **Text**: headings and paragraphs. A layer named "H1" to "H6" becomes that heading. A name that starts with "Heading" or "Title" becomes H2. Otherwise text of 32px or more becomes H2, 24px or more becomes H3, and the rest become paragraphs. The words, line breaks, color, size and weight come in. The font comes from your site's text styles.
- **Rectangles and ellipses filled with an image**: Image elements.
- **A frame's image fill**: a background picture.
- **Strokes and corner radius**: borders and rounded corners.

Pictures are added to **Assets**. Give them [alt text](help:editing.first-edits#alt) before you publish.

Afterward, check the section at [phone and tablet sizes](help:editing.screen-sizes), since one Figma frame shows one width.

## Why parts of the Figma design are missing {#left-out}

The message after an import names the layers affected. It says nothing about text alignment, line spacing, and effects such as shadows, which never come in. Set those in Studio.

- **Vectors, lines, stars and other shapes** are left out, including plain rectangles and ellipses with no image. Export a logo or icon from Figma as SVG and add it as a [picture](help:editing.pictures).
- **Layers placed freely inside an Auto Layout frame** are left out.
- **Frames without Auto Layout** have their layers stacked in order. Turn on Auto Layout in Figma and import again for a closer match.
- **Overlapping layers** lose their negative gap.
- **Grid frames without a column count** are stacked in order too.
- **Some fills** are left out: gradients, videos, patterns, emoji, see-through images behind a frame, images inside text, and any fill beyond those a layer can take.
- **Some strokes** are left out: gradients, images, and every stroke after the first.
- **Fonts** are left out. The message names them, and the text uses your site's fonts. To use a Figma font, [add it to your site](help:styles.fonts).
- **Mixed styling inside one text layer** is left out, so the text has one style.
- **Pictures beyond the first 20** different ones in a frame are left out, and so is any that couldn't be downloaded.

Undo the import, adjust the frame in Figma, and import it again.

## Fix a Figma import that fails {#errors}

- **Figma refused your access token**: it may have expired, lack permission to read file content, or belong to an account that can't open the file.
- **Figma couldn't find this file or that frame**: copy the link again. The frame may have been deleted.
- **Figma is limiting how often your token can read files**: wait for the time shown. Accounts with a View or Collab seat get fewer reads.
- **This frame is too large**: import a smaller one. A frame can hold up to 1,500 layers, nested up to 40 deep.
- **It is a rectangle, a vector or another layer, not a frame**: copy the link to the frame around it.
- **There's nowhere here for a frame to go**: select a section or a container first.
- **The place you selected refuses it**: it is locked, full, or takes only certain things, such as text. The message says which. Select another place.
- **This index uses a ready-made layout**: choose to design the index yourself before you import into it.
- **Figma took too long**, or **couldn't be reached**: check your connection and try again, or import a smaller frame.
- **A frame is still being imported**: wait until it is in.
- **The AI is making changes**: stop it, then import the frame.
- **That frame holds your Figma access token in its text**: remove the token from the design, then try again.

You can't import frames into a read-only project, as a guest in a live session, or while the [design is locked](help:together.content-mode).

To import colors, spacing, corner sizes and font names instead of a design, use [Figma variables](help:styles.tokens#figma-variables).
