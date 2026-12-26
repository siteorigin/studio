---
id: components.foundation-blocks
title: Foundation media, layout sections and blocks
summary: Foundation's gallery, before and after, picture notes, video, audio, map and embed sections, its empty layout sections, and the blocks that go inside columns.
aliases:
  - feature card
  - stat card
  - callout
  - two column section
  - empty section
  - download list
  - image comparison slider
  - image hotspots
  - to-do list
---

Most of the sections here share an eyebrow, a heading, supporting text and a tone, and some blocks have part of that set. Those are described [once for all of them](help:components.foundation#shared).

## Gallery section {#gallery}

A grid of up to 24 pictures with optional captions. Two to four pictures hang together as a composed wall, and five or more make an even grid. In a wall, **Featured width** on the **Grid** part sizes the largest picture, under [**Layout** in its styles](help:components.foundation#widths).

- **When clicked**, on each picture: **Show full image** to start with, **Nothing** or **Follow link**.
- **Image entrance**: **Settle in** fades pictures in as they are first scrolled into view.

See [video, audio and galleries](help:media.video-and-audio) for adding and ordering the pictures.

## Carousel section for pictures {#carousel}

Up to 24 pictures that visitors move through a slide at a time, by swiping or with buttons. Each can have a caption and a link. It doesn't move by itself.

**Layout**: **Three at a time**, **Two at a time** or **One at a time** on a desktop. For slides that hold text or cards, [build a carousel](help:components.interactive#carousel).

## Before and after: compare two pictures {#before-and-after}

Two pictures with a divider that visitors slide across, for a renovation, a repair or a restoration. **Before** and **After** each have a **Picture**, a **Label** and a **Caption**. Use two photos taken from the same spot.

- **Layout**: **Slide to compare**, **Slider beside text**, or both pictures in view with **Side by side** or **One above the other**.
- **Picture shape**: **Wide**, **Landscape**, **Square** or **Portrait**. Both pictures are cropped the same way, so set each one's image focus to keep the details lined up.
- **First picture visible (%)**: where the divider starts, 50 to begin with.
- **Divider accent**: its color.
- **Slider label**: an instruction for screen readers.

Visitors drag the divider, tap the picture or use the arrow keys. The slider needs both pictures. With **Slider beside text**, [drag the divider between the two](help:components.foundation#widths) in the editor to share the width.

## Picture notes: numbered points on a picture {#picture-notes}

A picture with up to 10 numbers on it, each opening a note. Use it for a plan, a product or a room.

1. Choose the **Picture** and crop it before you place any numbers.
2. Under **Picture notes**, add a note. Each needs a **Title**, and can have a **Note** and a link.
3. Place its number with **From left (%)** and **From top (%)**. 50 and 50 is the center.

- **Layout**: **Picture first**, **Notes first on wide screens** or **Notes below**. Side by side, it has a [divider you can drag](help:components.foundation#widths).
- **Numbers**: **On the picture when they fit**, or **Below the picture**. They move below by themselves if two would touch.
- **Open first**: the number of the note that starts open.
- **Control label**: what screen readers call the group of numbers.

Without a picture, the notes show as a numbered list.

## Video and Compact video {#video}

**Video** is a section with a heading. **Compact video** fills a column, can have a caption, and has a **Tone** of **Plain**, **Card** or **Dark**. Both take a YouTube or Vimeo address, or an MP4 or WebM file from **Assets** or the web.

- **Video title**: named by screen readers and the Play button.
- **Poster**: a picture shown before it plays.
- **File playback**: **With controls**, or **Muted loop** for a silent clip that repeats.
- **Layout** of the section: **Text above**, **Centred introduction**, **Reading width**, **Text beside video** or **Video beside text**. Side by side, it has a [divider you can drag](help:components.foundation#widths), and **Text beside video** lines the text up at the **Top**, **Middle** or **Bottom**.
- **Padded frame**, on the section: a border of space around the video.

**Compact video** puts its caption below, above or beside the video, set under **Layout**. **Caption alignment** is **Start**, **Centre** or **End**.

A YouTube or Vimeo player loads only when a visitor presses Play. See [video and audio](help:media.video-and-audio).

## Audio player and Compact audio {#audio}

One recording in the browser's own player, as a section or inside a column. Choose an MP3, M4A, Ogg, Opus or WAV file from **Assets**, or give its web address.

- **Title** and **Artist or subtitle**: what it is and who made it.
- **Transcript**: text that opens under the player. **Transcript button** is the wording of what opens it.
- **Offer a download**: adds a link that saves the file, worded as you like. Only recordings from **Assets** can be downloaded.

**Compact audio** has a **Tone** of **Plain**, **Card** or **Dark**.

## Map and Compact map {#map}

One place on a map with its address and a link for directions, as a section or inside a column. **Map from** chooses **OpenStreetMap**, which needs a latitude and longitude, or **Google Maps**, which uses the address.

**Map title** says what the map shows, for screen readers and the button. Without one, the address is used.

- **Map** has a **Layout** of **Text above**, **Centred introduction**, **Reading width**, **Text beside map** or **Map beside text**, with a [divider you can drag](help:components.foundation#widths) when side by side. **Text beside map** then lines the text up at the **Top**, **Middle** or **Bottom**. **Padded frame** adds a border of space.
- **Compact map** can have a **Caption** below, above or beside it, with a **Caption alignment**, and a **Tone** of **Plain**, **Card** or **Dark**.

The map loads only when a visitor presses the button. See [maps and embeds](help:media.maps-and-embeds).

## Embed and Compact embed {#embed}

Content from another site in a frame, such as a booking calendar or a music player, as a section or inside a column. Paste its HTTPS address or its embed code.

Code that brings a script of its own is not framed. It runs in your page, so use it only from services you trust. It takes its own height, and **Shape** doesn't change it. See [widgets that use a script](help:media.maps-and-embeds#widget).

- **Embed title**: what the content is, such as "Book a consultation", for screen readers and the button.
- **Shape**: **Widescreen (16:9)**, **Standard (4:3)**, **Square** or **Fixed height**, with a height from 100 to 1600 pixels.
- **Load only when visitors press Show**: on to start with, so the other site learns nothing about visitors who don't press it.
- **Embed** has a **Layout** of **Text above**, **Centred introduction**, **Reading width**, **Text beside frame** or **Frame beside text**, with a [divider you can drag](help:components.foundation#widths) when side by side. **Text beside frame** then lines the text up at the **Top**, **Middle** or **Bottom**. **Padded frame** adds a border of space.
- **Compact embed** can have a **Caption** below, above or beside it, with a **Caption alignment**, and a **Tone** of **Plain**, **Card** or **Dark**.

See [maps and embeds](help:media.maps-and-embeds).

## Section: an empty band for your own content {#section}

A band across the page with nothing in it, for your own elements and components.

- **Tone**: **Default**, **Soft background**, **Dark** or **Brand**.
- **Spacing**: **Standard**, **Compact**, **Spacious** or **None**.
- **Width**: **Content**, **Reading** or **Full width**.
- **Height**: **Fits its content**, **Medium**, **Tall** or **Fills the screen**.
- **Content position**: **Top**, **Middle** or **Bottom**, when the band is taller than what it holds.

For a picture behind it, set a background in its styles. See [backgrounds](help:design.backgrounds).

## Split layout: two columns side by side {#split-layout}

A section with two slots, **Primary** and **Secondary**, which take anything. They share the width equally to start with. [Drag the divider](help:components.foundation#widths) between them, or set **Primary width** on the **Columns** part, to give Primary from a quarter to three quarters.

- **Primary column**: first or second on wide screens. Phones always show Primary on top.
- **Secondary column**: **Scrolls with the page** or **Stays in view (sticky)** while a longer Primary scrolls.
- **Divider**: **None** or **Hairline between**.

## Feature card and Stat card {#cards}

Blocks for columns and grids. Both have a **Tone** of **Card**, **Soft background** or **Dark**.

- **Feature card**: an icon or picture, a title with an optional **Badge**, a description and a link. The links of cards in a row line up.
- **Stat card**: one large **Value** with a **Unit**, a **Label** and a **Footnote** for its source or date.

For a whole row of either, **Services grid** and **Statistics** are quicker.

## Testimonial card {#testimonial-card}

One quote with a name, a role or project and a portrait. **Initials** show in place of a missing portrait. **Source link** leads to where the quote first appeared, and **Disclosure** is for a line such as how the review was obtained.

**Size**: **Card** or **Featured quote**. **Tone**: **Card**, **Soft background** or **Dark**.

## Callout box {#callout}

A tinted box with an icon, a heading, a sentence or two and a button, for a note, an offer or a next step. **Tone**: **Tinted**, **Soft background** or **Dark**.

## Downloads {#downloads}

One to 12 files, such as a menu or a form. Each has a name, a format, a size, a description and the file. **Tone** is **Card**, **Soft background** or **Dark**. See [how to fill in the list](help:media.documents#list), and [documents](help:media.documents) for adding the files.

## Key facts {#key-facts}

One to 16 labels with values, such as opening hours or course details. A value can be a link.

**Layout**: **Labels beside values**, **Labels above values** or **Grid of pairs**. **Tone**: **Card**, **Soft background** or **Dark**.

## Checklist that visitors can tick {#checklist}

A block with up to 24 tasks that visitors tick off or print, such as what to bring to a first meeting. Each **Task** can have a **Note**.

- **Layout**: **One list**, **Two columns** or **Close rows**.
- **Tone**: **Card**, **Soft background** or **Dark**.
- **Show progress and reset**: shows how many are ticked, and a button to start over. **Close rows** starts with it off.
- **Progress label**, **All tasks done** and **Reset button**: the wording. Clear **Reset button** to remove the button.

Ticks aren't sent to you or saved, and they are gone when the page is loaded again. To collect answers, use a [contact form](help:editing.contact-form).

## Table block {#table}

A table for use inside a column, with no heading of its own. **Caption** names it, and **Use the first column as row headings** marks the first column.

- **Cell spacing**: **Standard**, **Compact** or **Roomy**.
- **Dividers**: **Ruled rows**, **Striped rows** or **Rows and columns**.
- **Emphasise the final row**: for a total.
- **Narrow first column**: for short row headings, such as a day or a size.

## Signup form block {#signup-form}

A small card with a heading, a sentence and an email field, for a newsletter or waiting list. It takes up to 12 fields of the same types as the contact form, and needs a form service in the same way. It has no earliest and latest date, or minimum and maximum number, so use the contact form when an answer needs limits.

- **Tone**: **Card**, **Soft background**, **Picture surround** or **Dark**.
- **Layout**: **Automatic**, **Stacked** or **Centred introduction**.
- **Field edges**, **Pair short fields when they fit**, **Lines in long answers** and **Button position** work as in the contact form.

It is the one thing the footer's **Newsletter sign-up** slot takes. See [newsletter sign-up](help:site.newsletter).
