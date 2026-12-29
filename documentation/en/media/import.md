---
id: media.import
title: Add pictures, videos and files to your project
summary: Bring files in from your computer, phone or a web address, and learn which formats and sizes work.
aliases:
  - upload images
  - import photos
  - iPhone photos
  - HEIC won't upload
  - file too large
  - supported file types
  - upload limit
---

Files you add are copied into your project and appear in [Assets](help:media.assets). For free photos, see [stock photos](help:media.stock-photos). For files over 25 MB, connect a [media host](help:media.hosts).

## Upload files from your computer {#computer}

Use whichever is handiest:

- Open **Assets**, choose a tab and choose its **Add** button, such as **Add images**.
- Drag files from your computer onto **Assets**. You can mix kinds: each file goes to its own tab.
- Copy an image and paste it with Cmd+V (Ctrl+V on Windows and Linux) while the focus is in **Assets**. See [pasting pictures](help:media.import#paste).

You can drop up to 100 files at a time. If you drop more, none are added. A file that's already in the project is reported as already here and isn't copied twice.

When you add a picture from an image field in the **Inspector**, it goes into Assets and into that field together.

## Paste a screenshot or copied picture {#paste}

Select anything in **Assets** except a text field, then paste. You can paste:

- **Pictures**: a screenshot, a picture copied from a browser, or picture files copied from a folder. Up to 20 at a time.
- **Web addresses**: up to 20, one on each line, each starting with `https://` or `http://`. Studio downloads the pictures.

If you paste more than 20, none are added. Copy fewer and paste again.

A screenshot or a picture copied from a browser must be PNG, JPEG, GIF, WebP or AVIF, up to 64 MB. If Studio can't take it, save it as a file and add the file. Videos, documents and fonts can't be pasted. Use the **Add** button on their tab, or drop them.

## File types you can add {#formats}

- **Images**: JPEG, PNG, WebP, GIF, AVIF, SVG, HEIC and TIFF.
- **Videos**: MP4 and WebM.
- **Audio**: MP3, M4A, Ogg, Opus and WAV.
- **Documents**: PDF, Word, Excel, PowerPoint, OpenDocument, text, CSV and ZIP.
- **Fonts**: WOFF2, WOFF, TTF and OTF.

Videos and recordings are stored exactly as they are. Studio doesn't convert or shrink them. If a clip is in another format, such as MOV, export it as MP4 first.

HTML pages, scripts and programs can't be added as documents.

## File size limits {#size-limits}

A file in Assets can be up to 25 MB. These cases differ:

- A JPEG, PNG, HEIC or TIFF photo can be up to 64 MB. Studio adds a smaller web-sized copy when it is over 25 MB.
- A picture can't have more than 100 megapixels, whatever its file size.
- A desktop font can be up to 64 MB, because Studio converts it to WOFF2.

For a large video, compress it, use a YouTube or Vimeo link, or [keep it on a media host](help:media.hosts). For a large WAV recording, export it as MP3 or M4A.

If the site has a video over 10 MB, Project health suggests a shorter or smaller clip, because visitors on phones have to download it.

## Review large photos before they are added {#review}

A photo from a camera is often far larger than a website needs. When you add a JPEG or PNG over about 1.5 MB, or a HEIC or TIFF photo, Studio shows a review first.

**Add a web-sized copy instead** is ticked where Studio can offer one. The copy is a JPEG, or a PNG if the picture has see-through areas, with a longest side of up to 2560 pixels. Clear the box to add the original file. A photo over 25 MB can only be added as a copy.

Then choose the **Add** button, which shows the number of files. The files on your computer don't change.

If one file can't be added, the review says why and you can still add the others.

## Add photos from an iPhone or Android phone {#phone-photos}

Copy the photos to your computer, then add them as usual. iPhones often save HEIC photos, which browsers can't show, so Studio makes a web-sized JPEG copy turned the right way up.

Studio can read HEIC photos on a Mac. On Windows and Linux, export the photo as JPEG first. In the Windows Photos app, open it and save it as JPEG. Windows may need its HEIF and HEVC extensions to open the photo.

TIFF files work on every system. A TIFF with several pages, or one from specialist imaging software, may be refused. Save it as PNG or JPEG instead.

## Import pictures from a web address {#from-url}

Use this to copy pictures from your current website.

1. In **Assets**, open the globe menu, **From the web**, and choose **Import from URL…**.
2. In **Image addresses**, paste the address of each picture, one on each line.
3. Choose the **Import** button, which shows how many pictures it will get, or press Cmd+Enter (Ctrl+Enter on Windows and Linux). **Stop** ends it early and keeps your addresses.

You can import up to 20 at a time. If you list more, the rest stay there for the next round. If you close the dialog, the addresses are still there when you open it again in the same project. You can also open it from the command menu with **Import pictures by address…**.

The pictures can be JPEG, PNG, WebP, GIF, AVIF, SVG or HEIC. TIFF doesn't work here: download the file and add it from your computer.

The address must lead to the picture itself. In most browsers, right-click the picture and copy the image address. Studio copies the file, so the site doesn't depend on the other website afterward. Make sure you have the right to use it.

## Fix a picture address that won't import {#url-problems}

The message under the addresses says what happened. With several addresses, select one in the list of problems to go to its line and correct or delete it. Then choose the import button again. It says **Try again** when every address left has failed.

- It leads to a web page: copy the address of the picture, not the page it is on.
- It wasn't found: the picture has moved or been deleted.
- The site won't share it: save the picture from your browser, then add the file.
- It took too long: Studio waits 30 seconds for each one. Import it again.
- It is too large: pictures can be up to 25 MB, or 64 MB for a photo that can become a web-sized copy.

Addresses on your own computer or local network, with a port number Studio doesn't import from, or with a user name and password in them aren't accepted. You need an internet connection to import, but you can paste the addresses while offline.

## Why an SVG or damaged file is refused {#refused}

An SVG can contain more than a drawing. Studio saves a cleaned copy with scripts, embedded web pages and links to outside files taken out. Your original file doesn't change. If part of the drawing is missing afterward, it relied on something that was removed. Export it as a plain SVG with everything inside the file, or use a PNG.

Studio refuses an SVG when:

- the file is incomplete: copy or download it again
- it is saved as UTF-16: save it as UTF-8
- it declares XML entities, is nested too deeply or is too complex: export a plain SVG, or use a PNG
- it has no drawing in it

Other files are checked too. Studio refuses a file that is empty, incomplete or not the type its name says. Open the original in the app that made it, export it again and add the new file.

## Remove location and camera details from photos {#privacy}

Phones and cameras often record where and how a photo, video or recording was made. Studio leaves the location and device details out of the website files it makes, so visitors can't read them. Author and copyright credits in photos stay. Titles, comments and cover art inside a video or recording are left out too. You don't have to turn anything on. If Studio can't clean a photo, video or recording, it stops the export or publish and names the file.

Documents, such as PDFs, are published as they are, with any author name or comments inside them. Files on a [media host](help:media.hosts) aren't cleaned either. Remove private details from those before you add them.

When a picture records its location, its details in Assets say **Records where it was taken.** The original in your project and an editable project export keep those details. If you share the project with someone else, they can read them.

## How Studio makes pictures fit phones and desktops {#responsive-copies}

You don't need to upload several sizes. For each photo, Studio makes smaller copies up to 1440 pixels wide, and the visitor's browser picks one that suits the screen. It also makes WebP copies, and AVIF copies when they are clearly smaller. These newer formats show the same picture in a smaller file.

SVG files, GIFs and animated pictures are used as they are.

To make the original file smaller, see [large pictures](help:editing.pictures#size).
