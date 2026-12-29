---
id: media.edit-images
title: Crop, rotate, convert and position pictures
summary: Edit a picture everywhere it is used, change its file format, or choose which part stays in view.
aliases:
  - image editor
  - straighten photo
  - photo is sideways
  - heads cut off
  - focal point
  - object position
  - convert to webp
  - avif
---

Cropping, rotating and converting change a picture everywhere it is used. The image fit and focus settings change one place only. To change the shape of a picture on the page, see [picture shape](help:editing.pictures#shape).

## Crop or rotate a photo everywhere {#crop}

1. Open **Assets** and select the picture.
2. Choose **Crop and rotate…**.
3. Drag the frame, its edges or its corners over the part to keep.
4. Choose **Apply**.

The dialog has these controls:

- **Rotate left** and **Rotate right**: turn the picture a quarter turn.
- **Crop shape**: **Free**, **Original**, **1:1**, **4:3**, **3:2** or **16:9**. For the last three, choose **Wide** or **Tall**. With **Tall**, they read **3:4**, **2:3** and **9:16**.
- **W**, **H**, **X** and **Y**: the exact size and position in pixels.
- **Start over**: clears the changes made in this dialog.

**Preview** shows the result as you work, enlarged if the crop is small. A crop must be at least 16 pixels on each side.

With the keyboard, the arrow keys move the frame, or the edge or corner in focus, by 1 pixel. Hold Shift for bigger steps. Press Esc during a drag to put the frame back without closing the dialog.

The change shows in every place that uses the picture. Where a place has its own [image focus](help:media.edit-images#focus), the point moves to stay on the same subject, or to the nearest edge if you cropped that part away. A focus set in a shared design stays where it is.

This works for still JPEG, PNG, WebP and AVIF pictures, and the preview must be running. An animated picture, or a result over 25 MB, is refused when you choose **Apply**. The button is off while the [design is locked](help:together.content-mode#blocked). There is no control for turning by a small angle, so straighten a tilted photo in a photo app.

## Go back to the uncropped picture {#restore}

Studio keeps the original when you crop or rotate. Open the picture in **Assets** and choose **Restore original**, either in its details or in the **Crop and rotate…** dialog. This changes every place that uses it, and moves their focus points back to match. It is off while the [design is locked](help:together.content-mode#blocked).

If the original file is missing, the dialog offers **Locate the original…** so you can find it on your computer. Only that exact file is accepted.

Converting a cropped picture to another format makes the crop permanent. Undo brings back the version you can still restore.

## Change a picture to WebP or AVIF {#convert}

Open a picture in **Assets**, choose **Convert format…**, pick a format and choose the **Convert** button. It is there for JPEG, PNG, WebP and AVIF pictures, and offers the formats the picture isn't already in. For several pictures, see [converting many at once](help:media.edit-images#convert-many).

- **AVIF**: usually the smallest. Every current browser shows it.
- **WebP**: small, and quicker to make. It isn't offered when a side is longer than 16,383 pixels.

The dialog shows the size of the file now. You can't preview the result or choose a quality. After converting, a message says how much lighter the file is. Look at the picture, and use Undo if you don't like it. Alt text and credits stay. The option isn't available while the [design is locked](help:together.content-mode#blocked).

Studio leaves the picture as it was and says why if:

- the new file wouldn't be lighter
- it is animated or has several pages
- its file holds more than one picture, such as a phone photo with an HDR gain map
- its file is missing or has changed
- the new file would be over 25 MB

You rarely need this. Studio already makes [smaller modern copies](help:media.import#responsive-copies) for visitors.

## Convert many pictures at once {#convert-many}

1. On the **Images** tab of **Assets**, choose **Select images** and select up to 100 pictures.
2. Choose **Convert…** and pick a format. The dialog says how many will be converted and how many skipped, such as those already in that format.
3. Choose the **Convert** button.

Studio converts them one after another. **Stop** ends the run after the current picture. If one picture is refused, the run ends there and a message names it. The pictures already converted stay converted. The rest stay selected, so you can take out the one that failed and convert again.

Each picture is its own step in History, so you can undo them one at a time.

## Choose how a picture fills its frame {#fit}

Select the image on the page, open **Style** in the **Inspector**, then **Size**. **Image fit** decides what happens when the frame and the picture have different shapes:

- **Cover**: fills the frame and cuts off what doesn't fit.
- **Contain**: shows the whole picture, with space beside or above it.
- **Stretch**: fills the frame and distorts the picture.
- **Original size**: shows the picture at its own size and cuts off the rest.
- **Scale down**: shows the whole picture, never larger than it is.

The picture file isn't changed. These work with **Aspect ratio** or a set height. **Style** isn't shown while the [design is locked](help:together.content-mode).

When you pick a new image in the **Inspector**, you can see how the frame will crop it. Point at a picture in the list, or move to it with the arrow keys. The panel beside the list shows it under **Trying in this frame**, with the current picture below to compare. The panel appears when the window has room for it.

## Keep faces in view when a photo is cropped {#focus}

If a photo loses someone's head on a phone, set which part to keep. Select the image, open **Style**, then **Size**, and find **Image focus**. Click the important part of the picture, or drag the point to it. The outline shows the part visitors see.

- **Across** and **Down** set the point as a percentage. In either field, the Up and Down arrow keys change it by 1%, or by 10% with Shift.
- The menu picks a side: **Top**, **Center**, **Bottom**, **Left** or **Right**.
- **Center** puts the point back in the middle.

There are two shortcuts from **Content** in the **Inspector**:

- **Adjust framing**: beside the picture of a section such as **Split hero**. It opens the size and focus settings of that picture.
- **Set image focus**: on a picture in a list, such as a **Gallery** image. It sets the focus for that one picture. The row then says **Own focus point**.

Neither shows while the [design is locked](help:together.content-mode), because focus is part of the design.

The focus applies to the screen size you are styling. Set it for all sizes, then give the phone its own if needed. See [screen sizes](help:editing.screen-sizes).

The point only matters when something is cropped. With **Original size** there is no crop to drag, but **Across** and **Down** still move the picture. If the panel says the whole picture is showing, set **Image fit** to **Cover** and choose an **Aspect ratio**. This changes one place, so the same photo can have another focus elsewhere. Background pictures have their own settings in [backgrounds](help:design.backgrounds).

## Show a different picture on phones {#different-picture}

One image element shows the same picture at every screen size. Studio has no setting that swaps the file on small screens. Usually a phone-only [image focus](help:media.edit-images#focus) or aspect ratio solves the problem.

If the phone needs a different picture, add two images and hide each one at the sizes where it isn't wanted. See [states and visibility](help:design.states-and-visibility). Describe both pictures.
