---
id: editing.pictures
title: Resize pictures and change their shape
summary: Improve loading times, crop a picture in the library or change how a photo fits in one place.
aliases:
  - optimise pictures
  - optimize images
  - photo dimensions
  - image performance
---

To change how a picture looks in one place, start with [the shape on the page](help:editing.pictures#shape). To reduce the amount visitors download, [check the file in Assets](help:editing.pictures#size). For a picture description, use [Review alt text](help:editing.first-edits#alt).

## Optimize large pictures for performance and reduce file size {#size}

Open **Assets** and select a large JPEG or PNG. If the file is over 1.5 MB, its details show **Large file** and offer a lighter copy:

- **Use a web-sized copy**: replaces the picture everywhere it is used with a smaller one. The button shows how many places will change. While the [design is locked](help:together.content-mode#allowed) this works only for a picture used in one place, as an image on a page or in the header or footer.
- **Make a web-sized copy**: adds the copy beside a picture nothing uses yet.
- **Use a lighter JPEG copy** or **Make a lighter JPEG copy**: the same two choices, when the picture's width and height can stay as they are. A picture with see-through areas becomes a PNG.

The original stays in Assets. If a copy would save less than a third, Studio says so and offers none.

For a format change, choose **Convert format…**, then choose **Format**. Conversion to WebP or AVIF affects every use. A message then says how much lighter the file is. Look at the picture, and undo if you don't like the result. Unlock the design first if it is locked.

## Change a photo’s shape or image aspect ratio {#shape}

For one placement, select the part that holds the image, such as **Image container** in a Foundation **Split hero**. In the **Inspector**, open **Style**, then **Size** and look for **Aspect ratio**. Try **Square** or **16:9**. The available parts depend on the design.

For a Foundation **Posts** section, use **Content**, **Layout options**, then **Image shape** to adjust all the cards in that section. Under **Design**, two choices of **Layout** work without it, so **Image shape** isn't shown: **Masonry** keeps each picture's own shape, and **Text only** hides the pictures. You can't change either shape setting while the design is locked.

For the same crop everywhere, select the file in **Assets**, choose **Crop and rotate…**, set **Crop shape** and choose **Apply**. This changes all uses and keeps the original. It isn't available while the design is locked. Check the result at [different widths](help:editing.screen-sizes).
